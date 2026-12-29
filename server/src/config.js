// Settings from environment variables or a .env file. This code always runs as a CommonJS bundle (app.cjs, cli.cjs),
// so __dirname is the folder the app is installed in.
import dotenv from "dotenv";
import path from "node:path";

export const root = __dirname;
// A file next to the app folder survives updates, so it is read first; values already set are never overwritten.
dotenv.config({ path: [path.resolve(root, "../industry-directory.env"), path.join(root, ".env")], quiet: true });

const env = process.env;
const bool = (v, d) => (v == null || v === "" ? d : /^(1|true|yes|on)$/i.test(v));
const int = (v, d) => (v && /^\d+$/.test(v) ? parseInt(v, 10) : d);

export const config = {
  port: int(env.PORT, 3000),
  host: env.HOST || "127.0.0.1",
  databaseUrl: env.DATABASE_URL || "",
  dataDir: path.resolve(root, env.DATA_DIR || "../industry-directory-data"),
  webDir: path.resolve(root, env.WEB_DIR || "web"),
  publicRead: bool(env.PUBLIC_READ, true),
  trustProxy: int(env.TRUST_PROXY, 1),
  cookieSecure: (env.COOKIE_SECURE || "auto").toLowerCase(),
  allowedOrigins: (env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean),
  seedOnFirstStart: bool(env.SEED_ON_FIRST_START, false),
  sessionIdleMin: int(env.SESSION_IDLE_MINUTES, 120),
  sessionMaxHours: int(env.SESSION_MAX_HOURS, 12),
  uploadMaxMb: int(env.UPLOAD_MAX_MB, 5),
};
