// Backup and restore rehearsal: node tests/run.mjs restore
// Runs only through run.mjs (disposable database and server). Set MARIADB_BIN to the folder holding
// mariadb-dump and mariadb if they are not on PATH.
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mariadb from "mariadb";
import sharp from "sharp";

const base = process.argv[2], data = process.argv[3], url = new URL(process.env.TEST_DATABASE_URL);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = url.pathname.slice(1), target = source.replace(/_test$/, "_restore_test");
const port = Number(process.env.TEST_PORT || 3100) + 1, restored = `http://127.0.0.1:${port}`;
const conn = { host: url.hostname, port: Number(url.port || 3306), user: decodeURIComponent(url.username), password: decodeURIComponent(url.password), allowPublicKeyRetrieval: true };
const cli = ["--protocol=tcp", `--host=${conn.host}`, `--port=${conn.port}`, `--user=${conn.user}`, "--default-character-set=utf8mb4"];
const tool = name => (process.env.MARIADB_BIN ? path.join(process.env.MARIADB_BIN, name) : name);
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL:", m); } };

// The password goes through the environment so that it does not appear in the process list.
const exec = (name, args, stdio) => new Promise((resolve, reject) => {
  const p = spawn(tool(name), args, { stdio, env: { ...process.env, MYSQL_PWD: conn.password } });
  p.on("error", reject); p.on("exit", code => (code ? reject(new Error(name + " exited with " + code)) : resolve()));
});

const jar = {}; let csrf = "";
async function req(origin, method, p, body) {
  const headers = { Cookie: Object.entries(jar).map(([k, v]) => k + "=" + v).join("; "), "X-CSRF-Token": csrf };
  if (body && !(body instanceof FormData)) { headers["Content-Type"] = "application/json"; body = JSON.stringify(body); }
  const r = await fetch(origin + "/api/" + p, { method, headers, body });
  for (const c of r.headers.getSetCookie()) { const [kv] = c.split(";"), i = kv.indexOf("="); jar[kv.slice(0, i)] = kv.slice(i + 1); }
  const bytes = Buffer.from(await r.arrayBuffer());
  let json = null; try { json = JSON.parse(bytes); } catch {}
  if (json?.csrf) csrf = json.csrf;
  return { status: r.status, json, bytes };
}

async function snapshot(database) {
  const c = await mariadb.createConnection({ ...conn, database });
  try {
    const out = {};
    for (const t of ["users", "profiles", "site", "news", "revisions", "uploads", "audit_log", "_prisma_migrations"]) {
      const [exists] = await c.query("SELECT COUNT(*) n FROM information_schema.tables WHERE table_schema = ? AND table_name = ?", [database, t]);
      if (!Number(exists.n)) continue;
      const [count] = await c.query(`SELECT COUNT(*) n FROM \`${t}\``), [sum] = await c.query(`CHECKSUM TABLE \`${t}\``);
      out[t] = `${count.n}:${sum.Checksum}`;
    }
    return out;
  } finally { await c.end(); }
}
const files = dir => fs.readdirSync(dir, { recursive: true }).map(String).filter(f => f !== "server.log" && fs.statSync(path.join(dir, f)).isFile())
  .sort().map(f => f + ":" + createHash("sha256").update(fs.readFileSync(path.join(dir, f))).digest("hex"));

const work = fs.mkdtempSync(path.join(os.tmpdir(), "idx-restore-"));
let server;
try {
  // Make data worth restoring: an admin, an uploaded image and a profile that uses it.
  await req(base, "GET", "session");
  const key = fs.readFileSync(path.join(data, "setup-key.txt"), "utf8").trim(), password = "correct horse battery";
  ok((await req(base, "POST", "setup", { key, username: "admin", name: "Admin", password })).status == 200, "setup");
  ok((await req(base, "POST", "auth/login", { username: "admin", password })).status == 200, "sign in");
  const png = await sharp({ create: { width: 1, height: 1, channels: 3, background: "#2a6" } }).png().toBuffer();
  const form = new FormData(); form.append("file", new Blob([png], { type: "image/png" }), "logo.png");
  const upload = (await req(base, "POST", "uploads", form)).json;
  ok(upload?.id, "upload");
  const profile = (await req(base, "POST", "profiles", { name: "Restore Drill ኩባንያ", sector: "ምግብና መጠጥ", region: "ኦሮሚያ ክልል", signer: "Sara", signerRole: "HR", consent: true, logo: upload?.id })).json;
  ok(profile?.id, "create profile");
  const image = (await req(base, "GET", "uploads/" + upload.id)).bytes;

  // Back up: database dump first, then the data folder.
  const before = await snapshot(source), dump = path.join(work, "database.sql");
  await exec("mariadb-dump", [...cli, "--single-transaction", `--result-file=${dump}`, source], "inherit");
  const backup = path.join(work, "data-backup"), dataCopy = path.join(work, "data-restored");
  fs.cpSync(data, backup, { recursive: true, filter: f => path.basename(f) !== "server.log" });
  const originalFiles = files(data);

  // Restore into an empty database and folder.
  const c = await mariadb.createConnection(conn);
  try { await c.query(`DROP DATABASE IF EXISTS \`${target}\``); await c.query(`CREATE DATABASE \`${target}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`); } finally { await c.end(); }
  const sql = fs.openSync(dump, "r");
  try { await exec("mariadb", [...cli, target], [sql, "inherit", "inherit"]); } finally { fs.closeSync(sql); }
  fs.cpSync(backup, dataCopy, { recursive: true });
  const after = await snapshot(target);
  ok(JSON.stringify(before) == JSON.stringify(after), "table counts and checksums match: " + JSON.stringify({ before, after }));
  ok(JSON.stringify(originalFiles) == JSON.stringify(files(dataCopy)), "data folder files match");

  // Start the application on the restored copy and use it.
  const restoredUrl = new URL(url); restoredUrl.pathname = "/" + target;
  server = spawn(process.execPath, ["dist/main.js"], { cwd: path.join(root, "apps/api"), stdio: "ignore",
    env: { ...process.env, DATABASE_URL: restoredUrl.href, DATA_DIR: dataCopy, WEB_DIR: path.join(root, "apps/web/out"), HOST: "127.0.0.1", PORT: String(port), SEED_ON_FIRST_START: "false", AUTO_MIGRATE: "true" } });
  let up = false;
  for (let i = 0; i < 120 && !up && server.exitCode === null; i++) {
    up = await fetch(restored + "/api/health").then(r => r.ok, () => false);
    if (!up) await new Promise(r => setTimeout(r, 500));
  }
  ok(up, "server starts on the restored copy");
  for (const k of Object.keys(jar)) delete jar[k];
  await req(restored, "GET", "session");
  ok((await req(restored, "POST", "auth/login", { username: "admin", password })).status == 200, "admin signs in after restore");
  ok((await req(restored, "GET", "profiles/" + profile.id)).json?.name == profile.name, "profile is readable");
  ok((await req(restored, "GET", "uploads/" + upload.id)).bytes.equals(image), "uploaded image is served unchanged");
  console.log("Tables (rows:checksum): " + JSON.stringify(after));
} finally {
  if (server && server.exitCode === null) { const exited = new Promise(r => server.on("exit", r)); server.kill(); await exited; }
  const c = await mariadb.createConnection(conn);
  try { await c.query(`DROP DATABASE IF EXISTS \`${target}\``); } finally { await c.end(); }
  fs.rmSync(work, { recursive: true, force: true });
}
console.log(`Restore checks: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
