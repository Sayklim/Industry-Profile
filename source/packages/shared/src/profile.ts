// Shape of a stored profile, used by the API to clean what clients send. Unknown keys are dropped,
// text is trimmed to sensible lengths, and lists are capped, so a client cannot store arbitrary data.
import { AREA, GROUPS, Profile, Capacity, Product } from "./core.js";

export const PROFILE_TEXT = [...new Set([...GROUPS.flatMap(g => g[1]), "dataYear", "signer", "signerRole"])];
const s = (v: unknown, max: number) => (typeof v == "string" ? v.trim().slice(0, max) : typeof v == "number" && isFinite(v) ? String(v) : "");
const blobId = (v: unknown) => (typeof v == "string" && /^[A-Za-z0-9_-]{8,40}$/.test(v) ? v : undefined);

export function cleanProfile(raw: any): Profile {
  const out: Profile = {};
  for (const k of PROFILE_TEXT) { const v = s(raw?.[k], AREA.includes(k) ? 4000 : 300); if (v) out[k] = v; }
  const logo = blobId(raw?.logo); if (logo) out.logo = logo;
  out.consent = raw?.consent === true;
  out.products = (Array.isArray(raw?.products) ? raw.products : []).slice(0, 200).map((x: any): Product => {
    const p: Product = { name: s(x?.name, 300) }; const d = s(x?.description, 2000); if (d) p.description = d; const im = blobId(x?.image); if (im) p.image = im; return p;
  }).filter((x: Product) => x.name);
  out.capacity = (Array.isArray(raw?.capacity) ? raw.capacity : []).slice(0, 200).map((x: any): Capacity => ({
    product: s(x?.product, 300), unit: s(x?.unit, 80), installed: s(x?.installed, 40), actual: s(x?.actual, 40),
  })).filter((x: Capacity) => x.product);
  return out;
}
