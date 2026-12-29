// MySQL access. Dates are written and read as UTC, whatever time zone the database server uses.
// Compare stored dates with UTC_TIMESTAMP(3), never NOW(3).
import mysql from "mysql2/promise";
import fs from "node:fs";
import path from "node:path";
import { cleanProfile } from "../../source/packages/shared/src/index.ts";
import { config, root } from "./config.js";

function options() {
  if (!config.databaseUrl) throw new Error("DATABASE_URL is not set. Example: mysql://user:password@127.0.0.1:3306/industry_directory");
  const u = new URL(config.databaseUrl);
  if (!/^(mysql|mariadb):$/.test(u.protocol)) throw new Error("DATABASE_URL must start with mysql://");
  const local = ["127.0.0.1", "localhost", "[::1]"].includes(u.hostname) || u.searchParams.has("socket");
  return {
    // MySQL 8 signs in with caching_sha2_password, which needs the server's public key on a connection without TLS.
    // Fetching it is safe on this machine only; for a remote database use ?ssl=true.
    allowPublicKeyRetrieval: local,
    // Node may resolve "localhost" to ::1, where MySQL often is not listening.
    host: u.hostname == "localhost" ? "127.0.0.1" : u.hostname, port: u.port ? Number(u.port) : 3306,
    user: decodeURIComponent(u.username), password: decodeURIComponent(u.password),
    database: decodeURIComponent(u.pathname.slice(1)),
    socketPath: u.searchParams.get("socket") || undefined,
    ssl: u.searchParams.get("ssl") == "true" ? { rejectUnauthorized: u.searchParams.get("sslVerify") != "false" } : undefined,
    charset: "utf8mb4", timezone: "Z", connectionLimit: 8,
  };
}

let pool;
export const db = () => (pool ??= mysql.createPool(options()));
/** All rows of a query. Values are always passed as parameters. */
export const all = async (sql, params = [], conn = db()) => (await conn.query(sql, params))[0];
export const one = async (sql, params, conn) => (await all(sql, params, conn))[0] ?? null;
export const count = async (table, conn) => Number((await one(`SELECT COUNT(*) AS n FROM \`${table}\``, [], conn)).n);
export const close = async () => { if (pool) await pool.end(); pool = undefined; };

export async function transaction(work) {
  const conn = await db().getConnection();
  try { await conn.beginTransaction(); const out = await work(conn); await conn.commit(); return out; }
  catch (e) { await conn.rollback(); throw e; }
  finally { conn.release(); }
}

/** Runs the SQL files in migrations/ that this database has not had yet. A lock stops two processes doing it at once. */
export async function migrate(log = console.log) {
  const dir = path.join(root, "migrations");
  const conn = await db().getConnection();
  try {
    if (Number((await one("SELECT GET_LOCK('industry_directory_migrate', 60) AS l", [], conn)).l) !== 1) throw new Error("Another process is migrating the database; try again in a minute.");
    try {
      await conn.query("CREATE TABLE IF NOT EXISTS schema_migrations (name VARCHAR(190) NOT NULL PRIMARY KEY, applied_at DATETIME(3) NOT NULL)");
      const done = new Set((await all("SELECT name FROM schema_migrations", [], conn)).map(r => r.name));
      for (const file of fs.readdirSync(dir).filter(f => f.endsWith(".sql")).sort()) {
        if (done.has(file)) continue;
        const statements = fs.readFileSync(path.join(dir, file), "utf8").replace(/^\s*--.*$/gm, "").split(/;\s*(?:\r?\n|$)/).map(s => s.trim()).filter(Boolean);
        for (const sql of statements) await conn.query(sql);
        await conn.query("INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)", [file, new Date()]);
        log("Applied " + file);
      }
    } finally { await conn.query("SELECT RELEASE_LOCK('industry_directory_migrate')"); }
  } finally { conn.release(); }
}

/** Sample data for an EMPTY database. Never overwrites. */
export async function seed() {
  if ((await count("profiles")) > 0) return "The database already has profiles; nothing was added.";
  const d = JSON.parse(fs.readFileSync(path.join(root, "seed", "current-data.json"), "utf8"));
  await transaction(async conn => {
    for (const p of d.profiles || []) {
      const c = cleanProfile(p.data), when = new Date(p.data?.updated || Date.now());
      await conn.query("INSERT INTO profiles (id, data, name, sector, region, city, created_at, updated_at) VALUES (?)",
        [[String(p.id).slice(0, 64), JSON.stringify(c), c.name || "", c.sector || "", c.region || "", c.city || "", when, when]]);
    }
    const now = new Date();
    for (const s of d.site || []) if (["home", "sector", "region"].includes(s.id))
      await conn.query("INSERT IGNORE INTO site (id, data, created_at, updated_at) VALUES (?)", [[s.id, JSON.stringify(s.data), now, now]]);
    for (const n of d.news || [])
      await conn.query("INSERT IGNORE INTO news (id, data, created_at, updated_at) VALUES (?)", [[n.id, JSON.stringify(n.data), now, now]]);
    for (const c of ["profiles", "site", "news"]) await conn.query("INSERT INTO revisions (coll, rev) VALUES (?, 1) ON DUPLICATE KEY UPDATE rev = rev + 1", [c]);
  });
  return `Added ${(d.profiles || []).length} profiles, ${(d.site || []).length} content items, ${(d.news || []).length} announcements.`;
}
