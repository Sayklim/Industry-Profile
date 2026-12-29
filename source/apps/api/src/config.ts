// Settings come from environment variables (or a .env file next to the app). See .env.example.
import "dotenv/config";
import path from "node:path";

const bool = (v: string | undefined, d: boolean) => (v == null || v === "" ? d : /^(1|true|yes|on)$/i.test(v));
const int = (v: string | undefined, d: number) => (v && /^\d+$/.test(v) ? parseInt(v, 10) : d);
const root = process.cwd();

export const config = {
  port: int(process.env.PORT, 3000),
  host: process.env.HOST || "127.0.0.1",
  databaseUrl: process.env.DATABASE_URL || "",
  /** Empty = no Redis: sessions and rate limits stay in this one process's memory (fine for one small server). */
  redisUrl: process.env.REDIS_URL || "",
  /** Without Redis: "database" (default, safe with several processes) or "memory" (one process, for tests). */
  kvStore: (process.env.KV_STORE || "database").toLowerCase(),
  redisPrefix: process.env.REDIS_PREFIX || "idx:",
  dataDir: path.resolve(root, process.env.DATA_DIR || "./data"),
  webDir: path.resolve(root, process.env.WEB_DIR || "./web"),
  /** true: anyone can view the directory without signing in (like the public link of the original page). */
  publicRead: bool(process.env.PUBLIC_READ, true),
  /** Swagger UI at /api/docs and the OpenAPI file at /api/openapi.json. */
  openapi: bool(process.env.OPENAPI_DOCS, true),
  /** Number of proxies in front of the app (Plesk's nginx/Apache = 1). Needed for real client IPs and HTTPS detection. */
  trustProxy: int(process.env.TRUST_PROXY, 1),
  /** "auto" = Secure cookie when the request came over HTTPS. */
  cookieSecure: (process.env.COOKIE_SECURE || "auto").toLowerCase(),
  /** Extra allowed origins for unsafe requests, comma separated (normally not needed). */
  allowedOrigins: (process.env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean),
  migrationsDir: path.resolve(root, process.env.MIGRATIONS_DIR || "./prisma/migrations"),
  /** Apply new database migrations when the app starts (safe to repeat). */
  autoMigrate: bool(process.env.AUTO_MIGRATE, true),
  /** Put the sample data from seed/current-data.json into an empty database at first start. */
  seedOnFirstStart: bool(process.env.SEED_ON_FIRST_START, false),
  sessionIdleMin: int(process.env.SESSION_IDLE_MINUTES, 120),
  sessionMaxHours: int(process.env.SESSION_MAX_HOURS, 12),
  uploadMaxMb: int(process.env.UPLOAD_MAX_MB, 5),
};

export function dbParts(url = config.databaseUrl) {
  if (!url) throw new Error("DATABASE_URL is not set. Example: mysql://user:password@127.0.0.1:3306/industry_directory");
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
