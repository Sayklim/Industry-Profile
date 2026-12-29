// The original page used #routes (#directory, #profile-<id>, ...). Here each is a real path, so links can be shared.
export function href(r: string) {
  const [kind, id] = r.split(/-(.*)/s);
  if (r == "home" || !r) return "/";
  if (kind == "profile" || kind == "edit") return `/${kind}/?id=${encodeURIComponent(id || "")}`;
  return "/" + r + "/";
}
