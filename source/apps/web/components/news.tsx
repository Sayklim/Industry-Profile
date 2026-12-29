"use client";
import { safeUrl, str } from "@idx/shared";
import { News, useApp } from "@/lib/store";

export const pubNews = (l: News[]) => l.filter(n => n.published).sort((a, b) => (b.date || 0) - (a.date || 0));
export const useNt = () => { const a = useApp(); return (n: any, k: string) => str(a.lang == "am" ? n[k + "Am"] : n[k + "En"]).trim() || str(a.lang == "am" ? n[k + "En"] : n[k + "Am"]).trim(); };
export function NewsCard({ n }: { n: News }) {
  const a = useApp(), nt = useNt(), link = safeUrl(n.link);
  return <article className="card"><time>{a.date(n.date)}</time><h3>{nt(n, "title")}</h3><p className="about">{nt(n, "body")}</p>
    {link && <a href={link} target="_blank" rel="noopener noreferrer">{a.t("more")} →</a>}</article>;
}
