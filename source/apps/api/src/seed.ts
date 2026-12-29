// Puts sample data (exported from the original claude.ai page) into an EMPTY database. Never overwrites.
import fs from "node:fs";
import { cleanProfile } from "@idx/shared";
import type { PrismaService } from "./common/prisma.service.js";

export async function seed(db: PrismaService, file: string) {
  const d = JSON.parse(fs.readFileSync(file, "utf8"));
  if ((await db.profile.count()) > 0) return "The database already has profiles; nothing was added.";
  const bump = (c: string) => db.$executeRaw`INSERT INTO revisions (coll, rev) VALUES (${c}, 1) ON DUPLICATE KEY UPDATE rev = rev + 1`;
  for (const p of d.profiles || []) {
    const c = cleanProfile(p.data), when = new Date(p.data?.updated || Date.now());
    await db.profile.create({ data: { id: String(p.id).slice(0, 64), data: JSON.stringify(c), name: c.name || "", sector: c.sector || "", region: c.region || "", city: c.city || "", createdAt: when, updatedAt: when } });
  }
  for (const s of d.site || []) if (["home", "sector", "region"].includes(s.id) && !(await db.siteDoc.findUnique({ where: { id: s.id } }))) await db.siteDoc.create({ data: { id: s.id, data: JSON.stringify(s.data) } });
  for (const n of d.news || []) await db.news.upsert({ where: { id: n.id }, create: { id: n.id, data: JSON.stringify(n.data) }, update: {} });
  await bump("profiles"); await bump("site"); await bump("news");
  return `Added ${(d.profiles || []).length} profiles, ${(d.site || []).length} content items, ${(d.news || []).length} announcements.`;
}
