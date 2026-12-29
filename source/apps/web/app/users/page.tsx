"use client";
// User management (admin only). New users and password resets get a temporary password shown once.
import React, { useCallback, useEffect, useState } from "react";
import { fill } from "@idx/shared";
import { Denied, STable } from "@/components/bits";
import { Confirm, useDialog } from "@/components/dialog";
import { api } from "@/lib/api";
import { errText } from "@/lib/errtext";
import { useApp } from "@/lib/store";

interface U { id: string; username: string; name: string; email: string | null; role: "admin" | "editor" | "viewer"; active: boolean; mustChange: boolean; lastLoginAt: number | null }
const ROLES = ["admin", "editor", "viewer"] as const;

function TempPw({ who, pw, close, t }: { who: string; pw: string; close: () => void; t: (k: string) => string }) {
  return <><h2>{t("a.tempPw")}</h2><p><b>{who}</b></p><p className="pwbox">{pw}</p><p>{t("a.tempNote")}</p>
    <div className="row"><button type="button" onClick={() => navigator.clipboard?.writeText(pw).catch(() => {})}>⧉</button><button type="button" className="primary" onClick={close}>{t("a.close")}</button></div></>;
}

function UserForm({ u, done }: { u?: U; done: (tmp?: { who: string; pw: string }) => void }) {
  const a = useApp(), [v, setV] = useState({ username: u?.username || "", name: u?.name || "", email: u?.email || "", role: u?.role || "editor", active: u ? u.active : true, password: "" }), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  return <form noValidate onSubmit={async e => { e.preventDefault(); setErr(""); setBusy(true);
    try {
      if (u) { await api("PATCH", "users/" + u.id, { name: v.name, email: v.email, role: v.role, active: v.active }); done(); }
      else { const r = await api("POST", "users", { username: v.username.trim(), name: v.name.trim(), email: v.email.trim() || undefined, role: v.role, password: v.password || undefined }); done(r.tempPassword ? { who: r.user.username, pw: r.tempPassword } : undefined); }
    } catch (x) { setErr(errText(x, a.lang)); setBusy(false); } }}>
    <fieldset><legend>{u ? a.t("a.edit") + ": " + u.username : a.t("a.addUser")}</legend><div className="fields">
      {!u && <label>{a.t("a.username")}<input autoCapitalize="none" spellCheck={false} value={v.username} onChange={e => setV(x => ({ ...x, username: e.target.value }))} /><span className="upd">{a.t("a.username_rule")}</span></label>}
      <label>{a.t("a.name")}<input value={v.name} onChange={e => setV(x => ({ ...x, name: e.target.value }))} /></label>
      <label>{a.t("a.email")}<input type="email" value={v.email} onChange={e => setV(x => ({ ...x, email: e.target.value }))} /></label>
      <label>{a.t("a.role")}<select value={v.role} onChange={e => setV(x => ({ ...x, role: e.target.value as any }))}>{ROLES.map(r => <option key={r} value={r}>{a.t("a." + r)}</option>)}</select></label>
      {u ? <label className="check"><input type="checkbox" checked={v.active} onChange={e => setV(x => ({ ...x, active: e.target.checked }))} /> {a.t("a.active")}</label>
        : <label>{a.t("a.pwOpt")}<input type="password" autoComplete="new-password" value={v.password} onChange={e => setV(x => ({ ...x, password: e.target.value }))} /></label>}
    </div><p className="upd" style={{ marginTop: 12 }}>{a.t("a.rolesHelp")}</p></fieldset>
    <p className="err" role="alert">{err}</p>
    <div className="row actions"><button type="submit" className="primary" disabled={busy}>{a.t("a.save")}</button><button type="button" onClick={() => done()}>{a.t("a.cancel")}</button></div></form>;
}

export default function Users() {
  const a = useApp(), dlg = useDialog(), [list, setList] = useState<U[] | null>(null), [ed, setEd] = useState<U | "new" | null>(null), [err, setErr] = useState("");
  const load = useCallback(() => api("GET", "users").then(setList, x => setErr(errText(x, a.lang))), [a.lang]);
  useEffect(() => { if (a.isAdmin) load(); }, [a.isAdmin, load]);
  if (!a.isAdmin) return <Denied />;
  const showPw = (tmp?: { who: string; pw: string }) => { if (tmp) dlg(close => <TempPw who={tmp.who} pw={tmp.pw} close={close} t={a.t} />); };
  if (ed) return <section className="acct"><UserForm u={ed == "new" ? undefined : ed} done={tmp => { setEd(null); load(); showPw(tmp); }} /></section>;
  return <section><h1>{a.t("a.users")}</h1><p className="note">{a.t("a.rolesHelp")}</p>
    <div className="row"><button type="button" className="primary" onClick={() => setEd("new")}>{a.t("a.addUser")}</button></div><p className="err" role="alert">{err}</p>
    {list ? <div className="tbl" style={{ marginTop: 12 }}><STable head={[a.t("a.name"), a.t("a.username"), a.t("a.role"), a.t("a.lastLogin"), a.t("a.actions")]}
      rows={list.map(u => [<>{u.name}{u.id == a.user?.id && <span className="badge" style={{ marginLeft: 6 }}>{a.t("a.you")}</span>}{!u.active && <span className="badge" style={{ marginLeft: 6 }}>{a.t("a.inactive")}</span>}</>,
        u.username, a.t("a." + u.role), u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString(a.lang == "am" ? "am-ET" : "en-GB", { timeZone: "Africa/Addis_Ababa" }) : a.t("a.never"),
        <div className="row" key="b"><button type="button" onClick={() => setEd(u)}>{a.t("a.edit")}</button>
          <button type="button" onClick={() => dlg(close => <Confirm q={fill(a.t("a.resetQ"), u.username)} name={u.name} label={a.t("a.reset")} cancel={a.t("a.cancel")} close={close}
            act={async () => { try { const r = await api("POST", "users/" + u.id + "/reset"); setTimeout(() => showPw({ who: u.username, pw: r.tempPassword }), 50); } catch (x) { a.toast(errText(x, a.lang)); } }} />)}>{a.t("a.reset")}</button>
          {u.id != a.user?.id && <button type="button" className="danger" onClick={() => dlg(close => <Confirm q={fill(a.t("a.delQ"), u.username)} name={u.name} label={a.t("a.del")} cancel={a.t("a.cancel")} close={close}
            act={async () => { try { await api("DELETE", "users/" + u.id); a.toast(a.t("a.deleted")); load(); } catch (x) { a.toast(errText(x, a.lang)); } }} />)}>{a.t("a.del")}</button>}</div>])} /></div> : <p>…</p>}
  </section>;
}
