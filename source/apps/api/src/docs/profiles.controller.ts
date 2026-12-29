import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Req } from "@nestjs/common";
import { ApiBody, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";
import { cleanList, cleanProfile, makeSel, newId, Profile, vrec } from "@idx/shared";
import type { Request } from "express";
import { AuditService } from "../common/audit.service.js";
import { ApiError } from "../common/errors.js";
import { PrismaService } from "../common/prisma.service.js";
import { clientIp, CurrentUser, Me, MinRole } from "../auth/roles.js";
import { ProfileDto, ProfileOut, ProfileUpdateDto } from "./docs.dto.js";
import { OkOut } from "./responses.dto.js";

const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
export const toOut = (r: { id: string; data: string; rev: number; updatedAt: Date; updatedBy: string | null }) => {
  let d: any = {}; try { d = JSON.parse(r.data); } catch {}
  return { ...d, id: r.id, rev: r.rev, updated: r.updatedAt.getTime(), ...(r.updatedBy ? { updatedBy: r.updatedBy } : {}) } as Profile;
};

@ApiTags("profiles")
@Controller("api/profiles")
export class ProfilesController {
  constructor(private db: PrismaService, private audit: AuditService) {}

  @Get() @MinRole("public") @ApiOperation({ summary: "All company profiles" }) @ApiOkResponse({ type: [ProfileOut] })
  async list() { return (await this.db.profile.findMany({ orderBy: { updatedAt: "desc" } })).map(toOut); }

  @Get(":id") @MinRole("public") @ApiOperation({ summary: "One company profile" }) @ApiOkResponse({ type: ProfileOut })
  async one(@Param("id") id: string) {
    const r = ID_RE.test(id) ? await this.db.profile.findUnique({ where: { id } }) : null;
    if (!r) throw new ApiError(404, "not_found"); return toOut(r);
  }

  /** Cleans and checks a profile with the same rules as the form; list fields must use the current lists. */
  private async check(raw: any, existing?: Profile) {
    const p = cleanProfile(raw), e = vrec(p, "en");
    const site = await this.db.siteDoc.findMany({ where: { id: { in: ["sector", "region"] } } });
    const docs: any = {}; for (const s of site) { try { docs[s.id] = cleanList(JSON.parse(s.data)); } catch {} }
    const sel = makeSel(docs);
    for (const k of ["sector", "region", "size"] as const) {
      const v = p[k]; if (!v || (existing && existing[k] === v)) continue; // an older value the record already had is kept
      if (!sel[k].some(o => o[0] === v && !o[3])) e.push([k, "is not in the list"]);
    }
    if (e.length) throw new ApiError(400, "invalid", { fields: e });
    return p;
  }
  private cols(p: Profile) { return { name: (p.name || "").slice(0, 255), sector: (p.sector || "").slice(0, 190), region: (p.region || "").slice(0, 190), city: (p.city || "").slice(0, 190) }; }

  @Post() @MinRole("editor") @ApiOperation({ summary: "Register a company (editor or admin)" }) @ApiBody({ type: ProfileDto }) @ApiCreatedResponse({ type: ProfileOut })
  async create(@Body() body: any, @CurrentUser() me: Me, @Req() req: Request) {
    const p = await this.check(body), id = newId();
    const r = await this.db.profile.create({ data: { id, data: JSON.stringify({ ...p, updatedBy: me.id }), ...this.cols(p), createdBy: me.id, updatedBy: me.id } });
    await this.audit.bump("profiles"); await this.audit.log(me.id, "create", "profiles", id, p.name ?? null, clientIp(req));
    return toOut(r);
  }

  @Put(":id") @MinRole("editor") @ApiOperation({ summary: "Update a company (editor or admin); send the rev you started from" }) @ApiBody({ type: ProfileUpdateDto }) @ApiOkResponse({ type: ProfileOut })
  async update(@Param("id") id: string, @Body() body: any, @CurrentUser() me: Me, @Req() req: Request) {
    const cur = ID_RE.test(id) ? await this.db.profile.findUnique({ where: { id } }) : null;
    if (!cur) throw new ApiError(404, "not_found");
    // Without the version the caller started from, a save could silently overwrite someone else's changes.
    const base = body?.rev;
    if (!Number.isInteger(base) || base < 1) throw new ApiError(400, "invalid", { fields: [["rev", "is required"]] });
    const p = await this.check(body, toOut(cur));
    if (base !== cur.rev) throw new ApiError(409, "conflict", { current: toOut(cur) });
    // The where on rev makes the check and the write one step, so two saves cannot both win.
    const n = await this.db.profile.updateMany({ where: { id, rev: cur.rev }, data: { data: JSON.stringify({ ...p, updatedBy: me.id }), ...this.cols(p), rev: { increment: 1 }, updatedBy: me.id } });
    if (!n.count) throw new ApiError(409, "conflict");
    await this.audit.bump("profiles"); await this.audit.log(me.id, "update", "profiles", id, p.name ?? null, clientIp(req));
    return toOut(await this.db.profile.findUniqueOrThrow({ where: { id } }));
  }

  @Delete(":id") @HttpCode(200) @MinRole("admin") @ApiOperation({ summary: "Delete a company (admin only)" }) @ApiOkResponse({ type: OkOut })
  async remove(@Param("id") id: string, @CurrentUser() me: Me, @Req() req: Request) {
    const cur = ID_RE.test(id) ? await this.db.profile.findUnique({ where: { id } }) : null;
    if (!cur) throw new ApiError(404, "not_found");
    await this.db.profile.delete({ where: { id } });
    await this.audit.bump("profiles"); await this.audit.log(me.id, "delete", "profiles", id, cur.name, clientIp(req));
    return { ok: true };
  }
}
