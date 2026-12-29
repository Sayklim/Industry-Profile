import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsBoolean, IsEmail, IsIn, IsOptional, IsString, MaxLength } from "class-validator";

export class LoginDto {
  @ApiProperty({ example: "admin" }) @IsString() @MaxLength(64) username!: string;
  @ApiProperty({ format: "password" }) @IsString() @MaxLength(200) password!: string;
}
export class PasswordDto {
  @ApiProperty({ format: "password" }) @IsString() @MaxLength(200) current!: string;
  @ApiProperty({ format: "password", description: "At least 10 characters, not the username" }) @IsString() @MaxLength(200) password!: string;
}
export class SetupDto {
  @ApiProperty({ description: "Key from setup-key.txt in the data folder" }) @IsString() @MaxLength(100) key!: string;
  @ApiProperty({ example: "admin" }) @IsString() @MaxLength(64) username!: string;
  @ApiProperty({ example: "Mikyas" }) @IsString() @MaxLength(120) name!: string;
  @ApiPropertyOptional() @IsOptional() @IsEmail() @MaxLength(190) email?: string;
  @ApiProperty({ format: "password" }) @IsString() @MaxLength(200) password!: string;
}
export class NewUserDto {
  @ApiProperty({ example: "abebe" }) @IsString() @MaxLength(64) username!: string;
  @ApiProperty({ example: "Abebe Kebede" }) @IsString() @MaxLength(120) name!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(190) email?: string;
  @ApiProperty({ enum: ["admin", "editor", "viewer"] }) @IsIn(["admin", "editor", "viewer"]) role!: "admin" | "editor" | "viewer";
  @ApiPropertyOptional({ description: "Leave out to get a temporary password back" }) @IsOptional() @IsString() @MaxLength(200) password?: string;
}
export class EditUserDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(120) name?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(190) email?: string;
  @ApiPropertyOptional({ enum: ["admin", "editor", "viewer"] }) @IsOptional() @IsIn(["admin", "editor", "viewer"]) role?: "admin" | "editor" | "viewer";
  @ApiPropertyOptional() @IsOptional() @IsBoolean() active?: boolean;
}
export class UserOut {
  @ApiProperty() id!: string; @ApiProperty() username!: string; @ApiProperty() name!: string;
  @ApiPropertyOptional({ nullable: true }) email!: string | null;
  @ApiProperty({ enum: ["admin", "editor", "viewer"] }) role!: string; @ApiProperty() mustChange!: boolean;
}
export class SessionOut {
  @ApiPropertyOptional({ type: UserOut, nullable: true }) user!: UserOut | null;
  @ApiProperty({ description: "Send back as the X-CSRF-Token header on POST, PUT, PATCH and DELETE" }) csrf!: string;
  @ApiProperty({ description: "Whether visitors can view without signing in" }) publicRead!: boolean;
  @ApiProperty({ description: "True until the first admin is created" }) setupNeeded!: boolean;
}
