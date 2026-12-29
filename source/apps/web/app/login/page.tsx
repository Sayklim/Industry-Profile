"use client";
import { useRouter, useSearchParams } from "next/navigation";
import React, { Suspense, useState } from "react";
import { api } from "@/lib/api";
import { errText } from "@/lib/errtext";
import { useApp } from "@/lib/store";

function Login() {
  const a = useApp(), router = useRouter(), next = useSearchParams().get("next") || "/";
  const [u, setU] = useState(""), [p, setP] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const safeNext = /^\/(?!\/)[\w\-/?=&.%]*$/.test(next) && !next.startsWith("/login") ? next : "/";
  if (a.user) return <section className="acct"><h1>{a.t("a.login")}</h1><p>{a.user.name} · {a.user.username}</p><button type="button" className="primary" onClick={() => router.push(safeNext)}>{a.t("a.toDir")}</button></section>;
  return <section className="acct"><h1>{a.t("a.login")}</h1>
    <p className="note">{a.publicRead ? a.t("a.loginNote") : a.t("a.loginPrivate")}</p>
    <form noValidate onSubmit={async e => { e.preventDefault(); setErr(""); setBusy(true);
      try { const r = await api("POST", "auth/login", { username: u.trim(), password: p }); setP(""); await a.refreshSession(); router.push(r.user?.mustChange ? "/account/?must=1" : safeNext); }
      catch (x) { setErr(errText(x, a.lang)); setBusy(false); } }}>
      <fieldset><legend>{a.t("a.login")}</legend><div className="fields">
        <label>{a.t("a.username")}<input name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} value={u} onChange={e => setU(e.target.value)} required /></label>
        <label>{a.t("a.password")}<input name="password" type="password" autoComplete="current-password" value={p} onChange={e => setP(e.target.value)} required /></label></div></fieldset>
      <p className="err" role="alert">{err}</p>
      <div className="row"><button type="submit" className="primary" disabled={busy || !u || !p}>{a.t("a.signIn")}</button></div>
    </form></section>;
}
export default function Page() { return <Suspense fallback={<p>…</p>}><Login /></Suspense>; }
