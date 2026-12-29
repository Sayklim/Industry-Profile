"use client";
import React, { useEffect, useState } from "react";
import { Denied, STable } from "@/components/bits";
import { api } from "@/lib/api";
import { errText } from "@/lib/errtext";
import { useApp } from "@/lib/store";

interface L { at: number; who: string | null; action: string; coll: string | null; docId: string | null; detail: string | null; ip: string | null }
export default function Log() {
  const a = useApp(), [rows, setRows] = useState<L[] | null>(null), [err, setErr] = useState("");
  useEffect(() => { if (a.isAdmin) api("GET", "audit?limit=200").then(setRows, x => setErr(errText(x, a.lang))); }, [a.isAdmin, a.lang]);
  if (!a.isAdmin) return <Denied />;
  return <section><h1>{a.t("a.log")}</h1><p className="upd">{a.lang == "am" ? "የመጨረሻዎቹ 200 ድርጊቶች፤ ሰዓቱ በኢትዮጵያ (አዲስ አበባ) የሰዓት ሰቅ ይታያል።" : "The last 200 actions, in Addis Ababa time."}</p><p className="err">{err}</p>
    {rows ? <div className="tbl"><STable head={[a.t("a.when"), a.t("a.who"), a.t("a.what"), a.t("a.item"), a.t("a.ip")]}
      rows={rows.map(r => [new Date(r.at).toLocaleString(a.lang == "am" ? "am-ET" : "en-GB", { timeZone: "Africa/Addis_Ababa" }), r.who || "—", r.action, [r.coll, r.detail].filter(Boolean).join(" · ") || "—", r.ip || "—"])} /></div> : <p>…</p>}</section>;
}
