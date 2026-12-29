// Industry directory server: the API under /api and the built web pages for every other path.
import cookieParser from "cookie-parser";
import express from "express";
import helmet from "helmet";
import fs from "node:fs";
import path from "node:path";
import { config } from "./config.js";
import { count, migrate, seed } from "./db.js";
import { ApiError, kv, limit } from "./security.js";
import { accounts, prepareSetup } from "./routes/accounts.js";
import { content } from "./routes/content.js";

const DOCS = `Industry directory API
Every POST, PUT, PATCH and DELETE needs the X-CSRF-Token header (the csrf value from GET /api/session).

GET  /api/session | /api/setup | /api/health | /api/rev | /api/names?ids=
POST /api/setup | /api/auth/login | /api/auth/logout | /api/auth/password
GET POST /api/profiles          GET PUT DELETE /api/profiles/:id
GET /api/site                   PUT DELETE /api/site/:id
GET POST /api/news              PUT DELETE /api/news/:id
POST /api/uploads               GET /api/uploads/:id
GET POST /api/users             PATCH DELETE /api/users/:id      POST /api/users/:id/reset
GET /api/audit?limit=
`;

function errors(e, _req, res, next) {
  if (res.headersSent) return next(e);
  if (e instanceof ApiError) return res.status(e.status).json({ error: e.code, ...e.extra });
  if (e.code == "LIMIT_FILE_SIZE" || e.type == "entity.too.large") return res.status(413).json({ error: "too_big" });
  if (e.name == "MulterError" || e.type == "entity.parse.failed") return res.status(400).json({ error: "invalid" });
  console.error(e.stack || e);
  res.status(500).json({ error: "server" });
}

async function main() {
  await migrate();
  if (config.seedOnFirstStart && (await count("users")) == 0 && (await count("profiles")) == 0) console.log(await seed());
  await prepareSetup();
  setInterval(() => kv.sweep().catch(() => {}), 5 * 60_000).unref();

  const app = express();
  app.set("trust proxy", config.trustProxy);
  app.disable("x-powered-by");
  app.use(helmet({
    contentSecurityPolicy: { useDefaults: false, directives: {
      defaultSrc: ["'self'"], scriptSrc: ["'self'", "'unsafe-inline'"], styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "blob:"], fontSrc: ["'self'"], connectSrc: ["'self'"], objectSrc: ["'none'"],
      baseUri: ["'self'"], formAction: ["'self'"], frameAncestors: ["'none'"],
    } },
    crossOriginEmbedderPolicy: false, hsts: false,
  }));

  const api = express.Router();
  api.use((_req, res, next) => { res.setHeader("Cache-Control", "no-store"); next(); });
  api.use(limit("all", 600), express.json({ limit: "2mb" }), cookieParser());
  api.get("/docs", (_req, res) => res.type("text").send(DOCS));
  api.use(accounts, content);
  api.use((_req, _res, next) => next(new ApiError(404, "not_found")));
  app.use("/api", api);

  if (!fs.existsSync(path.join(config.webDir, "index.html"))) throw new Error("No web pages found in " + config.webDir);
  app.use(express.static(config.webDir, { extensions: ["html"], maxAge: "1h", setHeaders: (res, p) => {
    if (p.includes(`${path.sep}_next${path.sep}static${path.sep}`)) res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    else if (p.endsWith(".html")) res.setHeader("Cache-Control", "no-cache");
  } }));
  app.use((req, res) => {
    const page = path.join(config.webDir, "404.html");
    res.status(404);
    req.method == "GET" && fs.existsSync(page) ? res.sendFile(page) : res.type("text").send("Not found");
  });
  app.use(errors);

  app.listen(config.port, config.host, error => {
    if (error) { console.error(error.message); process.exit(1); }
    console.log(`Listening on http://${config.host}:${config.port}`);
  });
}

main().catch(e => {
  const hint = ["EACCES", "EPERM", "EROFS"].includes(e?.code) ? "The app cannot write to the data folder. Set DATA_DIR to a folder it may write to."
    : "Check DATABASE_URL (user, password, database name) and that MySQL is running.";
  console.error(`The app could not start. ${hint}\n${e?.message || e}`);
  process.exit(1);
});
