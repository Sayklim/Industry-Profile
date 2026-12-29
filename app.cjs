// Startup file for Plesk's Node.js extension (Phusion Passenger loads startup files with require(), and the app
// is an ES module, so this small CommonJS file starts it with import()). Elsewhere you can run `node dist/main.js`.
process.chdir(__dirname);
import("./dist/main.js").catch(e => { console.error(e); process.exit(1); });
