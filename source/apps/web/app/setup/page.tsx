"use client";
import { useRouter } from "next/navigation";
import React, { useState } from "react";
import { api } from "@/lib/api";
import { errText } from "@/lib/errtext";
import { useApp } from "@/lib/store";

export default function Setup() {
  const a = useApp(), router = useRouter();
  const [v, setV] = useState({ key: "", username: "", name: "", email: "", password: "", password2: "" }), [err, setErr] = useState(""), [ok, setOk] = useState(false), [busy, setBusy] = useState(false);
  const f = (k: keyof typeof v, label: string, type = "text", ac?: string) => <label className={k == "key" ? "wide" : undefined}>{label}<input type={type} autoComplete={ac} value={v[k]} onChange={e => setV(x => ({ ...x, [k]: e.target.value }))} /></label>;
  if (!a.sessionReady) return <p>…</p>;
  if (!a.setupNeeded && !ok) return <section className="acct"><h1>{a.t("setupT")}</h1><p className="note">{a.t("setup_done")}</p><button type="button" className="primary" onClick={() => router.push("/login/")}>{a.t("a.login")}</button></section>;
  return <section className="acct"><h1>{a.t("setupT")}</h1>
    {ok ? <><p className="note">{a.t("setupOk")}</p><button type="button" className="primary" onClick={() => router.push("/login/")}>{a.t("a.login")}</button></> : <>
    <p className="note">{a.t("setupNote")}</p>
    <form noValidate onSubmit={async e => { e.preventDefault(); setErr("");
      if (v.password !== v.password2) { setErr(a.t("a.mismatch")); return; }
      setBusy(true);
      try { await api("POST", "setup", { key: v.key.trim(), username: v.username.trim(), name: v.name.trim(), email: v.email.trim() || undefined, password: v.password }); setOk(true); await a.refreshSession(); }
      catch (x) { setErr(errText(x, a.lang)); } setBusy(false); }}>
      <fieldset><legend>{a.t("roleAdmin")}</legend><div className="fields">
        {f("key", a.t("setupKey"))}{f("username", a.t("a.username"), "text", "username")}{f("name", a.t("a.name"))}{f("email", a.t("a.email"), "email")}
        {f("password", a.t("a.nw"), "password", "new-password")}{f("password2", a.t("a.nw2"), "password", "new-password")}</div>
        <p className="upd" style={{ marginTop: 12 }}>{a.t("a.username_rule")} {a.t("a.pwRule")}</p></fieldset>
      <p className="err" role="alert">{err}</p>
      <div className="row"><button type="submit" className="primary" disabled={busy}>{a.t("a.save")}</button></div></form></>}
  </section>;
}
