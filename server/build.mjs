// Makes build/: the folder to upload to Plesk. No node_modules and no "npm install" are needed on the server.
import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url)), project = path.join(here, ".."), out = path.join(here, "build");
fs.rmSync(out, { recursive: true, force: true }); // build/ holds only what this script makes
fs.mkdirSync(path.join(out, "public"), { recursive: true });

await build({
  entryPoints: { app: path.join(here, "src/app.js"), cli: path.join(here, "src/cli.js") },
  outdir: out, outExtension: { ".js": ".cjs" }, bundle: true, platform: "node", format: "cjs", target: "node22",
  nodePaths: [path.join(here, "node_modules")], legalComments: "eof",
});

const copy = (from, to) => fs.cpSync(from, path.join(out, to), { recursive: true });
copy(path.join(project, "web"), "web");
copy(path.join(project, "source/apps/api/seed/current-data.json"), "seed/current-data.json");
copy(path.join(here, "migrations"), "migrations");
copy(path.join(here, ".env.example"), ".env.example");
copy(path.join(here, "INSTALL.md"), "INSTALL.md");
fs.writeFileSync(path.join(out, "public/.keep"), "");
// Plesk's Node.js page expects a package.json. It lists no packages: everything is inside app.cjs.
fs.writeFileSync(path.join(out, "package.json"), JSON.stringify({ name: "industry-directory", version: "2.0.0", private: true, main: "app.cjs", engines: { node: ">=22.12" } }, null, 2) + "\n");
// Some Plesk setups run "npm ci", which fails without a lock file. This one installs nothing.
fs.writeFileSync(path.join(out, "package-lock.json"), JSON.stringify({ name: "industry-directory", version: "2.0.0", lockfileVersion: 3, requires: true,
  packages: { "": { name: "industry-directory", version: "2.0.0", engines: { node: ">=22.12" } } } }, null, 2) + "\n");
console.log("Built " + out);
