// Passwords, sessions, sign-in counters, CSRF and roles.
import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { config } from "./config.js";
import { all, one } from "./db.js";

export class ApiError extends Error {
  constructor(status, code, extra = {}) { super(code); this.status = status; this.code = code; this.extra = extra; }
}
export const clientIp = req => String(req.ip || req.socket?.remoteAddress || "").slice(0, 45);

// ---- passwords: scrypt, built into Node (OWASP setting N=2^15, r=8, p=3) ----
const derive = promisify(scrypt);
const COST = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
export async function hashPassword(pw) {
  const salt = randomBytes(16), key = await derive(pw, salt, 32, COST);
  return `scrypt$${COST.N}$${COST.r}$${COST.p}$${salt.toString("base64url")}$${key.toString("base64url")}`;
}
export async function verifyPassword(stored, pw) {
  const [kind, N, r, p, salt, key] = String(stored).split("$");
  if (kind != "scrypt" || !key) return false; // a hash from the old server: reset the password with cli.cjs
  const want = Buffer.from(key, "base64url");
  const got = await derive(pw, Buffer.from(salt, "base64url"), want.length, { N: +N, r: +r, p: +p, maxmem: COST.maxmem });
  return timingSafeEqual(got, want);
}
let dummy;
/** Spends the same time as a real check when the user does not exist, so timing does not reveal usernames. */
export async function burn(pw) { dummy ??= hashPassword("dummy-" + randomInt(1e9)); await verifyPassword(await dummy, pw); }
export function passwordProblem(pw, username) {
  if (typeof pw != "string" || [...pw].length < 10) return "pw_short";
  if (pw.length > 200) return "pw_long";
  if (username && pw.toLowerCase() == username.toLowerCase()) return "pw_username";
  if (new Set([...pw]).size < 4) return "pw_simple";
  return null;
}
export function tempPassword() {
  const a = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"; let s = "";
  for (let i = 0; i < 15; i++) { if (i == 5 || i == 10) s += "-"; s += a[randomInt(a.length)]; }
  return s;
}
export const normUser = u => (typeof u == "string" ? u.trim().toLowerCase() : "");
export const USERNAME_RE = /^[a-z0-9._@-]{3,64}$/;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// ---- key-value rows in MySQL, shared by every app process ----
const expires = ttl => new Date(Date.now() + ttl * 1000);
export const kv = {
  async get(k) { return (await one("SELECT v FROM kv_store WHERE k = ? AND exp > UTC_TIMESTAMP(3)", [k]))?.v ?? null; },
  async set(k, v, ttl) { await all("INSERT INTO kv_store (k, v, exp) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE v = VALUES(v), exp = VALUES(exp)", [k, v, expires(ttl)]); },
  async touch(k, ttl) { await all("UPDATE kv_store SET exp = ? WHERE k = ?", [expires(ttl), k]); },
  async del(k) { await all("DELETE FROM kv_store WHERE k = ?", [k]); },
  async incr(k, ttl) {
    await all(`INSERT INTO kv_store (k, v, exp) VALUES (?, '1', ?) ON DUPLICATE KEY UPDATE
      v = IF(exp < UTC_TIMESTAMP(3), '1', CAST(CAST(v AS UNSIGNED) + 1 AS CHAR)), exp = IF(exp < UTC_TIMESTAMP(3), VALUES(exp), exp)`, [k, expires(ttl)]);
  },
  sweep: () => all("DELETE FROM kv_store WHERE exp < UTC_TIMESTAMP(3)"),
};

// ---- request limits, per process and in memory (the sign-in counters above are in the database) ----
const hits = new Map();
export const limit = (name, max, seconds = 60) => (req, _res, next) => {
  const now = Date.now(), key = name + ":" + clientIp(req);
  let h = hits.get(key);
  if (!h || h.until <= now) hits.set(key, (h = { n: 0, until: now + seconds * 1000 }));
  if (hits.size > 10000) for (const [k, x] of hits) if (x.until <= now) hits.delete(k);
  if (++h.n > max) return next(new ApiError(429, "too_many"));
  next();
};

// ---- sessions: a random token in an HttpOnly cookie; the database keeps only its SHA-256 ----
const SID = "idx_sid", CSRF = "idx_csrf";
const sha = s => createHash("sha256").update(s).digest("hex");
export const token = (bytes = 32) => randomBytes(bytes).toString("base64url");
export const sameText = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length == y.length && timingSafeEqual(x, y); };
const idle = () => config.sessionIdleMin * 60;
function cookie(req, res, name, value, httpOnly) {
  const secure = config.cookieSecure == "true" || (config.cookieSecure == "auto" && req.secure);
  res.cookie(name, value, { httpOnly, sameSite: "lax", secure, path: "/" });
}
const sidKey = req => { const t = req.cookies?.[SID]; return typeof t == "string" && t.length >= 20 && t.length <= 100 ? "s:" + sha(t) : null; };

export const sessions = {
  async read(req) {
    const key = sidKey(req), raw = key && (await kv.get(key));
    if (!raw) return null;
    let s; try { s = JSON.parse(raw); } catch { return null; }
    if (Date.now() - s.born > config.sessionMaxHours * 3600e3) { await kv.del(key); return null; }
    // Rolling idle timeout. Only the expiry is moved: writing the value back could undo a password change
    // that another request saved a moment ago.
    await kv.touch(key, idle());
    return { ...s, key };
  },
  async create(req, res, uid, gen) {
    const old = sidKey(req); if (old) await kv.del(old); // a new token on every sign-in (no session fixation)
    const t = token(), s = { uid, gen, born: Date.now(), csrf: token(24) };
    await kv.set("s:" + sha(t), JSON.stringify(s), idle());
    cookie(req, res, SID, t, true); cookie(req, res, CSRF, s.csrf, false);
    return s;
  },
  async update(key, { uid, gen, born, csrf }) { await kv.set(key, JSON.stringify({ uid, gen, born, csrf }), idle()); },
  async destroy(req, res) { const key = sidKey(req); if (key) await kv.del(key); res.clearCookie(SID, { path: "/" }); },
  /** CSRF token for visitors who are not signed in, used by sign-in and first setup. */
  anonCsrf(req, res) {
    let c = req.cookies?.[CSRF];
    if (typeof c != "string" || !/^[\w-]{20,64}$/.test(c)) { c = token(24); cookie(req, res, CSRF, c, false); }
    return c;
  },
};

// ---- the check every route names: role("none" | "public" | "viewer" | "editor" | "admin") ----
export const rank = r => (r == "admin" ? 3 : r == "editor" ? 2 : r == "viewer" ? 1 : 0);
const SAFE = new Set(["GET", "HEAD", "OPTIONS"]);
function checkOrigin(req) {
  const origin = req.get("origin") || req.get("referer");
  if (!origin || origin == "null") return; // the CSRF token still applies
  let host; try { host = new URL(origin).host; } catch { throw new ApiError(403, "origin"); }
  const allowed = [req.get("host"), ...config.allowedOrigins.map(o => { try { return new URL(o).host; } catch { return o; } })];
  if (!allowed.includes(host)) throw new ApiError(403, "origin");
}

export const role = need => async (req, _res, next) => {
  const s = await sessions.read(req);
  if (s) {
    const u = await one("SELECT * FROM users WHERE id = ?", [s.uid]);
    if (u && u.active && u.session_gen == s.gen) {
      req.me = { id: u.id, username: u.username, name: u.name, email: u.email, role: u.role, mustChange: !!u.must_change };
      req.sess = s;
    }
  }
  if (!SAFE.has(req.method)) {
    checkOrigin(req);
    const sent = req.get("x-csrf-token") || "", want = req.sess ? req.sess.csrf : req.cookies?.[CSRF] || "";
    if (!sent || !want || !sameText(sent, want)) throw new ApiError(403, "csrf");
  }
  if (need == "none" || (need == "public" && (config.publicRead || req.me))) return next();
  if (!req.me) throw new ApiError(401, "login");
  if (need != "public") {
    // A user who must change the password can do nothing else until they have.
    if (req.me.mustChange) throw new ApiError(403, "must_change");
    if (rank(req.me.role) < rank(need)) throw new ApiError(403, "forbidden");
  }
  next();
};

/** Request bodies for accounts: unknown keys, wrong types and over-long text are refused. */
export function shape(body, spec) {
  const b = body && typeof body == "object" && !Array.isArray(body) ? body : {};
  const bad = Object.keys(b).filter(k => !Object.hasOwn(spec, k)).map(k => k + " is not allowed");
  for (const [k, [type, max, optional]] of Object.entries(spec)) {
    const v = b[k];
    if (v === undefined || v === null) { if (!optional) bad.push(k + " is required"); continue; }
    if (typeof v != type || (type == "string" && v.length > max)) bad.push(k + " is not valid");
  }
  if (bad.length) throw new ApiError(400, "invalid", { details: bad.slice(0, 20) });
  return b;
}
