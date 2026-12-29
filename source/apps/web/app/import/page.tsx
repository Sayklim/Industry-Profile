"use client";
// Bulk import from Excel (.xlsx) or CSV with a checked preview. Nothing is saved until "Save"; import never deletes,
// and existing records change only when the update box is ticked. The server checks each record again.
import React, { useState } from "react";
import { book, buildImport, fieldLabel, fill, ImpRow, mergeRec, parseCSV, S, sheetsOf, toSave, vrec } from "@idx/shared";
import { Denied, useGo } from "@/components/bits";
import { api, ApiErr } from "@/lib/api";
import { download, loadXL } from "@/lib/files";
import { useApp } from "@/lib/store";

export default function Import() {
  const a = useApp(), go = useGo(), t = a.t, imp = a.imp, [st, setSt] = useState(""), [prog, setProg] = useState(""), [, force] = useState(0);
  if (!a.canWrite) return <Denied />;
  const ctx = { lang: a.lang, sel: a.sel, items: a.items, brand: a.ct("brand") };
  const template = async () => { a.toast(t("preparing")); try { const X = await loadXL(), wb = book(X, [], ctx); download("industry-directory-template.xlsx", new Blob([await wb.xlsx.writeBuffer()])); } catch { a.toast(t("libFail")); } };
  const read = async (file: File) => {
    setSt(t("reading"));
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error("big");
      let sheets;
      if (/\.csv$/i.test(file.name) || file.type == "text/csv") sheets = [{ name: file.name, rows: parseCSV(await file.text()) }];
      else if (/\.xlsx$/i.test(file.name)) { const X = await loadXL().catch(() => { throw new Error("xl"); }), wb = new X.Workbook(); try { await wb.xlsx.load(await file.arrayBuffer()); } catch { throw new Error("bad"); } sheets = sheetsOf(wb); }
      else throw new Error("type");
      const r = buildImport(sheets, file.name, ctx); a.setImp(r); setSt(r.error ? t(r.error) : "");
    } catch (x: any) { const m = x?.message; setSt(m == "xl" ? t("libFail") : m == "type" ? t("badType") : m == "big" ? t("tooBig") : t("badFile")); }
  };
  const save = async () => {
    if (!imp) return; const todo = toSave(imp); if (!todo.length) return;
    imp.busy = true; force(x => x + 1); let ok = 0, bad = 0, i = 0;
    for (const r of todo) { i++; setProg(t("saving") + " " + i + "/" + todo.length);
      const ex = r.id ? a.items.find(p => p.id === r.id) : undefined; if (r.id && !ex) { r.fail = 1; bad++; continue; }
      const m = mergeRec(ex || {}, r.d); if (vrec(m, a.lang).length) { r.fail = 1; bad++; continue; }
      const body = { ...m, name: String(m.name).trim(), products: (m.products || []).filter(x => x.name), capacity: (m.capacity || []).filter(x => x.product) };
      delete (body as any).updated; delete (body as any).updatedBy;
      try { const rec = ex ? await api("PUT", "profiles/" + encodeURIComponent(ex.id!), { ...body, rev: ex.rev }) : await api("POST", "profiles", body);
        r.saved = rec.id; r.fail = 0; ok++; a.setItems(l => { const j = l.findIndex(x => x.id == rec.id); if (j < 0) return [...l, rec]; const n = l.slice(); n[j] = rec; return n; }); }
      catch (x) { r.fail = 1; bad++; if ([401, 403].includes((x as ApiErr).status)) break; } }
    imp.busy = false; setProg(""); a.toast(fill(t("impDone"), ok, bad)); force(x => x + 1);
  };
  const ST: Record<string, string> = { new: "stNew", upd: "stUpd", dup: "stDup", err: "stErr", same: "stSame" };
  const R = imp?.rows || [], c = (s: string) => R.filter(r => r.st == s).length, n = toSave(imp).length;
  const row = (r: ImpRow) => { const dis = r.st == "err" || r.st == "same" || !!r.saved || (r.st == "upd" && !imp!.updOk);
    return <tr key={r.n} className={"st-" + r.st}><td data-l={t("rowL")}>{r.n}</td>
      <td data-l={t("inc")}><input type="checkbox" aria-label={t("inc") + " " + r.n} disabled={dis} checked={r.on && !dis} onChange={e => { r.on = e.target.checked; force(x => x + 1); }} /></td>
      <td data-l={t("colName")}>{r.saved ? <a href={"/profile/?id=" + encodeURIComponent(r.saved)} onClick={e => { e.preventDefault(); go("profile-" + r.saved); }}>{r.d.name || "—"}</a> : r.d.name || "—"}<div className="upd">{[r.d.city, a.opt("region", r.d.region)].filter(Boolean).join(", ")}</div></td>
      <td data-l={t("stat")}><span className="badge">{r.saved ? "✓ " + t("saved") : r.fail ? t("fail").split(/[.።]/)[0] : t(ST[r.st])}</span></td>
      <td data-l={t("notes")}><ul>{r.err.map((e, i) => <li key={"e" + i} className="err">{fieldLabel(e, a.lang)}</li>)}{r.warn.map((w, i) => <li key={"w" + i}>{w}</li>)}
        {r.chg && r.chg.length ? <li>{t("chg")} {r.chg.slice(0, 6).join("፣ ") + (r.chg.length > 6 ? " …" : "")}</li> : null}</ul></td></tr>; };
  return <section className="imp"><h1>{t("impT")}</h1>
    <ol className="note">{(S.impSteps as string[][]).map((x, i) => <li key={i}>{x[a.lang == "am" ? 0 : 1]}</li>)}</ol>
    <div className="row"><button type="button" onClick={template}>{t("tmpl")}</button>
      <label className="pick">{t("pick")}<input type="file" accept=".xlsx,.csv" disabled={!a.ready || a.loadError} onChange={e => { const f = e.target.files?.[0]; if (f) read(f); }} /></label></div>
    <p role="status">{st}</p>
    {imp?.rows && <div><h2>{imp.file}</h2><p>{fill(t("sumT"), R.length, c("new"), c("upd"), c("dup"), c("err"), c("same"))}</p>
      {imp.unlinked!.length > 0 && <p className="note warn">{t("unlinked")} {imp.unlinked!.slice(0, 12).join("፣ ") + (imp.unlinked!.length > 12 ? " …" : "")}</p>}
      {c("upd") > 0 && <label className="check note"><input type="checkbox" checked={!!imp.updOk} onChange={e => { imp.updOk = e.target.checked; force(x => x + 1); }} /> {t("updOk")}</label>}
      <div className="tbl"><table className="stack"><tbody><tr>{["rowL", "inc", "colName", "stat", "notes"].map(k => <th key={k}>{t(k)}</th>)}</tr>{R.map(row)}</tbody></table></div>
      <div className="row actions"><button type="button" className="primary" disabled={!n || !!imp.busy} onClick={save}>{fill(t("impSave"), n)}</button>
        <button type="button" onClick={() => { a.setImp(null); setSt(""); }}>{t("cancel")}</button><span className="sp" /><p role="status">{prog}</p></div></div>}
  </section>;
}
