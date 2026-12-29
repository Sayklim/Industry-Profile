"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React from "react";
import { hue, Profile } from "@idx/shared";
import { blobUrl } from "@/lib/api";
import { href } from "@/lib/nav";
import { useApp } from "@/lib/store";
import { Confirm, useDialog } from "./dialog";
import { Factory, Ico } from "./icons";
import { api } from "@/lib/api";

export const useGo = () => { const r = useRouter(); return (to: string) => r.push(href(to)); };
export const place = (p: Profile, opt: (k: string, v: any) => string) => [p.city, opt("region", p.region)].filter(Boolean).join(", ");
export function Logo({ p }: { p: Profile }) {
  const s = blobUrl(p.logo);
  return s ? <img className="thumb" src={s} alt="" /> : <div className="thumb">{(p.name || "?").slice(0, 1)}</div>;
}
export function useDelete() {
  const a = useApp(), dlg = useDialog(), go = useGo();
  return (p: Profile) => {
    if (!a.isAdmin) { a.toast(a.t("noPerm")); return; }
    dlg(close => <Confirm q={a.t("delQ")} name={p.name || ""} label={a.t("del")} cancel={a.t("cancel")} close={close} act={async () => {
      try { await api("DELETE", "profiles/" + encodeURIComponent(p.id!)); a.setItems(l => l.filter(x => x.id != p.id)); delete a.drafts.current["edit-" + p.id]; a.toast(a.t("deleted")); go("directory"); }
      catch { a.toast(a.t("fail")); }
    }} />);
  };
}
export function Card({ p }: { p: Profile }) {
  const a = useApp(), go = useGo(), del = useDelete();
  return <article className="card" style={{ ["--c" as any]: hue(a.sel, p.sector) }}>
    <div className="row"><Logo p={p} /><span className="sp" /><span className="chip">{a.opt("sector", p.sector)}</span></div>
    <h3>{p.name}</h3>
    <p>{[place(p, a.opt), a.opt("size", p.size)].filter(Boolean).join(" · ")}</p>
    <p className="upd">{a.t("updated")}: {a.date(p.updated)}</p>
    <div className="row"><button type="button" className="primary" onClick={() => go("profile-" + p.id)}>{a.t("view")}</button>
      {a.canWrite && <button type="button" onClick={() => go("edit-" + p.id)}>{a.t("edit")}</button>}
      {a.isAdmin && <button type="button" className="danger" onClick={() => del(p)}>{a.t("del")}</button>}</div>
  </article>;
}
export function EmptyBox() {
  const a = useApp(), go = useGo();
  return <div className="card empty"><Factory s={48} /><p>{a.t("empty")}</p>{a.canWrite && <button type="button" className="primary" onClick={() => go("new")}>{a.t("add")}</button>}</div>;
}
export function Denied() {
  const a = useApp(), go = useGo();
  if (!a.sessionReady) return <section><p>…</p></section>;
  return <section><div className="card empty"><Ico k="lock" s={40} /><p>{a.t("noPerm")}</p>
    <div className="row">{!a.user && <Link href="/login/"><button type="button" className="primary">{a.t("signIn")}</button></Link>}<button type="button" onClick={() => go("directory")}>{a.t("back")}</button></div></div></section>;
}
export function NotFound() {
  const a = useApp(), go = useGo();
  return <section>{a.ready ? <div className="card empty"><Ico k="search" s={40} /><p>{a.t("nomatch")}</p><button type="button" onClick={() => go("directory")}>{a.t("back")}</button></div> : <p>…</p>}</section>;
}
export function ByName({ p }: { p: Profile }) {
  const a = useApp(); React.useEffect(() => a.wantNames([p.updatedBy]), [p.updatedBy]); // eslint-disable-line
  const n = p.updatedBy && a.names[p.updatedBy];
  return n ? <span> · {a.t("by")}: {n}</span> : null;
}
/** Tables turn into labelled rows on phones: each cell gets its column's heading as data-l. */
export function STable({ head, rows, className = "stack" }: { head: React.ReactNode[]; rows: React.ReactNode[][]; className?: string }) {
  const labels = head.map(h => (typeof h == "string" ? h : ""));
  return <table className={className}><tbody><tr>{head.map((h, i) => <th key={i}>{h}</th>)}</tr>
    {rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} data-l={labels[j]}>{c}</td>)}</tr>)}</tbody></table>;
}
