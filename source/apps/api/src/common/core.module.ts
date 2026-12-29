import { Global, Module } from "@nestjs/common";
import { AuditService } from "./audit.service.js";
import { KvService } from "./kv.js";
import { PrismaService } from "./prisma.service.js";

@Global()
@Module({ providers: [KvService, PrismaService, AuditService], exports: [KvService, PrismaService, AuditService] })
export class CoreModule {}
