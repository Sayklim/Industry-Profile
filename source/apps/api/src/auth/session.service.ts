// Sign-in sessions: a random token in an HttpOnly cookie; the server keeps only its SHA-256 in Redis (or memory).
// Sessions end after SESSION_IDLE_MINUTES without use, after SESSION_MAX_HOURS in any case, and at once when the
// user's session_gen changes (password change or reset, role change, disabled account).
import { Injectable } from "@nestjs/common";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { Request, Response } from "express";
import { KvService } from "../common/kv.js";
import { config } from "../config.js";

export const SID = "idx_sid", CSRF_COOKIE = "idx_csrf";
export interface Sess { uid: string; gen: number; born: number; csrf: string }
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
export const token = (bytes = 32) => randomBytes(bytes).toString("base64url");
export const sameText = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length == y.length && timingSafeEqual(x, y); };

@Injectable()
export class SessionService {
  constructor(private kvs: KvService) {}
  private get kv() { return this.kvs.kv; }
  private idle() { return config.sessionIdleMin * 60; }
  secure(req: Request) { return config.cookieSecure == "true" || (config.cookieSecure == "auto" && req.secure); }
  private cookie(req: Request, res: Response, name: string, value: string, httpOnly: boolean, maxAge?: number) {
    res.cookie(name, value, { httpOnly, sameSite: "lax", secure: this.secure(req), path: "/", ...(maxAge != null ? { maxAge } : {}) });
  }

  async read(req: Request): Promise<(Sess & { key: string }) | null> {
    const t = req.cookies?.[SID]; if (typeof t != "string" || t.length < 20 || t.length > 100) return null;
    const key = "s:" + sha(t), raw = await this.kv.get(key); if (!raw) return null;
    let s: Sess; try { s = JSON.parse(raw); } catch { return null; }
    if (Date.now() - s.born > config.sessionMaxHours * 3600e3) { await this.kv.del(key); return null; }
    await this.kv.set(key, raw, this.idle()); // rolling idle timeout
    return { ...s, key };
  }
  async create(req: Request, res: Response, uid: string, gen: number) {
    const old = req.cookies?.[SID]; if (typeof old == "string" && old) await this.kv.del("s:" + sha(old)); // a new token on every sign-in (no session fixation)
    const t = token(), s: Sess = { uid, gen, born: Date.now(), csrf: token(24) };
    await this.kv.set("s:" + sha(t), JSON.stringify(s), this.idle());
    this.cookie(req, res, SID, t, true);
    this.cookie(req, res, CSRF_COOKIE, s.csrf, false);
    return s;
  }
  async update(key: string, s: Sess) { await this.kv.set(key, JSON.stringify({ uid: s.uid, gen: s.gen, born: s.born, csrf: s.csrf }), this.idle()); }
  async destroy(req: Request, res: Response) {
    const t = req.cookies?.[SID]; if (typeof t == "string" && t) await this.kv.del("s:" + sha(t));
    res.clearCookie(SID, { path: "/" });
  }
  /** CSRF token for visitors who are not signed in (double-submit cookie), used by sign-in and first setup. */
  anonCsrf(req: Request, res: Response) {
    let c = req.cookies?.[CSRF_COOKIE];
    if (typeof c != "string" || !/^[\w-]{20,64}$/.test(c)) { c = token(24); this.cookie(req, res, CSRF_COOKIE, c, false); }
    return c;
  }
}
