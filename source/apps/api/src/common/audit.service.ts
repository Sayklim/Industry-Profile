import { Injectable } from "@nestjs/common";
import { PrismaService } from "./prisma.service.js";

export type Coll = "profiles" | "site" | "news" | "users";

@Injectable()
export class AuditService {
  constructor(private db: PrismaService) {}
  async log(userId: string | null | undefined, action: string, coll: string | null, docId: string | null, detail: string | null, ip: string | null) {
    await this.db.auditLog.create({ data: { userId: userId ?? null, action, coll, docId: docId?.slice(0, 64) ?? null, detail: detail?.slice(0, 255) ?? null, ip: ip?.slice(0, 45) ?? null } });
  }
  /** Raises a collection's change counter so open pages reload it. */
  async bump(coll: Coll) {
    await this.db.$executeRaw`INSERT INTO revisions (coll, rev) VALUES (${coll}, 1) ON DUPLICATE KEY UPDATE rev = rev + 1`;
  }
  async revs() {
    const rows = await this.db.revision.findMany();
    const out: Record<string, number> = { profiles: 0, site: 0, news: 0, users: 0 };
    for (const r of rows) out[r.coll] = r.rev;
    return out;
  }
}
