import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query, Req } from "@nestjs/common";
import { ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from "@nestjs/swagger";
import { AdminUserOut, AuditOut, NewUserOut, OkOut, TempPasswordOut } from "../docs/responses.dto.js";
import type { Request } from "express";
import { AuditService } from "../common/audit.service.js";
import { ApiError } from "../common/errors.js";
import { PrismaService } from "../common/prisma.service.js";
import type { Prisma } from "../generated/prisma/client.js";
import { EditUserDto, NewUserDto } from "../auth/dto.js";
import { hashPassword, normUser, passwordProblem, tempPassword, USERNAME_RE } from "../auth/passwords.js";
import { clientIp, CurrentUser, Me, MinRole } from "../auth/roles.js";
import { newId } from "@idx/shared";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const pub = (u: any) => ({ id: u.id, username: u.username, name: u.name, email: u.email, role: u.role, active: u.active, mustChange: u.mustChange,
  lastLoginAt: u.lastLoginAt ? u.lastLoginAt.getTime() : null, createdAt: u.createdAt.getTime() });

@ApiTags("users")
@Controller("api")
export class UsersController {
  constructor(private db: PrismaService, private audit: AuditService) {}

  /**
   * Runs a change that may remove an admin with the user rows locked, so two such changes run one after
   * the other and cannot both pass the last-admin check.
   */
  private userLocked<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>) {
    return this.db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM users ORDER BY id FOR UPDATE`; // every caller locks in the same order
      return fn(tx);
    });
  }

  /** Refuses a change that would leave no active admin. */
  private async keepAdmin(tx: Prisma.TransactionClient, changingId: string, stillAdmin: boolean) {
    if (stillAdmin) return;
    const n = await tx.user.count({ where: { role: "admin", active: true, id: { not: changingId } } });
    if (!n) throw new ApiError(400, "last_admin");
  }

  @Get("users") @MinRole("admin") @ApiOperation({ summary: "List users (admin only)" }) @ApiOkResponse({ type: [AdminUserOut] })
  async list() { return (await this.db.user.findMany({ orderBy: { createdAt: "asc" } })).map(pub); }

  @Post("users") @MinRole("admin") @ApiOperation({ summary: "Add a user; without a password a temporary one is returned once" }) @ApiCreatedResponse({ type: NewUserOut })
  async create(@Body() b: NewUserDto, @CurrentUser() me: Me, @Req() req: Request) {
    const username = normUser(b.username), name = b.name.trim(), email = (b.email || "").trim() || null;
    if (!USERNAME_RE.test(username)) throw new ApiError(400, "usernameErr");
    if (!name) throw new ApiError(400, "nameErr");
    if (email && !EMAIL_RE.test(email)) throw new ApiError(400, "emailErr");
    if (await this.db.user.findUnique({ where: { username } })) throw new ApiError(409, "username_taken");
    const temp = b.password ? null : tempPassword(), pw = b.password || temp!;
    if (b.password) { const p = passwordProblem(pw, username); if (p) throw new ApiError(400, p); }
    const u = await this.db.user.create({ data: { id: newId("u"), username, name, email, role: b.role, passwordHash: await hashPassword(pw), mustChange: true } });
    await this.audit.bump("users"); await this.audit.log(me.id, "user_create", "users", u.id, username + " (" + b.role + ")", clientIp(req));
    return { user: pub(u), tempPassword: temp };
  }

  @Patch("users/:id") @MinRole("admin") @ApiOperation({ summary: "Change name, email, role or active (admin only)" }) @ApiOkResponse({ type: AdminUserOut })
  async edit(@Param("id") id: string, @Body() b: EditUserDto, @CurrentUser() me: Me, @Req() req: Request) {
    const { u, role, active, nu } = await this.userLocked(async tx => {
      const u = await tx.user.findUnique({ where: { id } }); if (!u) throw new ApiError(404, "not_found");
      const role = b.role ?? u.role, active = b.active ?? u.active;
      if (u.role == "admin" && u.active) await this.keepAdmin(tx, id, role == "admin" && active);
      const data: any = {};
      if (b.name != null) { if (!b.name.trim()) throw new ApiError(400, "nameErr"); data.name = b.name.trim(); }
      if (b.email != null) { const e = b.email.trim(); if (e && !EMAIL_RE.test(e)) throw new ApiError(400, "emailErr"); data.email = e || null; }
      if (role != u.role || active != u.active) { data.role = role; data.active = active; data.sessionGen = { increment: 1 }; } // signs them out
      return { u, role, active, nu: await tx.user.update({ where: { id }, data }) };
    });
    await this.audit.bump("users"); await this.audit.log(me.id, "user_edit", "users", id, `${u.username}: ${role}${active ? "" : ", disabled"}`, clientIp(req));
    return pub(nu);
  }

  @Post("users/:id/reset") @HttpCode(200) @MinRole("admin") @ApiOperation({ summary: "New temporary password (shown once); signs the user out everywhere" }) @ApiOkResponse({ type: TempPasswordOut })
  async reset(@Param("id") id: string, @CurrentUser() me: Me, @Req() req: Request) {
    const u = await this.db.user.findUnique({ where: { id } }); if (!u) throw new ApiError(404, "not_found");
    const temp = tempPassword();
    await this.db.user.update({ where: { id }, data: { passwordHash: await hashPassword(temp), mustChange: true, sessionGen: { increment: 1 } } });
    await this.audit.log(me.id, "user_reset", "users", id, u.username, clientIp(req));
    return { tempPassword: temp };
  }

  @Delete("users/:id") @HttpCode(200) @MinRole("admin") @ApiOperation({ summary: "Delete a user (not yourself, not the last admin)" }) @ApiOkResponse({ type: OkOut })
  async remove(@Param("id") id: string, @CurrentUser() me: Me, @Req() req: Request) {
    if (id == me.id) throw new ApiError(400, "self");
    const u = await this.userLocked(async tx => {
      const u = await tx.user.findUnique({ where: { id } }); if (!u) throw new ApiError(404, "not_found");
      if (u.role == "admin" && u.active) await this.keepAdmin(tx, id, false);
      await tx.user.delete({ where: { id } });
      return u;
    });
    await this.audit.bump("users"); await this.audit.log(me.id, "user_delete", "users", id, u.username, clientIp(req));
    return { ok: true };
  }

  @Get("audit") @MinRole("admin") @ApiOperation({ summary: "Change log, newest first (admin only)" }) @ApiOkResponse({ type: [AuditOut] })
  @ApiQuery({ name: "limit", required: false, description: "1 to 1000, default 200" })
  async log(@Query("limit") limit = "200") {
    const n = Math.min(1000, Math.max(1, parseInt(String(limit), 10) || 200));
    const rows = await this.db.auditLog.findMany({ orderBy: { id: "desc" }, take: n });
    const ids = [...new Set(rows.map(r => r.userId).filter(Boolean))] as string[];
    const names = Object.fromEntries((await this.db.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, username: true } })).map(u => [u.id, u.name + " (" + u.username + ")"]));
    return rows.map(r => ({ at: r.at.getTime(), who: r.userId ? names[r.userId] || r.userId : null, action: r.action, coll: r.coll, docId: r.docId, detail: r.detail, ip: r.ip }));
  }
}
