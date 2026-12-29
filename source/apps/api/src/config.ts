// Settings come from environment variables (or a .env file next to the app). See .env.example.
import "dotenv/config";
import path from "node:path";

// An empty or missing setting means the default. A wrong value stops the start, rather than being silently
// replaced by a default. Messages name the setting but never repeat its value (it may be a secret).
const errors: string[] = [];
const raw = (name: string) => (process.env[name] ?? "").trim();
const bool = (name: string, d: boolean) => {
  const v = raw(name).toLowerCase();
  if (!v) return d;
  if (/^(1|true|yes|on)$/.test(v)) return true;
  if (/^(0|false|no|off)$/.test(v)) return false;
  errors.push(`${name} must be true or false`); return d;
};
const int = (name: string, d: number, min: number, max: number) => {
  const v = raw(name);
  if (!v) return d;
  if (/^\d+$/.test(v) && +v >= min && +v <= max) return +v;
  errors.push(`${name} must be a whole number from ${min} to ${max}`); return d;
};
const oneOf = (name: string, d: string, values: string[]) => {
  const v = raw(name).toLowerCase() || d;
  if (!values.includes(v)) errors.push(`${name} must be one of: ${values.join(", ")}`);
  return v;
};
const redisUrl = (name: string) => {
  const v = raw(name);
  // Plain "host:port" and socket paths are accepted by the client too, so only full addresses are checked.
  if (v.includes("://") && !(/^rediss?:\/\//i.test(v) && URL.canParse(v))) errors.push(`${name} must look like redis://:password@host:6379 (URL-encode special characters)`);
  return v;
};
const root = process.cwd();

export const config = {
  port: raw("PORT") == "passenger" ? 3000 : int("PORT", 3000, 0, 65535), // Passenger ignores the port
  host: process.env.HOST || "127.0.0.1",
  databaseUrl: process.env.DATABASE_URL || "",
  /** Empty = no Redis: sessions and rate limits stay in this one process's memory (fine for one small server). */
  redisUrl: redisUrl("REDIS_URL"),
  /** Without Redis: "database" (default, safe with several processes) or "memory" (one process, for tests). */
  kvStore: oneOf("KV_STORE", "database", ["database", "memory"]),
  redisPrefix: process.env.REDIS_PREFIX || "idx:",
  dataDir: path.resolve(root, process.env.DATA_DIR || "./data"),
  webDir: path.resolve(root, process.env.WEB_DIR || "./web"),
  /** true: anyone can view the directory without signing in (like the public link of the original page). */
  publicRead: bool("PUBLIC_READ", true),
  /** Swagger UI at /api/docs and the OpenAPI file at /api/openapi.json. */
  openapi: bool("OPENAPI_DOCS", true),
  /** Number of proxies in front of the app (Plesk's nginx/Apache = 1). Needed for real client IPs and HTTPS detection. */
  trustProxy: int("TRUST_PROXY", 1, 0, 32),
  /** "auto" = Secure cookie when the request came over HTTPS. */
  cookieSecure: oneOf("COOKIE_SECURE", "auto", ["auto", "true", "false"]),
  /** Strict-Transport-Security lifetime in seconds, sent on HTTPS requests only. 0 (default) = not sent. */
  hstsMaxAge: int("HSTS_MAX_AGE", 0, 0, 63072000),
  /** Extra allowed origins for unsafe requests, comma separated (normally not needed). */
  allowedOrigins: (process.env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean),
  migrationsDir: path.resolve(root, process.env.MIGRATIONS_DIR || "./prisma/migrations"),
  /** Apply new database migrations when the app starts (safe to repeat). */
  autoMigrate: bool("AUTO_MIGRATE", true),
  /** Put the sample data from seed/current-data.json into an empty database at first start. */
  seedOnFirstStart: bool("SEED_ON_FIRST_START", false),
  sessionIdleMin: int("SESSION_IDLE_MINUTES", 120, 1, 525600),
  sessionMaxHours: int("SESSION_MAX_HOURS", 12, 1, 8760),
  uploadMaxMb: int("UPLOAD_MAX_MB", 5, 1, 1024),
};
if (errors.length) throw new Error("Invalid settings (environment variables or .env):\n  " + errors.join("\n  "));

export function dbParts(url = config.databaseUrl) {
  if (!url) throw new Error("DATABASE_URL is not set. Example: mysql://user:password@127.0.0.1:3306/industry_directory");
  // Checked first: Node's own "Invalid URL" error prints the whole address, password included.
  if (!URL.canParse(url)) throw new Error("DATABASE_URL is not a valid address (URL-encode special characters in the password)");
  const u = new URL(url);
  if (!/^(mysql|mariadb)$/.test(u.protocol.replace(":", ""))) throw new Error("DATABASE_URL must start with mysql://");
  const q = (k: string) => u.searchParams.get(k), local = ["127.0.0.1", "localhost", "::1", "[::1]"].includes(u.hostname) || !!q("socket");
  return {
    host: u.hostname, port: u.port ? parseInt(u.port, 10) : 3306,
    user: decodeURIComponent(u.username), password: decodeURIComponent(u.password),
    database: decodeURIComponent(u.pathname.replace(/^\//, "")),
    socketPath: q("socket") || undefined,
    // MySQL 8 signs in with caching_sha2_password, which needs the server's key on a connection without TLS.
    // Fetching it is safe on this machine (localhost); for a remote server use ?ssl=true instead.
    allowPublicKeyRetrieval: q("allowPublicKeyRetrieval") ? q("allowPublicKeyRetrieval") == "true" : local,
    ...(q("ssl") == "true" ? { ssl: { rejectUnauthorized: q("sslVerify") != "false" } } : {}),
  };
}
