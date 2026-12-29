"use client";
import { useSearchParams } from "next/navigation";
import React, { Suspense } from "react";
import { fmtN, GROUPS, nv, pct } from "@idx/shared";
import { ByName, Logo, NotFound, place, STable, useDelete, useGo } from "@/components/bits";
import { blobUrl } from "@/lib/api";
import { useApp } from "@/lib/store";

function View() {
  const a = useApp(), go = useGo(), del = useDelete(), id = useSearchParams().get("id") || "", p = a.items.find(x => x.id == id);
  if (!p) return <NotFound />;
  const dl = (keys: string[]) => <dl>{keys.map(k => <React.Fragment key={k}><dt>{a.t(k).replace(" *", "")}</dt><dd>{a.opt(k, p[k]) || "—"}</dd></React.Fragment>)}</dl>;
  const sec = (title: string, ...c: React.ReactNode[]) => <section className="panel"><h2>{a.t(title)}</h2>{c}</section>;
  return <>
    <section><div className="row"><button type="button" onClick={() => go("directory")}>← {a.t("back")}</button><span className="sp" />
      {a.canWrite && <button type="button" className="primary" onClick={() => go("edit-" + p.id)}>{a.t("edit")}</button>}
      {a.isAdmin && <button type="button" className="danger" onClick={() => del(p)}>{a.t("del")}</button>}</div></section>
    <div className="cover"><div className="band" /><div className="in"><Logo p={p} /><h1>{p.name}</h1>
      <div className="row">{[a.opt("sector", p.sector), a.opt("size", p.size), place(p, a.opt)].filter(Boolean).map(x => <span key={x} className="chip">{x}</span>)}</div></div></div>
    <section><div className="grid">{["employees", "female", "local"].map(k => { const n = nv(p[k]); return <div key={k} className="card kpi"><b>{n == null ? String(p[k] || "—") : fmtN(n) + (k == "local" ? "%" : "")}</b>{a.t(k)}</div>; })}</div></section>
    {sec("g2", dl(GROUPS[1][1]))}{p.dataYear ? <p>{a.t("dataYear")}: {p.dataYear}</p> : null}
    {(p.products || []).length > 0 && sec("g3", <div className="grid" key="g">{p.products!.map((x, i) => <div key={i} className="card">{blobUrl(x.image) && <img className="pimg" src={blobUrl(x.image)!} alt={x.name || ""} />}<h3>{x.name}</h3><p>{x.description}</p></div>)}</div>)}
    {(p.capacity || []).length > 0 && sec("g4", <div className="tbl" key="c"><STable head={["pname", "unit", "installed", "actual", "use"].map(k => a.t(k))} rows={p.capacity!.map(r => [r.product, r.unit, r.installed, r.actual, pct(r)].map(v => String(v || "—")))} /></div>)}
    {sec("g5", dl(GROUPS[2][1]))}{sec("g6", dl(GROUPS[3][1]))}{sec("g7", dl(GROUPS[4][1]))}
    <p>{a.t("updated")}: {a.date(p.updated)}<ByName p={p} /></p>
    {p.signer ? <p>{a.t("g8")}: {p.signer}{p.signerRole ? " · " + p.signerRole : ""}</p> : null}
  </>;
}
export default function Page() { return <Suspense fallback={<p>…</p>}><View /></Suspense>; }
