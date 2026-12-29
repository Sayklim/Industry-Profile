// API checks against a running server: node tests/api.test.mjs http://127.0.0.1:3100 <data dir>
// The database must be empty of users (fresh install) and hold the 3 seed profiles.
import fs from "node:fs";
import sharp from "sharp";
const BASE = process.argv[2] || "http://127.0.0.1:3100", DATA = process.argv[3] || "/tmp/idxdata";
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL:", m); } };

class Client {
  constructor() { this.jar = {}; this.csrf = ""; }
  async req(method, path, body, { origin, noCsrf, raw } = {}) {
    const h = { Accept: "application/json" };
    const ck = Object.entries(this.jar).map(([k, v]) => k + "=" + v).join("; "); if (ck) h.Cookie = ck;
    if (method != "GET" && !noCsrf) h["X-CSRF-Token"] = this.csrf;
    if (origin) h.Origin = origin;
    let b; if (raw) b = raw; else if (body !== undefined) { h["Content-Type"] = "application/json"; b = JSON.stringify(body); }
    const r = await fetch(BASE + "/api/" + path, { method, headers: h, body: b, redirect: "manual" });
    for (const c of r.headers.getSetCookie?.() || []) { const [kv] = c.split(";"); const i = kv.indexOf("="); const k = kv.slice(0, i), v = kv.slice(i + 1); if (/expires=Thu, 01 Jan 1970/i.test(c) || v === "") delete this.jar[k]; else this.jar[k] = v; }
    const j = await r.json().catch(() => null); if (j && typeof j.csrf == "string") this.csrf = j.csrf;
    return { s: r.status, j, h: r.headers };
  }
  async session() { return this.req("GET", "session"); }
  async login(u, p) { await this.session(); return this.req("POST", "auth/login", { username: u, password: p }); }
}
const anon = new Client(), adm = new Client(), ed = new Client(), vw = new Client();
const PROFILE = { name: "Test Steel PLC", sector: "ብረታ ብረትና ኢንጂነሪንግ", region: "አማራ ክልል", city: "Bahir Dar", size: "መካከለኛ", employees: "120", female: "40", phone: "+251 911 234 567", email: "info@teststeel.et",
  signer: "Abebe", signerRole: "Manager", consent: true, products: [{ name: "Rebar" }], capacity: [{ product: "Rebar", unit: "ton", installed: "1000", actual: "800" }], extraKey: "dropped" };

// ---- first run ----
let r = await anon.session();
ok(r.s == 200 && r.j.setupNeeded === true && r.j.user === null && r.j.csrf, "session before setup");
ok(r.h.get("cache-control")?.includes("no-store"), "session not cached");
const key = fs.readFileSync(DATA + "/setup-key.txt", "utf8").trim();
ok(key.length >= 20, "setup key file written");
r = await anon.req("POST", "setup", { key: "wrong-key-wrong-key-xx", username: "admin", name: "Admin", password: "correct horse battery" });
ok(r.s == 403 && r.j.error == "bad_key", "setup refuses a wrong key");
r = await anon.req("POST", "setup", { key, username: "admin", name: "Admin", password: "short" });
ok(r.s == 400 && r.j.error == "pw_short", "setup refuses a short password");
r = await anon.req("POST", "setup", { key, username: "admin", name: "Admin", password: "correct horse battery" }, { noCsrf: true });
ok(r.s == 403 && r.j.error == "csrf", "setup needs CSRF token");
// several people pressing the button at the same moment must still give exactly one admin
await Promise.all([1, 2, 3, 4].map(() => anon.session())); // warm connections, so the requests really overlap
const names = ["Admin", "admin_b", "admin_c", "admin_d"];
const race = await Promise.all(names.map(username => anon.req("POST", "setup", { key, username, name: "Admin User", password: "correct horse battery" })));
const wins = race.filter(x => x.s == 200 && x.j.ok).length;
ok(wins == 1 && race.every(x => [200, 403, 409].includes(x.s)), "concurrent setup creates exactly one admin, got " + race.map(x => x.s + " " + (x.j?.error || "ok")).join(" / "));
const ADMIN = names[Math.max(0, race.findIndex(x => x.s == 200))].toLowerCase();
ok(!fs.existsSync(DATA + "/setup-key.txt"), "setup key file removed");
r = await anon.req("POST", "setup", { key, username: "admin2", name: "X", password: "correct horse battery" });
ok(r.s == 409, "setup closed after first admin");

// ---- public reading ----
r = await anon.req("GET", "profiles"); ok(r.s == 200 && r.j.length == 3, "anonymous can read profiles (public mode)");
const seedId = r.j[0].id, seedRev = r.j[0].rev;
r = await anon.req("GET", "site"); ok(r.s == 200 && r.j.home && r.j.home.brand, "site content readable");
r = await anon.req("POST", "profiles", PROFILE); ok(r.s == 401, "anonymous cannot create");
r = await anon.req("GET", "users"); ok(r.s == 401, "anonymous cannot list users");
r = await anon.req("GET", "names?ids=x"); ok(r.s == 401, "anonymous cannot read names");

// ---- sign in ----
r = await adm.login(ADMIN, "wrong password!!"); ok(r.s == 401 && r.j.error == "bad_login", "wrong password refused");
r = await adm.login("nobody", "wrong password!!"); ok(r.s == 401 && r.j.error == "bad_login", "unknown user gives the same answer");
r = await adm.login(ADMIN.toUpperCase() + " ", "correct horse battery"); ok(r.s == 200 && r.j.user.role == "admin", "admin signs in (username case and spaces ignored)");
const sid = adm.jar.idx_sid; ok(sid && sid.length >= 40, "session cookie set");
r = await adm.req("POST", "profiles", PROFILE, { noCsrf: true }); ok(r.s == 403 && r.j.error == "csrf", "write without CSRF refused");
r = await adm.req("POST", "profiles", PROFILE, { origin: "https://evil.example" }); ok(r.s == 403 && r.j.error == "origin", "write from another origin refused");

// ---- users ----
r = await adm.req("POST", "users", { username: "editor1", name: "Editor One", role: "editor" });
ok(r.s == 201 || r.s == 200, "admin adds editor"); const edTemp = r.j.tempPassword, edId = r.j.user.id;
ok(/^[\w]{5}-[\w]{5}-[\w]{5}$/.test(edTemp || ""), "temporary password returned once");
r = await adm.req("POST", "users", { username: "viewer1", name: "Viewer One", role: "viewer", password: "viewer password 1" }); const vwId = r.j.user.id;
r = await adm.req("POST", "users", { username: "editor1", name: "Dup", role: "editor" }); ok(r.s == 409 && r.j.error == "username_taken", "duplicate username refused");
r = await adm.req("POST", "users", { username: "Bad Name!", name: "X", role: "editor" }); ok(r.s == 400, "bad username refused");
r = await adm.req("POST", "users", { username: "x1", name: "X", role: "superuser" }); ok(r.s == 400, "unknown role refused");
r = await ed.login("editor1", edTemp); ok(r.s == 200 && r.j.user.mustChange === true, "editor signs in with temporary password");
r = await ed.req("POST", "profiles", PROFILE); ok(r.s == 403 && r.j.error == "must_change", "must change password before working");
r = await ed.req("POST", "auth/password", { current: edTemp, password: "editor1" }); ok(r.s == 400 && r.j.error == "pw_short", "new password rules");
r = await ed.req("POST", "auth/password", { current: edTemp, password: "editor password 1" }); ok(r.s == 200, "editor changes password");
r = await ed.session(); ok(r.j.user && r.j.user.mustChange === false, "editor stays signed in after change");
r = await vw.login("viewer1", "viewer password 1");
r = await vw.req("POST", "auth/password", { current: "viewer password 1", password: "viewer password 2" });

// ---- profiles and roles ----
r = await vw.req("POST", "profiles", PROFILE); ok(r.s == 403 && r.j.error == "forbidden", "viewer cannot create");
r = await ed.req("POST", "profiles", { ...PROFILE, consent: false, signer: "" });
ok(r.s == 400 && r.j.error == "invalid" && r.j.fields.some(f => f[0] == "consent") && r.j.fields.some(f => f[0] == "signer"), "server checks required fields");
r = await ed.req("POST", "profiles", { ...PROFILE, phone: "123", female: "500", founded: "3000" });
ok(r.s == 400 && ["phone", "female", "founded"].every(k => r.j.fields.some(f => f[0] == k)), "server checks formats, female <= total, E.C. year");
r = await ed.req("POST", "profiles", { ...PROFILE, sector: "Not a sector" }); ok(r.s == 400 && r.j.fields.some(f => f[0] == "sector"), "server checks the sector list");
r = await ed.req("POST", "profiles", PROFILE); ok(r.s == 201 || r.s == 200, "editor creates a profile");
const p1 = r.j; ok(p1.id && p1.rev == 1 && p1.updatedBy == edId && !("extraKey" in p1), "stored with rev, updatedBy; unknown keys dropped");
r = await ed.req("PUT", "profiles/" + p1.id, { ...PROFILE, employees: "130", rev: 1 }); ok(r.s == 200 && r.j.rev == 2 && r.j.employees == "130", "editor updates with rev");
r = await adm.req("PUT", "profiles/" + p1.id, { ...PROFILE, employees: "140", rev: 1 }); ok(r.s == 409 && r.j.error == "conflict" && r.j.current.rev == 2, "stale rev gives 409 conflict");
for (const rev of [undefined, null, "2", 0, 1.5]) {
  r = await adm.req("PUT", "profiles/" + p1.id, { ...PROFILE, employees: "150", rev }); ok(r.s == 400 && r.j.error == "invalid" && r.j.fields[0][0] == "rev", "update without a valid rev refused: " + JSON.stringify(rev));
}
r = await adm.req("GET", "profiles/" + p1.id); ok(r.j.rev == 2 && r.j.employees == "130", "refused updates change nothing");
r = await ed.req("DELETE", "profiles/" + p1.id); ok(r.s == 403, "editor cannot delete");
r = await vw.req("GET", "names?ids=" + edId); ok(r.s == 200 && r.j[edId] == "Editor One", "signed-in user sees names");
r = await adm.req("PUT", "profiles/" + seedId, { ...(await anon.req("GET", "profiles/" + seedId)).j, signer: "S", signerRole: "R", consent: true, rev: seedRev });
ok(r.s == 200, "old record with an old value can be saved (list check skips unchanged values)");

// ---- site content ----
r = await ed.req("PUT", "site/home", { brand: { am: "x", en: "y" } }); ok(r.s == 403, "editor cannot change content");
r = await adm.req("PUT", "site/home", { brand: { am: "<b>ማውጫ</b>", en: "Directory" }, junk: 1 }); ok(r.s == 200 && r.j.brand.am == "<b>ማውጫ</b>" && !("junk" in r.j), "admin saves home text (stored as text)");
const sec = (await anon.req("GET", "site")).j;
const items = [{ key: "ብረታ ብረትና ኢንጂነሪንግ", am: "ብረታ ብረት", en: "Metal", hidden: false }, { key: "new1", am: "አዲስ", en: "New", hidden: false }];
r = await adm.req("PUT", "site/sector", { items }); ok(r.s == 200 && r.j.items.length == 2, "admin saves a custom sector list");
r = await adm.req("PUT", "site/sector", { items: [{ key: "new1", am: "አዲስ", en: "New" }] }); ok(r.s == 400 && r.j.error == "in_use", "list item used by a record cannot be removed");
r = await adm.req("PUT", "site/sector", { items: [{ key: "a", am: "ሀ" }, { key: "b", am: "ሀ" }] }); ok(r.s == 400, "duplicate names refused");
r = await adm.req("DELETE", "site/sector"); ok(r.s == 200, "restore defaults");

// ---- news ----
r = await adm.req("POST", "news", { titleAm: "ዜና", bodyAm: "ጽሑፍ", published: false, date: Date.now() }); ok(r.s == 201 || r.s == 200, "admin adds draft news"); const nid = r.j.id;
r = await adm.req("POST", "news", { titleAm: "ዜና", link: "javascript:alert(1)", published: true }); ok(r.s == 400, "non-https link refused");
r = await anon.req("GET", "news"); ok(r.s == 200 && !r.j.some(n => n.id == nid), "drafts hidden from the public");
r = await adm.req("GET", "news"); ok(r.j.some(n => n.id == nid), "admin sees drafts");
r = await ed.req("DELETE", "news/" + nid); ok(r.s == 403, "editor cannot delete news");
r = await adm.req("DELETE", "news/" + nid); ok(r.s == 200, "admin deletes news");

// ---- uploads ----
const blank = (width, height) => sharp({ create: { width, height, channels: 3, background: "#2a6" } });
const noise = sharp({ create: { width: 200, height: 200, channels: 3, noise: { type: "gaussian", mean: 128, sigma: 40 } } });
const png = await noise.clone().png().toBuffer(), jpg = await noise.clone().jpeg().toBuffer(), webp = await noise.clone().webp().toBuffer();
const send = (who, bytes, type = "image/png") => { const fd = new FormData(); fd.append("file", new Blob([bytes], { type }), "a.png"); return who.req("POST", "uploads", undefined, { raw: fd }); };
const stored = async id => { const x = await fetch(BASE + "/api/uploads/" + id); return { type: x.headers.get("content-type"), nosniff: x.headers.get("x-content-type-options"), bytes: Buffer.from(await x.arrayBuffer()) }; };
r = await send(ed, png); ok(r.s == 201 || r.s == 200, "editor uploads a PNG"); const up = r.j.id;
let g = await stored(up); ok(g.type == "image/png" && g.nosniff == "nosniff" && g.bytes.length == r.j.size, "image served with fixed type and true size");
for (const [bytes, type] of [[jpg, "image/jpeg"], [webp, "image/webp"]]) {
  r = await send(ed, bytes, type); g = await stored(r.j.id); ok(r.j.mime == type && (await sharp(g.bytes).metadata()).width == 200, "accepts " + type);
}
r = await send(ed, "<svg onload=alert(1)>"); ok(r.s == 415, "non-image refused even with an image name");
for (const [name, bytes] of [["PNG", png], ["JPEG", jpg], ["WebP", webp]]) { r = await send(ed, bytes.subarray(0, bytes.length >> 1)); ok(r.s == 415 && r.j.error == "bad_image", "truncated " + name + " refused"); }
r = await send(ed, Buffer.concat([png.subarray(0, 8), Buffer.from("<script>alert(1)</script>")])); ok(r.s == 415, "signature followed by other content refused");
r = await send(ed, Buffer.concat([png, Buffer.from("<script>alert(1)</script>")])); g = await stored(r.j.id); ok(!g.bytes.includes("<script>"), "content appended to an image is not stored");
r = await send(ed, await blank(8000, 8000).png().toBuffer()); ok(r.s == 413 && r.j.error == "too_big", "too many pixels refused");
r = await send(ed, await blank(10001, 2).png().toBuffer()); ok(r.s == 413, "too long a side refused");
r = await send(ed, await blank(40, 20).withMetadata({ orientation: 6 }).jpeg().toBuffer(), "image/jpeg");
const meta = await sharp((await stored(r.j.id)).bytes).metadata(); ok(meta.width == 20 && meta.height == 40 && !meta.exif, "rotation applied, camera data removed");
r = await send(vw, png); ok(r.s == 403, "viewer cannot upload");
r = await ed.req("PUT", "profiles/" + p1.id, { ...PROFILE, logo: up, rev: 2 }); ok(r.s == 200 && r.j.logo == up, "logo id stored");
r = await ed.req("PUT", "profiles/" + p1.id, { ...PROFILE, logo: "../../etc/passwd", rev: 3 }); ok(r.s == 200 && !r.j.logo, "bad logo id dropped");

// ---- admin guards ----
const me = (await adm.session()).j.user;
r = await adm.req("PATCH", "users/" + me.id, { role: "editor" }); ok(r.s == 400 && r.j.error == "last_admin", "last admin cannot be demoted");
r = await adm.req("DELETE", "users/" + me.id); ok(r.s == 400 && r.j.error == "self", "cannot delete yourself");
r = await adm.req("PATCH", "users/" + vwId, { role: "editor" }); ok(r.s == 200 && r.j.role == "editor", "role change");
r = await vw.session(); ok(r.j.user === null, "role change signs the user out");
r = await adm.req("POST", "users/" + edId + "/reset"); ok(r.s == 200 && r.j.tempPassword, "password reset");
r = await ed.session(); ok(r.j.user === null, "reset signs the user out everywhere");
r = await adm.req("PATCH", "users/" + vwId, { active: false });
r = await vw.login("viewer1", "viewer password 2"); ok(r.s == 401, "disabled user cannot sign in");
r = await adm.req("DELETE", "profiles/" + p1.id); ok(r.s == 200, "admin deletes a profile");
r = await adm.req("GET", "audit?limit=50"); ok(r.s == 200 && ["create", "update", "delete", "login", "user_create", "setup_admin"].every(a => r.j.some(x => x.action == a)), "change log records actions");
r = await anon.req("GET", "rev"); ok(r.s == 200 && r.j.profiles > 1, "change counters");

// ---- two admins removing each other at the same moment ----
const a2 = new Client();
const signUp = async (by, p) => { // create p as an admin and get it past the forced password change
  const c = await by.c.req("POST", "users", { username: p.u, name: p.u, role: "admin", password: "temporary pass 123" }); p.id = c.j.user.id;
  await p.c.login(p.u, "temporary pass 123"); await p.c.req("POST", "auth/password", { current: "temporary pass 123", password: p.pw });
};
const pair = [{ c: adm, id: me.id, u: ADMIN, pw: "correct horse battery" }, { c: a2, u: "admin2", pw: "second admin password" }];
await signUp(pair[0], pair[1]);
for (const how of ["PATCH", "PATCH", "PATCH", "DELETE"]) {
  await Promise.all(pair.map(p => p.c.session())); // two warm connections, so the requests really overlap
  const res = await Promise.all(pair.map((p, i) => p.c.req(how, "users/" + pair[1 - i].id, how == "PATCH" ? { role: "editor" } : undefined)));
  const won = res.findIndex(x => x.s == 200), lost = res[1 - won];
  const safe = res.filter(x => x.s == 200).length == 1 && (lost.s == 401 || lost.s == 403 || lost.j.error == "last_admin");
  ok(safe, `concurrent ${how}: exactly one admin survives, got ${res.map(x => x.s + " " + (x.j?.error || "ok")).join(" / ")}`);
  if (!safe) break;
  const w = pair[won], l = pair[1 - won];
  if (how == "PATCH") { await w.c.req("PATCH", "users/" + l.id, { role: "admin" }); await l.c.login(l.u, l.pw); }
  else await signUp(w, l);
}
r = await adm.req("DELETE", "users/" + pair[1].id); ok(r.s == 200, "second admin removed again");

// ---- response conventions (docs/implementation/API_CONVENTIONS.md): field names the web app relies on ----
const has = (o, keys) => !!o && keys.every(k => k in o);
r = await adm.req("GET", "profiles"); ok(Array.isArray(r.j) && has(r.j[0], ["id", "rev", "updated", "name", "sector", "region"]), "profile list is a plain array");
r = await adm.req("GET", "users"); ok(Array.isArray(r.j) && has(r.j[0], ["id", "username", "name", "email", "role", "active", "mustChange", "lastLoginAt", "createdAt"]) && !("passwordHash" in r.j[0]), "user fields");
r = await adm.req("GET", "audit?limit=1"); ok(Array.isArray(r.j) && r.j.length == 1 && has(r.j[0], ["at", "who", "action", "coll", "docId", "detail", "ip"]), "audit fields");
r = await adm.req("GET", "session"); ok(has(r.j, ["user", "csrf", "publicRead", "setupNeeded"]) && has(r.j.user, ["id", "username", "name", "role", "mustChange"]), "session fields");
r = await adm.req("GET", "profiles/no-such-id"); ok(r.s == 404 && JSON.stringify(r.j) == '{"error":"not_found"}', "not found shape");
r = await adm.req("POST", "users", { username: "x", nope: 1 }); ok(r.s == 400 && r.j.error == "invalid" && Array.isArray(r.j.details), "request shape error");
r = await adm.req("POST", "profiles", {}); ok(r.s == 400 && r.j.error == "invalid" && Array.isArray(r.j.fields?.[0]), "content rule error");

// ---- sign-in limits ----
const lk = new Client();
for (let i = 0; i < 5; i++) await lk.login(ADMIN, "not the password " + i);
r = await lk.login(ADMIN, "correct horse battery"); ok(r.s == 429 && r.j.error == "locked", "5 wrong passwords lock the username");
r = await adm.req("POST", "auth/logout"); ok(r.s == 200, "logout");
r = await adm.req("GET", "users"); ok(r.s == 401, "after logout no access");
const old = new Client(); old.jar.idx_sid = sid; r = await old.session(); ok(r.j.user === null, "old session token no longer works");

// ---- security headers (the test server runs with HSTS_MAX_AGE=300) ----
for (const p of ["/", "/api/health", "/no-such-page"]) {
  const plain = await fetch(BASE + p), tls = await fetch(BASE + p, { headers: { "X-Forwarded-Proto": "https" } });
  ok(!plain.headers.get("strict-transport-security") && tls.headers.get("strict-transport-security") == "max-age=300", "HSTS on HTTPS only: " + p);
  ok(plain.headers.get("permissions-policy")?.includes("camera=()") && plain.headers.get("referrer-policy") == "no-referrer" && plain.headers.get("content-security-policy")?.includes("frame-ancestors 'none'"), "security headers: " + p);
}

// ---- docs and health ----
r = await fetch(BASE + "/api/openapi.json"); const oa = await r.json(); ok(r.status == 200 && oa.paths["/api/profiles"] && oa.paths["/api/auth/login"], "OpenAPI document");
const ref = s => s?.$ref?.split("/").pop() || (s?.items && "list of " + ref(s.items));
const bodyOf = (p, m) => ref(oa.paths[p]?.[m]?.requestBody?.content?.["application/json"]?.schema);
const okOf = (p, m, code = 200) => ref(oa.paths[p]?.[m]?.responses?.[code]?.content?.["application/json"]?.schema);
ok(bodyOf("/api/profiles/{id}", "put") == "ProfileUpdateDto" && oa.components.schemas.ProfileUpdateDto.required.includes("rev") && !oa.components.schemas.ProfileDto.required.includes("rev"), "OpenAPI: profile update requires rev, create does not");
ok(bodyOf("/api/users/{id}", "patch") == "EditUserDto" && okOf("/api/users/{id}", "patch") == "AdminUserOut", "OpenAPI: user update");
for (const [p, name] of [["/api/profiles", "ProfileOut"], ["/api/news", "NewsOut"], ["/api/users", "AdminUserOut"], ["/api/audit", "AuditOut"]])
  ok(okOf(p, "get") == "list of " + name, "OpenAPI: list " + p);
ok(okOf("/api/profiles", "post", 201) == "ProfileOut", "OpenAPI: create answers 201");
ok(Object.values(oa.paths).every(ops => Object.values(ops).every(o => ref(o.responses.default?.content["application/json"].schema) == "ErrorOut")) && oa.components.schemas.ErrorOut, "OpenAPI: error shape on every route");
ok(Object.values(oa.paths).every(ops => Object.values(ops).every(o => Object.keys(o.responses).some(c => c.startsWith("2")))), "OpenAPI: every route has a success response");
r = await anon.req("GET", "health"); ok(r.s == 200 && r.j.db && r.j.storeOk, "health");
console.log(`API checks: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
