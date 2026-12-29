// Runs on every API request: finds the signed-in user, checks CSRF on changes, and enforces the role of the route.
import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Request } from "express";
import { ApiError } from "../common/errors.js";
import { PrismaService } from "../common/prisma.service.js";
import { config } from "../config.js";
import { Me, rank, ROLE_KEY, RoleName } from "./roles.js";
import { CSRF_COOKIE, SessionService, sameText } from "./session.service.js";

const SAFE = new Set(["GET", "HEAD", "OPTIONS"]);

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private ref: Reflector, private sessions: SessionService, private db: PrismaService) {}

  private checkOrigin(req: Request) {
    const origin = req.get("origin") || req.get("referer");
    if (!origin || origin == "null") return; // same-origin form posts from old browsers; the CSRF token still applies
    let host = ""; try { host = new URL(origin).host; } catch { throw new ApiError(403, "origin"); }
    const allowed = [req.get("host"), ...config.allowedOrigins.map(o => { try { return new URL(o).host; } catch { return o; } })];
    if (!allowed.includes(host)) throw new ApiError(403, "origin");
  }

  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<Request & { me?: Me; sess?: any }>();
    const s = await this.sessions.read(req);
    if (s) {
      const u = await this.db.user.findUnique({ where: { id: s.uid } });
      if (u && u.active && u.sessionGen == s.gen) {
        req.me = { id: u.id, username: u.username, name: u.name, email: u.email, role: u.role as RoleName, mustChange: u.mustChange };
        req.sess = s;
      }
    }
    if (!SAFE.has(req.method)) {
      this.checkOrigin(req);
      const sent = req.get("x-csrf-token") || "";
      const want = req.sess ? req.sess.csrf : req.cookies?.[CSRF_COOKIE] || "";
      if (!sent || !want || !sameText(sent, want)) throw new ApiError(403, "csrf");
    }
    const need = this.ref.getAllAndOverride<string>(ROLE_KEY, [ctx.getHandler(), ctx.getClass()]) || "admin";
    if (need == "none") return true;
    if (need == "public") { if (config.publicRead || req.me) return true; throw new ApiError(401, "login"); }
    if (!req.me) throw new ApiError(401, "login");
    // A user who must change the password can only do that (and read their session) until they have.
    if (req.me.mustChange) throw new ApiError(403, "must_change");
    if (rank(req.me.role) < rank(need)) throw new ApiError(403, "forbidden");
    return true;
  }
}
