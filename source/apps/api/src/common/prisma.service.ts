import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../generated/prisma/client.js";
import { dbParts } from "../config.js";

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor() {
    const d = dbParts();
    super({ adapter: new PrismaMariaDb({ ...d, connectionLimit: 8, charset: "utf8mb4" } as any) });
  }
  async onModuleDestroy() { await this.$disconnect(); }
}
