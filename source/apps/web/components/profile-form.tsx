"use client";
// The 7-step add/edit form, with the same checks as the original page: per-field reasons, duplicate warning (never blocks),
// a capacity warning, a review step and consent. The server checks the same rules again before it saves.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { AREA, choices, dupes, ecYearOf, fieldProblem, fill, GROUPS, HINT, NUM, Profile, YEARS } from "@idx/shared";
import { api, ApiErr } from "@/lib/api";
import { useApp } from "@/lib/store";
import { place, useGo } from "./bits";

const ecYear = ecYearOf();
type D = Profile & { products: any[]; capacity: any[] };
const REQUIRED = new Set(["name", "sector", "region", "signer", "signerRole"]);

export function ProfileForm({ dkey, orig }: { dkey: string; orig?: Profile }) {
  const a = useApp(), go = useGo(), t = a.t;
  const saved = a.drafts.current[dkey];
  const [d, setD] = useState<D>(() => saved?.d || { ...JSON.parse(JSON.stringify(orig || {})), products: orig?.products ? JSON.parse(JSON.stringify(orig.products)) : [], capacity: orig?.capacity ? JSON.parse(JSON.stringify(orig.capacity)) : [] });
  const [at, setAt] = useState<number>(saved?.step || 0), [err, setErr] = useState(""), [bad, setBad] = useState<Set<string>>(new Set());
  const [baseRev] = useState<number | undefined>(() => saved?.baseRev ?? orig?.rev); // the version this edit started from
  const [dupOk, setDupOk] = useState(false), [busy, setBusy] = useState(0), [saving, setSaving] = useState(false), [up, setUp] = useState<Record<string, string>>({});
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => { a.drafts.current[dkey] = { d, step: at, baseRev }; }, [d, at, dkey, baseRev]); // eslint-disable-line
  const set = (k: string, v: any) => { setD(x => ({ ...x, [k]: v })); setErr(""); setBad(b => { if (!b.has(k)) return b; const n = new Set(b); n.delete(k); return n; }); };
  const setRow = (list: "products" | "capacity", i: number, k: string, v: any) => setD(x => { const l = x[list].slice(); l[i] = { ...l[i], [k]: v }; return { ...x, [list]: l }; });
  const dups = useMemo(() => dupes(d, orig?.id, a.items), [d.name, d.phone, d.email, d.website, a.items]); // eslint-disable-line
  const capBad = (d.capacity as any[]).filter((x: any) => x.product && +x.installed > 0 && +x.actual > +x.installed);
  const label = (k: string) => t(k);

  const upload = async (file: File, done: (id: string) => void, slot: string) => {
    setBusy(n => n + 1); setUp(u => ({ ...u, [slot]: t("uploading") }));
    try { const fd = new FormData(); fd.append("file", file); const r = await api("POST", "uploads", fd); done(r.id); setUp(u => ({ ...u, [slot]: "✓" })); }
    catch { setUp(u => ({ ...u, [slot]: t("upFail") })); } finally { setBusy(n => n - 1); }
  };
  const Upload = ({ value, onId, slot, text }: { value?: string; onId: (id: string) => void; slot: string; text: string }) =>
    <label key={slot}>{text}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => { const f = e.target.files?.[0]; if (f) upload(f, onId, slot); }} /><span>{up[slot] ?? (value ? "✓" : "")}</span></label>;

  const field = (k: string) => {
    const inv = bad.has(k) ? "true" : "false";
    if (k == "sector" || k == "region" || k == "size") return <label key={k}>{label(k)}<select data-k={k} aria-invalid={inv} value={d[k] || ""} required={k != "size"} onChange={e => set(k, e.target.value)}><option value="">—</option>{choices(a.sel, k, d[k]).map(o => <option key={o[0]} value={o[0]}>{a.opt(k, o[0])}</option>)}</select></label>;
    const area = AREA.includes(k), num = NUM.includes(k), yr = YEARS.includes(k);
    const props = { "data-k": k, "aria-invalid": inv as any, value: d[k] ?? "", onChange: (e: any) => set(k, e.target.value), required: REQUIRED.has(k) };
    return <label key={k} className={area ? "wide" : undefined}>{label(k)}{area ? <textarea {...props} /> :
      <input {...props} type={num ? "number" : k == "email" ? "email" : k == "phone" ? "tel" : "text"} min={num ? (yr ? 1850 : 0) : undefined} max={k == "local" ? 100 : yr ? ecYear : undefined} step={num ? (k == "local" ? "any" : "1") : undefined} placeholder={HINT[k]} />}</label>;
  };
  const grid = (keys: string[], extra?: React.ReactNode) => <div className="fields">{keys.map(field)}{extra}</div>;
  const rows = (list: "products" | "capacity", build: (o: any, i: number) => React.ReactNode, addLabel: string) => <div>
    {d[list].map((o, i) => <div className="line" key={i}><div className="fields">{build(o, i)}</div><button type="button" className="danger" onClick={() => setD(x => ({ ...x, [list]: x[list].filter((_: any, j: number) => j != i) }))}>{t("remove")}</button></div>)}
    <button type="button" onClick={() => setD(x => ({ ...x, [list]: [...x[list], {}] }))}>{t(addLabel)}</button></div>;
  const inp = (list: "products" | "capacity", i: number, o: any, k: string, text: string, number = false) =>
    <label key={k}>{text}<input data-k={list + "." + i + "." + k} aria-invalid={bad.has(list + "." + i + "." + k) ? "true" : "false"} type={number ? "number" : "text"} min={number ? 0 : undefined} step={number ? "any" : undefined} value={o[k] ?? ""} onChange={e => setRow(list, i, k, e.target.value)} /></label>;
  const capNote = capBad.length ? <p className="note warn">{t("capWarn")} {capBad.map(x => x.product).join("፣ ")}</p> : null;

  const steps: [string, React.ReactNode, string[]][] = [
    ["g1", grid([...GROUPS[0][1], "founded", "started", "ownership", "legal"], Upload({ value: d.logo, slot: "logo", text: t("logo"), onId: id => set("logo", id) })), [...GROUPS[0][1], "founded", "started", "ownership", "legal"]],
    ["g2", grid(["overview", "vision", "mission", "values"]), ["overview", "vision", "mission", "values"]],
    ["g3", <>{rows("products", (o, i) => <>{inp("products", i, o, "name", t("pname"))}{inp("products", i, o, "description", t("pdesc"))}{Upload({ value: o.image, slot: "p" + i, text: t("pimage"), onId: id => setRow("products", i, "image", id) })}</>, "addP")}
      <h3>{t("g4")}</h3>{rows("capacity", (o, i) => <>{inp("capacity", i, o, "product", t("pname"))}{inp("capacity", i, o, "unit", t("unit"))}{inp("capacity", i, o, "installed", t("installed"), true)}{inp("capacity", i, o, "actual", t("actual"), true)}</>, "addC")}
      <label>{t("dataYear")}<input data-k="dataYear" aria-invalid={bad.has("dataYear") ? "true" : "false"} type="number" min={1850} max={ecYear} step="1" value={d.dataYear ?? ""} onChange={e => set("dataYear", e.target.value)} /></label>{capNote}</>, ["dataYear"]],
    ["g5", grid(GROUPS[2][1]), GROUPS[2][1]], ["g6", grid(GROUPS[3][1]), GROUPS[3][1]], ["g7", grid(GROUPS[4][1]), GROUPS[4][1]],
    ["g8", <><h3>{t("review")}</h3>{capNote}<dl>{GROUPS.flatMap(g => g[1]).map(k => <React.Fragment key={k}><dt>{t(k).replace(" *", "")}</dt><dd>{a.opt(k, d[k]) || "—"}</dd></React.Fragment>)}
      <dt>{t("g3")}</dt><dd>{d.products.map(x => x.name).filter(Boolean).join("፣ ") || "—"}</dd></dl>
      <div className="fields"><label>{t("signer")}<input data-k="signer" required aria-invalid={bad.has("signer") ? "true" : "false"} value={d.signer ?? ""} onChange={e => set("signer", e.target.value)} /></label>
        <label>{t("signerRole")}<input data-k="signerRole" required aria-invalid={bad.has("signerRole") ? "true" : "false"} value={d.signerRole ?? ""} onChange={e => set("signerRole", e.target.value)} /></label></div>
      <label className="check"><input data-k="consent" type="checkbox" required aria-invalid={bad.has("consent") ? "true" : "false"} checked={!!d.consent} onChange={e => set("consent", e.target.checked)} /> {t("consent")}</label></>, ["signer", "signerRole", "consent"]],
  ];
  const last = steps.length - 1, step = Math.min(at, last);
  const show = (i: number) => { setAt(i); setErr(""); };

  /** Checks one step; shows the first problem with its field's name and focuses that field. */
  function check(i: number) {
    const keys = steps[i][2], probs: [string, string][] = [];
    for (const k of keys) {
      if (k == "consent") { if (!d.consent) probs.push([k, t("eReq")]); continue; }
      const p = fieldProblem(k, d[k], a.lang, ecYear, REQUIRED.has(k)); if (p) probs.push([k, p]);
    }
    if (steps[i][0] == "g3") (d.capacity as any[]).forEach((r: any, j: number) => { for (const f of ["installed", "actual"]) { const p = fieldProblem(f, r[f], a.lang, ecYear); if (p) probs.push(["capacity." + j + "." + f, p]); } });
    let msg = "";
    if (probs.length) { const [k, w] = probs[0], base = k.includes(".") ? k.split(".")[2] : k; msg = t("bad") + " " + t(base).replace(" *", "").trim().slice(0, 60) + ": " + w; }
    else if (steps[i][0] == "g5" && d.female && d.employees && +d.female > +d.employees) { msg = t("femErr"); probs.push(["female", msg]); }
    setBad(new Set(probs.map(p => p[0])));
    if (msg) { setAt(i); setErr(msg); setTimeout(() => (formRef.current?.querySelector(`[data-k="${probs[0][0]}"]`) as HTMLElement | null)?.focus(), 0); }
    return !msg;
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) { setErr(t("uploading")); return; }
    if (step < last) { if (check(step)) show(step + 1); return; }
    for (let i = 0; i <= last; i++) if (!check(i)) return;
    if (dups.length && !dupOk) { setDupOk(true); setErr(t("dupT")); document.getElementById("dupbox")?.scrollIntoView?.({ block: "center" }); return; }
    const body: any = { ...d, name: (d.name || "").trim(), city: (d.city || "").trim(), products: d.products.filter(x => x.name), capacity: d.capacity.filter(x => x.product) };
    delete body.id; delete body.updated; delete body.updatedBy;
    setSaving(true);
    try {
      const r: Profile = orig ? await api("PUT", "profiles/" + encodeURIComponent(orig.id!), { ...body, rev: baseRev }) : await api("POST", "profiles", body);
      a.setItems(l => { const i = l.findIndex(x => x.id == r.id); if (i < 0) return [...l, r]; const n = l.slice(); n[i] = r; return n; });
      delete a.drafts.current[dkey]; a.toast(t("saved")); go("profile-" + r.id);
    } catch (x) {
      const er = x as ApiErr;
      if (er.code == "conflict") setErr(t("conflict"));
      else if (er.code == "invalid" && er.data?.fields) setErr(t("invalid") + " " + er.data.fields.map((f: string[]) => t(f[0]).replace(" *", "") + ": " + f[1]).join("; "));
      else if (er.status == 401 || er.status == 403) setErr(t("noPerm"));
      else setErr(t("fail"));
      setSaving(false);
    }
  }
  return <section><h1>{orig ? t("edit") + ": " + orig.name : t("add")}</h1>
    <form ref={formRef} noValidate onSubmit={submit}>
      <div className="note">{t("guide")}</div>
      {dups.length > 0 && <div id="dupbox" className="note warn" role="status"><b>{t("dupT")}</b><div>{t("dupD")}</div>
        <ul>{dups.map(({ p, w }) => <li key={p.id}><a href={"/profile/?id=" + encodeURIComponent(p.id!)}>{p.name}</a> ({place(p, a.opt) || "—"}) · {w.map(t).join("፣ ")}</li>)}</ul></div>}
      <progress max={steps.length} value={step + 1} />
      <div className="row steps">{steps.map(([g], i) => <button key={g} type="button" title={t(g)} aria-label={t(g)} className={i == step ? "primary" : ""} aria-current={i == step ? "step" : "false"} onClick={() => show(i)}>{i + 1}</button>)}</div>
      <p aria-live="polite">{t("step")} {step + 1}/{steps.length} · {t(steps[step][0])}</p>
      {steps.map(([g, el], i) => <fieldset key={g} hidden={i != step}><legend>{t(g)}</legend>{el}</fieldset>)}
      <p className="err" role="alert">{err}</p>
      <div className="row actions">
        <button type="button" disabled={!step} onClick={() => show(step - 1)}>{t("prev")}</button>
        {step < last && <button type="button" className="primary" onClick={() => { if (check(step)) show(step + 1); }}>{t("next")}</button>}
        {step == last && <button type="submit" className="primary" disabled={saving}>{saving ? t("saving") : t(dupOk && dups.length ? "saveAnyway" : "save")}</button>}
        <span className="sp" /><button type="button" onClick={() => { delete a.drafts.current[dkey]; go(orig ? "profile-" + orig.id : "directory"); }}>{t("cancel")}</button>
      </div>
    </form></section>;
}
