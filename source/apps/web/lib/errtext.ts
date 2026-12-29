import { fill, S, tr, Lang } from "@idx/shared";
import { ApiErr } from "./api";
/** Turns an API error code into Amharic or English text. */
export function errText(e: unknown, lang: Lang) {
  const x = e as ApiErr, code = x?.code || "server";
  if (code == "locked") return fill(tr("a.locked", lang), x.data?.minutes ?? 15);
  if (code == "too_many") return tr("tooMany", lang);
  if (S["a." + code]) return tr("a." + code, lang);
  if (S[code]) return tr(code, lang);
  if (code == "login") return tr("a.needLogin", lang);
  return tr("a.server", lang);
}
