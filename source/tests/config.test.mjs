// Settings validation, no server or database needed: node tests/config.test.mjs (after npm run build)
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const dist = pathToFileURL(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../apps/api/dist/config.js")).href;
const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "idx-config-")); // empty, so no .env file is picked up
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL:", m); } };

/** Loads the settings in a fresh process that sees only the given variables. */
function load(env, code = "console.log(JSON.stringify(m.config))") {
  const r = spawnSync(process.execPath, ["--input-type=module", "-e", `const m = await import(${JSON.stringify(dist)}); ${code}`],
    { cwd, encoding: "utf8", env: { SystemRoot: process.env.SystemRoot, ...env } });
  return { ok: r.status === 0, err: r.stderr, config: r.status === 0 && r.stdout ? JSON.parse(r.stdout) : null };
}

let r = load({});
ok(r.ok && r.config.port == 3000 && r.config.trustProxy == 1 && r.config.cookieSecure == "auto" && r.config.publicRead === true, "defaults");
r = load({ PORT: "", PUBLIC_READ: "", UPLOAD_MAX_MB: "" }); ok(r.ok && r.config.port == 3000 && r.config.publicRead === true, "empty means default");
r = load({ PORT: "8080", PUBLIC_READ: "No", AUTO_MIGRATE: "0", OPENAPI_DOCS: "off", COOKIE_SECURE: "TRUE", KV_STORE: "Memory", TRUST_PROXY: "0", REDIS_URL: "redis://:secret@127.0.0.1:6379" });
ok(r.ok && r.config.port == 8080 && r.config.publicRead === false && r.config.autoMigrate === false && r.config.openapi === false && r.config.cookieSecure == "true" && r.config.kvStore == "memory" && r.config.trustProxy === 0, "valid values");
ok(load({ PORT: "passenger" }).ok, "Passenger's port value accepted");
ok(load({}).config.hstsMaxAge === 0, "HSTS off unless asked for");
ok(load({ REDIS_URL: "127.0.0.1:6379" }).ok, "short Redis address accepted");

for (const [name, value] of [["PORT", "70000"], ["PORT", "abc"], ["PUBLIC_READ", "flase"], ["COOKIE_SECURE", "1"], ["KV_STORE", "redis"], ["TRUST_PROXY", "true"],
  ["SESSION_IDLE_MINUTES", "0"], ["SESSION_MAX_HOURS", "-1"], ["UPLOAD_MAX_MB", "5MB"], ["REDIS_URL", "http://127.0.0.1"]]) {
  r = load({ [name]: value }); ok(!r.ok && r.err.includes(name + " must"), `${name}=${value} stops the start`);
}
r = load({ PUBLIC_READ: "maybe", UPLOAD_MAX_MB: "zero" }); ok(r.err.includes("PUBLIC_READ must") && r.err.includes("UPLOAD_MAX_MB must"), "all problems are listed together");
r = load({ DATABASE_URL: "mysql://u:top#secret@127.0.0.1/db" }, "m.dbParts()");
ok(!r.ok && r.err.includes("DATABASE_URL is not a valid address") && !r.err.includes("top#secret"), "bad database address reported without the password");

fs.rmSync(cwd, { recursive: true, force: true });
console.log(`Config checks: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
