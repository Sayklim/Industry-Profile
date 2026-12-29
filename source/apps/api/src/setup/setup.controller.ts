// First run: while there are no users, a one-time key is written to DATA_DIR/setup-key.txt and the first admin
// can be created with it (there is no default password). The key file is deleted once an admin exists.
import { Body, Controller, Get, HttpCode, Logger, OnApplicationBootstrap, Post, Req } from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";
import { OkOut, SetupStateOut } from "../docs/responses.dto.js";
import { Throttle } from "@nestjs/throttler";
import fs from "node:fs";
import path from "node:path";
import type { Request } from "express";
import { newId } from "@idx/shared";
import { AuditService } from "../common/audit.service.js";
import { ApiError } from "../common/errors.js";
import { PrismaService } from "../common/prisma.service.js";
import { SetupDto } from "../auth/dto.js";
import { hashPassword, normUser, passwordProblem, USERNAME_RE } from "../auth/passwords.js";
import { clientIp, MinRole } from "../auth/roles.js";
import { sameText, token } from "../auth/session.service.js";
import { config } from "../config.js";

const keyFile = () => path.join(config.dataDir, "setup-key.txt");

@ApiTags("setup")
@Controller("api/setup")
export class SetupController implements OnApplicationBootstrap {
  private log = new Logger("Setup");
  constructor(private db: PrismaService, private audit: AuditService) {}

  async onApplicationBootstrap() {
    fs.mkdirSync(config.dataDir, { recursive: true });
    if ((await this.db.user.count()) > 0) { fs.rmSync(keyFile(), { force: true }); return; }
    if (!fs.existsSync(keyFile())) fs.writeFileSync(keyFile(), token(18) + "\n", { mode: 0o600 });
    this.log.warn(`No users yet. Open /setup/ in the browser and use the key in ${keyFile()}`);
  }

  @Get() @MinRole("none") @ApiOperation({ summary: "Whether first setup is still open" }) @ApiOkResponse({ type: SetupStateOut })
  async state() { return { needed: (await this.db.user.count()) == 0 }; }

  @Post() @HttpCode(200) @MinRole("none") @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: "Create the first admin with the setup key" }) @ApiOkResponse({ type: OkOut })
  async create(@Body() b: SetupDto, @Req() req: Request) {
    if ((await this.db.user.count()) > 0) throw new ApiError(409, "setup_done");
    let want = ""; try { want = fs.readFileSync(keyFile(), "utf8").trim(); } catch {}
    if (!want || !sameText(b.key.trim(), want)) { await this.audit.log(null, "setup_bad_key", "users", null, null, clientIp(req)); throw new ApiError(403, "bad_key"); }
    const username = normUser(b.username), name = b.name.trim();
    if (!USERNAME_RE.test(username)) throw new ApiError(400, "usernameErr");
    if (!name) throw new ApiError(400, "nameErr");
    const p = passwordProblem(b.password, username); if (p) throw new ApiError(400, p);
    const id = newId("u");
    const passwordHash = await hashPassword(b.password); // slow on purpose, so done before the lock is taken
    await this.db.$transaction(async tx => {
      // There is no user row to lock yet, so concurrent setups queue on one fixed row, held until commit.
      await tx.$executeRaw`INSERT INTO kv_store (k, v, exp) VALUES ('setup-lock', '', UTC_TIMESTAMP(3)) ON DUPLICATE KEY UPDATE v = ''`;
      if ((await tx.user.count()) > 0) throw new ApiError(409, "setup_done");
      await tx.user.create({ data: { id, username, name, email: b.email?.trim() || null, role: "admin", passwordHash } });
    });
    fs.rmSync(keyFile(), { force: true });
    await this.audit.log(id, "setup_admin", "users", id, username, clientIp(req));
    return { ok: true };
  }
}
