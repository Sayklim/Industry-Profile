"use client";
// Page frame: top bar and bottom tabs on phones, left sidebar from 900px (same layout as the original page).
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import React, { useEffect } from "react";
import { api } from "@/lib/api";
import { useApp } from "@/lib/store";
import { useDialog } from "./dialog";
import { Factory, Ico, ThemeIco } from "./icons";

const ROUTES: Record<string, string> = { "/": "home", "/directory/": "directory", "/dashboard/": "dashboard", "/admin/": "admin", "/new/": "new" };
const OPEN = ["/login/", "/setup/", "/account/"];

function Roles() {
  const a = useApp(), dlg = useDialog();
  const row = (k: string) => <div className="panel" key={k}><h3>{a.t("role" + k)}{a.role && "role" + a.role[0].toUpperCase() + a.role.slice(1) == "role" + k ? " · " + a.t("roleNow") : ""}</h3><p>{a.t("r" + k)}</p></div>;
  return <button type="button" className="role" title={a.t("roles")} aria-label={a.t("roleNow") + ": " + (a.user ? a.user.name + " · " : "") + a.t("role" + (a.role ? a.role[0].toUpperCase() + a.role.slice(1) : "Viewer"))}
    onClick={() => dlg(close => <>
      <h2>{a.t("roles")}</h2>
      {a.user && <div className="menu"><p className="upd">{a.user.name} · {a.user.username}</p>
        <Link href="/account/" onClick={close}>{a.t("myAccount")}</Link>
        {a.isAdmin && <><Link href="/users/" onClick={close}>{a.t("a.users")}</Link><Link href="/log/" onClick={close}>{a.t("a.log")}</Link><a href="/api/docs" target="_blank" rel="noopener">{a.t("api")}</a></>}
        <a href="#" onClick={async e => { e.preventDefault(); close(); try { await api("POST", "auth/logout"); } catch {} a.setUser(null); await a.refreshSession(); a.toast(a.t("a.signOut")); }}>{a.t("a.signOut")}</a></div>}
      {row("Admin")}{row("Editor")}{row("Viewer")}
      <div className="row"><button type="button" className="primary" onClick={close}>{a.t("close")}</button></div></>)}>
    <Ico k="role" s={18} /><span className="rl">{a.user ? a.t("role" + a.role[0].toUpperCase() + a.role.slice(1)) : a.t("guest")}</span></button>;
}

function tipAt(el: HTMLElement, x: number, y: number) {
  const b = document.getElementById("vtip"); if (!b) return;
  b.replaceChildren(Object.assign(document.createElement("b"), { textContent: el.dataset.tv || "" }), Object.assign(document.createElement("span"), { textContent: el.dataset.tl || "" }));
  b.hidden = false; const w = b.offsetWidth, hh = b.offsetHeight;
  b.style.left = Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)) + "px"; b.style.top = (y - hh - 12 < 8 ? y + 20 : y - hh - 12) + "px";
}

export function Shell({ children }: { children: React.ReactNode }) {
  const a = useApp(), path = usePathname() || "/", router = useRouter(), cur = ROUTES[path] || "";
  // First run, a forced password change, and a private directory send people to the right page.
  useEffect(() => {
    if (!a.sessionReady) return;
    if (a.setupNeeded && path != "/setup/") router.replace("/setup/");
    else if (a.user?.mustChange && path != "/account/") router.replace("/account/?must=1");
    else if (!a.publicRead && !a.user && !OPEN.includes(path)) router.replace("/login/?next=" + encodeURIComponent(path));
  }, [a.sessionReady, a.setupNeeded, a.user, a.publicRead, path, router]);
  useEffect(() => { scrollTo(0, 0); }, [path]);
  // One tooltip for every chart mark (value first, then what it is). Text only.
  useEffect(() => {
    const hide = () => { const b = document.getElementById("vtip"); if (b) b.hidden = true; };
    const ev = (e: PointerEvent) => { const el = (e.target as HTMLElement)?.closest?.("[data-tv]") as HTMLElement | null; el ? tipAt(el, e.clientX, e.clientY) : hide(); };
    const fi = (e: FocusEvent) => { const el = (e.target as HTMLElement)?.closest?.("[data-tv]") as HTMLElement | null; if (el) { const r = el.getBoundingClientRect(); tipAt(el, r.left + r.width / 2, r.top); } else hide(); };
    document.addEventListener("pointermove", ev); document.addEventListener("pointerdown", ev); document.addEventListener("focusin", fi); document.addEventListener("focusout", hide); addEventListener("scroll", hide, { passive: true });
    return () => { document.removeEventListener("pointermove", ev); document.removeEventListener("pointerdown", ev); document.removeEventListener("focusin", fi); document.removeEventListener("focusout", hide); removeEventListener("scroll", hide); };
  }, []);
  useEffect(() => { const b = document.getElementById("vtip"); if (b) b.hidden = true; }, [path]);

  const tab = (k: string, to: string, link: string, cls?: string, sk?: string) => (
    <button key={to} type="button" className={cls} aria-current={cur == to ? "page" : undefined} aria-label={sk ? a.t(k) : undefined} onClick={() => router.push(link)}>
      <Ico k={to} />{sk ? <><span className="tl tfull">{a.t(k)}</span><span className="tl tshort" aria-hidden="true">{a.t(sk)}</span></> : <span className="tl">{a.t(k)}</span>}
    </button>);
  const note = a.loadError ? a.t("loadErr") : null;
  return <>
    <header><div className="wrap" id="nav">
      <Link href="/" className="brand" style={{ textDecoration: "none" }}><span className="mark"><Factory s={22} /></span>{a.ct("brand")}</Link>
      <div className="tools">
        <button type="button" lang={a.lang == "am" ? "en" : "am"} aria-label={a.t(a.lang == "am" ? "toEn" : "toAm")} title={a.t(a.lang == "am" ? "toEn" : "toAm")} onClick={() => a.setLang(a.lang == "am" ? "en" : "am")}>{a.lang == "am" ? "EN" : "አማ"}</button>
        <button type="button" aria-label={a.t("theme")} title={a.t("theme")} onClick={() => { const d = document.documentElement, c = d.dataset.theme || (matchMedia("(prefers-color-scheme:dark)").matches ? "dark" : "light"); d.dataset.theme = c == "dark" ? "light" : "dark"; try { localStorage.setItem("theme", d.dataset.theme); } catch {} }}><ThemeIco /></button>
        {a.sessionReady && (a.user ? <Roles /> : <button type="button" className="role" aria-label={a.t("signIn")} onClick={() => router.push("/login/?next=" + encodeURIComponent(path))}><Ico k="role" s={18} /><span className="rl">{a.t("signIn")}</span></button>)}
      </div>
      <nav className={"tabs" + (a.isAdmin ? " t5" : "")}>
        {tab("home", "home", "/")}{tab("dir", "directory", "/directory/")}{tab("dash", "dashboard", "/dashboard/")}
        {a.isAdmin && tab("cms", "admin", "/admin/")}{a.canWrite && tab("add", "new", "/new/", "primary", "addS")}
      </nav>
    </div></header>
    <main className="wrap" id="app" key={path}>{note && <div className="note">{note}</div>}{children}</main>
    <footer><div className="wrap" id="foot">{a.ct("brand")} · {a.ct("sub")}</div></footer>
    <div id="toast" role="status">{a.toastMsg}</div>
    <div id="vtip" role="tooltip" hidden />
  </>;
}
