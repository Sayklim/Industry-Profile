// Page checks in jsdom against a running server on a fresh database (3 seed profiles, no users).
// node tests/ui.test.cjs http://127.0.0.1:3100 /tmp/idxdata
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const { open, CookieJar } = require("./ui-harness.cjs");
const BASE = process.argv[2] || "http://127.0.0.1:3100", DATA = process.argv[3] || "/tmp/idxdata";
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL:", m); } };
const api = async (jar, method, path, body) => { // direct API helper that shares a page's cookies
  const url = BASE + "/api/" + path, h = { cookie: await jar.getCookieString(url), "content-type": "application/json", origin: BASE };
  const cs = (await jar.getCookies(url)).find(c => c.key == "idx_csrf"); if (cs) h["x-csrf-token"] = cs.value;
  const r = await fetch(url, { method, headers: h, body: body && JSON.stringify(body) }); for (const c of r.headers.getSetCookie()) await jar.setCookie(c, url); return [r.status, await r.json().catch(() => null)];
};
const field = (ui, k) => ui.$(`[data-k="${k}"]`);
(async () => {
  // ---- first run: every page sends people to setup ----
  let ui = await open(BASE, "/");
  ok(await ui.until(() => ui.w.location.pathname == "/setup/" && ui.$("form")), "fresh install opens the setup page");
  const key = fs.readFileSync(DATA + "/setup-key.txt", "utf8").trim(), ins = ui.$$("form input");
  ui.type(ins[0], key); ui.type(ins[1], "mike"); ui.type(ins[2], "Mike"); ui.type(ins[4], "a long admin password"); ui.type(ins[5], "a long admin password");
  ui.click(ui.$("form button[type=submit]"));
  ok(await ui.until(() => ui.text().includes("አስተዳዳሪው ተፈጥሯል")), "setup creates the admin (Amharic message)"); ui.close();

  // ---- anonymous visitor ----
  ui = await open(BASE, "/");
  ok(await ui.until(() => ui.$$(".sectors button").length == 9 && ui.$(".stats b").textContent == "3"), "home: 9 sector tiles and 3 companies");
  ok(ui.$$(".tabs button").length == 3, "visitor sees 3 tabs (no Add, no Content)");
  ok(ui.byText("header .tools button", "ይግቡ"), "visitor sees the sign-in button");
  ok(ui.d.documentElement.lang == "am", "page language is Amharic");
  ui.click(ui.$$(".tabs button")[1]);
  ok(await ui.until(() => ui.w.location.pathname == "/directory/" && ui.$$("article.card").length == 3), "directory shows 3 cards");
  ui.type(ui.$(".filters input"), "hanku"); ok(await ui.until(() => ui.$$("article.card").length == 1), "search filters by name");
  ui.click(ui.byText(".filters ~ .row button, button", "ማጣሪያዎቹን አጽዳ")); ok(await ui.until(() => ui.$$("article.card").length == 3), "clear filters");
  ok(!ui.$$("article.card button").some(b => b.textContent == "አስተካክል" || b.textContent == "ሰርዝ"), "visitor has no edit or delete buttons");
  ui.click(ui.byText(".toggle button", "በሠንጠረዥ")); ok(await ui.until(() => ui.$("table.stack td[data-l]")), "table view with phone labels");
  ui.click(ui.byText("button", "CSV")); ok(await ui.until(() => ui.w.__lastBlob), "CSV export made a file");
  const cb = Buffer.from(await ui.w.__lastBlob.arrayBuffer()), csv = cb.toString("utf8"); ok(cb[0] == 0xef && cb[1] == 0xbb && cb[2] == 0xbf && csv.includes("Hanku") && csv.split("\r\n").length == 4, "CSV has BOM, header and 3 rows");
  ui.w.__lastBlob = null; ui.click(ui.byText("button", "Excel")); ok(await ui.until(() => ui.w.__lastBlob, 15000), "Excel export made a file (ExcelJS loaded from this site)");
  if (ui.w.__lastBlob) { const b = Buffer.from(await ui.w.__lastBlob.arrayBuffer()); ok(b.subarray(0, 2).toString() == "PK" && b.length > 5000, "xlsx is a zip workbook"); fs.writeFileSync(path.join(os.tmpdir(), "idx-export.xlsx"), b); }
  ui.click(ui.$("table.stack td a")); ok(await ui.until(() => ui.w.location.pathname == "/profile/" && ui.$(".cover h1")), "profile page opens from the table");
  ui.click(ui.$("button.lang") || ui.$$("header .tools button")[0]); ok(await ui.until(() => ui.d.documentElement.lang == "en" && ui.text().includes("Back to list")), "English switch");
  ui.close();
  ui = await open(BASE, "/new/"); ok(await ui.until(() => ui.text().includes("permission") || ui.text().includes("ፈቃድ የለዎትም")), "visitor is refused on /new/"); ui.close();

  // ---- admin signs in ----
  const jar = new CookieJar();
  ui = await open(BASE, "/login/", jar);
  await ui.until(() => ui.$("input[name=username]"));
  ui.type(ui.$("input[name=username]"), "mike"); ui.type(ui.$("input[name=password]"), "wrong password here"); ui.click(ui.$("form button[type=submit]"));
  ok(await ui.until(() => ui.$(".err").textContent.length > 5), "wrong password shows a message"); 
  ui.type(ui.$("input[name=password]"), "a long admin password"); ui.click(ui.$("form button[type=submit]"));
  ok(await ui.until(() => ui.w.location.pathname == "/" && ui.$$(".tabs button").length == 5), "admin signed in: 5 tabs"); ui.close();

  // ---- add a profile with the 7-step form ----
  ui = await open(BASE, "/new/", jar);
  ok(await ui.until(() => ui.$("form progress")), "form opens");
  ui.click(ui.byText("button", "ቀጣይ")); ok(await ui.until(() => ui.$(".err").textContent.includes("ግዴታ ነው")), "step 1 needs the required fields");
  ui.type(field(ui, "name"), "Hanku"); ok(await ui.until(() => ui.$("#dupbox")), "duplicate warning for a similar name");
  ui.type(field(ui, "name"), "Abay Textile PLC"); ui.type(field(ui, "sector"), "ጨርቃጨርቅና አልባሳት"); ui.type(field(ui, "region"), "አማራ ክልል"); ui.type(field(ui, "city"), "Bahir Dar"); ui.type(field(ui, "founded"), "3000");
  ui.click(ui.byText("button", "ቀጣይ")); ok(await ui.until(() => ui.$(".err").textContent.includes("1850")), "year range checked");
  ui.type(field(ui, "founded"), "2005"); ui.click(ui.byText("button", "ቀጣይ")); ok(await ui.until(() => ui.text().includes("ደረጃ 2/7")), "step 2");
  ui.click(ui.byText("button", "ቀጣይ")); await ui.until(() => ui.text().includes("ደረጃ 3/7"));
  ui.click(ui.byText("button", "+ ምርት ጨምር")); await ui.until(() => field(ui, "products.0.name")); ui.type(field(ui, "products.0.name"), "Cotton fabric");
  ui.click(ui.byText("button", "+ መስመር ጨምር")); await ui.until(() => field(ui, "capacity.0.product"));
  ui.type(field(ui, "capacity.0.product"), "Cotton fabric"); ui.type(field(ui, "capacity.0.unit"), "m"); ui.type(field(ui, "capacity.0.installed"), "1000"); ui.type(field(ui, "capacity.0.actual"), "1200");
  ok(await ui.until(() => ui.$(".note.warn") && ui.text().includes("ትክክለኛው ምርት ከተተከለው አቅም በልጧል")), "capacity warning");
  ui.type(field(ui, "capacity.0.actual"), "700");
  ui.click(ui.byText("button", "ቀጣይ")); await ui.until(() => ui.text().includes("ደረጃ 4/7"));
  ui.type(field(ui, "employees"), "200"); ui.type(field(ui, "female"), "250"); ui.click(ui.byText("button", "ቀጣይ"));
  ok(await ui.until(() => ui.$(".err").textContent.includes("ከጠቅላላው")), "female cannot exceed total");
  ui.type(field(ui, "female"), "120"); ui.click(ui.byText("button", "ቀጣይ")); await ui.until(() => ui.text().includes("ደረጃ 5/7"));
  ui.type(field(ui, "export"), "Kenya"); ui.type(field(ui, "certs"), "ISO 9001, ES"); ui.click(ui.byText("button", "ቀጣይ")); await ui.until(() => ui.text().includes("ደረጃ 6/7"));
  ui.type(field(ui, "phone"), "12ab"); ui.click(ui.byText("button", "ቀጣይ")); ok(await ui.until(() => ui.$(".err").textContent.includes("ስልክ")), "phone format checked");
  ui.type(field(ui, "phone"), "+251 911 222 333"); ui.type(field(ui, "website"), "www.abay.et"); ui.click(ui.byText("button", "ቀጣይ")); await ui.until(() => ui.text().includes("ደረጃ 7/7"));
  ok(ui.text().includes("Abay Textile PLC") && ui.text().includes("Cotton fabric"), "review step shows the entries");
  ui.click(ui.byText("button[type=submit]", "አስቀምጥ")); ok(await ui.until(() => ui.$(".err").textContent.includes("ግዴታ")), "consent and signer required");
  ui.type(field(ui, "signer"), "Mike"); ui.type(field(ui, "signerRole"), "Manager"); ui.check(field(ui, "consent"));
  ui.click(ui.byText("button[type=submit]", "አስቀምጥ"));
  ok(await ui.until(() => ui.w.location.pathname == "/profile/" && ui.$(".cover h1")?.textContent == "Abay Textile PLC"), "saved; profile page shows it");
  ok(ui.text().includes("200") && ui.text().includes("70%"), "profile shows employees and utilization");
  const newId = new URL(ui.w.location.href).searchParams.get("id"); ui.close();

  // ---- edit and conflict ----
  ui = await open(BASE, "/edit/?id=" + newId, jar); await ui.until(() => field(ui, "name"));
  const [s0, cur] = await api(jar, "GET", "profiles/" + newId);
  const [s1] = await api(jar, "PUT", "profiles/" + newId, { ...cur, city: "Gondar" }); ok(s1 == 200, "someone else saves meanwhile");
  ui.type(field(ui, "city"), "Dessie");
  for (let i = 0; i < 6; i++) { ui.click(ui.byText("button", "ቀጣይ")); await ui.wait(60); }
  ui.click(ui.byText("button[type=submit]", "አስቀምጥ")); ok(await ui.until(() => ui.$(".err").textContent.includes("ተቀይሯል")), "stale edit gets the conflict message, nothing overwritten");
  ok((await api(jar, "GET", "profiles/" + newId))[1].city == "Gondar", "the other save is kept"); ui.close();
  ui = await open(BASE, "/edit/?id=" + newId, jar); await ui.until(() => field(ui, "city"));
  ui.type(field(ui, "city"), "Dessie"); for (let i = 0; i < 6; i++) { ui.click(ui.byText("button", "ቀጣይ")); await ui.wait(60); }
  ui.click(ui.byText("button[type=submit]", "አስቀምጥ")); ok(await ui.until(() => ui.w.location.pathname == "/profile/" && ui.text().includes("Dessie")), "fresh edit saves"); ui.close();

  // ---- dashboard ----
  ui = await open(BASE, "/dashboard/", jar);
  ok(await ui.until(() => ui.$$(".kt").length == 6 && ui.$$(".chart").length >= 9), "dashboard: 6 KPIs and 9 cards");
  ok(ui.$$(".kt b")[0].textContent == "4", "4 companies counted");
  ok(ui.text().includes("ISO 9001"), "certifications chart lists ISO 9001");
  ui.click(ui.$("button.brow")); ok(await ui.until(() => ui.w.location.pathname == "/directory/"), "a sector bar opens the filtered directory"); ui.close();

  // ---- content management ----
  ui = await open(BASE, "/admin/", jar); await ui.until(() => ui.$(".adm form"));
  const brandAm = ui.$$(".adm .bi input")[0]; ui.type(brandAm, "የኬሚካል ኢንዱስትሪ ማውጫ"); ui.click(ui.$(".adm button[type=submit]"));
  ok(await ui.until(() => ui.$(".brand").textContent.includes("የኬሚካል ኢንዱስትሪ ማውጫ")), "site name saved and shown in the header");
  ui.click(ui.byText("[role=tab]", "ዘርፎች")); await ui.until(() => ui.$$(".li").length > 5);
  const used = ui.$$(".li").find(l => (l.querySelector("input")?.value || "").includes("ጨርቃጨርቅ")); ok(used && !used.querySelector("button.danger"), "an item in use has no delete button");
  const nIn = ui.$$(".li input").slice(-2); ui.type(nIn[0], "ፕላስቲክ"); ui.type(nIn[1], "Plastics"); ui.click(ui.byText(".li button", "ጨምር"));
  await ui.until(() => ui.$$(".li").some(l => l.querySelector("input")?.value == "ፕላስቲክ")); ui.click(ui.$(".adm button[type=submit]"));
  let savedSec = false; for (let i = 0; i < 40 && !savedSec; i++) { await ui.wait(100); savedSec = !!(await api(jar, "GET", "site"))[1].sector?.items?.some(x => x.key == "ፕላስቲክ"); } ok(savedSec, "new sector saved");
  ui.click(ui.byText("[role=tab]", "ማስታወቂያዎች")); await ui.until(() => ui.byText("button", "+ አዲስ ማስታወቂያ")); ui.click(ui.byText("button", "+ አዲስ ማስታወቂያ"));
  await ui.until(() => ui.$$(".adm input").length > 3); const ni = ui.$$(".adm fieldset input"); ui.type(ni[2], "የዓመቱ ዐውደ ርዕይ"); ui.type(ui.$$(".adm fieldset textarea")[0], "ዝርዝር ጽሑፍ");
  ui.click(ui.$(".adm button[type=submit]")); ok(await ui.until(() => ui.text().includes("የዓመቱ ዐውደ ርዕይ") && ui.byText("button", "+ አዲስ ማስታወቂያ")), "announcement saved"); ui.close();
  ui = await open(BASE, "/"); ok(await ui.until(() => ui.$(".news") && ui.text().includes("የዓመቱ ዐውደ ርዕይ") && ui.$$(".sectors button").length == 10), "home shows the announcement and 10 sectors to visitors"); ui.close();

  // ---- import a CSV ----
  ui = await open(BASE, "/import/", jar); await ui.until(() => ui.$("input[type=file]:not([disabled])"));
  const csvText = "\ufeffየድርጅቱ ስም,ንዑስ ዘርፍ,ክልል / ከተማ አስተዳደር,ጠቅላላ ሠራተኞች,የሞላው ሰው ሙሉ ስም,የሥራ ኃላፊነት,ፈቃድ (አዎ/አይ)\r\nNew Leather Co,ቆዳና የቆዳ ውጤቶች,ኦሮሚያ ክልል,50,Sara,HR,አዎ\r\nBad Row,Unknown sector,ኦሮሚያ ክልል,x,Sara,HR,አዎ\r\nHanku,ምግብና መጠጥ,ኦሮሚያ ክልል,10,Sara,HR,አዎ\r\n";
  const file = new ui.w.File([csvText], "list.csv", { type: "text/csv" }), inp = ui.$("input[type=file]");
  Object.defineProperty(inp, "files", { value: [file] }); inp.dispatchEvent(new ui.w.Event("change", { bubbles: true }));
  ok(await ui.until(() => ui.$$(".imp tr.st-new").length == 1 && ui.$$(".imp tr.st-err").length == 1 && ui.$$(".imp tr.st-dup").length == 1), "preview: 1 new, 1 error, 1 possible duplicate");
  ui.click(ui.byText("button", "አስቀምጥ")); ok(await ui.until(() => ui.text().includes("✓ ተቀምጧል")), "import saved the new row");
  ok((await api(jar, "GET", "profiles"))[1].some(p => p.name == "New Leather Co"), "imported record is in the database"); ui.close();

  // ---- users ----
  ui = await open(BASE, "/users/", jar); await ui.until(() => ui.byText("button", "+ ተጠቃሚ ጨምር"));
  ui.click(ui.byText("button", "+ ተጠቃሚ ጨምር")); await ui.until(() => ui.$("form select"));
  const ui1 = ui.$$("form input"); ui.type(ui1[0], "sara"); ui.type(ui1[1], "Sara Bekele"); ui.type(ui.$("form select"), "editor"); ui.click(ui.$("form button[type=submit]"));
  const pw = await ui.until(() => ui.$("dialog .pwbox")?.textContent); ok(pw && pw.length == 17, "temporary password shown once in a dialog"); ui.close();

  // ---- editor: must change password, no delete, no content ----
  const ej = new CookieJar(); ui = await open(BASE, "/login/", ej); await ui.until(() => ui.$("input[name=username]"));
  ui.type(ui.$("input[name=username]"), "sara"); ui.type(ui.$("input[name=password]"), pw); ui.click(ui.$("form button[type=submit]"));
  ok(await ui.until(() => ui.w.location.pathname == "/account/" && ui.$(".note.warn")), "first sign-in goes to the password change");
  const pin = ui.$$("form input[type=password]"); ui.type(pin[0], pw); ui.type(pin[1], "sara new password 1"); ui.type(pin[2], "sara new password 1"); ui.click(ui.$("form button[type=submit]"));
  ok(await ui.until(() => ui.text().includes("ተቀይሯል")), "password changed"); ui.close();
  ui = await open(BASE, "/directory/", ej); await ui.until(() => ui.$$("article.card").length >= 5);
  ok(ui.$$(".tabs button").length == 4 && ui.byText("article.card button", "አስተካክል") && !ui.byText("article.card button", "ሰርዝ"), "editor: 4 tabs, edit but no delete");
  ui.close(); ui = await open(BASE, "/admin/", ej); ok(await ui.until(() => ui.text().includes("ፈቃድ የለዎትም")), "editor is refused on the content page"); ui.close();
  const [sd] = await api(ej, "DELETE", "profiles/" + newId); ok(sd == 403, "server refuses delete for an editor too");

  // ---- admin deletes ----
  ui = await open(BASE, "/profile/?id=" + newId, jar); await ui.until(() => ui.byText("button", "ሰርዝ"));
  ui.click(ui.byText("button", "ሰርዝ")); await ui.until(() => ui.$("dialog[open] button.danger")); ui.click(ui.$("dialog[open] button.danger"));
  ok(await ui.until(() => ui.w.location.pathname == "/directory/" && !ui.text().includes("Abay Textile")), "admin deletes after confirming"); ui.close();
  ui = await open(BASE, "/log/", jar); ok(await ui.until(() => ui.$$("table tr").length > 10 && ui.text().includes("delete")), "change log lists actions"); ui.close();
  console.log(`Page checks: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
