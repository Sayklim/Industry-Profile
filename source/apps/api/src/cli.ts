// Server commands (run on the server, in the app folder):
//   node dist/cli.js seed [file]               put the sample data in an EMPTY database (default seed/current-data.json)
//   node dist/cli.js create-admin <user> <name>  add an admin and print a temporary password (when you are locked out)
//   node dist/cli.js reset-password <user>     print a new temporary password for a user
//   node dist/cli.js check                     test the database and Redis settings
//   node dist/cli.js migrate                   create or update the database tables
import fs from "node:fs";
import path from "node:path";
import { newId } from "@idx/shared";
import { Redis } from "ioredis";
import { PrismaService } from "./common/prisma.service.js";
import { hashPassword, normUser, tempPassword, USERNAME_RE } from "./auth/passwords.js";
import { config } from "./config.js";
import { migrate } from "./migrate.js";
import { seed } from "./seed.js";

const [cmd, a, b] = process.argv.slice(2);
const db = new PrismaService();

async function run() {
  if (cmd == "migrate") {
    await migrate(db, config.migrationsDir);
  } else if (cmd == "seed") {
    console.log(await seed(db, path.resolve(a || "seed/current-data.json")));
  } else if (cmd == "create-admin") {
    const u = normUser(a); if (!USERNAME_RE.test(u) || !b) throw new Error("Usage: create-admin <username> <full name>");
    if (await db.user.findUnique({ where: { username: u } })) throw new Error("That username exists. Use reset-password.");
    const pw = tempPassword();
    await db.user.create({ data: { id: newId("u"), username: u, name: b, role: "admin", passwordHash: await hashPassword(pw), mustChange: true } });
    fs.rmSync(path.join(config.dataDir, "setup-key.txt"), { force: true });
    console.log(`Admin ${u} created. Temporary password (change it at first sign-in): ${pw}`);
  } else if (cmd == "reset-password") {
    const u = await db.user.findUnique({ where: { username: normUser(a) } }); if (!u) throw new Error("No such user.");
    const pw = tempPassword();
    await db.user.update({ where: { id: u.id }, data: { passwordHash: await hashPassword(pw), mustChange: true, active: true, sessionGen: { increment: 1 } } });
    console.log(`New temporary password for ${u.username}: ${pw}`);
  } else if (cmd == "check") {
    await db.$queryRaw`SELECT 1`; console.log("Database: OK (" + (await db.profile.count()) + " profiles, " + (await db.user.count()) + " users)");
    if (config.redisUrl) { const r = new Redis(config.redisUrl, { lazyConnect: true, maxRetriesPerRequest: 1 }); await r.connect(); console.log("Redis: " + (await r.ping())); r.disconnect(); }
    else console.log("Redis: not set (memory mode)");
  } else console.log("Commands: migrate | seed [file] | create-admin <user> <name> | reset-password <user> | check");
}
run().then(() => db.$disconnect(), async e => { console.error(String(e?.message || e)); await db.$disconnect(); process.exit(1); });
