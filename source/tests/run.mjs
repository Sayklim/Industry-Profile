// Runs the server-backed suites against a disposable database: node tests/run.mjs [api|ui|all|bench|restore|config]
// or, for a built package: node tests/run.mjs package <folder>
// TEST_DATABASE_URL must point to a local database whose name ends in "_test"; it is dropped and recreated.
// Build first (npm run build). REDIS_URL is optional.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mariadb from "mariadb";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const which = process.argv[2] || "all";
const url = new URL(process.env.TEST_DATABASE_URL || "");
const database = url.pathname.slice(1);
if (!["127.0.0.1", "localhost"].includes(url.hostname) || !/^\w+_test$/.test(database)) {
  console.error("Refusing to run: TEST_DATABASE_URL must be a local database whose name ends in _test");
  process.exit(2);
}
const port = Number(process.env.TEST_PORT || 3100), base = `http://127.0.0.1:${port}`;

async function resetDatabase() {
  const c = await mariadb.createConnection({ host: url.hostname, port: Number(url.port || 3306), user: decodeURIComponent(url.username), password: decodeURIComponent(url.password), allowPublicKeyRetrieval: true });
  try {
    await c.query(`DROP DATABASE IF EXISTS \`${database}\``);
    await c.query(`CREATE DATABASE \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  } finally { await c.end(); }
}

const run = (args, opt) => new Promise(resolve => spawn(process.execPath, args, { stdio: "inherit", ...opt }).on("exit", code => resolve(code ?? 1)));

async function suite(file, packageDir) {
  await resetDatabase();
  const data = fs.mkdtempSync(path.join(os.tmpdir(), "idx-data-")), logFile = path.join(data, "server.log"), log = fs.openSync(logFile, "w");
  // A package is started the way Plesk starts it, with its own web and migration folders.
  const server = spawn(process.execPath, [packageDir ? "app.cjs" : "dist/main.js"], {
    cwd: packageDir || path.join(root, "apps/api"), stdio: ["ignore", log, log],
    env: { ...process.env, DATABASE_URL: url.href, DATA_DIR: data, ...(packageDir ? {} : { WEB_DIR: path.join(root, "apps/web/out") }), HOST: "127.0.0.1", PORT: String(port),
      SEED_ON_FIRST_START: "true", AUTO_MIGRATE: "true", PUBLIC_READ: "true", OPENAPI_DOCS: "true", TRUST_PROXY: "1", HSTS_MAX_AGE: "300" },
  });
  const exited = new Promise(resolve => server.on("exit", resolve));
  try {
    let up = false;
    for (let i = 0; i < 120 && !up && server.exitCode === null; i++) {
      up = await fetch(base + "/api/health").then(r => r.ok, () => false);
      if (!up) await new Promise(r => setTimeout(r, 500));
    }
    if (!up) { console.error("Server did not start:\n" + fs.readFileSync(logFile, "utf8")); return 1; }
    const code = await run([path.join(root, "tests", file), base, data], { cwd: root });
    if (code) console.error(`Server log: ${logFile}`);
    return code;
  } finally {
    server.kill(); await exited; fs.closeSync(log);
  }
}

let failed = 0;
if (which == "config" || which == "all") failed |= await run([path.join(root, "tests", "config.test.mjs")], { cwd: root });
if (which == "api" || which == "all") failed |= await suite("api.test.mjs");
if (which == "ui" || which == "all") failed |= await suite("ui.test.cjs");
if (which == "bench") failed |= await suite("bench.mjs");
if (which == "restore") failed |= await suite("restore-drill.mjs");
if (which == "package") {
  if (!process.argv[3]) { console.error("Give the package folder: node tests/run.mjs package <folder>"); process.exit(2); }
  failed |= await suite("package-smoke.mjs", path.resolve(process.argv[3]));
}
process.exit(failed ? 1 : 0);
