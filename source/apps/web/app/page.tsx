"use client";
import { hue } from "@idx/shared";
import { Card, EmptyBox, useGo } from "@/components/bits";
import { useApp } from "@/lib/store";
import { NewsCard, pubNews } from "@/components/news";

export default function Home() {
  const a = useApp(), go = useGo();
  const sum = (k: string) => a.items.reduce((s, p) => s + (Number(p[k]) || 0), 0).toLocaleString("en");
  const recent = [...a.items].sort((x, y) => (y.updated || 0) - (x.updated || 0)).slice(0, 3), news = pubNews(a.news);
  return <>
    <div className="hero">
      <div><span className="eyebrow">{a.ct("brand")}</span><h1>{a.ct("hero")}</h1><p>{a.ct("sub")}</p>
        <div className="row"><button type="button" className="primary" onClick={() => { a.setF({ sector: "" }); go("directory"); }}>{a.t("browse")}</button>
          {a.canWrite && <button type="button" onClick={() => go("new")}>{a.t("add")}</button>}</div></div>
      <div className="sectors">{a.sel.sector.filter(o => !o[3]).map(o => <button key={o[0]} type="button" style={{ ["--c" as any]: hue(a.sel, o[0]) }}
        onClick={() => { a.setF({ q: "", region: "", size: "", sector: o[0] }); go("directory"); }}>
        <b>{a.ready ? String(a.items.filter(p => p.sector == o[0]).length) : "—"}</b>{a.opt("sector", o[0])}</button>)}</div>
    </div>
    <div className="stats">{([["nco", a.items.length], ["nsec", new Set(a.items.map(p => p.sector)).size], ["nemp", sum("employees")], ["nfem", sum("female")]] as [string, any][]).map(([k, v]) =>
      <div key={k}><b>{a.ready ? String(v) : "—"}</b>{a.t(k)}</div>)}</div>
    {news.length > 0 && <section><h2>{a.t("tNews")}</h2><div className="news">{news.slice(0, 3).map(n => <NewsCard key={n.id} n={n} />)}</div></section>}
    <section><h2>{a.ct("how")}</h2><div className="flow">{[1, 2, 3].map(i => <div key={i}><div className="num">{i}</div><h3>{a.ct("s" + i).replace(/^\d\.\s*/, "")}</h3>{a.ct("s" + i + "d")}</div>)}</div></section>
    {a.ct("about") && <section><h2>{a.ct("aboutT")}</h2><p className="about">{a.ct("about")}</p></section>}
    <section><h2>{a.t("recent")}</h2>{a.items.length ? <div className="grid">{recent.map(p => <Card key={p.id} p={p} />)}</div> : a.ready ? <EmptyBox /> : <p>…</p>}</section>
  </>;
}
