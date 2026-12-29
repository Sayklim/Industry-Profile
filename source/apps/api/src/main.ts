// Industry directory server: the REST API under /api, OpenAPI docs at /api/docs, and the built web app for every other path.
import "reflect-metadata";
import { Logger, ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, getSchemaPath, SwaggerModule } from "@nestjs/swagger";
import { ErrorOut } from "./docs/responses.dto.js";
import cookieParser from "cookie-parser";
import express from "express";
import helmet from "helmet";
import fs from "node:fs";
import path from "node:path";
import { AppModule } from "./app.module.js";
import { config } from "./config.js";
import { PrismaService } from "./common/prisma.service.js";
import { migrate } from "./migrate.js";
import { seed } from "./seed.js";

async function main() {
  // Before the server starts: bring the tables up to date, and on request put the sample data into an empty database.
  if (config.autoMigrate || config.seedOnFirstStart) {
    const db = new PrismaService(), l = new Logger("Database");
    try {
      if (config.autoMigrate) await migrate(db, config.migrationsDir, m => l.log(m));
      if (config.seedOnFirstStart && (await db.user.count()) == 0 && (await db.profile.count()) == 0) l.log(await seed(db, path.resolve(process.cwd(), "seed/current-data.json")));
    } finally { await db.$disconnect(); }
  }
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: false });
  const log = new Logger("Server");
  app.set("trust proxy", config.trustProxy);
  app.disable("x-powered-by");
  app.useBodyParser("json", { limit: "2mb" });
  app.use(cookieParser());
  const csp = {
    defaultSrc: ["'self'"], scriptSrc: ["'self'", "'unsafe-inline'"], styleSrc: ["'self'", "'unsafe-inline'"],
    imgSrc: ["'self'", "data:", "blob:"], fontSrc: ["'self'"], connectSrc: ["'self'"], objectSrc: ["'none'"],
    baseUri: ["'self'"], formAction: ["'self'"], frameAncestors: ["'none'"], upgradeInsecureRequests: null,
  };
  app.use(helmet({ contentSecurityPolicy: { useDefaults: false, directives: csp as any }, crossOriginEmbedderPolicy: false, hsts: false }));
  app.use((req: express.Request, res: express.Response, next: express.NextFunction) => {
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()");
    // req.secure follows the trusted proxy's X-Forwarded-Proto.
    if (config.hstsMaxAge && req.secure) res.setHeader("Strict-Transport-Security", `max-age=${config.hstsMaxAge}`);
    next();
  });
  app.use("/api", (_req: express.Request, res: express.Response, next: express.NextFunction) => { res.setHeader("Cache-Control", "no-store"); next(); });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.enableShutdownHooks();

  if (config.openapi) {
    const doc = SwaggerModule.createDocument(app, new DocumentBuilder()
      .setTitle("Industry directory API (የኢንዱስትሪ ማውጫ)").setVersion("1.0.0")
      .setDescription("Sign in with POST /api/auth/login (a session cookie is set). Every POST, PUT, PATCH and DELETE needs the X-CSRF-Token header with the csrf value from GET /api/session. Roles: viewer < editor < admin.")
      .addCookieAuth("idx_sid").addApiKey({ type: "apiKey", in: "header", name: "X-CSRF-Token" }, "csrf")
      .addGlobalResponse({ status: "default", description: "Any error", content: { "application/json": { schema: { $ref: getSchemaPath(ErrorOut) } } } })
      .build(), { extraModels: [ErrorOut] });
    SwaggerModule.setup("api/docs", app, doc, { jsonDocumentUrl: "api/openapi.json", swaggerOptions: { withCredentials: true } });
  }

  // The built Next.js app (static export). /directory/ -> directory/index.html and so on.
  if (fs.existsSync(path.join(config.webDir, "index.html"))) {
    app.use(express.static(config.webDir, { index: "index.html", extensions: ["html"], maxAge: "1h", setHeaders: (res, p) => { if (p.includes(`${path.sep}_next${path.sep}static${path.sep}`)) res.setHeader("Cache-Control", "public, max-age=31536000, immutable"); else if (p.endsWith(".html")) res.setHeader("Cache-Control", "no-cache"); } }));
    const notFound = path.join(config.webDir, "404.html");
    app.use((req: express.Request, res: express.Response, next: express.NextFunction) => {
      if (req.method != "GET" || req.path.startsWith("/api")) return next();
      res.status(404); fs.existsSync(notFound) ? res.sendFile(notFound) : res.type("text").send("Not found");
    });
  } else log.warn(`No web app found in ${config.webDir} (WEB_DIR): only the API is served`);

  await app.listen(config.port, config.host);
  log.log(`Listening on http://${config.host}:${config.port}  (API docs: /api/docs)`);
}
main().catch(e => {
  const m = String(e?.message || e);
  if (/pool|ECONNREFUSED|Access denied|ER_|getaddrinfo|RSA/i.test(m)) console.error("Could not connect to the database. Check DATABASE_URL (address, user, password, database name) and that MySQL/MariaDB is running.\n" + m);
  else console.error(e);
  process.exit(1);
});
