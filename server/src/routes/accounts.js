// First setup, sign-in, users and the change log.
import { Router } from "express";
import fs from "node:fs";
import path from "node:path";
import { newId } from "../../../source/packages/shared/src/index.ts";
import { config } from "../config.js";
import { all, count, one, transaction } from "../db.js";
import {
  ApiError, burn, clientIp, EMAIL_RE, hashPassword, kv, limit, normUser, passwordProblem, role, sameText, sessions, shape,
  tempPassword, token, USERNAME_RE, verifyPassword,
} from "../security.js";
import { audit, bump } from "../audit.js";

export const accounts = Router();
const WINDOW = 15 * 60, PER_USER = 5, PER_IP = 20; // failed sign-ins per 15 minutes
const locked = () => new ApiError(429, "locked", { minutes: WINDOW / 60 });
const str = (max, optional = false) => ["string", max, optional];

// ---- first run: a one-time key in DATA_DIR/setup-key.txt creates the first admin (there is no default password) ----
export const keyFile = () => path.join(config.dataDir, "setup-key.txt");
export async function prepareSetup() {
  fs.mkdirSync(config.dataDir, { recursive: true });
  if ((await count("users")) > 0) return fs.rmSync(keyFile(), { force: true });
  if (!fs.existsSync(keyFile())) fs.writeFileSync(keyFile(), token(18) + "\n", { mode: 0o600 });
  console.log(`No users yet. Open /setup/ in the browser and use the key in ${keyFile()}`);
}

accounts.get("/setup", role("none"), async (_req, res) => res.json({ needed: (await count("users")) == 0 }));

accounts.post("/setup", limit("setup", 10), role("none"), async (req, res) => {
  const b = shape(req.body, { key: str(100), username: str(64), name: str(120), email: str(190, true), password: str(200) });
  if ((await count("users")) > 0) throw new ApiError(409, "setup_done");
  let want = ""; try { want = fs.readFileSync(keyFile(), "utf8").trim(); } catch {}
  if (!want || !sameText(b.key.trim(), want)) { await audit(null, "setup_bad_key", "users", null, null, clientIp(req)); throw new ApiError(403, "bad_key"); }
  const username = normUser(b.username), name = b.name.trim(), email = b.email?.trim() || null;
  if (!USERNAME_RE.test(username)) throw new ApiError(400, "usernameErr");
  if (!name) throw new ApiError(400, "nameErr");
  if (email && !EMAIL_RE.test(email)) throw new ApiError(400, "emailErr");
  const p = passwordProblem(b.password, username); if (p) throw new ApiError(400, p);
  const id = newId("u"), hash = await hashPassword(b.password);
  // The lock stops two simultaneous requests from each creating a first admin.
  await transaction(async conn => {
    if ((await all("SELECT id FROM users LIMIT 1 FOR UPDATE", [], conn)).length) throw new ApiError(409, "setup_done");
    await insertUser({ id, username, name, email, role: "admin", hash, mustChange: false }, conn);
  });
  fs.rmSync(keyFile(), { force: true });
  await audit(id, "setup_admin", "users", id, username, clientIp(req));
  res.json({ ok: true });
});

export async function insertUser({ id, username, name, email, role: r, hash, mustChange }, conn) {
  const now = new Date();
  await all("INSERT INTO users (id, username, name, email, role, password_hash, must_change, created_at, updated_at) VALUES (?)",
    [[id, username, name, email, r, hash, mustChange, now, now]], conn);
}

// ---- sessions ----
accounts.get("/session", role("none"), async (req, res) => {
  res.json({ user: req.me ?? null, csrf: req.sess ? req.sess.csrf : sessions.anonCsrf(req, res), publicRead: config.publicRead, setupNeeded: (await count("users")) == 0 });
});

accounts.post("/auth/login", limit("login", 30), role("none"), async (req, res) => {
  const b = shape(req.body, { username: str(64), password: str(200) });
  const ip = clientIp(req), username = normUser(b.username), uKey = "fail:u:" + username, iKey = "fail:ip:" + ip;
  if (Number(await kv.get(uKey)) >= PER_USER || Number(await kv.get(iKey)) >= PER_IP) {
    await audit(null, "login_locked", "users", null, username, ip);
    throw locked();
  }
  const u = username ? await one("SELECT * FROM users WHERE username = ?", [username]) : null;
  const ok = u ? await verifyPassword(u.password_hash, b.password) : (await burn(b.password), false);
  if (!u || !ok || !u.active) {
    await kv.incr(uKey, WINDOW); await kv.incr(iKey, WINDOW);
    await audit(u?.id, "login_failed", "users", null, username, ip);
    throw new ApiError(401, "bad_login");
  }
  await kv.del(uKey);
  await all("UPDATE users SET last_login_at = ? WHERE id = ?", [new Date(), u.id]);
  const s = await sessions.create(req, res, u.id, u.session_gen);
  await audit(u.id, "login", "users", u.id, null, ip);
  res.json({ user: { id: u.id, username: u.username, name: u.name, email: u.email, role: u.role, mustChange: !!u.must_change }, csrf: s.csrf, publicRead: config.publicRead, setupNeeded: false });
});

accounts.post("/auth/logout", role("none"), async (req, res) => {
  if (req.me) await audit(req.me.id, "logout", "users", req.me.id, null, clientIp(req));
  await sessions.destroy(req, res);
  res.json({ ok: true, csrf: sessions.anonCsrf(req, res) });
});

accounts.post("/auth/password", role("none"), async (req, res) => {
  const b = shape(req.body, { current: str(200), password: str(200) });
  if (!req.me) throw new ApiError(401, "login");
  const key = "fail:pw:" + req.me.id;
  if (Number(await kv.get(key)) >= PER_USER) throw locked();
  const u = await one("SELECT * FROM users WHERE id = ?", [req.me.id]);
  if (!(await verifyPassword(u.password_hash, b.current))) { await kv.incr(key, WINDOW); throw new ApiError(400, "bad_current"); }
  const p = passwordProblem(b.password, u.username); if (p) throw new ApiError(400, p);
  if (await verifyPassword(u.password_hash, b.password)) throw new ApiError(400, "pw_same");
  await all("UPDATE users SET password_hash = ?, must_change = 0, session_gen = session_gen + 1, updated_at = ? WHERE id = ?", [await hashPassword(b.password), new Date(), u.id]);
  await sessions.update(req.sess.key, { ...req.sess, gen: u.session_gen + 1 }); // this device stays signed in
  await kv.del(key);
  await audit(u.id, "password_change", "users", u.id, null, clientIp(req));
  res.json({ ok: true });
});

// ---- users (admin only) ----
const ROLES = ["admin", "editor", "viewer"];
const pub = u => ({ id: u.id, username: u.username, name: u.name, email: u.email, role: u.role, active: !!u.active, mustChange: !!u.must_change,
  lastLoginAt: u.last_login_at ? u.last_login_at.getTime() : null, createdAt: u.created_at.getTime() });
const userById = async id => { const u = await one("SELECT * FROM users WHERE id = ?", [id]); if (!u) throw new ApiError(404, "not_found"); return u; };
/** Refuses a change that would leave no active admin. */
async function keepAdmin(changingId) {
  const n = await one("SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND active = 1 AND id <> ?", [changingId]);
  if (!Number(n.n)) throw new ApiError(400, "last_admin");
}

accounts.get("/users", role("admin"), async (_req, res) => res.json((await all("SELECT * FROM users ORDER BY created_at")).map(pub)));

accounts.post("/users", role("admin"), async (req, res) => {
  const b = shape(req.body, { username: str(64), name: str(120), email: str(190, true), role: str(10), password: str(200, true) });
  if (!ROLES.includes(b.role)) throw new ApiError(400, "invalid", { details: ["role is not valid"] });
  const username = normUser(b.username), name = b.name.trim(), email = (b.email || "").trim() || null;
  if (!USERNAME_RE.test(username)) throw new ApiError(400, "usernameErr");
  if (!name) throw new ApiError(400, "nameErr");
  if (email && !EMAIL_RE.test(email)) throw new ApiError(400, "emailErr");
  if (await one("SELECT id FROM users WHERE username = ?", [username])) throw new ApiError(409, "username_taken");
  const temp = b.password ? null : tempPassword();
  if (b.password) { const p = passwordProblem(b.password, username); if (p) throw new ApiError(400, p); }
  const id = newId("u");
  await insertUser({ id, username, name, email, role: b.role, hash: await hashPassword(b.password || temp), mustChange: true });
  await bump("users"); await audit(req.me.id, "user_create", "users", id, `${username} (${b.role})`, clientIp(req));
  res.status(201).json({ user: pub(await userById(id)), tempPassword: temp });
});

accounts.patch("/users/:id", role("admin"), async (req, res) => {
  const b = shape(req.body, { name: str(120, true), email: str(190, true), role: str(10, true), active: ["boolean", 0, true] });
  if (b.role != null && !ROLES.includes(b.role)) throw new ApiError(400, "invalid", { details: ["role is not valid"] });
  const u = await userById(req.params.id);
  const r = b.role ?? u.role, active = b.active ?? !!u.active;
  if (u.role == "admin" && u.active && !(r == "admin" && active)) await keepAdmin(u.id);
  const set = { updated_at: new Date() };
  if (b.name != null) { if (!b.name.trim()) throw new ApiError(400, "nameErr"); set.name = b.name.trim(); }
  if (b.email != null) { const e = b.email.trim(); if (e && !EMAIL_RE.test(e)) throw new ApiError(400, "emailErr"); set.email = e || null; }
  if (r != u.role || active != !!u.active) { set.role = r; set.active = active; set.session_gen = u.session_gen + 1; } // signs them out
  await all("UPDATE users SET ? WHERE id = ?", [set, u.id]);
  await bump("users"); await audit(req.me.id, "user_edit", "users", u.id, `${u.username}: ${r}${active ? "" : ", disabled"}`, clientIp(req));
  res.json(pub(await userById(u.id)));
});

accounts.post("/users/:id/reset", role("admin"), async (req, res) => {
  const u = await userById(req.params.id), temp = tempPassword();
  await resetPassword(u.id, await hashPassword(temp));
  await audit(req.me.id, "user_reset", "users", u.id, u.username, clientIp(req));
  res.json({ tempPassword: temp });
});
export const resetPassword = (id, hash, extra = {}) => all("UPDATE users SET ?, session_gen = session_gen + 1 WHERE id = ?", [{ password_hash: hash, must_change: true, updated_at: new Date(), ...extra }, id]);

accounts.delete("/users/:id", role("admin"), async (req, res) => {
  if (req.params.id == req.me.id) throw new ApiError(400, "self");
  const u = await userById(req.params.id);
  if (u.role == "admin" && u.active) await keepAdmin(u.id);
  await all("DELETE FROM users WHERE id = ?", [u.id]);
  await bump("users"); await audit(req.me.id, "user_delete", "users", u.id, u.username, clientIp(req));
  res.json({ ok: true });
});

accounts.get("/audit", role("admin"), async (req, res) => {
  const n = Math.min(1000, Math.max(1, parseInt(String(req.query.limit ?? "200"), 10) || 200));
  const rows = await all("SELECT a.*, u.name, u.username FROM audit_log a LEFT JOIN users u ON u.id = a.user_id ORDER BY a.id DESC LIMIT ?", [n]);
  res.json(rows.map(r => ({ at: r.at.getTime(), who: r.user_id ? (r.username ? `${r.name} (${r.username})` : r.user_id) : null,
    action: r.action, coll: r.coll, docId: r.doc_id, detail: r.detail, ip: r.ip })));
});
