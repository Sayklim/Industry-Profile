import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class ProductDto { @ApiProperty() name!: string; @ApiPropertyOptional() description?: string; @ApiPropertyOptional({ description: "Upload id" }) image?: string; }
export class CapacityDto {
  @ApiProperty() product!: string; @ApiPropertyOptional({ example: "ton" }) unit?: string;
  @ApiPropertyOptional({ example: "1200", description: "Installed capacity per year" }) installed?: string;
  @ApiPropertyOptional({ example: "900", description: "Actual output per year" }) actual?: string;
}
/** A company profile. Fields marked required are checked by the server too; years are Ethiopian calendar (E.C.). */
export class ProfileDto {
  @ApiProperty({ example: "Hanku Food Complex" }) name!: string;
  @ApiProperty({ description: "Key from the sector list (GET /api/site)" }) sector!: string;
  @ApiPropertyOptional({ enum: ["አነስተኛ", "መካከለኛ", "ከፍተኛ"] }) size?: string;
  @ApiProperty({ description: "Key from the region list" }) region!: string;
  @ApiPropertyOptional() city?: string; @ApiPropertyOptional({ description: "Upload id" }) logo?: string;
  @ApiPropertyOptional() overview?: string; @ApiPropertyOptional() vision?: string; @ApiPropertyOptional() mission?: string; @ApiPropertyOptional() values?: string;
  @ApiPropertyOptional({ example: "2005", description: "E.C. year" }) founded?: string; @ApiPropertyOptional({ description: "E.C. year" }) started?: string;
  @ApiPropertyOptional() ownership?: string; @ApiPropertyOptional() legal?: string;
  @ApiPropertyOptional({ type: [ProductDto] }) products?: ProductDto[]; @ApiPropertyOptional({ type: [CapacityDto] }) capacity?: CapacityDto[];
  @ApiPropertyOptional({ description: "Fiscal year of the data (E.C.)" }) dataYear?: string;
  @ApiPropertyOptional() employees?: string; @ApiPropertyOptional() female?: string; @ApiPropertyOptional({ description: "0-100" }) local?: string;
  @ApiPropertyOptional() materials?: string; @ApiPropertyOptional() technology?: string;
  @ApiPropertyOptional() domestic?: string; @ApiPropertyOptional() export?: string; @ApiPropertyOptional() certs?: string;
  @ApiPropertyOptional() csr?: string; @ApiPropertyOptional() awards?: string; @ApiPropertyOptional() partner?: string;
  @ApiPropertyOptional() address?: string; @ApiPropertyOptional({ example: "+251 911 234 567" }) phone?: string; @ApiPropertyOptional() email?: string;
  @ApiPropertyOptional() website?: string; @ApiPropertyOptional() hours?: string; @ApiPropertyOptional() contactPerson?: string;
  @ApiProperty() signer!: string; @ApiProperty() signerRole!: string; @ApiProperty({ description: "Must be true" }) consent!: boolean;
  @ApiPropertyOptional({ description: "On update: the version you started from; a newer stored version gives 409 conflict" }) rev?: number;
}
export class ProfileUpdateDto extends ProfileDto {
  @ApiProperty({ minimum: 1, description: "The version you started from; a newer stored version gives 409 conflict" }) declare rev: number;
}
export class ProfileOut extends ProfileDto {
  @ApiProperty() id!: string; @ApiProperty({ description: "Last saved, ms since 1970" }) updated!: number;
  @ApiPropertyOptional() updatedBy?: string; @ApiProperty() declare rev: number;
}
export class NewsDto {
  @ApiPropertyOptional() titleAm?: string; @ApiPropertyOptional() titleEn?: string; @ApiPropertyOptional() bodyAm?: string; @ApiPropertyOptional() bodyEn?: string;
  @ApiPropertyOptional({ description: "https:// only" }) link?: string; @ApiPropertyOptional({ default: true }) published?: boolean; @ApiPropertyOptional({ description: "ms since 1970; default: now" }) date?: number;
}
