// Server commands, run in the app folder:
//   node cli.cjs check                           test the database setting
//   node cli.cjs create-admin <user> "<name>"    add an admin with a temporary password
//   node cli.cjs reset-password <user>           give a user a new temporary password
//   node cli.cjs seed                            sample data into an empty database
import fs from "node:fs";
import { newId } from "../../source/packages/shared/src/index.ts";
import { close, count, migrate, one, seed } from "./db.js";
import { hashPassword, normUser, tempPassword, USERNAME_RE } from "./security.js";
import { insertUser, keyFile, resetPassword } from "./routes/accounts.js";

const [cmd, a, b] = process.argv.slice(2);

async function run() {
  if (cmd == "check") return console.log(`Database: OK (${await count("profiles")} profiles, ${await count("users")} users)`);
  if (!["create-admin", "reset-password", "seed"].includes(cmd)) return console.log("Commands: check | create-admin <user> <name> | reset-password <user> | seed");
  await migrate();
  if (cmd == "seed") return console.log(await seed());
  const username = normUser(a), user = await one("SELECT id FROM users WHERE username = ?", [username]), pw = tempPassword();
  if (cmd == "create-admin") {
    if (!USERNAME_RE.test(username) || !b) throw new Error("Usage: create-admin <username> <full name>");
    if (user) throw new Error("That username exists. Use reset-password.");
    await insertUser({ id: newId("u"), username, name: b, email: null, role: "admin", hash: await hashPassword(pw), mustChange: true });
    fs.rmSync(keyFile(), { force: true });
  } else {
    if (!user) throw new Error("No such user.");
    await resetPassword(user.id, await hashPassword(pw), { active: true });
  }
  console.log(`Temporary password for ${username} (change it at first sign-in): ${pw}`);
}
run().then(close, async e => { console.error(e?.message || e); await close(); process.exit(1); });
