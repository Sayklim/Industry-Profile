// Images (logos and product pictures). The server checks the file's first bytes and decodes it, so only real PNG,
// JPEG or WebP images are kept; they are re-encoded, stored under DATA_DIR/uploads with a random name and served
// back with a fixed type.
import { Controller, Get, Param, Post, Req, Res, UploadedFile, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBody, ApiConsumes, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiProduces, ApiTags } from "@nestjs/swagger";
import { UploadOut } from "../docs/responses.dto.js";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { Request, Response } from "express";
import { memoryStorage } from "multer";
import { AuditService } from "../common/audit.service.js";
import { ApiError } from "../common/errors.js";
import { PrismaService } from "../common/prisma.service.js";
import { clientIp, CurrentUser, Me, MinRole } from "../auth/roles.js";
import { config } from "../config.js";
import { normalizeImage } from "./image.js";

const dir = () => path.join(config.dataDir, "uploads");
function sniff(b: Buffer): string | null {
  if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (b.length > 3 && b[0] == 0xff && b[1] == 0xd8 && b[2] == 0xff) return "image/jpeg";
  if (b.length > 12 && b.subarray(0, 4).toString("latin1") == "RIFF" && b.subarray(8, 12).toString("latin1") == "WEBP") return "image/webp";
  return null;
}

@ApiTags("uploads")
@Controller("api/uploads")
export class UploadsController {
  constructor(private db: PrismaService, private audit: AuditService) { fs.mkdirSync(dir(), { recursive: true }); }

  @Post() @MinRole("editor") @ApiOperation({ summary: "Upload an image (PNG, JPEG or WebP, at most UPLOAD_MAX_MB)" }) @ApiCreatedResponse({ type: UploadOut })
  @ApiConsumes("multipart/form-data") @ApiBody({ schema: { type: "object", properties: { file: { type: "string", format: "binary" } } } })
  @UseInterceptors(FileInterceptor("file", { storage: memoryStorage(), limits: { fileSize: config.uploadMaxMb * 1024 * 1024, files: 1 } }))
  async upload(@UploadedFile() f: Express.Multer.File | undefined, @CurrentUser() me: Me, @Req() req: Request) {
    if (!f) throw new ApiError(400, "invalid", { fields: [["file", "missing"]] });
    const mime = sniff(f.buffer); if (!mime) throw new ApiError(415, "bad_image");
    const data = await normalizeImage(f.buffer, mime);
    const id = randomBytes(16).toString("base64url");
    await fs.promises.writeFile(path.join(dir(), id), data, { mode: 0o640 });
    await this.db.upload.create({ data: { id, mime, size: data.length, createdBy: me.id } });
    await this.audit.log(me.id, "upload", "uploads", id, mime + " " + data.length, clientIp(req));
    return { id, mime, size: data.length };
  }

  @Get(":id") @MinRole("public") @ApiOperation({ summary: "An uploaded image" })
  @ApiProduces("image/png", "image/jpeg", "image/webp") @ApiOkResponse({ schema: { type: "string", format: "binary" } })
  async get(@Param("id") id: string, @Res() res: Response) {
    const u = /^[A-Za-z0-9_-]{8,40}$/.test(id) ? await this.db.upload.findUnique({ where: { id } }) : null;
    const file = u && path.join(dir(), u.id);
    if (!u || !file || !fs.existsSync(file)) throw new ApiError(404, "not_found");
    res.setHeader("Content-Type", u.mime);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    fs.createReadStream(file).pipe(res);
  }
}
