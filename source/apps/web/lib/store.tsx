"use client";
// App state shared by all pages: who is signed in, the records, site content, language, filters and unsaved drafts.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { cleanList, fmtDate, Lang, ListItem, makeSel, optLabel, Profile, S, Sel, str, tr, Imp } from "@idx/shared";
import { api, setCsrf } from "./api";

export type Role = "admin" | "editor" | "viewer" | "";
export interface User { id: string; username: string; name: string; email: string | null; role: "admin" | "editor" | "viewer"; mustChange: boolean }
export interface News { id: string; titleAm: string; titleEn: string; bodyAm: string; bodyEn: string; link: string; published: boolean; date: number; updated?: number }
interface Cms { home: any; sector: ListItem[] | null; region: ListItem[] | null }
export interface Filters { q: string; sector: string; region: string; size: string; sort: "new" | "name" }

interface Ctx {
  lang: Lang; setLang: (l: Lang) => void; t: (k: string) => string; ct: (k: string) => string; opt: (k: string, v: any) => string; date: (ms?: number | null) => string;
  user: User | null; role: Role; canWrite: boolean; isAdmin: boolean; sessionReady: boolean; publicRead: boolean; setupNeeded: boolean;
  setUser: (u: User | null) => void; refreshSession: () => Promise<void>;
  items: Profile[]; setItems: React.Dispatch<React.SetStateAction<Profile[]>>; ready: boolean; loadError: boolean;
  cms: Cms; cmsAt: Record<string, number>; news: News[]; sel: Sel;
  reload: (c?: "profiles" | "site" | "news") => Promise<void>;
  f: Filters; setF: (p: Partial<Filters>) => void; mode: "cards" | "table"; setMode: (m: "cards" | "table") => void;
  drafts: React.MutableRefObject<Record<string, any>>; imp: Imp | null; setImp: (i: Imp | null) => void; shown: React.MutableRefObject<Profile[]>;
  names: Record<string, string>; wantNames: (ids: (string | undefined)[]) => void;
  toast: (m: string) => void; toastMsg: string;
}
const C = createContext<Ctx | null>(null);
export const useApp = () => { const c = useContext(C); if (!c) throw new Error("no app context"); return c; };

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangS] = useState<Lang>("am");
  const [user, setUser] = useState<User | null>(null), [sessionReady, setSR] = useState(false);
  const [publicRead, setPR] = useState(true), [setupNeeded, setSN] = useState(false);
  const [items, setItems] = useState<Profile[]>([]), [ready, setReady] = useState(false), [loadError, setLE] = useState(false);
  const [cms, setCms] = useState<Cms>({ home: null, sector: null, region: null }), [cmsAt, setCmsAt] = useState<Record<string, number>>({});
  const [news, setNews] = useState<News[]>([]);
  const [f, setFS] = useState<Filters>({ q: "", sector: "", region: "", size: "", sort: "new" });
  const [mode, setMode] = useState<"cards" | "table">("cards");
  const [imp, setImp] = useState<Imp | null>(null), [names, setNames] = useState<Record<string, string>>({});
  const [toastMsg, setToast] = useState(""); const tt = useRef<any>(null);
  const drafts = useRef<Record<string, any>>({}), shown = useRef<Profile[]>([]), revs = useRef<Record<string, number>>({}), asked = useRef(new Set<string>());

  useEffect(() => { try { const l = localStorage.getItem("lang"); if (l == "en" || l == "am") setLangS(l); const th = localStorage.getItem("theme"); if (th) document.documentElement.dataset.theme = th; } catch {} }, []);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  const setLang = useCallback((l: Lang) => { setLangS(l); try { localStorage.setItem("lang", l); } catch {} }, []);
  const toast = useCallback((m: string) => { setToast(m); clearTimeout(tt.current); tt.current = setTimeout(() => setToast(""), 3500); }, []);

  const refreshSession = useCallback(async () => {
    try { const s = await api("GET", "session"); setCsrf(s.csrf); setUser(s.user); setPR(s.publicRead); setSN(s.setupNeeded); } catch { setUser(null); }
    setSR(true);
  }, []);
  const load = useCallback(async (c: "profiles" | "site" | "news") => {
    if (c == "profiles") {
      try { setItems(await api("GET", "profiles")); setLE(false); } catch (e: any) { if (e.status != 401) setLE(true); }
      setReady(true);
    } else if (c == "site") {
      try { const s = await api("GET", "site"); setCms({ home: s.home && typeof s.home == "object" ? s.home : null, sector: cleanList(s.sector), region: cleanList(s.region) }); setCmsAt(s.updated || {}); } catch {}
    } else { try { setNews(await api("GET", "news")); } catch {} }
  }, []);
  const reload = useCallback(async (c?: "profiles" | "site" | "news") => { if (c) await load(c); else await Promise.all([load("profiles"), load("site"), load("news")]); }, [load]);

  useEffect(() => { refreshSession(); }, [refreshSession]);
  // Data loads once the session is known (a private directory needs a signed-in user), and again when the user changes.
  useEffect(() => { if (!sessionReady) return; if (!publicRead && !user) { setReady(true); return; } reload(); }, [sessionReady, user?.id, user?.role, publicRead, reload]);
  // Ask the server every 15 s whether anything changed, and reload only what did.
  useEffect(() => {
    if (!sessionReady) return;
    const poll = async () => {
      if (document.hidden) return;
      try { const r = await api("GET", "rev"); for (const c of ["profiles", "site", "news"] as const) { if (revs.current[c] != null && revs.current[c] !== r[c]) load(c); revs.current[c] = r[c]; } } catch {}
    };
    poll(); const h = setInterval(poll, 15000); const vis = () => !document.hidden && poll();
    document.addEventListener("visibilitychange", vis);
    return () => { clearInterval(h); document.removeEventListener("visibilitychange", vis); };
  }, [sessionReady, load]);

  const wantNames = useCallback((ids: (string | undefined)[]) => {
    if (!user) return; const need = ids.filter((x): x is string => !!x && !asked.current.has(x)); if (!need.length) return;
    need.forEach(x => asked.current.add(x));
    api("GET", "names?ids=" + encodeURIComponent(need.join(","))).then(m => setNames(n => ({ ...n, ...m })), () => {});
  }, [user]);

  const role: Role = user ? user.role : sessionReady ? "viewer" : "";
  const sel = useMemo(() => makeSel(cms), [cms]);
  const v = useMemo<Ctx>(() => {
    const t = (k: string) => tr(k, lang);
    const ct = (k: string) => { const x = cms.home && cms.home[k], s = x && typeof x == "object" ? str(lang == "am" ? x.am : x.en).trim() : ""; return s || (S[k] ? t(k) : ""); };
    return {
      lang, setLang, t, ct, opt: (k, val) => optLabel(sel, k, val, lang), date: ms => fmtDate(ms, lang),
      user, role, canWrite: role == "admin" || role == "editor", isAdmin: role == "admin", sessionReady, publicRead, setupNeeded, setUser, refreshSession,
      items, setItems, ready, loadError, cms, cmsAt, news, sel, reload,
      f, setF: p => setFS(o => ({ ...o, ...p })), mode, setMode, drafts, imp, setImp, shown, names, wantNames, toast, toastMsg,
    };
  }, [lang, setLang, cms, sel, user, role, sessionReady, publicRead, setupNeeded, refreshSession, items, ready, loadError, cmsAt, news, reload, f, mode, imp, names, wantNames, toast, toastMsg]);
  return <C.Provider value={v}>{children}</C.Provider>;
}
