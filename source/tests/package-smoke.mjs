// Checks that a built package starts from its own folder and serves the app:
// node tests/run.mjs package <unzipped package folder>
const base = process.argv[2];
let passed = 0, failed = 0;
const ok = (c, name) => { if (c) passed++; else { failed++; console.log("FAIL " + name); } };

let r = await fetch(base + "/api/health");
ok(r.status == 200, "health");
r = await fetch(base + "/");
const html = await r.text();
ok(r.status == 200 && (r.headers.get("content-type") || "").includes("text/html"), "home page");
const asset = html.match(/\/_next\/static\/[^"']+\.js/)?.[0];
ok(asset && (await fetch(base + asset)).status == 200, "script file of the home page");
r = await fetch(base + "/api/profiles");
const list = await r.json();
ok(r.status == 200 && Object.keys(list).length > 0, "profiles from the seeded database");
ok((await fetch(base + "/api/openapi.json")).status == 200, "OpenAPI document");

console.log(`Package checks: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
