// Excel/CSV export and bulk import rules (ported from the original page). Pure functions: the web app passes
// ExcelJS in, so nothing here loads a library. Import never deletes; existing records change only when allowed.
import { S } from "./strings.js";
import { AREA, YEARS, Lang, Profile, Sel, tr, fill, vrec, dupes, norm, phones, fmtDate, ecYearOf, isoDay } from "./core.js";

export interface Ctx { lang: Lang; sel: Sel; items: Profile[]; ecYear?: number; brand?: string }
export const CO = ["id", "name", "sector", "size", "region", "city", "founded", "started", "ownership", "legal", "overview", "vision", "mission", "values", "employees", "female", "local", "materials", "technology", "domestic", "export", "certs", "csr", "awards", "partner", "address", "phone", "email", "website", "hours", "contactPerson", "dataYear", "signer", "signerRole", "consent", "updated"];
export const CSVC = [...CO.slice(0, -1), "plist", "updated"], PR = ["id", "coname", "pname", "pdesc"], CA = ["id", "coname", "pname", "unit", "installed", "actual", "use"];
export const XNUM = ["employees", "female", "local", "founded", "started", "dataYear", "installed", "actual"];
const REQX = ["name", "sector", "region", "signer", "signerRole", "consent"];
const XS: Record<string, [string, string]> = { id: ["መለያ (ID)", "ID"], coname: ["የድርጅቱ ስም", "Company name"], consent: ["ፈቃድ (አዎ/አይ)", "Consent (Yes/No)"], plist: ["ምርቶች", "Products"], use: ["አጠቃቀም (%)", "Utilization (%)"] };
const ALIAS: Record<string, string[]> = { name: ["ስም", "name", "company"], sector: ["ዘርፍ", "sector"], region: ["ክልል", "region"], city: ["ከተማ", "city", "town"], pname: ["ምርት", "product"], installed: ["የተተከለ አቅም", "installed capacity", "installed"], actual: ["ትክክለኛ ምርት", "actual output", "actual"] };
export const SH = { co: "ድርጅቶች", pr: "ምርቶች", ca: "የማምረት አቅም", li: "ዝርዝሮች", gu: "መመሪያ" };
export const lab = (k: string, i = 0): string => ((XS[k] || S[k]) as string[])[i].replace(" *", "");
export const hn = (s: unknown) => String(s ?? "").toLowerCase().replace(/\*/g, "").replace(/[\s()\/.,%:_\-–'"’“”]+/g, "");
const numv = (v: unknown) => { const s = String(v ?? "").trim(); return /^\d+(\.\d+)?$/.test(s) ? Number(s) : s; };
const YES = ["አዎ", "yes", "y", "true", "1", "✓", "x", "እሺ"], NO = ["አይ", "no", "n", "false", "0", "አይደለም"];
const yn = (v: unknown) => { const s = hn(v); return YES.some(x => hn(x) == s) ? true : NO.some(x => hn(x) == s) ? false : null; };

export function xval(p: Profile, k: string, sel: Sel): string | number {
  if (k == "id") return p.id || ""; if (k == "consent") return p.consent ? S.yes[0] : ""; if (k == "updated") return p.updated ? fmtDate(p.updated, "am") : "";
  if (k == "plist") return (p.products || []).map(x => x.name).filter(Boolean).join("; ");
  const v = p[k]; if (v == null) return "";
  const list = (sel as any)[k]; if (list) { const o = list.find((x: any) => x[0] === v); return o ? o[1] : String(v); }
  return XNUM.includes(k) ? numv(v) : String(v);
}
const pctOf = (r: any) => (Number(r.installed) > 0 && String(r.actual ?? "") !== "" ? Math.round((r.actual / r.installed) * 1000) / 10 : "");
const colL = (n: number) => { let s = ""; for (n++; n; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; };
function fmtNote(k: string, ecYear: number): [string, string] {
  const F: Record<string, [string, string]> = {
    id: ["ለአዲስ ድርጅት ባዶ ይተዉ። ያለውን ለማዘመን ከተላከው ፋይል የመጣውን መለያ አይቀይሩ።", "Leave empty for a new company. To update one, keep the ID from an exported file."],
    sector: ["ከ‘ዝርዝሮች’ ሉህ ይምረጡ", "Pick from the Lists sheet"], region: ["ከ‘ዝርዝሮች’ ሉህ ይምረጡ", "Pick from the Lists sheet"], size: ["አነስተኛ፣ መካከለኛ ወይም ከፍተኛ", "Small, medium or large"],
    employees: ["ሙሉ ቁጥር (0 ወይም ከዚያ በላይ)", "Whole number, 0 or more"], female: ["ሙሉ ቁጥር፤ ከጠቅላላ ሠራተኞች መብለጥ የለበትም", "Whole number, not above total employees"], local: ["ቁጥር ከ0 እስከ 100", "Number from 0 to 100"],
    phone: ["ለምሳሌ +251 911 234 567፤ ብዙ ከሆነ በኮማ ይለዩ", "e.g. +251 911 234 567; separate several with commas"], email: ["ለምሳሌ info@example.com", "e.g. info@example.com"], website: ["ለምሳሌ www.example.com", "e.g. www.example.com"],
    consent: ["አዎ ወይም አይ። መረጃው በድረ-ገጹ ለሕዝብ እንዲታይ ድርጅቱ መፍቀዱን ያሳያል።", "Yes or No: the company permits public display of the information."], updated: ["ሥርዓቱ ይሞላዋል፤ ሲያስገቡ ግምት ውስጥ አይገባም", "Filled by the system; ignored on import"],
  };
  if (YEARS.includes(k)) return ["ሙሉ ቁጥር፣ ዓ.ም ከ1850 እስከ " + ecYear, "Whole number, E.C. year from 1850 to " + ecYear];
  return F[k] || ["", ""];
}

/** Builds the workbook (companies, products, capacity, lists, guide). `X` is the ExcelJS module. */
export function book(X: any, list: Profile[], ctx: Ctx) {
  const { sel } = ctx, ecYear = ctx.ecYear ?? ecYearOf(), wb = new X.Workbook(); wb.creator = ctx.brand || S.brand[0]; wb.created = new Date();
  const head = (ws: any, cols: string[]) => {
    ws.columns = cols.map(k => ({ header: lab(k), key: k, width: AREA.includes(k) ? 42 : ["name", "coname", "pname", "signer"].includes(k) ? 28 : k == "id" ? 16 : 18,
      style: XNUM.includes(k) || k == "use" ? {} : { numFmt: "@", alignment: AREA.includes(k) ? { wrapText: true, vertical: "top" } : { vertical: "top" } } }));
    const r = ws.getRow(1); r.height = 34; r.eachCell((c: any) => { c.font = { bold: true }; c.alignment = { vertical: "middle", wrapText: true }; c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD9EDF3" } }; });
    ws.views = [{ state: "frozen", ySplit: 1 }]; ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cols.length } };
  };
  const co = wb.addWorksheet(SH.co), pr = wb.addWorksheet(SH.pr), ca = wb.addWorksheet(SH.ca), li = wb.addWorksheet(SH.li), gu = wb.addWorksheet(SH.gu);
  head(co, CO); for (const p of list) co.addRow(Object.fromEntries(CO.map(k => [k, xval(p, k, sel)])));
  head(pr, PR); for (const p of list) for (const x of p.products || []) if (x.name) pr.addRow({ id: p.id, coname: p.name, pname: x.name, pdesc: x.description || "" });
  head(ca, CA); for (const p of list) for (const r of p.capacity || []) if (r.product) ca.addRow({ id: p.id, coname: p.name, pname: r.product, unit: r.unit || "", installed: numv(r.installed), actual: numv(r.actual), use: pctOf(r) });
  const KS = ["sector", "region", "size"] as const, L = KS.map(k => sel[k].filter(o => !o[3]));
  li.columns = KS.flatMap(k => [{ header: lab(k), width: 34 }, { header: lab(k, 1), width: 34 }]); li.getRow(1).font = { bold: true };
  for (let i = 0; i < Math.max(...L.map(x => x.length)); i++) li.addRow(L.flatMap(l => (l[i] ? [l[i][1], l[i][2] || ""] : ["", ""])));
  const N = Math.max(1000, list.length + 500);
  KS.forEach((k, j) => { const c = colL(CO.indexOf(k)), lc = colL(j * 2);
    co.dataValidations.add(c + "2:" + c + N, { type: "list", allowBlank: true, showErrorMessage: true, errorStyle: "warning", formulae: ["'" + SH.li + "'!$" + lc + "$2:$" + lc + "$" + (L[j].length + 1)] }); });
  const cc = colL(CO.indexOf("consent")); co.dataValidations.add(cc + "2:" + cc + N, { type: "list", allowBlank: true, formulae: ['"' + S.yes[0] + "," + S.no[0] + '"'] });
  gu.columns = [{ width: 34 }, { width: 30 }, { width: 10 }, { width: 60 }, { width: 50 }];
  for (const n of S.xlGuide) gu.addRow([n[0], n[1]]).alignment = { wrapText: true, vertical: "top" }; gu.addRow([]);
  const gh = gu.addRow([S.field[0], S.field[1], S.reqd[0], S.fmt[0], S.fmt[1]]); gh.font = { bold: true };
  for (const k of CO) { const f = fmtNote(k, ecYear); gu.addRow([lab(k), lab(k, 1), REQX.includes(k) ? S.yes[0] : "", f[0], f[1]]).alignment = { wrapText: true, vertical: "top" }; }
  return wb;
}
export const fileName = (ext: string) => "industry-directory-" + isoDay() + "." + ext;
const csvQ = (v: unknown, sep: string) => { let s = String(v ?? ""); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return s.includes(sep) || /["\r\n]/.test(s) || s !== s.trim() ? '"' + s.replace(/"/g, '""') + '"' : s; };
export const csvOf = (list: Profile[], sel: Sel, sep = ",") => "\ufeff" + [CSVC.map(k => csvQ(lab(k), sep)), ...list.map(p => CSVC.map(k => csvQ(xval(p, k, sel), sep)))].map(r => r.join(sep)).join("\r\n");
export const tsvOf = (list: Profile[], sel: Sel) => [CSVC.map(k => lab(k)), ...list.map(p => CSVC.map(k => String(xval(p, k, sel)).replace(/[\t\r\n]+/g, " ")))].map(r => r.join("\t")).join("\n");

export function parseCSV(s: string): string[][] {
  s = s.replace(/^\ufeff/, ""); const l1 = s.split(/\r?\n/, 1)[0], sep = [",", ";", "\t"].sort((a, b) => l1.split(b).length - l1.split(a).length)[0];
  const rows: string[][] = []; let row: string[] = [], f = "", q = false, qd = false;
  for (let i = 0; i < s.length; i++) { const c = s[i];
    if (q) { if (c == '"') { if (s[i + 1] == '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c == '"' && f === "" && !qd) { q = qd = true; } else if (c == sep) { row.push(f); f = ""; qd = false; }
    else if (c == "\n" || c == "\r") { if (c == "\r" && s[i + 1] == "\n") i++; row.push(f); rows.push(row); row = []; f = ""; qd = false; } else f += c; }
  if (f !== "" || row.length) { row.push(f); rows.push(row); }
  return rows.map(r => r.map(x => (/^'[=+\-@]/.test(x) ? x.slice(1) : x)));
}
export function cellText(v: any): string {
  if (v == null) return ""; if (typeof v == "string") return v; if (typeof v == "number" || typeof v == "boolean") return String(v);
  if (v instanceof Date) return isNaN(+v) ? "" : v.toISOString().slice(0, 10);
  if (typeof v == "object") { if (Array.isArray(v.richText)) return v.richText.map((x: any) => (x && typeof x.text == "string" ? x.text : "")).join(""); if ("result" in v) return cellText(v.result); if (typeof v.text == "string") return v.text; if (v.text) return cellText(v.text); }
  return "";
}
/** Reads an ExcelJS workbook into plain sheets (at most 5000 data rows, 80 columns). */
export function sheetsOf(wb: any) {
  return wb.worksheets.map((ws: any) => { const rows: string[][] = [], n = Math.min(ws.rowCount, 5001), m = Math.min(ws.columnCount, 80);
    for (let r = 1; r <= n; r++) { const row = ws.getRow(r), a: string[] = []; for (let c = 1; c <= m; c++) a.push(cellText(row.getCell(c).value)); rows.push(a); }
    return { name: ws.name as string, rows }; });
}
function hmap(cols: string[]) { const m = new Map<string, string>(); for (const k of cols) for (const v of [lab(k, 0), lab(k, 1), k, ...(ALIAS[k] || [])]) if (!m.has(hn(v))) m.set(hn(v), k); return m; }
const HM: Record<string, Map<string, string>> = { co: hmap([...CO, "plist"]), pr: hmap(PR), ca: hmap(CA) };
function detect(sh: { name: string; rows: string[][] }) {
  for (let i = 0; i < Math.min(5, sh.rows.length); i++) { const raw = sh.rows[i].map(hn);
    for (const [type, need] of [["ca", ["pname", "installed"]], ["pr", ["pname"]], ["co", ["name"]]] as [string, string[]][]) {
      const idx = raw.map(x => (x && HM[type].get(x)) || null);
      if (!need.every(k => idx.includes(k)) || (type == "pr" && (idx.includes("installed") || idx.includes("actual") || !(idx.includes("coname") || idx.includes("id"))))) continue;
      const data: { n: number; v: Record<string, string> }[] = [];
      for (let r = i + 1; r < sh.rows.length; r++) { const v: Record<string, string> = {}; sh.rows[r].forEach((x, c) => { const k = idx[c], s = String(x ?? "").trim().slice(0, 4000); if (k && s && v[k] == null) v[k] = s; }); if (Object.keys(v).length) data.push({ n: r + 1, v }); }
      return { type, sheet: sh.name, data };
    } }
  return null;
}
function toKey(sel: Sel, k: string, val: string, cur?: string) { const s = hn(val); const o = ((sel as any)[k] as any[]).filter(x => !x[3] || x[0] === cur).find(x => [x[0], x[1], x[2]].some(y => y && hn(y) == s)); return o ? o[0] : null; }
export function mergeRec(ex: Profile, d: Profile): Profile {
  const m: Profile = { ...ex }, same = (a: unknown, b: unknown) => String(a ?? "").trim() === String(b ?? "").trim();
  for (const [k, v] of Object.entries(d)) if (!k.startsWith("_") && k != "products" && k != "capacity" && v !== "" && v != null && (typeof v == "boolean" ? v !== m[k] : !same(v, m[k]))) m[k] = v;
  const P = (ex.products || []).map(x => ({ ...x })); for (const x of d.products || []) { const o = P.find(y => hn(y.name) == hn(x.name)); if (o) { if (x.description && !same(x.description, o.description)) o.description = x.description; } else P.push({ ...x }); }
  const C = (ex.capacity || []).map(x => ({ ...x })); for (const x of d.capacity || []) { const o: any = C.find(y => hn(y.product) == hn(x.product)); if (o) { for (const f of ["unit", "installed", "actual"] as const) if ((x as any)[f] && !same((x as any)[f], o[f]) && !(+(x as any)[f] === +o[f] && String(o[f]).trim() !== "")) o[f] = (x as any)[f]; } else C.push({ ...x }); }
  m.products = P; m.capacity = C; delete m.id; return m;
}
export interface ImpRow { n: number; sheet: string; id: string; d: Profile; err: [string, string][]; warn: string[]; st: "new" | "upd" | "dup" | "err" | "same" | ""; on: boolean; chg?: string[]; saved?: string; fail?: number }
export interface Imp { file: string; error?: string; rows?: ImpRow[]; unlinked?: string[]; updOk?: boolean; busy?: boolean }

export function buildImport(sheets: { name: string; rows: string[][] }[], file: string, ctx: Ctx): Imp {
  const { sel, items, lang } = ctx, t = (k: string) => tr(k, lang), ecYear = ctx.ecYear ?? ecYearOf();
  const found = sheets.map(detect).filter(Boolean) as NonNullable<ReturnType<typeof detect>>[], co = found.find(x => x.type == "co");
  if (!co) return { file, error: "noSheet" };
  const rows: ImpRow[] = co.data.map(({ n, v }) => {
    const d: Profile = { products: [], capacity: [] }, err: [string, string][] = [], warn: string[] = [], id = v.id || "", ex = id ? items.find(p => p.id === id) : undefined;
    if (id && !ex) err.push(["id", t("eNoId")]);
    for (const [k, x] of Object.entries(v)) { if (["id", "updated", "coname", "use"].includes(k)) continue;
      if ((sel as any)[k]) { const key = toKey(sel, k, x, ex && ex[k]); if (key == null) err.push([k, "“" + x + "” " + t("eList")]); else d[k] = key; }
      else if (k == "consent") { const y = yn(x); if (y == null) err.push([k, t("eCons")]); else d.consent = y; }
      else if (k == "plist") x.split(/[;\n፤]/).map(s => s.trim()).filter(Boolean).forEach(name => d.products!.push({ name }));
      else d[k] = XNUM.includes(k) ? String(x).replace(/,/g, "") : x; }
    return { n, sheet: co.sheet, id: ex ? ex.id! : "", d, err, warn, st: "", on: false };
  });
  const byId = new Map(rows.filter(r => r.id).map(r => [r.id, r])), byName = new Map<string, ImpRow>(); for (const r of rows) if (r.d.name && !byName.has(hn(r.d.name))) byName.set(hn(r.d.name), r);
  const unlinked: string[] = [];
  for (const s of found.filter(x => x.type != "co")) for (const { n, v } of s.data) { const r = (v.id && byId.get(v.id)) || (v.coname && byName.get(hn(v.coname)));
    if (!r || !v.pname) { unlinked.push(s.sheet + " " + n); continue; }
    if (s.type == "pr") { const o = r.d.products!.find(y => hn(y.name) == hn(v.pname)); if (o) { if (v.pdesc) o.description = v.pdesc; } else r.d.products!.push({ name: v.pname, description: v.pdesc || "" }); }
    else r.d.capacity!.push({ product: v.pname, unit: v.unit || "", installed: String(v.installed || "").replace(/,/g, ""), actual: String(v.actual || "").replace(/,/g, "") }); }
  const seen: { n: number; nn: string; ph: string[] }[] = [];
  for (const r of rows) { const ex = r.id ? items.find(p => p.id === r.id) : undefined, m = mergeRec(ex || {}, r.d);
    const parseErr = r.err.length; if (!parseErr) r.err.push(...vrec(m, lang, ecYear));
    for (const c of m.capacity || []) if (c.product && +(c.installed ?? 0) > 0 && +(c.actual ?? 0) > +(c.installed ?? 0)) r.warn.push(t("capWarn") + " " + c.product);
    const dup = dupes(m, ex && ex.id, items); for (const { p, w } of dup) r.warn.push(t("dupT") + ": " + p.name + " (" + w.map(t).join("፣ ") + ")");
    const nn = norm(m.name), ph = phones(m.phone), prev = seen.find(x => (nn && x.nn == nn) || ph.some(y => x.ph.includes(y)));
    if (prev) r.warn.push(fill(t("eRowDup"), prev.n)); seen.push({ n: r.n, nn, ph });
    if (ex) { r.chg = CO.filter(k => !["id", "updated"].includes(k) && String(m[k] ?? "") !== String(ex[k] ?? "")).map(k => lab(k, lang == "am" ? 0 : 1));
      if ((m.products || []).length != (ex.products || []).length || JSON.stringify(m.products) != JSON.stringify(ex.products || [])) r.chg.push(t("g3"));
      if (JSON.stringify(m.capacity) != JSON.stringify(ex.capacity || [])) r.chg.push(t("g4")); }
    if (ex && !parseErr && !r.chg!.length) r.err = [];
    r.st = r.err.length ? "err" : ex ? (r.chg!.length ? "upd" : "same") : dup.length || prev ? "dup" : "new"; r.on = r.st == "new" || r.st == "upd"; }
  return { file, rows, unlinked, updOk: false };
}
export const toSave = (imp: Imp | null) => (imp && imp.rows ? imp.rows.filter(r => r.on && !r.saved && (r.st == "new" || r.st == "dup" || (r.st == "upd" && imp.updOk))) : []);
export const fieldLabel = ([k, w]: [string, string], lang: Lang) => (k && (XS[k] || S[k]) ? lab(k, lang == "am" ? 0 : 1) + ": " : "") + w;
