// Talks to the NestJS API on the same site. Every change sends the CSRF token from GET /api/session.
export class ApiErr extends Error {
  constructor(public status: number, public code: string, public data: any) { super(code); }
}
let csrf = "";
export const setCsrf = (c: string) => { if (c) csrf = c; };
const readCookie = (n: string) => (typeof document == "undefined" ? "" : decodeURIComponent((document.cookie.split("; ").find(x => x.startsWith(n + "=")) || "").split("=")[1] || ""));

export async function api<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  const opt: RequestInit = { method, credentials: "same-origin", headers, cache: "no-store" };
  if (method != "GET" && !csrf && !readCookie("idx_csrf") && path != "session") await api("GET", "session").catch(() => {}); // get a token first
  if (method != "GET") headers["X-CSRF-Token"] = csrf || readCookie("idx_csrf");
  if (body instanceof FormData) opt.body = body;
  else if (body !== undefined) { headers["Content-Type"] = "application/json"; opt.body = JSON.stringify(body); }
  let r: Response;
  try { r = await fetch("/api/" + path, opt); } catch { throw new ApiErr(0, "server", null); }
  const j = await r.json().catch(() => null);
  if (j && typeof j.csrf == "string") setCsrf(j.csrf);
  if (!r.ok) throw new ApiErr(r.status, (j && j.error) || "http_" + r.status, j);
  return j as T;
}
export const blobUrl = (id?: string) => (id && /^[\w-]+$/.test(id) ? "/api/uploads/" + id : null);
