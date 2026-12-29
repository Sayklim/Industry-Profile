// Response shapes for the OpenAPI document only. Nothing is validated against these classes.
// Rules: docs/implementation/API_CONVENTIONS.md.
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { UserOut } from "../auth/dto.js";
import { NewsDto } from "./docs.dto.js";

export class ErrorOut {
  @ApiProperty({ example: "invalid", description: "Machine-readable code; decide by this" }) error!: string;
  @ApiPropertyOptional({ type: "array", items: { type: "array", items: { type: "string" } }, description: "invalid: [field, reason] pairs" }) fields?: string[][];
  @ApiPropertyOptional({ type: [String], description: "invalid: problems with the shape of the request" }) details?: string[];
  @ApiPropertyOptional({ type: [String], description: "in_use: list keys that records still use" }) keys?: string[];
  @ApiPropertyOptional({ type: Object, description: "conflict: the stored record" }) current?: object;
  @ApiPropertyOptional({ description: "locked: how long to wait" }) minutes?: number;
}
export class OkOut { @ApiProperty({ example: true }) ok!: boolean; }
export class LogoutOut extends OkOut { @ApiProperty({ description: "CSRF token for the signed-out visitor" }) csrf!: string; }

export class AdminUserOut extends UserOut {
  @ApiProperty() active!: boolean;
  @ApiProperty({ type: Number, nullable: true, description: "ms since 1970" }) lastLoginAt!: number | null;
  @ApiProperty({ description: "ms since 1970" }) createdAt!: number;
}
export class TempPasswordOut { @ApiProperty({ description: "Shown only once" }) tempPassword!: string; }
export class NewUserOut {
  @ApiProperty({ type: AdminUserOut }) user!: AdminUserOut;
  @ApiProperty({ type: String, nullable: true, description: "null when a password was given" }) tempPassword!: string | null;
}
export class AuditOut {
  @ApiProperty({ description: "ms since 1970" }) at!: number;
  @ApiProperty({ type: String, nullable: true }) who!: string | null;
  @ApiProperty() action!: string;
  @ApiProperty({ type: String, nullable: true }) coll!: string | null;
  @ApiProperty({ type: String, nullable: true }) docId!: string | null;
  @ApiProperty({ type: String, nullable: true }) detail!: string | null;
  @ApiProperty({ type: String, nullable: true }) ip!: string | null;
}

export class NewsOut extends NewsDto {
  @ApiProperty() id!: string; @ApiProperty() declare published: boolean;
  @ApiProperty({ description: "ms since 1970" }) declare date: number; @ApiProperty({ description: "ms since 1970" }) updated!: number;
}

export class BilingualText { @ApiProperty() am!: string; @ApiProperty() en!: string; }
export class SiteItem extends BilingualText { @ApiProperty() key!: string; @ApiPropertyOptional() hidden?: boolean; }
export class SiteListBody { @ApiProperty({ type: [SiteItem] }) items!: SiteItem[]; }
export class SiteOut {
  @ApiProperty({ type: Object, nullable: true }) home!: object | null;
  @ApiProperty({ type: SiteListBody, nullable: true }) sector!: SiteListBody | null;
  @ApiProperty({ type: SiteListBody, nullable: true }) region!: SiteListBody | null;
  @ApiProperty({ type: "object", additionalProperties: { type: "number" }, description: "Last change per id, ms since 1970" }) updated!: Record<string, number>;
}

export class UploadOut { @ApiProperty() id!: string; @ApiProperty() mime!: string; @ApiProperty({ description: "Bytes of the stored file" }) size!: number; }
export class SetupStateOut { @ApiProperty() needed!: boolean; }
export class HealthOut {
  @ApiProperty() ok!: boolean; @ApiProperty() db!: boolean; @ApiProperty() store!: string; @ApiProperty() storeOk!: boolean;
}
