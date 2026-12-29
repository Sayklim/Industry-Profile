// Applies the SQL files in prisma/migrations that this database has not had yet, in name order, and records them in
// _prisma_migrations exactly as `prisma migrate deploy` does (same table and checksum), so either tool can be used later.
// It needs no Prisma CLI on the server. A database lock keeps two app processes from migrating at the same time.
import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { PrismaService } from "./common/prisma.service.js";

const splitSql = (sql: string) => sql.split(/;\s*(?:\r?\n|$)/).map(s => s.replace(/^\s*--.*$/gm, "").trim()).filter(Boolean);

export async function migrate(db: PrismaService, dir: string, log: (m: string) => void = console.log) {
  if (!fs.existsSync(dir)) throw new Error("Migrations folder not found: " + dir);
  const names = fs.readdirSync(dir).filter(n => fs.existsSync(path.join(dir, n, "migration.sql"))).sort();
  const got = await db.$queryRawUnsafe<{ l: number | bigint | null }[]>("SELECT GET_LOCK('industry_directory_migrate', 60) AS l");
  if (Number(got[0]?.l) !== 1) throw new Error("Another process is migrating the database; try again in a minute.");
  try {
    await db.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS _prisma_migrations (
      id VARCHAR(36) NOT NULL, checksum VARCHAR(64) NOT NULL, finished_at DATETIME(3) NULL, migration_name VARCHAR(255) NOT NULL,
      logs TEXT NULL, rolled_back_at DATETIME(3) NULL, started_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      applied_steps_count INT UNSIGNED NOT NULL DEFAULT 0, PRIMARY KEY (id)) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
    const done = await db.$queryRawUnsafe<{ migration_name: string; checksum: string; finished_at: Date | null; rolled_back_at: Date | null }[]>("SELECT migration_name, checksum, finished_at, rolled_back_at FROM _prisma_migrations");
    let applied = 0;
    for (const n of names) {
      const sql = fs.readFileSync(path.join(dir, n, "migration.sql"), "utf8"), sum = createHash("sha256").update(sql).digest("hex");
      const prev = done.find(d => d.migration_name == n && !d.rolled_back_at);
      if (prev?.finished_at) { if (prev.checksum != sum) log(`Warning: migration ${n} was changed after it was applied (checksum differs)`); continue; }
      if (prev) throw new Error(`Migration ${n} started earlier but did not finish. Check the database, then remove its row from _prisma_migrations.`);
      const id = randomUUID();
      await db.$executeRawUnsafe("INSERT INTO _prisma_migrations (id, checksum, migration_name, started_at, applied_steps_count) VALUES (?, ?, ?, NOW(3), 0)", id, sum, n);
      let steps = 0;
      for (const st of splitSql(sql)) { await db.$executeRawUnsafe(st); steps++; }
      await db.$executeRawUnsafe("UPDATE _prisma_migrations SET finished_at = NOW(3), applied_steps_count = ? WHERE id = ?", steps, id);
      log(`Applied migration ${n} (${steps} statements)`); applied++;
    }
    if (!applied) log("Database is up to date (" + names.length + " migrations)");
    return applied;
  } finally { await db.$queryRawUnsafe("SELECT RELEASE_LOCK('industry_directory_migrate')"); }
}
