// Domain logic shared by the web app and the API: lists, validation, duplicate check, import/export rules and
// dashboard maths. Ported line by line from the original single-page artifact so both sides apply the same rules.
import { S } from "./strings.js";

export type Lang = "am" | "en";
export type Row = [key: string, am: string, en: string, hidden?: boolean];
export interface ListItem { key: string; am: string; en: string; hidden: boolean }
export interface Product { name?: string; description?: string; image?: string }
export interface Capacity { product?: string; unit?: string; installed?: string | number; actual?: string | number }
export interface Profile {
  id?: string; name?: string; sector?: string; size?: string; region?: string; city?: string; logo?: string;
  products?: Product[]; capacity?: Capacity[]; consent?: boolean; updated?: number; updatedBy?: string; rev?: number;
  [k: string]: any;
}
export interface Sel { size: Row[]; sector: Row[]; region: Row[] }

export const tr = (k: string, lang: Lang): string => { const v = S[k]; return v ? v[lang == "am" ? 0 : 1] : k; };
export const fill = (s: string, ...a: any[]) => s.replace(/\{(\d)\}/g, (_m, i) => String(a[+i] ?? ""));

// Default sector and region lists. The admin can change them on the content page; these are the fallback.
export const DEF: Record<"sector" | "region", [string, string][]> = {
  sector: [["ምግብና መጠጥ", "Food and beverage"], ["ጨርቃጨርቅና አልባሳት", "Textile and apparel"], ["ቆዳና የቆዳ ውጤቶች", "Leather"], ["ኬሚካልና ኮንስትራክሽን ግብዓት", "Chemical and construction inputs"], ["ብረታ ብረትና ኢንጂነሪንግ", "Metal and engineering"], ["ፋርማሲዩቲካልና የሕክምና ግብዓቶች", "Pharmaceutical and medical supplies"], ["ኤሌክትሪክና ኤሌክትሮኒክስ", "Electrical and electronics"], ["እንጨት፣ ወረቀትና የቤት ዕቃ", "Wood, paper and furniture"], ["ሌላ", "Other"]],
  // Ethiopia's 12 regional states and 2 chartered cities. The Amharic name is the stored value.
  region: [["አዲስ አበባ ከተማ አስተዳደር", "Addis Ababa City Administration"], ["ድሬዳዋ ከተማ አስተዳደር", "Dire Dawa City Administration"], ["አፋር ክልል", "Afar Region"], ["አማራ ክልል", "Amhara Region"], ["ቤኒሻንጉል ጉሙዝ ክልል", "Benishangul-Gumuz Region"], ["ማዕከላዊ ኢትዮጵያ ክልል", "Central Ethiopia Region"], ["ጋምቤላ ክልል", "Gambela Region"], ["ሐረሪ ክልል", "Harari Region"], ["ኦሮሚያ ክልል", "Oromia Region"], ["ሲዳማ ክልል", "Sidama Region"], ["ሶማሌ ክልል", "Somali Region"], ["ደቡብ ኢትዮጵያ ክልል", "South Ethiopia Region"], ["ደቡብ ምዕራብ ኢትዮጵያ ሕዝቦች ክልል", "South West Ethiopia Peoples' Region"], ["ትግራይ ክልል", "Tigray Region"]],
};
export const SIZE: Row[] = [["አነስተኛ", "Small"], ["መካከለኛ", "Medium"], ["ከፍተኛ", "Large"]].map(([a, e]) => [a, a, e] as Row);
export const HOMEK = ["brand", "hero", "sub", "how", "s1", "s1d", "s2", "s2d", "s3", "s3d", "aboutT", "about"] as const;
export const LONGK = ["sub", "s1d", "s2d", "s3d", "about"];
export const str = (v: unknown, max = 4000) => (typeof v == "string" ? v.slice(0, max) : "");

export function cleanList(doc: any): ListItem[] | null {
  const a = doc && Array.isArray(doc.items) ? doc.items : null; if (!a) return null;
  const seen = new Set<string>(), out: ListItem[] = [];
  for (const x of a) { const k = str(x && x.key).trim(), am = str(x && x.am).trim(); if (!k || !am || seen.has(k)) continue; seen.add(k); out.push({ key: k, am, en: str(x.en).trim(), hidden: !!x.hidden }); }
  return out.length ? out : null;
}
export const listOf = (k: "sector" | "region", cms: { sector?: ListItem[] | null; region?: ListItem[] | null }) =>
  cms[k] || DEF[k].map(([am, en]) => ({ key: am, am, en, hidden: false }));
export const makeSel = (cms: { sector?: ListItem[] | null; region?: ListItem[] | null }): Sel => ({
  size: SIZE,
  sector: listOf("sector", cms).map(x => [x.key, x.am, x.en, x.hidden] as Row),
  region: listOf("region", cms).map(x => [x.key, x.am, x.en, x.hidden] as Row),
});
export const choices = (sel: Sel, k: keyof Sel, cur?: string) => sel[k].filter(o => !o[3] || o[0] === cur);
export const optLabel = (sel: Sel, k: string, v: any, lang: Lang): string => {
  const o = ((sel as any)[k] as Row[] | undefined || []).find(x => x[0] === v);
  return o ? (lang == "am" ? o[1] : o[2] || o[1]) : v == null ? "" : String(v);
};

export const GROUPS: [string, string[]][] = [["g1", ["name", "sector", "size", "region", "city"]], ["g2", ["overview", "vision", "mission", "values", "founded", "started", "ownership", "legal"]], ["g5", ["employees", "female", "local", "materials", "technology"]], ["g6", ["domestic", "export", "certs", "csr", "awards", "partner"]], ["g7", ["address", "phone", "email", "website", "hours", "contactPerson"]]];
export const AREA = ["overview", "vision", "mission", "values", "materials", "technology", "domestic", "export", "certs", "csr", "awards", "partner"];
export const NUM = ["employees", "female", "local", "founded", "started"];
export const YEARS = ["founded", "started", "dataYear"];
// Current Ethiopian (E.C.) year; it changes on Meskerem 1 (about Sept 11).
export const ecYearOf = (n = new Date()) => { const y = n.getFullYear(); return n >= new Date(y, 8, 11) ? y - 7 : y - 8; };
export const HINT: Record<string, string> = { phone: "+251 911 234 567", email: "info@example.com", website: "www.example.com" };
export const TEXT_FIELDS = [...new Set([...GROUPS.flatMap(g => g[1]), "dataYear", "signer", "signerRole"])].filter(k => !["sector", "size", "region"].includes(k));
export const HUES = ["#0b5c75", "#b4572a", "#2f8fa8", "#1f7a4d", "#8a5a00", "#5cc0dc", "#e69a6c", "#4a5a67", "#7c93a3"];
export const hue = (sel: Sel, v?: string) => HUES[Math.max(0, sel.sector.findIndex(o => o[0] === v)) % HUES.length];

// ---- data quality ----
export const parts = (s?: string) => (s || "").split(/[,;/፣]/).map(x => x.trim()).filter(Boolean);
export const digits = (s?: string) => (s || "").replace(/\D/g, "");
export const V: Record<string, (v: string) => string> = {
  name: v => (v.length < 2 ? "eLen" : ""),
  phone: v => (parts(v).every(x => /^\+?[\d\s\-().]+$/.test(x) && [4, 5, 9, 10, 11, 12, 13].includes(digits(x).length)) ? "" : "ePhone"),
  email: v => (parts(v).every(x => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(x)) ? "" : "eEmail"),
  website: v => (/^(https?:\/\/)?([\w-]+\.)+[a-z]{2,}(\/\S*)?$/i.test(v) ? "" : "eWeb"),
};
export const REQ = ["name", "sector", "region", "signer", "signerRole", "consent"];

/** Field rules of the form, as [field, message] pairs. Used by the form, the import preview and the server. */
export function vrec(m: Profile, lang: Lang, ecYear = ecYearOf()): [string, string][] {
  const t = (k: string) => tr(k, lang), e: [string, string][] = [], s = (k: string) => String(m[k] ?? "").trim();
  for (const k of REQ) if (k == "consent" ? m.consent !== true : !s(k)) e.push([k, t("eReq")]);
  if (s("name") && V.name(s("name"))) e.push(["name", t("eLen")]);
  for (const k of ["phone", "email", "website"]) if (s(k) && V[k](s(k))) e.push([k, t(V[k](s(k)))]);
  const num = (k: string, lo: number, hi: number | null, int: boolean, v = s(k)) => {
    if (!v) return; const n = +v;
    if (isNaN(n)) e.push([k, t("eNum")]); else if (int && !Number.isInteger(n)) e.push([k, t("eInt")]);
    else if (hi != null && (n < lo || n > hi)) e.push([k, fill(t("eRange"), lo, hi)]); else if (n < lo) e.push([k, fill(t("eMin"), lo)]);
  };
  num("employees", 0, null, true); num("female", 0, null, true); num("local", 0, 100, false); for (const k of YEARS) num(k, 1850, ecYear, true);
  if (s("female") && s("employees") && +s("female") > +s("employees")) e.push(["female", t("femErr")]);
  for (const r of m.capacity || []) for (const f of ["installed", "actual"] as const) { const v = String(r[f] ?? "").trim(); if (v && (isNaN(+v) || +v < 0)) e.push([f, (r.product || "") + " · " + fill(t("eMin"), 0)]); }
  return e;
}
/** One field's problem for the step-by-step form (same rules as vrec). */
export function fieldProblem(k: string, raw: unknown, lang: Lang, ecYear = ecYearOf(), required = false): string {
  const t = (x: string) => tr(x, lang), v = String(raw ?? "").trim();
  if (!v) return required ? t("eReq") : "";
  const yr = YEARS.includes(k);
  if (NUM.includes(k) || yr || k == "installed" || k == "actual") {
    const n = +v; if (isNaN(n)) return t("eNum");
    const int = k != "local" && k != "installed" && k != "actual";
    if (int && !Number.isInteger(n)) return t("eInt");
    const lo = yr ? 1850 : 0, hi = k == "local" ? 100 : yr ? ecYear : null;
    if (hi != null && (n < lo || n > hi)) return fill(t("eRange"), lo, hi); if (n < lo) return fill(t("eMin"), lo); return "";
  }
  return V[k] && V[k](v) ? t(V[k](v)) : "";
}

// ---- duplicates: warn, never block ----
export const norm = (s?: string) => (s || "").toLowerCase().replace(/ኃ\/የተ\/የግ\/ማ|ኃላፊነቱ የተወሰነ የግል ማኅበር|አክሲዮን ማኅበር|አ\.ማ\.?|ፋብሪካ|ኢንዱስትሪ/g, " ").replace(/\b(p\.?l\.?c|s\.?c|ltd|share company|private limited company|company|co|factory|industry|industries|manufacturing)\b\.?/g, " ").replace(/[^\p{L}\p{N}]+/gu, "");
export function lev(a: string, b: string) { let p = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] == b[j - 1] ? 0 : 1)); p = c; } return p[b.length]; }
export const similar = (a: string, b: string) => !!a && !!b && (a == b || (Math.min(a.length, b.length) >= 4 && (a.includes(b) || b.includes(a))) || (Math.max(a.length, b.length) >= 5 && 1 - lev(a, b) / Math.max(a.length, b.length) >= 0.85));
export const phones = (s?: string) => parts(s).map(digits).filter(x => x.length >= 9).map(x => x.slice(-9));
export const mails = (s?: string) => parts(s).map(x => x.toLowerCase()).filter(x => x.includes("@"));
export const domain = (s?: string) => (s || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split(/[/?#]/)[0];
export function dupes(d: Profile, self: string | undefined, items: Profile[]) {
  const ph = phones(d.phone), em = mails(d.email), dm = domain(d.website), n = norm(d.name);
  return items.filter(p => p.id != self).map(p => {
    const w: string[] = [];
    if (similar(n, norm(p.name))) w.push("dupName");
    if (ph.some(x => phones(p.phone).includes(x))) w.push("dupPhone");
    if (em.some(x => mails(p.email).includes(x))) w.push("dupEmail");
    if (dm && dm == domain(p.website)) w.push("dupWeb");
    return w.length ? { p, w } : null;
  }).filter(Boolean) as { p: Profile; w: string[] }[];
}

// ---- dates ----
export const fmtDate = (ms: number | undefined | null, lang: Lang) => ms ? new Intl.DateTimeFormat(lang == "am" ? "am-ET-u-ca-ethiopic" : "en-GB", { dateStyle: "medium", timeZone: "Africa/Addis_Ababa" }).format(ms) : "—";
export const isoDay = (ms?: number) => new Date((ms || Date.now()) + 3 * 3600e3).toISOString().slice(0, 10);
export const safeUrl = (u: unknown) => (typeof u == "string" && /^https:\/\/[^\s<>"']+$/i.test(u) ? u : null);
export const newId = (p = "p") => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// ---- numbers for the profile and the dashboard ----
export const nv = (v: unknown) => { const s = String(v ?? "").replace(/,/g, "").trim(); if (!s) return null; const n = Number(s); return isFinite(n) && n >= 0 ? n : null; };
export const fmtN = (n: number | null) => (n == null ? "—" : (Math.round(n * 10) / 10).toLocaleString("en"));
export const pc = (a: number, b: number, d = 1) => (b > 0 ? Math.round((a / b) * 100 * 10 ** d) / 10 ** d + "%" : "—");
export const txt = (v: unknown) => String(v ?? "").trim();
export const median = (a: number[]) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export const pct = (r: Capacity) => (Number(r.installed) > 0 && r.actual !== "" && r.actual != null ? Math.round((Number(r.actual) / Number(r.installed)) * 1000) / 10 + "%" : "—");
