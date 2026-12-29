"use client";
import React, { useState } from "react";
import { book, csvOf, fileName, Profile, tsvOf } from "@idx/shared";
import { ByName, Card, EmptyBox, place, STable, useDelete, useGo } from "@/components/bits";
import { Ico } from "@/components/icons";
import { useApp } from "@/lib/store";
import { download, loadXL } from "@/lib/files";

export default function Directory() {
  const a = useApp(), go = useGo(), del = useDelete(), f = a.f;
  const q = f.q.toLowerCase();
  let r = [...a.items].sort((x, y) => (y.updated || 0) - (x.updated || 0)).filter(p => (!f.sector || p.sector == f.sector) && (!f.region || p.region == f.region) && (!f.size || p.size == f.size)
    && (!q || [p.name, p.city, ...(p.products || []).map(x => x.name)].join(" ").toLowerCase().includes(q)));
  if (f.sort == "name") r.sort((x, y) => (x.name || "").localeCompare(y.name || "", a.lang));
  a.shown.current = r;
  const any = !!(f.q || f.sector || f.region || f.size), clearAll = () => a.setF({ q: "", sector: "", region: "", size: "" });
  // Visible items, hidden items that records still use, then any old free-text value as typed.
  const filt = (k: "sector" | "region") => [...a.sel[k].filter(o => !o[3] || a.items.some(p => p[k] === o[0])).map(o => o[0]), ...new Set(a.items.map(p => p[k]).filter(v => v && !a.sel[k].some(o => o[0] === v)))].map(v => [v, a.opt(k, v)] as [string, string]);
  const sel = (k: "sector" | "region" | "size", first: string, opts: [string, string][]) =>
    <select aria-label={first} value={f[k]} onChange={e => a.setF({ [k]: e.target.value })}><option value="">{first}</option>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>;
  const [busy, setBusy] = useState(false);
  const xport = async (kind: "xlsx" | "csv") => {
    const list = a.shown.current.slice();
    if (kind == "csv") return download(fileName("csv"), new Blob([csvOf(list, a.sel)], { type: "text/csv;charset=utf-8" }));
    a.toast(a.t("preparing")); setBusy(true);
    try { const X = await loadXL(), wb = book(X, list, { lang: a.lang, sel: a.sel, items: a.items, brand: a.ct("brand") }); download(fileName("xlsx"), new Blob([await wb.xlsx.writeBuffer()], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })); }
    catch { a.toast(a.t("libFail")); } finally { setBusy(false); }
  };
  const copy = async () => { try { await navigator.clipboard.writeText(tsvOf(a.shown.current, a.sel)); a.toast(a.t("copied")); } catch { a.toast(a.t("fail")); } };
  const table = () => <div className="tbl"><STable head={[...["name", "sector", "region", "employees", "updated"].map(k => a.t(k).replace(" *", "")), ""]}
    rows={r.map((p: Profile) => [<a key="n" href={"/profile/?id=" + encodeURIComponent(p.id!)} onClick={e => { e.preventDefault(); go("profile-" + p.id); }}>{p.name}</a>,
      a.opt("sector", p.sector) || "—", place(p, a.opt) || "—", String(p.employees || "—"), <>{a.date(p.updated)}<ByName p={p} /></>,
      <div className="row" key="b"><button type="button" onClick={() => go("profile-" + p.id)}>{a.t("view")}</button>{a.canWrite && <button type="button" onClick={() => go("edit-" + p.id)}>{a.t("edit")}</button>}{a.isAdmin && <button type="button" className="danger" onClick={() => del(p)}>{a.t("del")}</button>}</div>])} /></div>;
  return <section>
    <h1>{a.t("dir")}</h1>
    <div className="filters">
      <input type="search" placeholder={a.t("search")} aria-label={a.t("search")} value={f.q} onChange={e => a.setF({ q: e.target.value })} />
      {sel("sector", a.t("allSec"), filt("sector"))}{sel("region", a.t("allReg"), filt("region"))}{sel("size", a.t("allSize"), a.sel.size.map(o => [o[0], a.opt("size", o[0])]))}
      <select aria-label={a.t("sort")} value={f.sort} onChange={e => a.setF({ sort: e.target.value as any })}><option value="new">{a.t("sortNew")}</option><option value="name">{a.t("sortName")}</option></select>
    </div>
    <div className="row xp"><span className="kpi">{a.t("exportT")}:</span>
      <button type="button" disabled={busy} onClick={() => xport("xlsx")}>Excel</button><button type="button" onClick={() => xport("csv")}>CSV</button>
      <button type="button" onClick={copy}>{a.t("copyT")}</button>
      <span className="sp" />{a.canWrite && <button type="button" onClick={() => go("import")}>{a.t("imp")}</button>}</div>
    <div className="row"><div className="toggle" role="group" aria-label={a.t("layout")}>{(["cards", "table"] as const).map(m => <button key={m} type="button" aria-pressed={String(a.mode == m) as any} onClick={() => a.setMode(m)}>{a.t(m)}</button>)}</div>
      <span className="sp" /><p role="status">{a.ready ? r.length + " " + a.t("found") : ""}</p>{any && <button type="button" onClick={clearAll}>{a.t("clearF")}</button>}</div>
    <div>{!r.length ? (!a.ready ? <p>…</p> : a.items.length ? <div className="card empty"><Ico k="search" s={40} /><p>{a.t("nomatch")}</p><button type="button" onClick={clearAll}>{a.t("clearF")}</button></div> : <EmptyBox />)
      : a.mode == "table" ? table() : <div className="grid">{r.map(p => <Card key={p.id} p={p} />)}</div>}</div>
  </section>;
}
