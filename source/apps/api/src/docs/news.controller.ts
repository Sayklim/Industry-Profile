import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Req } from "@nestjs/common";
import { ApiBody, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";
import { newId, safeUrl, str } from "@idx/shared";
import type { Request } from "express";
import { AuditService } from "../common/audit.service.js";
import { ApiError } from "../common/errors.js";
import { PrismaService } from "../common/prisma.service.js";
import { clientIp, CurrentUser, Me, MinRole, rank } from "../auth/roles.js";
import { NewsDto } from "./docs.dto.js";
import { NewsOut, OkOut } from "./responses.dto.js";

const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
function clean(b: any) {
  const d = { titleAm: str(b?.titleAm, 300).trim(), titleEn: str(b?.titleEn, 300).trim(), bodyAm: str(b?.bodyAm, 3000).trim(), bodyEn: str(b?.bodyEn, 3000).trim(),
    link: str(b?.link, 500).trim(), published: b?.published !== false, date: Number.isFinite(+b?.date) && +b.date > 0 ? Math.floor(+b.date) : Date.now(), updated: Date.now() };
  if (!d.titleAm && !d.titleEn) throw new ApiError(400, "invalid", { fields: [["title", "eTitle"]] });
  if (d.link && !safeUrl(d.link)) throw new ApiError(400, "invalid", { fields: [["link", "eLink"]] });
  return d;
}

@ApiTags("content")
@Controller("api/news")
export class NewsController {
  constructor(private db: PrismaService, private audit: AuditService) {}

  @Get() @MinRole("public") @ApiOperation({ summary: "Announcements (drafts only for admins)" }) @ApiOkResponse({ type: [NewsOut] })
  async list(@CurrentUser() me?: Me) {
    const all = (await this.db.news.findMany()).map(r => { try { return { ...JSON.parse(r.data), id: r.id }; } catch { return null; } }).filter(Boolean);
    return rank(me?.role) >= 3 ? all : all.filter((n: any) => n.published);
  }
  private async write(id: string, body: any, me: Me, req: Request, action: string) {
    const d = clean(body);
    await this.db.news.upsert({ where: { id }, create: { id, data: JSON.stringify(d), updatedBy: me.id }, update: { data: JSON.stringify(d), updatedBy: me.id } });
    await this.audit.bump("news"); await this.audit.log(me.id, action, "news", id, d.titleAm || d.titleEn, clientIp(req));
    return { ...d, id };
  }
  @Post() @MinRole("admin") @ApiOperation({ summary: "New announcement (admin only)" }) @ApiBody({ type: NewsDto }) @ApiCreatedResponse({ type: NewsOut })
  create(@Body() b: any, @CurrentUser() me: Me, @Req() req: Request) { return this.write(newId("n"), b, me, req, "create"); }

  @Put(":id") @MinRole("admin") @ApiOperation({ summary: "Change an announcement (admin only)" }) @ApiBody({ type: NewsDto }) @ApiOkResponse({ type: NewsOut })
  async update(@Param("id") id: string, @Body() b: any, @CurrentUser() me: Me, @Req() req: Request) {
    if (!ID_RE.test(id) || !(await this.db.news.findUnique({ where: { id } }))) throw new ApiError(404, "not_found");
    return this.write(id, b, me, req, "update");
  }
  @Delete(":id") @HttpCode(200) @MinRole("admin") @ApiOperation({ summary: "Delete an announcement (admin only)" }) @ApiOkResponse({ type: OkOut })
  async remove(@Param("id") id: string, @CurrentUser() me: Me, @Req() req: Request) {
    const n = ID_RE.test(id) ? await this.db.news.deleteMany({ where: { id } }) : { count: 0 };
    if (!n.count) throw new ApiError(404, "not_found");
    await this.audit.bump("news"); await this.audit.log(me.id, "delete", "news", id, null, clientIp(req));
    return { ok: true };
  }
}
