// Payload, timing and static-size baseline: node tests/run.mjs bench
// Runs only through run.mjs, which provides a disposable database and server.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";
import mariadb from "mariadb";

const base = process.argv[2], url = new URL(process.env.TEST_DATABASE_URL);
const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../apps/web/out");

const text = "Manufactures and supplies quality goods for the local and export market. ".repeat(4);
const fixture = i => {
  const d = {
    name: "Benchmark Company " + i, sector: "ምግብና መጠጥ", region: "ኦሮሚያ ክልል", city: "Adama", size: "መካከለኛ",
    overview: text, vision: text.slice(0, 120), mission: text.slice(0, 160), employees: "120", female: "55",
    phone: "+251 911 " + String(100000 + i), email: `info${i}@example.com`, website: `www.example${i}.com`,
    signer: "Sample Person", signerRole: "Manager", consent: true,
    products: [1, 2, 3].map(n => ({ name: "Product " + n, description: text.slice(0, 80) })),
    capacity: [1, 2].map(n => ({ product: "Product " + n, unit: "ton", installed: "1000", actual: "640" })),
  };
  return ["bench" + i, JSON.stringify(d), d.name, d.sector, d.region, d.city];
};

const c = await mariadb.createConnection({ host: url.hostname, port: Number(url.port || 3306), user: decodeURIComponent(url.username), password: decodeURIComponent(url.password), database: url.pathname.slice(1), allowPublicKeyRetrieval: true });
const median = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
const get = async p => {
  const t = performance.now(), r = await fetch(base + p), body = Buffer.from(await r.arrayBuffer());
  if (!r.ok) throw new Error(p + " " + r.status);
  return { ms: performance.now() - t, body, encoding: r.headers.get("content-encoding") || "none" };
};

try {
  console.log("profiles | response bytes | gzip-equivalent bytes | served encoding | median ms (list) | median ms (one)");
  for (const n of [100, 1000, 10000]) {
    await c.query("DELETE FROM profiles");
    for (let i = 0; i < n; i += 500)
      await c.batch("INSERT INTO profiles (id, data, name, sector, region, city, updated_at) VALUES (?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(3))",
        Array.from({ length: Math.min(500, n - i) }, (_, j) => fixture(i + j)));
    await get("/api/profiles");
    const list = [], one = [];
    let last;
    for (let i = 0; i < 7; i++) { last = await get("/api/profiles"); list.push(last.ms); one.push((await get("/api/profiles/bench0")).ms); }
    console.log([n, last.body.length, zlib.gzipSync(last.body).length, last.encoding, median(list).toFixed(1), median(one).toFixed(1)].join(" | "));
  }
} finally { await c.end(); }

console.log("\nroute | initial script bytes | gzip bytes");
const routes = fs.readdirSync(out, { withFileTypes: true }).filter(e => e.isDirectory() && fs.existsSync(path.join(out, e.name, "index.html"))).map(e => e.name);
for (const route of ["", ...routes]) {
  const html = fs.readFileSync(path.join(out, route, "index.html"), "utf8");
  const scripts = [...new Set([...html.matchAll(/<script[^>]+src="(\/_next\/[^"]+\.js)"/g)].map(m => m[1]))];
  const files = scripts.map(s => fs.readFileSync(path.join(out, decodeURIComponent(s))));
  console.log(["/" + route, files.reduce((a, b) => a + b.length, 0), files.reduce((a, b) => a + zlib.gzipSync(b).length, 0)].join(" | "));
}
const all = fs.readdirSync(out, { recursive: true }).map(f => path.join(out, f)).filter(f => fs.statSync(f).isFile());
console.log(`\nstatic export: ${all.length} files, ${all.reduce((a, f) => a + fs.statSync(f).size, 0)} bytes`);
