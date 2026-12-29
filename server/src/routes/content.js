// Company profiles, site content, announcements, images and health.
import { Router } from "express";
import multer from "multer";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pipeline } from "node:stream";
import { cleanList, cleanProfile, HOMEK, LONGK, makeSel, newId, safeUrl, str, vrec } from "../../../source/packages/shared/src/index.ts";
import { config } from "../config.js";
import { all, one } from "../db.js";
import { ApiError, clientIp, rank, role } from "../security.js";
import { audit, bump } from "../audit.js";

export const content = Router();
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const parse = (text, fallback = {}) => { try { return JSON.parse(text); } catch { return fallback; } };
const byId = (table, id) => (ID_RE.test(id) ? one(`SELECT * FROM \`${table}\` WHERE id = ?`, [id]) : null);
const upsert = (table, id, data, userId) => {
  const now = new Date();
  return all(`INSERT INTO \`${table}\` (id, data, created_at, updated_at, updated_by) VALUES (?)
    ON DUPLICATE KEY UPDATE data = VALUES(data), updated_at = VALUES(updated_at), updated_by = VALUES(updated_by)`, [[id, data, now, now, userId]]);
};

// ---- company profiles ----
const toOut = r => ({ ...parse(r.data), id: r.id, rev: r.rev, updated: r.updated_at.getTime(), ...(r.updated_by ? { updatedBy: r.updated_by } : {}) });
const cols = p => ({ name: (p.name || "").slice(0, 255), sector: (p.sector || "").slice(0, 190), region: (p.region || "").slice(0, 190), city: (p.city || "").slice(0, 190) });

/** Cleans and checks a profile with the same rules as the form; list fields must use the current lists. */
async function check(raw, existing) {
  const p = cleanProfile(raw), errors = vrec(p, "en"), docs = {};
  for (const s of await all("SELECT id, data FROM site WHERE id IN ('sector', 'region')")) docs[s.id] = cleanList(parse(s.data, null));
  const sel = makeSel(docs);
  for (const k of ["sector", "region", "size"]) {
    const v = p[k]; if (!v || (existing && existing[k] === v)) continue; // an older value the record already had is kept
    if (!sel[k].some(o => o[0] === v && !o[3])) errors.push([k, "is not in the list"]);
  }
  if (errors.length) throw new ApiError(400, "invalid", { fields: errors });
  return p;
}
const profileOr404 = async id => { const r = await byId("profiles", id); if (!r) throw new ApiError(404, "not_found"); return r; };

content.get("/profiles", role("public"), async (_req, res) => res.json((await all("SELECT * FROM profiles ORDER BY updated_at DESC")).map(toOut)));
content.get("/profiles/:id", role("public"), async (req, res) => res.json(toOut(await profileOr404(req.params.id))));

content.post("/profiles", role("editor"), async (req, res) => {
  const p = await check(req.body), id = newId(), now = new Date();
  await all("INSERT INTO profiles SET ?", [{ id, data: JSON.stringify({ ...p, updatedBy: req.me.id }), ...cols(p), created_at: now, updated_at: now, created_by: req.me.id, updated_by: req.me.id }]);
  await bump("profiles"); await audit(req.me.id, "create", "profiles", id, p.name ?? null, clientIp(req));
  res.status(201).json(toOut(await profileOr404(id)));
});

content.put("/profiles/:id", role("editor"), async (req, res) => {
  const cur = await profileOr404(req.params.id);
  const p = await check(req.body, toOut(cur)), base = req.body?.rev;
  if (base != null && Number(base) !== cur.rev) throw new ApiError(409, "conflict", { current: toOut(cur) });
  // "AND rev = ?" makes the check and the write one step, so two saves cannot both win.
  const done = await all("UPDATE profiles SET ?, rev = rev + 1 WHERE id = ? AND rev = ?",
    [{ data: JSON.stringify({ ...p, updatedBy: req.me.id }), ...cols(p), updated_at: new Date(), updated_by: req.me.id }, cur.id, cur.rev]);
  if (!done.affectedRows) throw new ApiError(409, "conflict");
  await bump("profiles"); await audit(req.me.id, "update", "profiles", cur.id, p.name ?? null, clientIp(req));
  res.json(toOut(await profileOr404(cur.id)));
});

content.delete("/profiles/:id", role("admin"), async (req, res) => {
  const cur = await profileOr404(req.params.id);
  await all("DELETE FROM profiles WHERE id = ?", [cur.id]);
  await bump("profiles"); await audit(req.me.id, "delete", "profiles", cur.id, cur.name, clientIp(req));
  res.json({ ok: true });
});

// ---- home text and the sector and region lists ----
const SITE_IDS = ["home", "sector", "region"];
const siteId = req => { if (!SITE_IDS.includes(req.params.id)) throw new ApiError(404, "not_found"); return req.params.id; };

content.get("/site", role("public"), async (_req, res) => {
  const out = { home: null, sector: null, region: null, updated: {} };
  for (const r of await all("SELECT * FROM site")) {
    if (!SITE_IDS.includes(r.id)) continue;
    const data = parse(r.data, null); if (data) { out[r.id] = data; out.updated[r.id] = r.updated_at.getTime(); }
  }
  res.json(out);
});

content.put("/site/:id", role("admin"), async (req, res) => {
  const id = siteId(req), body = req.body;
  let data;
  if (id == "home") {
    data = {};
    for (const k of HOMEK) { const v = body?.[k] || {}, max = LONGK.includes(k) ? 2000 : 200; data[k] = { am: str(v.am, max).trim(), en: str(v.en, max).trim() }; }
  } else {
    const items = cleanList({ items: Array.isArray(body?.items) ? body.items.slice(0, 300) : [] });
    if (!items) throw new ApiError(400, "invalid", { fields: [["items", "empty"]] });
    for (const x of items) { x.am = x.am.slice(0, 120); x.en = x.en.slice(0, 120); x.key = x.key.slice(0, 190); }
    if (new Set(items.map(x => x.am)).size != items.length) throw new ApiError(400, "invalid", { fields: [["items", "duplicate name"]] });
    // An item that records use cannot be removed (it can be hidden), so no record loses its label. id is "sector" or "region".
    const used = (await all(`SELECT DISTINCT \`${id}\` AS v FROM profiles`)).map(r => r.v).filter(Boolean);
    const cur = await one("SELECT data FROM site WHERE id = ?", [id]);
    const known = new Set(cur ? (cleanList(parse(cur.data, null)) || []).map(x => x.key) : []);
    const missing = used.filter(k => known.has(k) && !items.some(x => x.key === k));
    if (missing.length) throw new ApiError(400, "in_use", { keys: missing });
    data = { items };
  }
  data.updated = Date.now();
  await upsert("site", id, JSON.stringify(data), req.me.id);
  await bump("site"); await audit(req.me.id, "update", "site", id, null, clientIp(req));
  res.json(data);
});

content.delete("/site/:id", role("admin"), async (req, res) => {
  const id = siteId(req);
  await all("DELETE FROM site WHERE id = ?", [id]);
  await bump("site"); await audit(req.me.id, "restore", "site", id, null, clientIp(req));
  res.json({ ok: true });
});

// ---- announcements ----
function cleanNews(b) {
  const d = { titleAm: str(b?.titleAm, 300).trim(), titleEn: str(b?.titleEn, 300).trim(), bodyAm: str(b?.bodyAm, 3000).trim(), bodyEn: str(b?.bodyEn, 3000).trim(),
    link: str(b?.link, 500).trim(), published: b?.published !== false, date: Number.isFinite(+b?.date) && +b.date > 0 ? Math.floor(+b.date) : Date.now(), updated: Date.now() };
  if (!d.titleAm && !d.titleEn) throw new ApiError(400, "invalid", { fields: [["title", "eTitle"]] });
  if (d.link && !safeUrl(d.link)) throw new ApiError(400, "invalid", { fields: [["link", "eLink"]] });
  return d;
}
async function writeNews(req, res, id, action) {
  const d = cleanNews(req.body);
  await upsert("news", id, JSON.stringify(d), req.me.id);
  await bump("news"); await audit(req.me.id, action, "news", id, d.titleAm || d.titleEn, clientIp(req));
  res.status(action == "create" ? 201 : 200).json({ ...d, id });
}

content.get("/news", role("public"), async (req, res) => {
  const list = (await all("SELECT id, data FROM news")).map(r => { const d = parse(r.data, null); return d && { ...d, id: r.id }; }).filter(Boolean);
  res.json(rank(req.me?.role) >= 3 ? list : list.filter(n => n.published));
});
content.post("/news", role("admin"), (req, res) => writeNews(req, res, newId("n"), "create"));
content.put("/news/:id", role("admin"), async (req, res) => {
  if (!(await byId("news", req.params.id))) throw new ApiError(404, "not_found");
  await writeNews(req, res, req.params.id, "update");
});
content.delete("/news/:id", role("admin"), async (req, res) => {
  if (!(await byId("news", req.params.id))) throw new ApiError(404, "not_found");
  await all("DELETE FROM news WHERE id = ?", [req.params.id]);
  await bump("news"); await audit(req.me.id, "delete", "news", req.params.id, null, clientIp(req));
  res.json({ ok: true });
});

// ---- images: only real PNG, JPEG or WebP files (checked by their first bytes), stored under a random name ----
const uploadDir = () => path.join(config.dataDir, "uploads");
function sniff(b) {
  if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (b.length > 3 && b[0] == 0xff && b[1] == 0xd8 && b[2] == 0xff) return "image/jpeg";
  if (b.length > 12 && b.subarray(0, 4).toString("latin1") == "RIFF" && b.subarray(8, 12).toString("latin1") == "WEBP") return "image/webp";
  return null;
}
const receive = multer({ storage: multer.memoryStorage(), limits: { fileSize: config.uploadMaxMb * 1024 * 1024, files: 1 } }).single("file");

content.post("/uploads", role("editor"), receive, async (req, res) => {
  const f = req.file;
  if (!f) throw new ApiError(400, "invalid", { fields: [["file", "missing"]] });
  const mime = sniff(f.buffer); if (!mime) throw new ApiError(415, "bad_image");
  const id = randomBytes(16).toString("base64url");
  await fs.promises.mkdir(uploadDir(), { recursive: true });
  await fs.promises.writeFile(path.join(uploadDir(), id), f.buffer, { mode: 0o640 });
  await all("INSERT INTO uploads (id, mime, size, created_at, created_by) VALUES (?)", [[id, mime, f.size, new Date(), req.me.id]]);
  await audit(req.me.id, "upload", "uploads", id, `${mime} ${f.size}`, clientIp(req));
  res.status(201).json({ id, mime, size: f.size });
});

content.get("/uploads/:id", role("public"), async (req, res) => {
  const u = /^[A-Za-z0-9_-]{8,40}$/.test(req.params.id) ? await one("SELECT id, mime FROM uploads WHERE id = ?", [req.params.id]) : null;
  const file = u && path.join(uploadDir(), u.id);
  if (!file || !fs.existsSync(file)) throw new ApiError(404, "not_found");
  res.set({ "Content-Type": u.mime, "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox", "Cache-Control": "public, max-age=31536000, immutable" });
  // pipeline closes both sides on failure; an unhandled stream error would stop the whole app.
  pipeline(fs.createReadStream(file), res, () => {});
});

// ---- change counters, names, health ----
content.get("/rev", role("public"), async (_req, res) => {
  const out = { profiles: 0, site: 0, news: 0, users: 0 };
  for (const r of await all("SELECT coll, rev FROM revisions")) out[r.coll] = r.rev;
  res.json(out);
});
content.get("/names", role("viewer"), async (req, res) => {
  const ids = String(req.query.ids ?? "").split(",").map(s => s.trim()).filter(s => /^[\w-]{1,32}$/.test(s)).slice(0, 200);
  const users = ids.length ? await all("SELECT id, name FROM users WHERE id IN (?)", [ids]) : [];
  res.json(Object.fromEntries(users.map(u => [u.id, u.name])));
});
content.get("/health", role("none"), async (_req, res) => {
  let db = false; try { await all("SELECT 1"); db = true; } catch {}
  res.status(db ? 200 : 503).json({ ok: db, db, store: "database", storeOk: db });
});
