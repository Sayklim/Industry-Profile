import argon2 from "argon2";
import { randomInt } from "node:crypto";

export const PW_MIN = 10;
// argon2id with OWASP's suggested minimum cost (19 MiB, 2 passes).
const OPTS = { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;
export const hashPassword = (pw: string) => argon2.hash(pw, OPTS);
export async function verifyPassword(hash: string, pw: string) { try { return await argon2.verify(hash, pw); } catch { return false; } }
let dummy: Promise<string> | null = null;
/** Spends the same time as a real check when the user does not exist, so timing does not reveal usernames. */
export async function burn(pw: string) { dummy ??= hashPassword("dummy-" + randomInt(1e9)); await verifyPassword(await dummy, pw); }
export function passwordProblem(pw: unknown, username?: string): string | null {
  if (typeof pw != "string" || [...pw].length < PW_MIN) return "pw_short";
  if (pw.length > 200) return "pw_long";
  if (username && pw.toLowerCase() == username.toLowerCase()) return "pw_username";
  if (new Set([...pw]).size < 4) return "pw_simple";
  return null;
}
export function tempPassword() {
  const a = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"; let s = "";
  for (let i = 0; i < 15; i++) { if (i == 5 || i == 10) s += "-"; s += a[randomInt(a.length)]; }
  return s;
}
export const normUser = (u: unknown) => (typeof u == "string" ? u.trim().toLowerCase() : "");
export const USERNAME_RE = /^[a-z0-9._@-]{3,64}$/;
