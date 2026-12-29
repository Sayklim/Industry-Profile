import { Body, Controller, Delete, Get, HttpCode, Param, Put, Req } from "@nestjs/common";
import { ApiBody, ApiExtraModels, ApiOkResponse, ApiOperation, ApiTags, getSchemaPath } from "@nestjs/swagger";
import { BilingualText, OkOut, SiteListBody, SiteOut } from "./responses.dto.js";
import { cleanList, HOMEK, LONGK, str } from "@idx/shared";
import type { Request } from "express";
import { AuditService } from "../common/audit.service.js";
import { ApiError } from "../common/errors.js";
import { PrismaService } from "../common/prisma.service.js";
import { clientIp, CurrentUser, Me, MinRole } from "../auth/roles.js";

const IDS = ["home", "sector", "region"];

@ApiTags("content")
@Controller("api/site")
export class SiteController {
  constructor(private db: PrismaService, private audit: AuditService) {}

  @Get() @MinRole("public") @ApiOperation({ summary: "Site content: home text and the sector and region lists (missing = defaults)" }) @ApiOkResponse({ type: SiteOut })
  async all() {
    const out: Record<string, any> = { home: null, sector: null, region: null, updated: {} };
    for (const r of await this.db.siteDoc.findMany()) {
      if (!IDS.includes(r.id)) continue;
      try { out[r.id] = JSON.parse(r.data); out.updated[r.id] = r.updatedAt.getTime(); } catch {}
    }
    return out;
  }

  @Put(":id") @MinRole("admin") @ApiOperation({ summary: "Save home text (id home) or a list (id sector or region); admin only" })
  @ApiExtraModels(SiteListBody, BilingualText)
  @ApiBody({ schema: {
    description: "sector, region: a list of items. home: an object of texts by name.",
    oneOf: [{ $ref: getSchemaPath(SiteListBody) }, { type: "object", additionalProperties: { $ref: getSchemaPath(BilingualText) } }],
    example: { items: [{ key: "ምግብና መጠጥ", am: "ምግብና መጠጥ", en: "Food and beverage", hidden: false }] },
  } })
  @ApiOkResponse({ description: "The stored value, with its time of change in `updated`", schema: { type: "object" } })
  async save(@Param("id") id: string, @Body() body: any, @CurrentUser() me: Me, @Req() req: Request) {
    if (!IDS.includes(id)) throw new ApiError(404, "not_found");
    let data: any;
    if (id == "home") {
      data = {};
      for (const k of HOMEK) { const v = body?.[k] || {}, max = LONGK.includes(k) ? 2000 : 200; data[k] = { am: str(v.am, max).trim(), en: str(v.en, max).trim() }; }
    } else {
      const items = cleanList({ items: Array.isArray(body?.items) ? body.items.slice(0, 300) : [] });
      if (!items) throw new ApiError(400, "invalid", { fields: [["items", "empty"]] });
      for (const x of items) { x.am = x.am.slice(0, 120); x.en = x.en.slice(0, 120); x.key = x.key.slice(0, 190); }
      const ams = items.map(x => x.am); if (new Set(ams).size != ams.length) throw new ApiError(400, "invalid", { fields: [["items", "duplicate name"]] });
      // An item that records use cannot be removed (it can be hidden), so no record loses its label.
      const used = (await this.db.profile.findMany({ select: { [id]: true } as any, distinct: [id as any] })).map((r: any) => r[id]).filter(Boolean);
      const cur = await this.db.siteDoc.findUnique({ where: { id } });
      const known = new Set<string>(cur ? (cleanList(JSON.parse(cur.data)) || []).map(x => x.key) : []);
      const missing = used.filter((k: string) => known.has(k) && !items.some(x => x.key === k));
      if (missing.length) throw new ApiError(400, "in_use", { keys: missing });
      data = { items };
    }
    data.updated = Date.now();
    await this.db.siteDoc.upsert({ where: { id }, create: { id, data: JSON.stringify(data), updatedBy: me.id }, update: { data: JSON.stringify(data), updatedBy: me.id } });
    await this.audit.bump("site"); await this.audit.log(me.id, "update", "site", id, null, clientIp(req));
    return data;
  }

  @Delete(":id") @HttpCode(200) @MinRole("admin") @ApiOperation({ summary: "Restore the defaults (admin only)" }) @ApiOkResponse({ type: OkOut })
  async restore(@Param("id") id: string, @CurrentUser() me: Me, @Req() req: Request) {
    if (!IDS.includes(id)) throw new ApiError(404, "not_found");
    await this.db.siteDoc.deleteMany({ where: { id } });
    await this.audit.bump("site"); await this.audit.log(me.id, "restore", "site", id, null, clientIp(req));
    return { ok: true };
  }
}
