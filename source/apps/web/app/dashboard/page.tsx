"use client";
// Read-only figures from the registered profiles, scoped by the sector, region and size filters shared with the directory.
// Market, certifications and ownership are free text, so they are counted per company. Capacity units differ, so
// utilization is one ratio per product line and never summed.
import React from "react";
import { fill, fmtN, median, nv, pc, Profile, txt } from "@idx/shared";
import { EmptyBox, place, STable, useGo } from "@/components/bits";
import { useApp } from "@/lib/store";

interface BarRow { label: string; value: number; show?: string; tl?: string; key?: string }
function RBars({ rows, pick, t }: { rows: BarRow[]; pick?: (k: string) => void; t: (k: string) => string }) {
  const max = Math.max(0, ...rows.map(r => r.value));
  return <div className="bars">{rows.map((r, i) => { const show = r.show || fmtN(r.value), can = !!(pick && r.key);
    const inner = <><span className="bl">{r.label}</span><span className="bt"><span className="bf" style={{ ["--p" as any]: max ? r.value / max : 0 }} /><span className="bv">{show}</span></span></>;
    return can ? <button key={i} type="button" className="brow" data-tv={show} data-tl={r.tl || r.label} aria-label={r.label + ": " + show + ". " + t("toDir")} onClick={() => pick!(r.key!)}>{inner}</button>
      : <div key={i} className="brow" data-tv={show} data-tl={r.tl || r.label}>{inner}</div>; })}</div>;
}
function SBars({ rows, keys }: { rows: { label: string; parts: number[]; total: number }[]; keys: { label: string; c: string }[] }) {
  const max = Math.max(0, ...rows.map(r => r.total));
  return <div><ul className="lg">{keys.map(k => <li key={k.label}><i style={{ background: `var(--${k.c})` }} />{k.label}</li>)}</ul>
    <div className="bars">{rows.map((r, i) => <div key={i} className="brow" data-tv={fmtN(r.total)} data-tl={r.label + " · " + keys.map((k, j) => k.label + " " + fmtN(r.parts[j])).join(" · ")}>
      <span className="bl">{r.label}</span><span className="bt"><span className="bf sb" style={{ ["--p" as any]: max ? r.total / max : 0 }}>
        {r.parts.map((v, j) => v > 0 ? <span key={j} style={{ flex: v + " 1 0", background: `var(--${keys[j].c})` }} /> : null)}</span><span className="bv">{fmtN(r.total)}</span></span></div>)}</div></div>;
}
function Seg({ parts, total }: { parts: { label: string; value: number; c: string }[]; total: number }) {
  return <div><div className="seg" role="img" aria-label={parts.map(x => x.label + ": " + x.value + " (" + pc(x.value, total, 0) + ")").join("; ")}>
    {parts.filter(x => x.value > 0).map(x => { const s = x.value / total; return <span key={x.label} tabIndex={0} style={{ flex: s + " 1 0", background: `var(--${x.c})`, color: `var(--${x.c}i)` }} data-tv={x.value + " · " + pc(x.value, total, 0)} data-tl={x.label}>{s >= 0.14 ? pc(x.value, total, 0) : ""}</span>; })}</div>
    <ul className="lg">{parts.map(x => <li key={x.label}><i style={{ background: `var(--${x.c})` }} />{x.label + " · " + x.value}</li>)}</ul></div>;
}

export default function Dashboard() {
  const a = useApp(), go = useGo(), t = a.t, f = a.f, items = a.items;
  const head = <><h1>{t("dashT")}</h1><p className="upd">{t("dashSub")}</p></>;
  if (!a.ready) return <section>{head}<p>…</p></section>;
  if (!items.length) return <section>{head}<EmptyBox /></section>;
  const L = items.filter(p => (!f.sector || p.sector == f.sector) && (!f.region || p.region == f.region) && (!f.size || p.size == f.size)), N = L.length, any = !!(f.sector || f.region || f.size);
  const clear = () => a.setF({ sector: "", region: "", size: "" });
  const fo = (k: "sector" | "region" | "size") => [...a.sel[k].filter(o => !o[3] || items.some(p => p[k] === o[0])).map(o => o[0]), ...new Set(items.map(p => p[k]).filter(v => v && !a.sel[k].some(o => o[0] === v)))] as string[];
  const sel = (k: "sector" | "region" | "size", first: string) => <select aria-label={first} value={f[k]} onChange={e => a.setF({ [k]: e.target.value })}><option value="">{first}</option>{fo(k).map(v => <option key={v} value={v}>{a.opt(k, v)}</option>)}</select>;
  const top = <section>{head}<div className="filters dfl">{sel("sector", t("allSec"))}{sel("region", t("allReg"))}{sel("size", t("allSize"))}{any && <button type="button" onClick={clear}>{t("clearF")}</button>}</div>
    <p role="status">{N + " " + t("found") + (any ? " (" + t("filtered") + ")" : "")}</p>{items.length < 5 && <p className="note">{fill(t("few"), items.length)}</p>}</section>;
  if (!N) return <>{top}<div className="card empty"><p>{t("nomatch")}</p><button type="button" onClick={clear}>{t("clearF")}</button></div></>;
  const toDir = (k: "sector" | "region") => (v: string) => { a.setF({ q: "", [k]: v }); go("directory"); };
  const cover = (n: number, of = N) => fill(t("rep"), n, of);
  const tview = (heads: string[], rows: (string | number)[][]) => rows.length ? <details className="tv"><summary>{t("asTable")}</summary><div className="tbl"><STable className="stack" head={heads} rows={rows.map(r => r.map(v => (v == null || v === "" ? "—" : String(v))))} /></div></details> : null;
  const chart = (title: string, sub: string | null, body: React.ReactNode, table: React.ReactNode, wide = false) => <div className={"card chart" + (wide ? " wide" : "")}><h2>{title}</h2>{sub && <p className="upd">{sub}</p>}{body || <p className="nodata">{t("noData")}</p>}{body ? table : null}</div>;
  // Workforce: totals from companies that gave employees; female share only where both numbers are given.
  let emp = 0, empN = 0, fe = 0, feBase = 0; const ws = new Map<string, { e: number; f: number; o: number; u: number; n: number }>();
  for (const p of L) { const e = nv(p.employees), w = nv(p.female); if (e == null) continue; emp += e; empN++; const g = ws.get(p.sector || "") || { e: 0, f: 0, o: 0, u: 0, n: 0 }; g.e += e; g.n++;
    if (w != null && e > 0) { const x = Math.min(w, e); fe += x; feBase += e; g.f += x; g.o += e - x; } else g.u += e; ws.set(p.sector || "", g); }
  const lines: { p: Profile; r: any; u: number }[] = []; for (const p of L) for (const r of p.capacity || []) { const i = nv(r.installed), ac = nv(r.actual); if (i && i > 0 && ac != null) lines.push({ p, r, u: ac / i }); }
  const lineCos = new Set(lines.map(x => x.p.id)).size, med = median(lines.map(x => x.u));
  const exp = L.filter(p => txt(p.export)).length, dom = L.filter(p => !txt(p.export) && txt(p.domestic)).length, certCos = L.filter(p => txt(p.certs));
  const kpi = (label: string, value: string, sub?: string, meter?: number | null) => <div className="kt" key={label}><span className="kl">{label}</span><b>{value}</b>{sub && <span className="ks">{sub}</span>}
    {meter != null && <div className="meter" role="img" aria-label={label + " " + value}><i style={{ width: Math.min(100, meter * 100) + "%" }} /></div>}</div>;
  const byList = (k: "sector" | "region") => { const m = new Map<string, number>(); for (const p of L) { const v = p[k] || ""; m.set(v, (m.get(v) || 0) + 1); }
    const order = (v: string) => { const i = a.sel[k].findIndex(o => o[0] === v); return v ? (i < 0 ? 999 : i) : 1e4; };
    return [...m].sort((x, y) => y[1] - x[1] || order(x[0]) - order(y[0])).map(([v, n]) => ({ key: v, label: v ? a.opt(k, v) : t("lNone"), value: n })); };
  const groups = (vals: string[], topN: number): BarRow[] => { const m = new Map<string, BarRow>(); for (const v of vals) { const k = v.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ""); if (!k) continue; const g = m.get(k); if (g) g.value++; else m.set(k, { label: v.replace(/\s+/g, " "), value: 1 }); }
    const all = [...m.values()].sort((x, y) => y.value - x.value || x.label.localeCompare(y.label)); if (all.length <= topN) return all;
    const rest = all.slice(topN - 1); return [...all.slice(0, topN - 1), { label: t("oOther"), value: rest.reduce((s, x) => s + x.value, 0), tl: t("oOther") + ": " + rest.map(x => x.label).join("፣ ") }]; };
  const sec = byList("sector"), reg = byList("region");
  const sz = [...a.sel.size.map((o, i) => ({ label: a.opt("size", o[0]), value: L.filter(p => p.size === o[0]).length, c: "o" + (i + 1) })), { label: t("lNone"), value: L.filter(p => !a.sel.size.some(o => o[0] === p.size)).length, c: "v0" }];
  const own = groups(L.map(p => txt(p.ownership)).filter(Boolean), 6), ownN = L.filter(p => txt(p.ownership)).length;
  const wrows = [...ws].filter(([, g]) => g.e > 0).sort((x, y) => y[1].e - x[1].e).map(([k, g]) => ({ label: k ? a.opt("sector", k) : t("lNone"), parts: [g.f, g.o, g.u], total: g.e, g }));
  const wkeys = [{ label: t("lFem"), c: "v2" }, { label: t("lOth"), c: "v1" }, { label: t("lNs"), c: "v0" }].filter((_k, i) => wrows.some(r => r.parts[i] > 0) || i < 2);
  const wsel = wrows.map(r => ({ ...r, parts: r.parts.slice(0, wkeys.length) }));
  const band = (u: number) => (u < 0.5 ? 0 : u < 0.75 ? 1 : u <= 1 ? 2 : 3), bands = ["b1", "b2", "b3", "b4"].map((k, i) => ({ label: t(k), value: lines.filter(x => band(x.u) == i).length }));
  const mk = [{ label: t("lExp"), value: exp, c: "v1" }, { label: t("lDom"), value: dom, c: "v2" }, { label: t("lNone"), value: N - exp - dom, c: "v0" }];
  const cert = groups(certCos.flatMap(p => txt(p.certs).split(/[,;\/፣፤\n]+/).map(x => x.trim()).filter(x => x.length > 1)), 8);
  const rec = [...L].sort((x, y) => (y.updated || 0) - (x.updated || 0)).slice(0, 5);
  const S0 = (k: string) => t(k).replace(" *", "");
  return <>{top}
    <div className="kpis">{kpi(t("nco"), String(N))}{kpi(t("nemp"), empN ? fmtN(emp) : "—", cover(empN))}
      {kpi(t("kFem"), pc(fe, feBase), fill(t("rep"), L.filter(p => (nv(p.employees) || 0) > 0 && nv(p.female) != null).length, N), feBase ? fe / feBase : null)}
      {kpi(t("kUse"), med == null ? "—" : pc(med, 1), fill(t("repL"), lines.length, lineCos))}{kpi(t("kExp"), String(exp), fill(t("ofN"), N))}{kpi(t("kCert"), String(certCos.length), fill(t("ofN"), N))}</div>
    <div className="dash">
      {chart(t("cSec"), cover(L.filter(p => p.sector).length), <RBars rows={sec} pick={toDir("sector")} t={t} />, tview([S0("sector"), t("cnt"), t("shr")], sec.map(r => [r.label, String(r.value), pc(r.value, N)])))}
      {chart(t("cReg"), cover(L.filter(p => p.region).length), <RBars rows={reg} pick={toDir("region")} t={t} />, tview([S0("region"), t("cnt"), t("shr")], reg.map(r => [r.label, String(r.value), pc(r.value, N)])))}
      {chart(t("cSize"), cover(N - sz[3].value), N - sz[3].value ? <Seg parts={sz} total={N} /> : null, tview([t("cat"), t("cnt"), t("shr")], sz.map(x => [x.label, String(x.value), pc(x.value, N)])))}
      {chart(t("cOwn"), cover(ownN), own.length ? <RBars rows={own} t={t} /> : null, tview([t("ownership"), t("cnt")], own.map(r => [r.label, String(r.value)])))}
      {chart(t("cWork"), cover(empN), wrows.length ? <SBars rows={wsel} keys={wkeys} /> : null, tview([S0("sector"), t("employees"), t("female"), t("kFem"), t("co")], wrows.map(r => [r.label, fmtN(r.total), r.g.f + r.g.o ? fmtN(r.g.f) : "—", pc(r.g.f, r.g.f + r.g.o), String(r.g.n)])))}
      {chart(t("cUse"), t("cUseSub") + " " + fill(t("repL"), lines.length, lineCos), lines.length ? <RBars rows={bands} t={t} /> : null,
        tview([t("colName"), t("pname"), t("unit"), t("installed"), t("actual"), t("use")], [...lines].sort((x, y) => y.u - x.u).map(x => [x.p.name || "", txt(x.r.product), txt(x.r.unit), fmtN(nv(x.r.installed)), fmtN(nv(x.r.actual)), pc(x.u, 1)])))}
      {chart(t("cMkt"), t("cMktSub") + " " + cover(exp + dom), exp + dom ? <Seg parts={mk} total={N} /> : null, tview([t("cat"), t("cnt"), t("shr")], mk.map(x => [x.label, String(x.value), pc(x.value, N)])))}
      {chart(t("cCert"), cover(certCos.length), cert.length ? <RBars rows={cert} t={t} /> : null, tview([t("certs"), t("co")], cert.map(r => [r.label, String(r.value)])))}
      <div className="card chart wide"><h2>{t("recent")}</h2><div className="tbl"><STable head={["name", "sector", "region", "updated"].map(S0)}
        rows={rec.map(p => [<a key="a" href={"/profile/?id=" + encodeURIComponent(p.id!)} onClick={e => { e.preventDefault(); go("profile-" + p.id); }}>{p.name}</a>, a.opt("sector", p.sector) || "—", place(p, a.opt) || "—", a.date(p.updated)])} /></div></div>
    </div></>;
}
