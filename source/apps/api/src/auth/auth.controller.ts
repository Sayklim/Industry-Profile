import { Body, Controller, Get, HttpCode, Post, Req, Res } from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import type { Request, Response } from "express";
import { AuditService } from "../common/audit.service.js";
import { ApiError } from "../common/errors.js";
import { KvService } from "../common/kv.js";
import { PrismaService } from "../common/prisma.service.js";
import { config } from "../config.js";
import { LoginDto, PasswordDto, SessionOut } from "./dto.js";
import { LogoutOut, OkOut } from "../docs/responses.dto.js";
import { burn, hashPassword, normUser, passwordProblem, verifyPassword } from "./passwords.js";
import { clientIp, Me, MinRole } from "./roles.js";
import { SessionService } from "./session.service.js";

// Failed sign-ins: 5 per username or 20 per address in 15 minutes, then a wait.
const WINDOW = 15 * 60, PER_USER = 5, PER_IP = 20;

@ApiTags("auth")
@Controller("api")
export class AuthController {
  constructor(private db: PrismaService, private sessions: SessionService, private kvs: KvService, private audit: AuditService) {}

  @Get("session") @MinRole("none")
  @ApiOperation({ summary: "Who is signed in, the CSRF token, and site settings" }) @ApiOkResponse({ type: SessionOut })
  async session(@Req() req: Request & { me?: Me; sess?: any }, @Res({ passthrough: true }) res: Response): Promise<SessionOut> {
    res.setHeader("Cache-Control", "no-store");
    const setupNeeded = (await this.db.user.count()) == 0;
    return { user: req.me ?? null, csrf: req.sess ? req.sess.csrf : this.sessions.anonCsrf(req, res), publicRead: config.publicRead, setupNeeded };
  }

  @Post("auth/login") @HttpCode(200) @MinRole("none") @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: "Sign in with username and password" }) @ApiOkResponse({ type: SessionOut })
  async login(@Body() b: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const kv = this.kvs.kv, ip = clientIp(req), username = normUser(b.username);
    const uKey = "fail:u:" + username, iKey = "fail:ip:" + ip;
    const [uf, ifl] = await Promise.all([kv.get(uKey), kv.get(iKey)]);
    if (Number(uf) >= PER_USER || Number(ifl) >= PER_IP) {
      await this.audit.log(null, "login_locked", "users", null, username, ip);
      throw new ApiError(429, "locked", { minutes: Math.ceil(WINDOW / 60) });
    }
    const u = username ? await this.db.user.findUnique({ where: { username } }) : null;
    const ok = u ? await verifyPassword(u.passwordHash, b.password) : (await burn(b.password), false);
    if (!u || !ok || !u.active) {
      await Promise.all([kv.incr(uKey, WINDOW), kv.incr(iKey, WINDOW)]);
      await this.audit.log(u?.id, "login_failed", "users", null, username, ip);
      throw new ApiError(401, "bad_login");
    }
    await kv.del(uKey);
    await this.db.user.update({ where: { id: u.id }, data: { lastLoginAt: new Date() } });
    const s = await this.sessions.create(req, res, u.id, u.sessionGen);
    await this.audit.log(u.id, "login", "users", u.id, null, ip);
    return { user: { id: u.id, username: u.username, name: u.name, email: u.email, role: u.role, mustChange: u.mustChange }, csrf: s.csrf, publicRead: config.publicRead, setupNeeded: false };
  }

  @Post("auth/logout") @HttpCode(200) @MinRole("none") @ApiOperation({ summary: "Sign out" }) @ApiOkResponse({ type: LogoutOut })
  async logout(@Req() req: Request & { me?: Me }, @Res({ passthrough: true }) res: Response) {
    if (req.me) await this.audit.log(req.me.id, "logout", "users", req.me.id, null, clientIp(req));
    await this.sessions.destroy(req, res);
    return { ok: true, csrf: this.sessions.anonCsrf(req, res) };
  }

  @Post("auth/password") @HttpCode(200) @MinRole("none")
  @ApiOperation({ summary: "Change your own password (signs out your other devices)" }) @ApiOkResponse({ type: OkOut })
  async password(@Body() b: PasswordDto, @Req() req: Request & { me?: Me; sess?: any }) {
    if (!req.me) throw new ApiError(401, "login");
    const kv = this.kvs.kv, key = "fail:pw:" + req.me.id;
    if (Number(await kv.get(key)) >= PER_USER) throw new ApiError(429, "locked", { minutes: Math.ceil(WINDOW / 60) });
    const u = await this.db.user.findUniqueOrThrow({ where: { id: req.me.id } });
    if (!(await verifyPassword(u.passwordHash, b.current))) { await kv.incr(key, WINDOW); throw new ApiError(400, "bad_current"); }
    const p = passwordProblem(b.password, u.username); if (p) throw new ApiError(400, p);
    if (await verifyPassword(u.passwordHash, b.password)) throw new ApiError(400, "pw_same");
    const nu = await this.db.user.update({ where: { id: u.id }, data: { passwordHash: await hashPassword(b.password), mustChange: false, sessionGen: { increment: 1 } } });
    await this.sessions.update(req.sess.key, { ...req.sess, gen: nu.sessionGen }); // this device stays signed in
    await kv.del(key);
    await this.audit.log(u.id, "password_change", "users", u.id, null, clientIp(req));
    return { ok: true };
  }
}
