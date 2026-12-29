"use client";
// Content management (admin only): home page text, the sector and region lists, and announcements.
// The server also refuses these saves for anyone who is not an admin.
import React, { useState } from "react";
import { HOMEK, isoDay, listOf, ListItem, LONGK, S, safeUrl, str } from "@idx/shared";
import { Denied } from "@/components/bits";
import { Confirm, useDialog } from "@/components/dialog";
import { useNt } from "@/components/news";
import { api, ApiErr } from "@/lib/api";
import { News, useApp } from "@/lib/store";

const savedAt = (ms: number | undefined, a: ReturnType<typeof useApp>) => (ms ? <p className="upd">{a.t("lastSaved")}: {a.date(ms)}</p> : null);

function HomeAdmin() {
  const a = useApp(), dlg = useDialog();
  const init = () => Object.fromEntries(HOMEK.map(k => { const v = (a.cms.home && typeof a.cms.home[k] == "object" && a.cms.home[k]) || {}, dv = (i: number) => (S[k] ? S[k][i].replace(/^\d\.\s*/, "") : "");
    return [k, { am: str(v.am) || dv(0), en: str(v.en) || dv(1) }]; })) as Record<string, { am: string; en: string }>;
  const [w, setW] = useState(init), [busy, setBusy] = useState(false);
  const pair = (k: string) => <div key={k}><h3>{a.t("L" + k)}</h3><div className="bi">{(["am", "en"] as const).map(l => <label key={l}>{a.t(l)}{LONGK.includes(k)
    ? <textarea value={w[k][l]} maxLength={2000} lang={l} onChange={e => setW(x => ({ ...x, [k]: { ...x[k], [l]: e.target.value } }))} />
    : <input value={w[k][l]} maxLength={200} lang={l} onChange={e => setW(x => ({ ...x, [k]: { ...x[k], [l]: e.target.value } }))} />}</label>)}</div></div>;
  const groups: [string, string[]][] = [["lgHero", ["brand", "hero", "sub"]], ["lgHow", ["how", "s1", "s1d", "s2", "s2d", "s3", "s3d"]], ["lgAbout", ["aboutT", "about"]]];
  return <form noValidate onSubmit={async e => { e.preventDefault(); setBusy(true);
    try { await api("PUT", "site/home", Object.fromEntries(HOMEK.map(k => [k, { am: w[k].am.trim(), en: w[k].en.trim() }]))); await a.reload("site"); a.toast(a.t("saved")); } catch { a.toast(a.t("fail")); } setBusy(false); }}>
    {savedAt(a.cmsAt.home, a)}{groups.map(([g, ks]) => <fieldset key={g}><legend>{a.t(g)}</legend>{ks.map(pair)}</fieldset>)}
    <div className="row actions"><button type="submit" className="primary" disabled={busy}>{a.t("save")}</button><button type="button" onClick={() => setW(init())}>{a.t("discard")}</button><span className="sp" />
      {a.cms.home && <button type="button" className="danger" onClick={() => dlg(close => <Confirm q={a.t("restoreQ")} name={a.t("tHome")} label={a.t("restore")} cancel={a.t("cancel")} close={close}
        act={async () => { try { await api("DELETE", "site/home"); await a.reload("site"); a.toast(a.t("saved")); } catch { a.toast(a.t("fail")); } }} />)}>{a.t("restore")}</button>}</div></form>;
}

function ListAdmin({ k }: { k: "sector" | "region" }) {
  const a = useApp(), dlg = useDialog();
  const [w, setW] = useState<ListItem[]>(() => listOf(k, a.cms).map(x => ({ ...x }))), [err, setErr] = useState(""), [na, setNa] = useState(""), [ne, setNe] = useState(""), [busy, setBusy] = useState(false);
  const used = (v: string) => a.items.filter(p => p[k] === v).length;
  const upd = (i: number, p: Partial<ListItem>) => setW(l => l.map((x, j) => (j == i ? { ...x, ...p } : x)));
  const mv = (i: number, j: number) => setW(l => { const n = l.slice(); [n[i], n[j]] = [n[j], n[i]]; return n; });
  const add = () => { const am = na.trim(); if (!am) { setErr(a.t("eAm")); return; }
    if (w.some(x => x.key === am || x.am.trim() === am)) { setErr(a.t("eDupItem") + ": " + am); return; }
    setW(l => [...l, { key: am, am, en: ne.trim(), hidden: false }]); setNa(""); setNe(""); setErr(""); };
  const title = a.t(k == "sector" ? "tSec" : "tReg");
  return <form noValidate onSubmit={async e => { e.preventDefault();
    const seen = new Set<string>(); for (const x of w) { const am = x.am.trim(); if (!am) { setErr(a.t("eAm")); return; } if (seen.has(am)) { setErr(a.t("eDupItem") + ": " + am); return; } seen.add(am); }
    setErr(""); setBusy(true);
    try { await api("PUT", "site/" + k, { items: w.map(x => ({ key: x.key, am: x.am.trim(), en: x.en.trim(), hidden: !!x.hidden })) }); await a.reload("site"); a.toast(a.t("saved")); }
    catch (x) { a.toast((x as ApiErr).code == "in_use" ? a.t("listNote") : a.t("fail")); } setBusy(false); }}>
    <p className="note">{a.t("listNote")}</p>{savedAt(a.cmsAt[k], a)}
    <fieldset><legend>{title}</legend>
      {w.map((x, i) => { const n = used(x.key); return <div key={x.key} className={"li" + (x.hidden ? " off" : "")}><span className="n">{i + 1}</span>
        <input value={x.am} aria-label={a.t("am") + " " + (i + 1)} placeholder={a.t("am")} maxLength={120} lang="am" onChange={e => upd(i, { am: e.target.value })} />
        <input value={x.en} aria-label={a.t("en") + " " + (i + 1)} placeholder={a.t("en")} maxLength={120} lang="en" onChange={e => upd(i, { en: e.target.value })} />
        <div className="row"><span className="badge">{a.ready ? n + " " + a.t("found") : "…"}</span>{x.hidden && <span className="badge">{a.t("hiddenL")}</span>}
          <button type="button" onClick={() => upd(i, { hidden: !x.hidden })}>{x.hidden ? a.t("unhide") : a.t("hide")}</button>
          <button type="button" aria-label={a.t("up")} title={a.t("up")} disabled={!i} onClick={() => mv(i - 1, i)}>↑</button>
          <button type="button" aria-label={a.t("down")} title={a.t("down")} disabled={i == w.length - 1} onClick={() => mv(i, i + 1)}>↓</button>
          {a.ready && !n && <button type="button" className="danger" onClick={() => setW(l => l.filter((_, j) => j != i))}>{a.t("del")}</button>}</div></div>; })}
      <h3>{a.t("newItem")}</h3>
      <div className="li"><span className="n">+</span>
        <input placeholder={a.t("am")} aria-label={a.t("newItem") + " · " + a.t("am")} maxLength={120} lang="am" value={na} onChange={e => setNa(e.target.value)} onKeyDown={e => { if (e.key == "Enter") { e.preventDefault(); add(); } }} />
        <input placeholder={a.t("en")} aria-label={a.t("newItem") + " · " + a.t("en")} maxLength={120} lang="en" value={ne} onChange={e => setNe(e.target.value)} onKeyDown={e => { if (e.key == "Enter") { e.preventDefault(); add(); } }} />
        <div className="row"><button type="button" onClick={add}>{a.t("addItem")}</button></div></div></fieldset>
    <p className="err" role="alert">{err}</p>
    <div className="row actions"><button type="submit" className="primary" disabled={busy}>{a.t("save")}</button><button type="button" onClick={() => setW(listOf(k, a.cms).map(x => ({ ...x })))}>{a.t("discard")}</button><span className="sp" />
      {a.cms[k] && <button type="button" className="danger" onClick={() => dlg(close => <Confirm q={a.t("restoreQ")} name={title} label={a.t("restore")} cancel={a.t("cancel")} close={close}
        act={async () => { try { await api("DELETE", "site/" + k); await a.reload("site"); a.toast(a.t("saved")); } catch { a.toast(a.t("fail")); } }} />)}>{a.t("restore")}</button>}</div></form>;
}

function NewsForm({ n0, done }: { n0: Partial<News>; done: () => void }) {
  const a = useApp(), [n, setN] = useState<Partial<News>>(n0), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const f2 = (k: keyof News, area: boolean, l?: "am" | "en") => <label>{a.t(k == "link" ? "nLink" : String(k).startsWith("title") ? "nTitle" : "nBody") + (l ? " (" + a.t(l) + ")" : "")}
    {area ? <textarea value={str(n[k])} maxLength={3000} lang={l} onChange={e => setN(x => ({ ...x, [k]: e.target.value }))} /> : <input value={str(n[k])} maxLength={300} lang={l} type={k == "link" ? "url" : undefined} onChange={e => setN(x => ({ ...x, [k]: e.target.value }))} />}</label>;
  return <form noValidate onSubmit={async e => { e.preventDefault();
    if (!str(n.titleAm).trim() && !str(n.titleEn).trim()) { setErr(a.t("eTitle")); return; }
    const link = str(n.link).trim(); if (link && !safeUrl(link)) { setErr(a.t("eLink")); return; }
    setErr(""); setBusy(true);
    const body = { titleAm: str(n.titleAm).trim(), titleEn: str(n.titleEn).trim(), bodyAm: str(n.bodyAm).trim(), bodyEn: str(n.bodyEn).trim(), link, published: n.published !== false, date: n.date || Date.now() };
    try { await (n.id ? api("PUT", "news/" + encodeURIComponent(n.id), body) : api("POST", "news", body)); await a.reload("news"); a.toast(a.t("saved")); done(); } catch { setErr(a.t("fail")); setBusy(false); } }}>
    <fieldset><legend>{a.t("tNews")}</legend><div className="fields">
      <label>{a.t("nDate")}<input type="date" value={isoDay(n.date)} onChange={e => { const v = Date.parse(e.target.value + "T09:00:00+03:00"); if (!isNaN(v)) setN(x => ({ ...x, date: v })); }} /></label>
      <label className="check"><input type="checkbox" checked={n.published !== false} onChange={e => setN(x => ({ ...x, published: e.target.checked }))} /> {a.t("nPub")}</label>
      {f2("titleAm", false, "am")}{f2("titleEn", false, "en")}<div className="wide">{f2("bodyAm", true, "am")}</div><div className="wide">{f2("bodyEn", true, "en")}</div><div className="wide">{f2("link", false)}</div></div></fieldset>
    <p className="err" role="alert">{err}</p>
    <div className="row actions"><button type="submit" className="primary" disabled={busy}>{a.t("save")}</button><button type="button" onClick={done}>{a.t("cancel")}</button></div></form>;
}

function NewsAdmin() {
  const a = useApp(), dlg = useDialog(), nt = useNt(), [ed, setEd] = useState<Partial<News> | null>(null);
  if (ed) return <NewsForm n0={ed} done={() => setEd(null)} />;
  const list = [...a.news].sort((x, y) => (y.date || 0) - (x.date || 0));
  return <div><div className="row"><button type="button" className="primary" onClick={() => setEd({ titleAm: "", titleEn: "", bodyAm: "", bodyEn: "", link: "", published: true, date: Date.now() })}>{a.t("newNews")}</button></div><p />
    {list.length ? <div className="news">{list.map(n => <article key={n.id} className="card"><div className="row"><time>{a.date(n.date)}</time><span className="sp" />{!n.published && <span className="badge">{a.t("draftL")}</span>}</div>
      <h3>{nt(n, "title") || "—"}</h3><p className="about">{nt(n, "body")}</p>
      <div className="row"><button type="button" onClick={() => setEd({ ...n })}>{a.t("edit")}</button>
        <button type="button" className="danger" onClick={() => dlg(close => <Confirm q={a.t("delNewsQ")} name={nt(n, "title") || "—"} label={a.t("del")} cancel={a.t("cancel")} close={close}
          act={async () => { try { await api("DELETE", "news/" + encodeURIComponent(n.id)); await a.reload("news"); a.toast(a.t("deleted")); } catch { a.toast(a.t("fail")); } }} />)}>{a.t("del")}</button></div></article>)}</div>
      : <p>{a.t("noNews")}</p>}</div>;
}

export default function Admin() {
  const a = useApp(), [tab, setTab] = useState<"home" | "sector" | "region" | "news">("home");
  if (!a.isAdmin) return <Denied />;
  const tabs: [typeof tab, string][] = [["home", "tHome"], ["sector", "tSec"], ["region", "tReg"], ["news", "tNews"]];
  return <section className="adm"><h1>{a.t("cmsT")}</h1><p className="note">{a.t("cmsNote")}</p>
    <div className="row" role="tablist">{tabs.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab == k} className={tab == k ? "primary" : undefined} onClick={() => setTab(k)}>{a.t(l)}</button>)}</div>
    {tab == "home" ? <HomeAdmin key={"h" + (a.cmsAt.home || 0)} /> : tab == "news" ? <NewsAdmin /> : <ListAdmin key={tab + (a.cmsAt[tab] || 0)} k={tab} />}</section>;
}
