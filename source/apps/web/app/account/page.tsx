"use client";
import { useRouter, useSearchParams } from "next/navigation";
import React, { Suspense, useState } from "react";
import { api } from "@/lib/api";
import { errText } from "@/lib/errtext";
import { useApp } from "@/lib/store";

function Account() {
  const a = useApp(), router = useRouter(), must = useSearchParams().get("must") == "1" || !!a.user?.mustChange;
  const [cur, setCur] = useState(""), [n1, setN1] = useState(""), [n2, setN2] = useState(""), [err, setErr] = useState(""), [done, setDone] = useState(false), [busy, setBusy] = useState(false);
  if (!a.sessionReady) return <p>…</p>;
  if (!a.user) return <section className="acct"><p>{a.t("a.needLogin")}</p><button type="button" className="primary" onClick={() => router.push("/login/?next=/account/")}>{a.t("a.login")}</button></section>;
  return <section className="acct"><h1>{a.t("a.account")}</h1>
    <dl><dt>{a.t("a.name")}</dt><dd>{a.user.name}</dd><dt>{a.t("a.username")}</dt><dd>{a.user.username}</dd><dt>{a.t("a.role")}</dt><dd>{a.t("a." + a.user.role)}</dd></dl>
    <h2 style={{ marginTop: 32 }}>{a.t("a.chg")}</h2>
    {must && !done && <p className="note warn">{a.t("a.mustChg")}</p>}
    {done ? <><p className="note">{a.t("a.pwDone")}</p><button type="button" className="primary" onClick={() => router.push("/")}>{a.t("a.toDir")}</button></> :
    <form noValidate onSubmit={async e => { e.preventDefault(); setErr("");
      if (n1 !== n2) { setErr(a.t("a.mismatch")); return; }
      setBusy(true);
      try { await api("POST", "auth/password", { current: cur, password: n1 }); setCur(""); setN1(""); setN2(""); setDone(true); await a.refreshSession(); }
      catch (x) { setErr(errText(x, a.lang)); } setBusy(false); }}>
      <fieldset><legend>{a.t("a.chg")}</legend><input type="text" name="username" autoComplete="username" value={a.user.username} readOnly hidden />
        <div className="fields">
        <label className="wide">{a.t("a.cur")}<input type="password" autoComplete="current-password" value={cur} onChange={e => setCur(e.target.value)} /></label>
        <label>{a.t("a.nw")}<input type="password" autoComplete="new-password" value={n1} onChange={e => setN1(e.target.value)} /></label>
        <label>{a.t("a.nw2")}<input type="password" autoComplete="new-password" value={n2} onChange={e => setN2(e.target.value)} /></label></div>
        <p className="upd" style={{ marginTop: 12 }}>{a.t("a.pwRule")}</p></fieldset>
      <p className="err" role="alert">{err}</p>
      <div className="row"><button type="submit" className="primary" disabled={busy || !cur || !n1}>{a.t("a.save")}</button></div></form>}
  </section>;
}
export default function Page() { return <Suspense fallback={<p>…</p>}><Account /></Suspense>; }
