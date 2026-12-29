// A small browser stand-in for page tests: jsdom loads the built pages from the running server, runs their scripts,
// and sends fetch() to the real API with the same cookies. Usage: const ui = await open(base, path, jar).
const { JSDOM, CookieJar, VirtualConsole } = require(process.env.JSDOM_PATH || "jsdom");
function shims(w, base, jar, errors) {
  for (const k of ["ReadableStream", "WritableStream", "TransformStream", "TextEncoder", "TextDecoder", "TextEncoderStream", "TextDecoderStream", "Response", "Headers", "Request", "MessageChannel", "MessagePort", "structuredClone", "BroadcastChannel"]) if (!w[k] && globalThis[k]) w[k] = globalThis[k];
  w.matchMedia = q => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  w.scrollTo = () => {}; w.HTMLElement.prototype.scrollIntoView = function () {};
  w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } };
  w.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  w.requestIdleCallback = cb => setTimeout(() => cb({ timeRemaining: () => 10, didTimeout: false }), 1); w.cancelIdleCallback = clearTimeout;
  if (!w.HTMLDialogElement.prototype.showModal) { w.HTMLDialogElement.prototype.showModal = function () { this.open = true; }; w.HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new w.Event("close")); }; }
  w.URL.createObjectURL = b => { w.__lastBlob = b; return "blob:x"; }; w.URL.revokeObjectURL = () => {};
  w.navigator.clipboard = { writeText: async s => { w.__clip = s; } };
  w.fetch = async (input, init = {}) => {
    const url = new URL(typeof input == "string" ? input : input.href || input.url || String(input), base).href, headers = new Headers(init.headers || (input.headers || {}));
    headers.set("cookie", await jar.getCookieString(url)); headers.set("origin", new URL(base).origin);
    const body = init.body instanceof w.FormData ? toNodeForm(init.body) : init.body;
    const r = await fetch(url, { method: init.method || "GET", headers, body });
    for (const c of r.headers.getSetCookie()) await jar.setCookie(c, url);
    const buf = Buffer.from(await r.arrayBuffer());
    return new Response(buf, { status: r.status, headers: r.headers });
  };
  function toNodeForm(fd) { const n = new FormData(); for (const [k, v] of fd.entries()) { if (v && v._buf) n.append(k, new Blob([v._buf], { type: v.type }), v.name); else n.append(k, v); } return n; }
  w.addEventListener("error", e => errors.push(String(e.message || e.error)));
}
async function open(base, path, jar = new CookieJar(), opt = {}) {
  const errors = [], vc = new VirtualConsole();
  vc.on("error", () => {}); vc.on("warn", () => {}); vc.on("log", () => {}); vc.on("info", () => {});
  vc.on("jsdomError", e => { const m = String(e.message || e); if (!/Could not parse CSS|Not implemented: (navigation|HTMLCanvas)/.test(m)) errors.push(m); });
  vc.on("error", e => errors.push(String(e)));
  const res = await fetch(base + path, { headers: { cookie: await jar.getCookieString(base + path) } });
  const html = await res.text();
  const dom = new JSDOM(html, { url: base + path, runScripts: "dangerously", resources: "usable", cookieJar: jar, pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) { shims(w, base, jar, errors); if (opt.before) opt.before(w); } });
  const w = dom.window, d = w.document;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms = 8000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { const v = fn(); if (v) return v; } catch {} await wait(50); } return null; };
  const $ = s => d.querySelector(s), $$ = s => [...d.querySelectorAll(s)];
  const text = () => d.body.textContent;
  const byText = (sel, t) => $$(sel).find(e => e.textContent.trim() == t || e.textContent.includes(t));
  // React listens to native events; set values through the native setter so onChange fires.
  const type = (el, v) => { const proto = el.tagName == "TEXTAREA" ? w.HTMLTextAreaElement.prototype : el.tagName == "SELECT" ? w.HTMLSelectElement.prototype : w.HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value").set.call(el, v); el.dispatchEvent(new w.Event(el.tagName == "SELECT" ? "change" : "input", { bubbles: true })); if (el.tagName == "SELECT") el.dispatchEvent(new w.Event("input", { bubbles: true })); };
  const click = el => { el.dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 })); };
  const check = (el, on = true) => { if (el.checked != on) click(el); };
  return { dom, w, d, $, $$, text, byText, type, click, check, wait, until, errors, jar, close: () => w.close() };
}
module.exports = { open, CookieJar };
