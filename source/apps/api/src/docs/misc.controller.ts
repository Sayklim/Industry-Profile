import { Controller, Get, Query, Res } from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiQuery, ApiResponse, ApiTags } from "@nestjs/swagger";
import { HealthOut } from "./responses.dto.js";
import type { Response } from "express";
import { AuditService } from "../common/audit.service.js";
import { KvService } from "../common/kv.js";
import { PrismaService } from "../common/prisma.service.js";
import { MinRole } from "../auth/roles.js";

@ApiTags("misc")
@Controller("api")
export class MiscController {
  constructor(private db: PrismaService, private audit: AuditService, private kvs: KvService) {}

  @Get("rev") @MinRole("public") @ApiOperation({ summary: "Change counters per collection; pages reload a collection when its number changes" })
  @ApiOkResponse({ schema: { type: "object", additionalProperties: { type: "number" } } })
  async rev(@Res({ passthrough: true }) res: Response) { res.setHeader("Cache-Control", "no-store"); return this.audit.revs(); }

  @Get("names") @MinRole("viewer") @ApiOperation({ summary: "Names for user ids (who last saved a record); signed-in users only" })
  @ApiQuery({ name: "ids", description: "Comma-separated user ids" })
  @ApiOkResponse({ description: "Name by user id", schema: { type: "object", additionalProperties: { type: "string" } } })
  async names(@Query("ids") ids = "") {
    const list = String(ids).split(",").map(s => s.trim()).filter(s => /^[\w-]{1,32}$/.test(s)).slice(0, 200);
    const us = list.length ? await this.db.user.findMany({ where: { id: { in: list } }, select: { id: true, name: true } }) : [];
    return Object.fromEntries(us.map(u => [u.id, u.name]));
  }

  @Get("health") @MinRole("none") @ApiOperation({ summary: "Health check for monitoring" }) @ApiOkResponse({ type: HealthOut })
  @ApiResponse({ status: 503, description: "Database or store is down", type: HealthOut })
  async health(@Res({ passthrough: true }) res: Response) {
    let db = false; try { await this.db.$queryRaw`SELECT 1`; db = true; } catch {}
    const kv = await this.kvs.kv.ping();
    if (!db || !kv) res.status(503);
    return { ok: db && kv, db, store: this.kvs.kv.kind, storeOk: kv };
  }
}
