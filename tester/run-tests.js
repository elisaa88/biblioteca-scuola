/* Prove automatiche della Biblioteca di scuola (Elisa, tester).
   Uso:  node tester/run-tests.js > tester/risultato.txt 2>&1      (solo alcune: node tester/run-tests.js B16,B17)
   Serve sito/ con un piccolo server locale; vendor.js è sostituito da tester/fake-vendor.js
   (Supabase finto in memoria, scanner finto, QR finto). Google Libri / Open Library sono finti (route). */
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const { chromium } = require("playwright");

const ROOT = path.join(__dirname, "..");
const SITO = path.join(ROOT, "sito");
const FAKE_VENDOR = fs.readFileSync(path.join(__dirname, "fake-vendor.js"), "utf8");
// prove da far girare: dalla riga di comando (B16,B17) oppure da PROVE (scelte dall'analisi d'impatto in CI)
const SOLO = process.argv[2] ? process.argv[2].split(",") : null;
const SCELTE = !SOLO && process.env.PROVE ? process.env.PROVE.split(",").filter(Boolean) : null;

/* ---------- immagini PNG create nel test ---------- */
function crc32(buf) { let c, crc = 0xffffffff; for (let n = 0; n < buf.length; n++) { c = (crc ^ buf[n]) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; } return (crc ^ 0xffffffff) >>> 0; }
function chunk(type, data) { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, crc]); }
function png(w, h, rgb) {
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = rgb[0]; raw[o + 1] = (rgb[1] + y) % 256; raw[o + 2] = rgb[2]; }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
const PNG_COVER = png(60, 90, [200, 60, 90]);     // copertina "vera" (finta)
const PNG_EMPTY = png(1, 1, [255, 255, 255]);     // immagine vuota (Open Library senza copertina)
const PNG_FOTO = png(600, 900, [30, 120, 200]);   // "foto" scattata col telefono

/* ---------- ISBN ---------- */
function isbn13(p12) { let s = 0; for (let k = 0; k < 12; k++) s += Number(p12[k]) * (k % 2 ? 3 : 1); return p12 + ((10 - (s % 10)) % 10); }
function isbn10(p9) { let s = 0; for (let k = 0; k < 9; k++) s += Number(p9[k]) * (10 - k); const c = (11 - (s % 11)) % 11; return p9 + (c === 10 ? "X" : String(c)); }
const ISBN_TROVATO = "9788804668237";
const ISBN_TROVATO_10 = isbn10("880466823");
const ISBN_NONTROVATO = isbn13("979120000001");
const ISBN_OL = isbn13("978880000777");
const ISBN_PINOCCHIO = isbn13("978880000001");
const ISBN_GRUFFALO = isbn13("978880000002");
const ISBN_DIARIO = isbn13("978880000003");
const ISBN_MATILDA = isbn13("978880000004");
const ISBN_PINOCCHIO_ILL = isbn13("978880000005");
const ISBN_STRANO = isbn13("978880000099");
const ISBN_LENTO = isbn13("978880000555");          // Google non risponde mai

/* ---------- date: le prove girano alle 10 di oggi (orario di scuola) ---------- */
const NOSTRE = "https://dbmbudlxtdbmcjdjcsdz.supabase.co/storage/v1/object/public/copertine/";
const NOW = new Date(); NOW.setHours(10, 0, 0, 0);
function giorno(n) { const d = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() + n); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }

/* ---------- dati di partenza ---------- */
function seedBase() {
  const prof = (id, nome, ruolo, attivo, n) => ({ id: "u-" + id, email: id + "@scuola.it", nome, ruolo, attivo, creato_il: "2026-09-0" + n + "T08:00:00Z" });
  return {
    impostazioni: [{ id: 1, nome_scuola: "IC Arcobaleno", codice_scuola: "ARCOBALENO26", giorni_prestito: 21, email_amministratori: ["admin@scuola.it"] }],
    profili: [prof("admin", "Anna Admin", "amministratore", true, 1), prof("bib", "Bruno Biblio", "bibliotecario", true, 2), prof("ins", "Ilaria Insegnante", "insegnante", true, 3), prof("new", "Nadia Nuova", "insegnante", false, 4)],
    accounts: {
      "admin@scuola.it": { password: "segreta1", uid: "u-admin", confirmed: true }, "bib@scuola.it": { password: "segreta1", uid: "u-bib", confirmed: true },
      "ins@scuola.it": { password: "segreta1", uid: "u-ins", confirmed: true }, "new@scuola.it": { password: "segreta1", uid: "u-new", confirmed: true },
      "nonconf@scuola.it": { password: "segreta1", uid: "u-nc", confirmed: false }
    },
    classi: [
      { id: 1, ordine: "primaria", anno: 4, sezione: "A", animale: "volpe", attiva: true },
      { id: 2, ordine: "primaria", anno: 2, sezione: "B", animale: "gufo", attiva: true },
      { id: 3, ordine: "primaria", anno: 5, sezione: "C", animale: "leone", attiva: true },
      { id: 4, ordine: "infanzia", anno: null, sezione: "Gialla", animale: "rana", attiva: true }
    ],
    mie_classi: [{ insegnante: "u-ins", classe: 1 }],
    bambini: [
      { id: 11, classe: 1, numero: 1, codice: "q7f3k9x2m1aa" }, { id: 12, classe: 1, numero: 2, codice: "z8d2p4w6n3bb" },
      { id: 13, classe: 2, numero: 1, codice: "h5j7l9r2t4cc" }
    ],
    libri: [
      { id: 1, isbn: ISBN_PINOCCHIO, titolo: "Pinocchio", autori: "Carlo Collodi", editore: "Giunti", anno: "2002", copertina: "", eta: "primaria" },
      { id: 2, isbn: ISBN_GRUFFALO, titolo: "Il Gruffalò", autori: "Julia Donaldson", editore: "EL", anno: "1999", copertina: "", eta: "infanzia" },
      { id: 3, isbn: ISBN_DIARIO, titolo: "Diario di una schiappa", autori: "Jeff Kinney", editore: "Il Castoro", anno: "2008", copertina: NOSTRE + "3-1700000000000.jpg", eta: "secondaria" },
      { id: 4, isbn: ISBN_MATILDA, titolo: "Matilde", autori: "Roald Dahl", editore: "Salani", anno: "1988", copertina: "", eta: "primaria" },
      { id: 5, isbn: null, titolo: "Atlante dei sogni", autori: "Autori vari", editore: "", anno: "", copertina: "", eta: null }
    ],
    copie: [
      { id: 21, libro: 1, numero: 1, stato: "ok" }, { id: 22, libro: 1, numero: 2, stato: "ok" },
      { id: 23, libro: 2, numero: 1, stato: "ok" },
      { id: 24, libro: 3, numero: 1, stato: "ok" }, { id: 28, libro: 3, numero: 2, stato: "persa" },
      { id: 25, libro: 4, numero: 1, stato: "ok" }, { id: 26, libro: 4, numero: 2, stato: "ok" }
    ],
    prestiti: [
      { id: 31, copia: 21, bambino: 11, insegnante: "u-ins", prestato_il: "2026-12-01T09:00:00Z", scadenza: giorno(10), restituito_il: null },
      { id: 32, copia: 23, bambino: 13, insegnante: "u-bib", prestato_il: "2026-11-20T09:00:00Z", scadenza: giorno(-5), restituito_il: null },
      { id: 33, copia: 25, bambino: 11, insegnante: "u-ins", prestato_il: "2026-12-10T09:00:00Z", scadenza: giorno(3), restituito_il: null },
      { id: 34, copia: 26, bambino: 13, insegnante: "u-bib", prestato_il: "2026-12-11T09:00:00Z", scadenza: giorno(7), restituito_il: null }
    ]
  };
}

/* ---------- risposte finte di Google Libri / Open Library ---------- */
const VOL_TROVATO = { title: "Il GGG", subtitle: "Il grande gigante gentile", authors: ["Roald Dahl"], publisher: "Salani", publishedDate: "2016-05-01",
  imageLinks: { thumbnail: "http://books.google.com/books/content?id=ggg&printsec=frontcover&img=1&zoom=1&edge=curl" }, industryIdentifiers: [{ type: "ISBN_13", identifier: ISBN_TROVATO }] };
const VOL_PIN_ILL = { title: "Pinocchio illustrato", authors: ["Carlo Collodi"], publisher: "Mondadori", publishedDate: "2019", industryIdentifiers: [{ type: "ISBN_13", identifier: ISBN_PINOCCHIO_ILL }] };
const VOL_PIN_SENZA = { title: "Le avventure di Pinocchio (edizione scolastica)", authors: ["Carlo Collodi"], publisher: "Scuola", publishedDate: "1990" };
function fintoGoogle(url) {
  const q = (url.searchParams.get("q") || "").toLowerCase();
  if (q === "isbn:" + ISBN_TROVATO) return { totalItems: 1, items: [{ volumeInfo: VOL_TROVATO }] };
  if (q === "isbn:" + ISBN_PINOCCHIO_ILL) return { totalItems: 1, items: [{ volumeInfo: VOL_PIN_ILL }] };
  if (q.startsWith("isbn:")) return { kind: "books#volumes", totalItems: 0 };          // "non trovato"
  if (q.includes("pinocchio")) return { totalItems: 2, items: [{ volumeInfo: VOL_PIN_ILL }, { volumeInfo: VOL_PIN_SENZA }] };
  return { kind: "books#volumes", totalItems: 0 };
}
function fintoOpenLibrary(url) {
  if (url.pathname === "/api/books") {
    const k = url.searchParams.get("bibkeys");
    if (k === "ISBN:" + ISBN_OL) return { [k]: { title: "Il libro di Open Library", authors: [{ name: "Autrice OL" }], publishers: [{ name: "Editore OL" }], publish_date: "May 2011", cover: { medium: "http://covers.openlibrary.org/b/id/123-M.jpg" } } };
    return {};
  }
  return { numFound: 0, docs: [] };
}

/* ---------- server locale ---------- */
const TIPI = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".png": "image/png" };
function avviaServer() {
  return new Promise(ok => {
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/") p = "/index.html";
      const f = path.join(SITO, path.normalize(p));
      if (!f.startsWith(SITO) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end("no"); }
      res.writeHead(200, { "content-type": TIPI[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(res);
    });
    srv.listen(0, "127.0.0.1", () => ok(srv));
  });
}

/* ---------- strumenti per le prove ---------- */
let browser, BASE;
const consoleErrori = [], esterne = [], tutteRichieste = [];
let provaCorrente = "";

async function apri(o = {}) {
  const ctx = await browser.newContext({ viewport: o.viewport || { width: 390, height: 844 }, locale: "it-IT", timezoneId: "Europe/Rome" });
  const seed = seedBase(); if (o.seed) o.seed(seed);
  const cfg = { user: o.user || null, recovery: !!o.recovery, seed, fail: o.fail || null, failUpload: o.failUpload || null };
  await ctx.addInitScript(c => {
    window.__CFG = c; window.__printed = 0; window.print = function () { window.__printed++; };
    window.__toastVisti = [];
    document.addEventListener("DOMContentLoaded", function () {
      new MutationObserver(function (m) { m.forEach(function (x) { x.addedNodes.forEach(function (n) { if (n.classList && n.classList.contains("toast")) window.__toastVisti.push(n.textContent); }); }); }).observe(document.body, { childList: true });
    });
  }, cfg);
  await ctx.route("**/*", async route => {
    const u = new URL(route.request().url());
    tutteRichieste.push(u.href);
    if (u.hostname === "127.0.0.1") {
      if (u.pathname.endsWith("/vendor.js")) return route.fulfill({ status: 200, contentType: "text/javascript", body: FAKE_VENDOR });
      return route.continue();
    }
    if (u.hostname === "www.googleapis.com" && u.searchParams.get("q") !== "isbn:" + ISBN_LENTO) return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(fintoGoogle(u)) });
    if (u.hostname === "openlibrary.org") return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(fintoOpenLibrary(u)) });
    if (u.hostname === "covers.openlibrary.org") {
      const vera = u.pathname.includes(ISBN_GRUFFALO) || u.pathname.includes("/id/123");
      return route.fulfill({ status: 200, contentType: "image/png", body: vera ? PNG_COVER : PNG_EMPTY });
    }
    if (u.hostname === "www.googleapis.com" && u.searchParams.get("q") === "isbn:" + ISBN_LENTO) { await new Promise(r => setTimeout(r, 12000)); return route.fulfill({ status: 200, contentType: "application/json", body: "{}" }).catch(() => {}); }
    if (u.hostname === "books.google.com" || (u.hostname === "dbmbudlxtdbmcjdjcsdz.supabase.co" && u.pathname.startsWith("/storage/"))) return route.fulfill({ status: 200, contentType: "image/png", body: PNG_COVER });
    esterne.push(u.href);
    return route.abort();
  });
  const page = await ctx.newPage();
  await page.clock.setFixedTime(o.now || NOW);
  page.risposte = []; page.dialoghi = []; page.visti = {}; page.annulla = 0;
  page.on("dialog", async d => { page.dialoghi.push({ tipo: d.type(), testo: d.message() }); if (d.type() === "prompt") { const r = page.risposte.shift(); return d.accept(r === undefined ? d.defaultValue() : r); } if (d.type() === "confirm" && page.annulla > 0) { page.annulla--; return d.dismiss(); } return d.accept(); });
  const id = provaCorrente;
  page.on("console", m => { if (m.type() === "error") consoleErrori.push({ prova: id, testo: m.text() }); });
  page.on("pageerror", e => consoleErrori.push({ prova: id, testo: "ERRORE JS: " + e.message }));
  await page.goto(BASE + "/" + (o.hash ? "#" + o.hash : ""));
  await page.waitForFunction(() => document.getElementById("app").children.length > 0);
  page.ctx = ctx;
  return page;
}
function assert(c, msg) { if (!c) throw new Error(msg); }
async function vedo(page, testo, t = 5000) { await page.getByText(testo, { exact: false }).first().waitFor({ state: "visible", timeout: t }); }
// aspetta un NUOVO avviso (toast) che contiene il testo (anche se è già stato sostituito da un altro)
async function toast(page, testo) {
  const prima = page.visti[testo] || 0;
  try { await page.waitForFunction(a => window.__toastVisti.filter(t => t.includes(a[0])).length > a[1], [testo, prima], { timeout: 5000 }); }
  catch (e) { throw new Error("Avviso non apparso: «" + testo + "». Avvisi visti: " + JSON.stringify(await page.evaluate(() => window.__toastVisti.slice(-4)))); }
  page.visti[testo] = prima + 1;
}
// "✅ Salvato": nel riquadro (fotocamera accesa) oppure come avviso (dopo una foto la pagina riparte)
async function salvato(page, testo) {
  await page.waitForFunction(t => [...document.querySelectorAll(".msg.ok")].some(x => x.textContent.includes(t)) || window.__toastVisti.some(x => x.includes(t)), testo, { timeout: 5000 })
    .catch(async () => { throw new Error("Manca «" + testo + "». Avvisi: " + JSON.stringify(await page.evaluate(() => window.__toastVisti.slice(-3)))); });
}
async function scan(page, code, gen) {
  if (gen != null) await page.waitForFunction(g => window.__scanGen > g && !!window.__scanCb, gen, { timeout: 5000 });
  else await page.waitForFunction(() => !!window.__scanCb, null, { timeout: 5000 });
  await page.evaluate(c => window.__scan(c), code);
}
// inquadra una tessera e aspetta che si accenda lo scanner per il libro
async function apriTessera(page) {
  const link = page.getByRole("button", { name: "🎫 Il bambino ha la tessera? Scansionala" });
  await page.waitForFunction(() => !!window.__scanCb || [...document.querySelectorAll("button.link")].some(b => b.textContent.includes("ha la tessera")), null, { timeout: 5000 });
  if (await link.count()) await link.click();
}
async function scanPoi(page, code) {
  await apriTessera(page);
  await page.waitForFunction(() => !!window.__scanCb, null, { timeout: 5000 });
  const g = await gen(page); await page.evaluate(c => window.__scan(c), code);
  await page.waitForFunction(g => window.__scanGen > g && !!window.__scanCb, g, { timeout: 5000 });
}
const gen = page => page.evaluate(() => window.__scanGen);
const db = (page, t) => page.evaluate(t => JSON.parse(JSON.stringify(window.__db[t])), t);
async function libriVisibili(page) { await page.locator(".grid .book").first().waitFor({ timeout: 5000 }); return page.locator(".grid .book h3").allTextContents(); }
async function infoCatalogo(page) { await page.waitForFunction(() => { const p = document.querySelector("p[role=status]"); return p && !/Carico/.test(p.textContent); }); return page.locator("p[role=status]").first().textContent(); }
async function cerca(page, testo) { await page.getByRole("searchbox").fill(testo); await page.waitForTimeout(400); }
async function tab(page, nome) { await page.locator("#tab button[aria-label='" + nome + "']").click(); }
async function scansionaCataloga(page) { await tab(page, "Scansiona"); await page.waitForFunction(() => !!window.__scanCb); }
async function scegliFile(page, clic) {
  const [fc] = await Promise.all([page.waitForEvent("filechooser", { timeout: 5000 }), clic()]);
  await fc.setFiles({ name: "copertina.png", mimeType: "image/png", buffer: PNG_FOTO });
}
async function noScrollOrizzontale(page, dove) {
  const r = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, larghi: [...document.querySelectorAll("#app *")].filter(e => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1).slice(0, 3).map(e => e.tagName + "." + e.className + " «" + (e.textContent || "").slice(0, 30) + "»") }));
  assert(r.sw <= r.cw, dove + ": la pagina scorre di lato (" + r.sw + "px su " + r.cw + "px). Elementi troppo larghi: " + r.larghi.join(" | "));
}
async function dataIt(page, iso) { return page.evaluate(d => new Date(d).toLocaleDateString("it-IT", { day: "numeric", month: "long" }), iso); }

/* ---------- le prove ---------- */
const PROVE = [];
function prova(id, descr, ac, fn) { PROVE.push({ id, descr, ac, fn }); }

prova("B01", "Catalogo pubblico senza entrare: elenco compatto con titolo, autore, copie e stato; niente barra in basso", ["AC-01.1", "AC-02.1", "AC-10.1"], async () => {
  const p = await apri();
  const t = await libriVisibili(p);
  assert(t.length === 5, "Attesi 5 libri, visti " + t.length);
  assert(/5 libri/.test(await infoCatalogo(p)), "Manca '5 libri'");
  const riga = p.locator(".book", { hasText: "Pinocchio" });
  assert(/Carlo Collodi · 2 copie/.test(await riga.locator(".info p").first().textContent()), "Riga Pinocchio senza autore/copie");
  const box = await riga.boundingBox(); assert(box.height < 130, "Riga troppo alta: " + box.height + "px (non è un elenco compatto)");
  const cov = await riga.locator(".cover").boundingBox(); assert(cov.width <= 64, "Copertina non piccola: " + cov.width + "px");
  assert(await p.locator("#tab").isHidden(), "La barra in basso si vede anche senza entrare");
});

prova("B02", "Ricerca per titolo e per autore mentre si scrive", ["AC-01.2"], async () => {
  const p = await apri(); await libriVisibili(p);
  const s = p.getByRole("searchbox", { name: "Cerca un libro o un autore" });
  await cerca(p, "gruff"); let t = await libriVisibili(p);
  assert(t.length === 1 && t[0] === "Il Gruffalò", "Ricerca 'gruff': " + t);
  await cerca(p, "DAHL"); t = await libriVisibili(p);
  assert(t.length === 1 && t[0] === "Matilde", "Ricerca autore 'DAHL': " + t);
  await cerca(p, "zzzz"); await p.waitForFunction(() => document.querySelectorAll(".grid .book").length === 0);
  assert(/0 libri/.test(await infoCatalogo(p)), "Manca '0 libri'");
});

prova("B03", "Filtri età (Infanzia, Primaria, Medie), 'Disponibili' e 'Tutti'", ["AC-01.3"], async () => {
  const p = await apri(); await libriVisibili(p);
  const chip = n => p.locator(".chips button", { hasText: n }).click();
  await chip("Infanzia"); let t = await libriVisibili(p); assert(t.join() === "Il Gruffalò", "Infanzia: " + t);
  await chip("Primaria"); t = await libriVisibili(p); assert(t.sort().join() === "Matilde,Pinocchio", "Primaria: " + t);
  await chip("Medie"); t = await libriVisibili(p); assert(t.join() === "Diario di una schiappa", "Medie: " + t);
  await chip("Disponibili"); t = await libriVisibili(p); assert(t.sort().join() === "Diario di una schiappa,Pinocchio", "Disponibili: " + t);
  assert(await p.locator(".chips button", { hasText: "Disponibili" }).getAttribute("aria-pressed") === "true", "Filtro non evidenziato");
  await chip("Tutti"); t = await libriVisibili(p); assert(t.length === 5, "Tutti: " + t.length);
});

prova("B04", "Pallini di stato: C'è / In prestito / Non disponibile", ["AC-01.1"], async () => {
  const p = await apri(); await libriVisibili(p);
  const badge = async n => (await p.locator(".book", { hasText: n }).locator(".badge").textContent()).trim();
  assert(await badge("Pinocchio") === "C'è", "Pinocchio: " + await badge("Pinocchio"));
  assert(await badge("Il Gruffalò") === "In prestito", "Gruffalò: " + await badge("Il Gruffalò"));
  assert(await badge("Matilde") === "In prestito", "Matilde");
  assert(await badge("Atlante dei sogni") === "Non disponibile", "Atlante");
  assert(await p.locator(".book", { hasText: "Pinocchio" }).locator(".badge .dot.ok").count() === 1, "Manca pallino verde");
  assert(await p.locator(".book", { hasText: "Matilde" }).locator(".badge .dot.no").count() === 1, "Manca pallino rosa");
  assert(/1 copia/.test(await p.locator(".book", { hasText: "Diario" }).locator(".info p").first().textContent()), "Copia persa contata (Diario deve avere 1 copia)");
});

prova("B05", "Copertine nel catalogo: solo foto del nostro archivio, altrimenti segnaposto 📕; nessuna richiesta a Google/Open Library", ["AC-02.2", "AC-02.3"], async () => {
  const prima = tutteRichieste.length;
  const p = await apri(); await libriVisibili(p);
  await p.waitForTimeout(500);
  const stato = await p.evaluate(() => [...document.querySelectorAll(".grid .book")].map(b => { const i = b.querySelector(".cover img"); return { t: b.querySelector("h3").textContent, img: i ? i.src : "", w: i ? i.naturalWidth : 0, txt: b.querySelector(".cover").textContent }; }));
  const by = n => stato.find(s => s.t === n);
  assert(by("Diario di una schiappa").img.startsWith(NOSTRE) && by("Diario di una schiappa").w > 10, "Diario: doveva usare la foto del nostro archivio " + JSON.stringify(by("Diario di una schiappa")));
  assert(by("Il Gruffalò").img === "" && by("Il Gruffalò").txt.includes("📕"), "Gruffalò: nel catalogo niente copertine esterne " + JSON.stringify(by("Il Gruffalò")));
  const ext = tutteRichieste.slice(prima).filter(u => /openlibrary|books\.google|googleapis/.test(u));
  assert(!ext.length, "Il catalogo chiede immagini a siti esterni: " + ext.slice(0, 2));
  assert(by("Pinocchio").img === "" && by("Pinocchio").txt.includes("📕"), "Pinocchio (OL vuota): doveva mostrare 📕 " + JSON.stringify(by("Pinocchio")));
  assert(by("Atlante dei sogni").img === "" && by("Atlante dei sogni").txt.includes("📕"), "Atlante (senza ISBN): 📕");
  assert(await p.locator(".grid .cover[role=button]").count() === 0, "Un visitatore può toccare le copertine");
});

prova("B06", "Visitatore: link all'area insegnanti; niente 'Entra con Google' (non configurato)", ["AC-09.1"], async () => {
  const p = await apri(); await libriVisibili(p);
  await p.getByRole("button", { name: "Entra nell'area insegnanti" }).click();
  await vedo(p, "Area insegnanti");
  assert(await p.getByText("Entra con Google").count() === 0, "Compare 'Entra con Google'");
  await p.getByRole("button", { name: "← Torna al catalogo" }).click();
  await libriVisibili(p);
  await p.getByRole("button", { name: "Area insegnanti", exact: true }).click();
  await p.locator("form button[type=submit]", { hasText: "Entra" }).waitFor();
});

prova("B07", "Accesso: email o password sbagliate → messaggio in italiano", ["AC-08.6"], async () => {
  const p = await apri(); await p.getByRole("button", { name: "Entra nell'area insegnanti" }).click();
  await p.getByLabel("Email").fill("ins@scuola.it"); await p.getByLabel("Password").fill("sbagliata");
  await p.locator("form button[type=submit]").click();
  await vedo(p, "Email o password sbagliate.");
});

prova("B08", "Accesso con email non confermata → 'Prima conferma l'email…'", ["AC-08.2"], async () => {
  const p = await apri(); await p.getByRole("button", { name: "Entra nell'area insegnanti" }).click();
  await p.getByLabel("Email").fill("nonconf@scuola.it"); await p.getByLabel("Password").fill("segreta1");
  await p.locator("form button[type=submit]").click();
  await vedo(p, "Prima conferma l'email");
});

prova("B09", "Accesso corretto (insegnante): torna al catalogo con saluto e barra in basso", ["AC-08.6", "AC-18.1"], async () => {
  const p = await apri(); await p.getByRole("button", { name: "Entra nell'area insegnanti" }).click();
  await p.getByLabel("Email").fill("ins@scuola.it"); await p.getByLabel("Password").fill("segreta1");
  await p.locator("form button[type=submit]").click();
  await vedo(p, "Ciao Ilaria Insegnante!");
  await p.locator("#tab").waitFor({ state: "visible" });
  const nomi = await p.locator("#tab button").evaluateAll(b => b.map(x => x.getAttribute("aria-label")));
  assert(nomi.join() === "Catalogo,Prestiti,Scansiona,Tessere,Altro", "Barra: " + nomi);
});

prova("B10", "Registrazione: campi richiesti, email già registrata, password corta, conferma; codice giusto = insegnante attiva", ["AC-08.1", "AC-08.3", "AC-08.6"], async () => {
  const p = await apri(); await p.getByRole("button", { name: "Entra nell'area insegnanti" }).click();
  await p.getByRole("button", { name: "Registrati" }).click();
  for (const l of ["Nome e cognome", "Email", "Password", "Codice della scuola"]) await p.getByLabel(l).first().waitFor({ timeout: 5000 });
  const invia = () => p.locator("form button[type=submit]").click();
  await p.getByLabel("Nome e cognome").fill("Sara Nuova"); await p.getByLabel("Email").fill("ins@scuola.it"); await p.getByLabel("Password").fill("segreta1"); await p.getByLabel("Codice della scuola").fill("arcobaleno26");
  await invia(); await vedo(p, "Questa email è già registrata");
  const nSu = await p.evaluate(() => window.__auth.signups.length);
  await p.getByLabel("Email").fill("sara@scuola.it"); await p.getByLabel("Password").fill("abc"); await invia();
  await p.waitForTimeout(300);
  assert(await p.getByLabel("Password").evaluate(i => i.validity.tooShort), "Password corta non segnalata");
  assert(await p.evaluate(() => window.__auth.signups.length) === nSu, "Registrazione inviata con password corta");
  await p.getByLabel("Password").fill("segreta1"); await invia();
  await vedo(p, "Quasi fatto!");
  const su = await p.evaluate(() => window.__auth.signups.pop());
  assert(su.options.data.codice_scuola === "ARCOBALENO26" && su.options.data.nome === "Sara Nuova", "Dati inviati: " + JSON.stringify(su.options.data));
  const pr = (await db(p, "profili")).find(x => x.email === "sara@scuola.it");
  assert(pr && pr.attivo === true && pr.ruolo === "insegnante", "Con il codice giusto doveva essere insegnante attiva");
});

prova("B11", "Password dimenticata: manda il link, messaggio in italiano", ["AC-08.7"], async () => {
  const p = await apri(); await p.getByRole("button", { name: "Entra nell'area insegnanti" }).click();
  await p.getByRole("button", { name: "Password dimenticata" }).click();
  await vedo(p, "Nuova password");
  assert(await p.getByLabel("Password").count() === 0, "Non deve chiedere la password");
  await p.getByLabel("Email").fill("ins@scuola.it"); await p.locator("form button[type=submit]", { hasText: "Mandami il link" }).click();
  await vedo(p, "Se l'email è registrata");
  const r = await p.evaluate(() => window.__auth.resets);
  assert(r.length === 1 && r[0].email === "ins@scuola.it" && /^http:\/\/127\.0\.0\.1/.test(r[0].o.redirectTo), "Richiesta: " + JSON.stringify(r));
});

prova("B12", "Link di recupero: schermata 'Nuova password', salvataggio", ["AC-08.7"], async () => {
  const p = await apri({ user: "ins", recovery: true });
  await vedo(p, "Scegli la nuova password");
  await p.getByLabel("Scegli la nuova password").fill("abc"); await p.getByRole("button", { name: "Salva" }).click();
  await p.waitForTimeout(300);
  assert(await p.getByLabel("Scegli la nuova password").evaluate(i => i.validity.tooShort) && !(await p.evaluate(() => window.__auth.newPassword)), "Password corta accettata");
  await p.getByLabel("Scegli la nuova password").fill("nuovissima"); await p.getByRole("button", { name: "Salva" }).click();
  await toast(p, "Password cambiata!");
  await vedo(p, "Catalogo");
  assert(await p.evaluate(() => window.__auth.newPassword) === "nuovissima", "Password non inviata");
});

prova("B13", "Utente non attivo: schermata 'Codice della scuola', codice sbagliato e giusto", ["AC-08.4", "AC-10.6"], async () => {
  const p = await apri({ user: "new" });
  await vedo(p, "Per entrare nell'area insegnanti scrivi il codice della scuola");
  assert(await p.locator("#tab").isHidden(), "Barra visibile a utente non attivo");
  await p.getByLabel("Codice della scuola").fill("XXXX"); await p.locator("form button[type=submit]").click();
  await vedo(p, "Codice sbagliato. Controlla e riprova.");
  await p.getByLabel("Codice della scuola").fill("arcobaleno26"); await p.locator("form button[type=submit]").click();
  await toast(p, "Benvenuta/o nella biblioteca!");
  await vedo(p, "Ciao Nadia Nuova!");
  await p.locator("#tab").waitFor({ state: "visible" });
});

prova("B14", "Utente non attivo: 'Esci' riporta al catalogo pubblico", ["AC-08.8"], async () => {
  const p = await apri({ user: "new" });
  await p.getByRole("button", { name: "Esci" }).click();
  await vedo(p, "Cosa leggiamo oggi?");
  assert(await p.locator("#tab").isHidden(), "Barra ancora visibile");
});

prova("B15", "Barra in basso solo per lo staff, con Scansiona grande al centro", ["AC-10.1", "AC-18.1"], async () => {
  for (const u of ["ins", "bib", "admin"]) {
    const p = await apri({ user: u }); await p.locator("#tab").waitFor({ state: "visible" });
    const b = p.locator("#tab button"); assert(await b.count() === 5, u + ": bottoni " + await b.count());
    assert(await b.nth(2).getAttribute("aria-label") === "Scansiona" && /main/.test(await b.nth(2).getAttribute("class")), u + ": Scansiona non è al centro");
    const h = (await b.nth(2).boundingBox()).height; assert(h >= 60, "Pulsante centrale piccolo: " + h);
    await p.ctx.close();
  }
});

prova("B16", "Cataloga: ISBN valido trovato su Google Libri, scelta età, salvataggio, contatore, fotocamera riparte", ["AC-03.4", "AC-03.7", "AC-05.5", "AC-07.3", "AC-03.9"], async () => {
  const p = await apri({ user: "bib" }); await scansionaCataloga(p);
  assert(await p.locator(".seg button[aria-pressed=true]").textContent() === "📚 Cataloga", "Modo predefinito non è Cataloga");
  await scan(p, ISBN_TROVATO);
  await vedo(p, "✔ Trovato!");
  await vedo(p, "Il GGG: Il grande gigante gentile");
  await vedo(p, "Roald Dahl · Salani · 2016");
  assert(/books\.google\.com/.test(await p.locator(".found .cover img").getAttribute("src")), "Nell'anteprima manca la copertina di Google");
  assert(tutteRichieste.some(u => u.includes("googleapis.com/books/v1/volumes") && u.includes("isbn%3A" + ISBN_TROVATO) && u.includes("key=")), "Richiesta a Google senza ISBN o chiave");
  await p.locator(".card select").selectOption("primaria");
  await p.getByRole("button", { name: "Salva ✓" }).click();
  await vedo(p, "✅ Salvato: Il GGG: Il grande gigante gentile (copia n. 1). Inquadra il prossimo!");
  await vedo(p, "Oggi hai catalogato 1 libro.");
  const l = (await db(p, "libri")).find(x => x.isbn === ISBN_TROVATO);
  assert(l && l.eta === "primaria" && l.creato_da === "u-bib" && l.creato_il, "Libro salvato male: " + JSON.stringify(l));
  assert(l.copertina === "", "Il libro non deve salvare copertine esterne: " + l.copertina);
  const fn = await p.evaluate(() => window.__functions);
  assert(fn.length === 1 && fn[0].name === "copia-copertina" && fn[0].body.libro_id === l.id && /^https:\/\/books\.google\.com\/.*zoom=1$/.test(fn[0].body.url) && fn[0].body.isbn === "9788804668237", "Richiesta copia-copertina: " + JSON.stringify(fn));
  const c = (await db(p, "copie")).filter(x => x.libro === l.id); assert(c.length === 1 && c[0].numero === 1, "Copie: " + JSON.stringify(c));
  await scan(p, ISBN_NONTROVATO); await vedo(p, "Libro non trovato negli archivi");
});

prova("B17", "Cataloga: ISBN non trovato → 'Scrivi tu titolo e autore', senza titolo non salva", ["AC-03.5", "AC-03.6"], async () => {
  const p = await apri({ user: "bib" }); await scansionaCataloga(p);
  await scan(p, ISBN_NONTROVATO);
  await vedo(p, "Libro non trovato negli archivi"); await vedo(p, "Scrivi tu titolo e autore");
  assert(await p.getByLabel("Titolo").inputValue() === "" && await p.getByLabel("Autore").inputValue() === "", "Campi non vuoti");
  await p.getByRole("button", { name: "Salva ✓" }).click(); await toast(p, "Scrivi il titolo.");
  assert(!(await db(p, "libri")).some(x => x.isbn === ISBN_NONTROVATO), "Salvato senza titolo");
  await p.getByLabel("Titolo").fill("Storie della buonanotte"); await p.getByLabel("Autore").fill("Maestra Lia");
  await p.getByRole("button", { name: "Salva ✓" }).click();
  await vedo(p, "✅ Salvato: Storie della buonanotte (copia n. 1)");
  const l = (await db(p, "libri")).find(x => x.isbn === ISBN_NONTROVATO); assert(l && l.autori === "Maestra Lia", "Non salvato");
});

prova("B18", "Cataloga: se Google non trova, usa Open Library", ["AC-03.4"], async () => {
  const p = await apri({ user: "bib" }); await scansionaCataloga(p);
  await scan(p, ISBN_OL);
  await vedo(p, "✔ Trovato!"); await vedo(p, "Il libro di Open Library"); await vedo(p, "Autrice OL · Editore OL · 2011");
});

prova("B19", "Cataloga: codice non ISBN e tessera QR → messaggi chiari", ["AC-03.2", "AC-03.3"], async () => {
  const p = await apri({ user: "bib" }); await scansionaCataloga(p);
  await scan(p, "8001234567890"); await vedo(p, "Questo non sembra il codice di un libro (ISBN)");
  await scan(p, "9788804668238"); await vedo(p, "Questo non sembra il codice di un libro");
  await scan(p, "BIBLIO:q7f3k9x2m1aa"); await vedo(p, "Questa è una tessera, non un libro.");
});

prova("B20", "Cataloga: ISBN-10 accettato e convertito in ISBN-13", ["AC-03.2"], async () => {
  const p = await apri({ user: "bib" }); await scansionaCataloga(p);
  await scan(p, ISBN_TROVATO_10);
  await vedo(p, "✔ Trovato!");
  await p.getByRole("button", { name: "Salva ✓" }).click(); await vedo(p, "✅ Salvato");
  assert((await db(p, "libri")).some(x => x.isbn === ISBN_TROVATO), "ISBN-10 non convertito");
});

prova("B21", "Cataloga: libro già presente → diventa una copia in più (nessun doppione)", ["AC-04.1", "AC-04.2"], async () => {
  const p = await apri({ user: "bib" }); await scansionaCataloga(p);
  await scan(p, ISBN_PINOCCHIO);
  await vedo(p, "✔ È già in catalogo: diventa la copia n. 3");
  assert(await p.getByLabel("Titolo").count() === 0, "Chiede di nuovo il titolo per un libro già presente");
  await p.getByRole("button", { name: "Aggiungi la copia n. 3" }).click();
  await vedo(p, "✅ Salvato: Pinocchio (copia n. 3)");
  assert((await db(p, "libri")).filter(x => x.isbn === ISBN_PINOCCHIO).length === 1, "Doppione del libro");
  const n = (await db(p, "copie")).filter(x => x.libro === 1).map(x => x.numero).sort();
  assert(n.join() === "1,2,3", "Numeri copie: " + n);
});

prova("B22", "Cataloga: pulsante '📸 Aggiungi foto della copertina' sotto il libro, anteprima, caricamento al salvataggio, poi si riparte", ["AC-06.1", "AC-06.2", "AC-06.3"], async () => {
  const p = await apri({ user: "bib" }); await scansionaCataloga(p);
  await scan(p, ISBN_NONTROVATO);
  const btn = p.getByRole("button", { name: "📸 Aggiungi foto della copertina" });
  await btn.waitFor(); assert(/\bp\b/.test(await btn.getAttribute("class")), "Il pulsante non è evidenziato (classe p)");
  assert((await btn.boundingBox()).height >= 44, "Pulsante foto troppo basso");
  const pos = await p.evaluate(() => { const f = document.querySelector(".found"), b = [...document.querySelectorAll("button")].find(x => x.textContent.includes("Aggiungi foto")); return f.nextElementSibling === b; });
  assert(pos, "Il pulsante foto non è subito sotto il libro trovato");
  await scegliFile(p, () => btn.click());
  assert(await p.evaluate(() => window.__scanCb === null), "La fotocamera dello scanner non è stata spenta prima della foto");
  await vedo(p, "✅ Foto pronta (tocca per rifarla)");
  assert(await p.locator(".found .cover img[src^='blob:']").count() === 1, "Manca l'anteprima della foto");
  assert((await p.evaluate(() => window.__uploads.length)) === 0, "Caricata prima del salvataggio");
  await p.getByLabel("Titolo").fill("Il mio libro fotografato");
  await p.getByRole("button", { name: "Salva ✓" }).click();
  await salvato(p, "✅ Salvato: Il mio libro fotografato (copia n. 1)");
  const up = await p.evaluate(() => window.__uploads);
  assert(up.length === 1 && up[0].bucket === "copertine" && up[0].type === "image/jpeg" && /\.jpg$/.test(up[0].path), "Caricamento: " + JSON.stringify(up));
  const l = (await db(p, "libri")).find(x => x.isbn === ISBN_NONTROVATO);
  assert(l.copertina === NOSTRE + up[0].path, "Copertina non collegata al libro: " + l.copertina);
  assert(new RegExp("^" + l.id + "-").test(up[0].path), "Nome file senza id libro");
  // la fotocamera dello scanner riparte: si può inquadrare il prossimo
  await scan(p, ISBN_OL); await vedo(p, "Il libro di Open Library");
  await tab(p, "Catalogo");
  const img = p.locator(".book", { hasText: "Il mio libro fotografato" }).locator(".cover img");
  await img.waitFor(); assert(/dbmbudlxtdbmcjdjcsdz\.supabase\.co\/storage/.test(await img.getAttribute("src")), "Nel catalogo non c'è la foto");
});

prova("B23", "Foto rimpicciolita a massimo 300×450 (JPEG) prima del caricamento", ["AC-06.3"], async () => {
  const p = await apri({ user: "bib" }); await scansionaCataloga(p);
  await scan(p, ISBN_NONTROVATO);
  await scegliFile(p, () => p.getByRole("button", { name: "📸 Aggiungi foto della copertina" }).click());
  await p.getByLabel("Titolo").fill("Grande foto"); await p.getByRole("button", { name: "Salva ✓" }).click();
  await salvato(p, "✅ Salvato: Grande foto");
  const dim = await p.evaluate(async () => { const b = window.__uploadBlobs[0]; const bmp = await createImageBitmap(b); return [bmp.width, bmp.height, b.type]; });
  assert(dim[0] <= 300 && dim[1] <= 450 && dim[2] === "image/jpeg", "Foto caricata: " + dim);
});

prova("B24", "Foto: se il caricamento fallisce, libro e copia salvati comunque con avviso", ["AC-06.4"], async () => {
  const p = await apri({ user: "bib", failUpload: "Failed to fetch" }); await scansionaCataloga(p);
  await scan(p, ISBN_NONTROVATO);
  await scegliFile(p, () => p.getByRole("button", { name: "📸 Aggiungi foto della copertina" }).click());
  await p.getByLabel("Titolo").fill("Libro sfortunato"); await p.getByRole("button", { name: "Salva ✓" }).click();
  await salvato(p, "✅ Salvato: Libro sfortunato");
  const l = (await db(p, "libri")).find(x => x.isbn === ISBN_NONTROVATO);
  assert(l && (await db(p, "copie")).some(c => c.libro === l.id), "Libro o copia non salvati");
  const visti = await p.evaluate(() => window.__toastVisti);
  const avv = visti.find(x => x.includes("Ma la copertina no"));
  assert(avv, "Nessun avviso sulla copertina non salvata. Avvisi: " + JSON.stringify(visti));
  // l'avviso deve restare leggibile: non deve essere coperto subito dal "✅ Salvato"
  const ultimo = visti[visti.length - 1];
  assert(ultimo.includes("copertina no"), "L'avviso «" + avv + "» viene subito sostituito da «" + ultimo + "»: l'utente non lo legge");
});

prova("B25", "Libro già catalogato con copertina: pulsante '📸 Cambia foto della copertina'", ["AC-06.1"], async () => {
  const p = await apri({ user: "bib" }); await scansionaCataloga(p);
  await scan(p, ISBN_DIARIO);
  await p.getByRole("button", { name: "📸 Cambia foto della copertina" }).waitFor();
  await scegliFile(p, () => p.getByRole("button", { name: "📸 Cambia foto della copertina" }).click());
  await p.getByRole("button", { name: "Aggiungi la copia n. 3" }).click();
  await salvato(p, "✅ Salvato: Diario di una schiappa (copia n. 3)");
  const nuova = (await db(p, "libri")).find(x => x.id === 3).copertina;
  assert(nuova.startsWith(NOSTRE) && !nuova.endsWith("3-1700000000000.jpg"), "Foto nuova non salvata: " + nuova);
  assert((await p.evaluate(() => window.__removed)).includes("3-1700000000000.jpg"), "La vecchia foto non viene tolta dall'archivio");
});

prova("B26", "Scheda del libro: il bibliotecario aggiunge/cambia la foto della copertina; l'insegnante no", ["AC-06.5", "AC-06.3"], async () => {
  const p = await apri({ user: "bib" }); await libriVisibili(p);
  await p.locator(".book", { hasText: "Pinocchio" }).click();
  const btn = p.getByRole("button", { name: "📸 Aggiungi la foto della copertina" }); await btn.waitFor();
  await scegliFile(p, () => btn.click());
  await toast(p, "Copertina salvata!");
  const url = (await db(p, "libri")).find(x => x.id === 1).copertina;
  assert(url.startsWith(NOSTRE), "Non salvata nel libro: " + url);
  assert(await p.locator(".scheda .cover img").count() === 1, "La copertina grande non si aggiorna");
  await p.getByRole("button", { name: "← Torna al catalogo" }).click();
  await p.locator(".book", { hasText: "Pinocchio" }).locator(".cover img").waitFor({ timeout: 5000 });
  await p.locator(".book", { hasText: "Diario" }).click();
  const cambia = p.getByRole("button", { name: "📸 Cambia la foto della copertina" }); await cambia.waitFor();
  await scegliFile(p, () => cambia.click()); await toast(p, "Copertina salvata!");
  assert((await p.evaluate(() => window.__removed)).includes("3-1700000000000.jpg"), "La vecchia foto non viene tolta dall'archivio");
  const q = await apri({ user: "ins" }); await libriVisibili(q);
  await q.locator(".book", { hasText: "Pinocchio" }).click(); await q.getByRole("heading", { name: "Pinocchio" }).waitFor();
  await q.waitForTimeout(300);
  assert(await q.getByRole("button", { name: /📸/ }).count() === 0, "L'insegnante può fotografare le copertine");
});

prova("B27", "Libro senza codice: ricerca per titolo, risultato senza ISBN salvato senza ISBN", ["AC-05.1", "AC-05.3"], async () => {
  const p = await apri({ user: "bib" }); await scansionaCataloga(p);
  await p.getByRole("button", { name: "✍️ Libro senza codice" }).click();
  await p.getByPlaceholder("Titolo (e autore, se lo sai)").fill("Pinocchio");
  await p.getByRole("button", { name: "Cerca", exact: true }).click();
  await vedo(p, "Pinocchio illustrato");
  assert(await p.locator(".list .item").count() === 2, "Risultati: " + await p.locator(".list .item").count());
  assert(await p.locator(".list .item .cover.mini").count() === 2, "Risultati senza copertina piccola");
  await p.locator(".list .item", { hasText: "edizione scolastica" }).click();
  assert(await p.getByLabel("Titolo").inputValue() === "Le avventure di Pinocchio (edizione scolastica)", "Titolo non precompilato");
  await p.getByRole("button", { name: "Salva ✓" }).click();
  await vedo(p, "✅ Salvato: Le avventure di Pinocchio");
  const l = (await db(p, "libri")).find(x => /edizione scolastica/.test(x.titolo)); assert(l && l.isbn === null, "Salvato male: " + JSON.stringify(l));
});

prova("B28", "Libro senza codice: risultato con ISBN segue il percorso della scansione", ["AC-05.2"], async () => {
  const p = await apri({ user: "bib" }); await scansionaCataloga(p);
  await p.getByRole("button", { name: "✍️ Libro senza codice" }).click();
  await p.getByPlaceholder("Titolo (e autore, se lo sai)").fill("pinocchio"); await p.getByPlaceholder("Titolo (e autore, se lo sai)").press("Enter");
  await p.locator(".list .item", { hasText: "Pinocchio illustrato" }).click();
  await vedo(p, "✔ Trovato!"); await vedo(p, "Carlo Collodi · Mondadori · 2019");
  await p.getByRole("button", { name: "Salva ✓" }).click(); await vedo(p, "✅ Salvato: Pinocchio illustrato");
  assert((await db(p, "libri")).some(x => x.isbn === ISBN_PINOCCHIO_ILL), "ISBN non salvato");
});

prova("B29", "Libro senza codice: 'Non lo trovo: lo scrivo io' e 'Nessun risultato'", ["AC-05.4"], async () => {
  const p = await apri({ user: "bib" }); await scansionaCataloga(p);
  await p.getByRole("button", { name: "✍️ Libro senza codice" }).click();
  await p.getByPlaceholder("Titolo (e autore, se lo sai)").fill("Il quaderno di zzzz");
  await p.getByRole("button", { name: "Cerca", exact: true }).click(); await vedo(p, "Nessun risultato.");
  await p.getByRole("button", { name: "Non lo trovo: lo scrivo io" }).click();
  assert(await p.getByLabel("Titolo").inputValue() === "Il quaderno di zzzz", "Titolo non riportato");
  await p.getByRole("button", { name: "Salva ✓" }).click(); await vedo(p, "✅ Salvato: Il quaderno di zzzz");
});

prova("B30", "'⌨️ Scrivi il codice' a mano (con trattini)", ["AC-03.8"], async () => {
  const p = await apri({ user: "bib" }); await scansionaCataloga(p);
  p.risposte.push("978-88-04-66823-7");
  await p.getByRole("button", { name: "⌨️ Scrivi il codice" }).click();
  await vedo(p, "✔ Trovato!");
});

prova("B31", "Due persone salvano lo stesso ISBN nuovo: il secondo riceve 'Questo libro è già in catalogo'", ["AC-07.2", "AC-04.3"], async () => {
  const p = await apri({ user: "bib" }); await scansionaCataloga(p);
  await scan(p, ISBN_TROVATO); await vedo(p, "✔ Trovato!");
  await p.evaluate(i => window.__db.libri.push({ id: 999, isbn: i, titolo: "Il GGG", autori: "", editore: "", anno: "", copertina: "", eta: null }), ISBN_TROVATO);
  await p.getByRole("button", { name: "Salva ✓" }).click();
  await toast(p, "Questo libro è già in catalogo.");
  assert((await db(p, "libri")).filter(x => x.isbn === ISBN_TROVATO).length === 1, "Doppione");
});

prova("B32", "Insegnante: in Scansiona niente 'Cataloga', parte da Prestito", ["AC-10.2"], async () => {
  const p = await apri({ user: "ins" }); await tab(p, "Scansiona");
  const modi = await p.locator(".seg button").allTextContents();
  assert(modi.join() === "🤝 Prestito,↩️ Riconsegna", "Modi: " + modi);
  await vedo(p, "1 · Chi prende il libro?");
});

prova("B33", "Tessere: crea classe con animale (animali già usati spenti), diventa 'Mia'", ["AC-12.1", "AC-12.2", "AC-12.3", "AC-12.4"], async () => {
  const p = await apri({ user: "ins" }); await tab(p, "Tessere");
  const ani = n => p.locator(".animals button", { hasText: n });
  for (const n of ["Volpe", "Gufo", "Leone", "Rana"]) assert(await ani(n).isDisabled(), n + " già usato ma selezionabile");
  assert(!(await ani("Panda").isDisabled()), "Panda dovrebbe essere libero");
  const f = p.locator("form", { hasText: "Nuova classe" });
  await f.locator("select").first().selectOption("primaria"); await f.locator("select").nth(1).selectOption("3");
  await f.getByLabel("Sezione").fill("c"); await ani("Panda").click();
  assert(await ani("Panda").getAttribute("aria-pressed") === "true", "Scelta non evidenziata");
  await f.getByRole("button", { name: "Crea la classe" }).click();
  await toast(p, "Classe creata!");
  const riga = p.locator(".item", { hasText: "Panda · 3C" });
  await riga.waitFor(); await riga.getByText("Primaria · Classe 3ª · Sezione C").waitFor();
  assert(await riga.locator(".chip").textContent() === "✔ Mia", "La classe creata non è tra le Mie");
  const c = (await db(p, "classi")).find(x => x.animale === "panda"); assert(c.sezione === "C" && c.anno === 3, JSON.stringify(c));
  assert(await p.locator(".animals button", { hasText: "Panda" }).isDisabled(), "Panda ancora selezionabile dopo l'uso");
});

prova("B34", "Tessere: errori nella nuova classe (sezione, animale, classe doppia)", ["AC-12.2"], async () => {
  const p = await apri({ user: "bib" }); await tab(p, "Tessere");
  const f = p.locator("form", { hasText: "Nuova classe" });
  await f.getByRole("button", { name: "Crea la classe" }).click(); await toast(p, "Scrivi la sezione.");
  await f.getByLabel("Sezione").fill("A"); await f.getByRole("button", { name: "Crea la classe" }).click(); await toast(p, "Scegli l'animale della classe.");
  await f.locator("select").nth(1).selectOption("4"); await f.locator(".animals button", { hasText: "Koala" }).click();
  await f.getByRole("button", { name: "Crea la classe" }).click(); await toast(p, "Questa classe esiste già.");
});

prova("B35", "Tessere: classe dell'infanzia senza numero di classe", ["AC-12.1", "AC-12.4"], async () => {
  const p = await apri({ user: "bib" }); await tab(p, "Tessere");
  const f = p.locator("form", { hasText: "Nuova classe" });
  await f.locator("select").first().selectOption("infanzia");
  assert(await f.locator("select").nth(1).isDisabled(), "Classe non spenta per l'infanzia");
  await f.getByLabel("Sezione").fill("Blu"); await f.locator(".animals button", { hasText: "Koala" }).click();
  await f.getByRole("button", { name: "Crea la classe" }).click(); await toast(p, "Classe creata!");
  await p.locator(".item", { hasText: "Koala · Inf. Blu" }).getByText("Infanzia · Sezione Blu").waitFor();
  assert((await db(p, "classi")).find(x => x.animale === "koala").anno === null, "Anno non vuoto");
});

prova("B36", "Tessere: 'Apri' solo per le proprie classi; '+ Mia' aggiunge la classe", ["AC-10.3", "AC-12.3"], async () => {
  const p = await apri({ user: "ins" }); await tab(p, "Tessere");
  const volpe = p.locator(".item", { hasText: "Volpe · 4A" }), gufo = p.locator(".item", { hasText: "Gufo · 2B" });
  await volpe.waitFor();
  assert(await volpe.getByRole("button", { name: "Apri" }).count() === 1, "Volpe: manca Apri");
  assert(await gufo.getByRole("button", { name: "Apri" }).count() === 0, "Gufo (non sua): c'è Apri");
  await gufo.getByRole("button", { name: "+ Mia" }).click();
  await p.locator(".item", { hasText: "Gufo · 2B" }).getByRole("button", { name: "✔ Mia" }).waitFor();
  assert(await p.locator(".item", { hasText: "Gufo · 2B" }).getByRole("button", { name: "Apri" }).count() === 1, "Dopo '+ Mia' manca Apri");
});

prova("B37", "Tessere: nuovo bambino nella pagina della classe (numero successivo)", ["AC-13.1", "AC-13.2"], async () => {
  const p = await apri({ user: "ins" }); await tab(p, "Tessere");
  await p.locator(".item", { hasText: "Volpe · 4A" }).getByRole("button", { name: "Apri" }).click();
  await vedo(p, "2 tessere. Il nome vero sta solo sul tuo elenco.");
  await p.getByRole("button", { name: "➕ Nuovo bambino" }).click();
  await toast(p, "Nuova tessera: Volpe 3");
  await vedo(p, "3 tessere.");
  const k = await p.locator(".kids .kid").allTextContents(); assert(k.join() === "🦊Volpe 1,🦊Volpe 2,🦊Volpe 3", "Bambini: " + k);
});

prova("B38", "Tessere: stampa (tutte e 'dal numero N'), QR con codice casuale", ["AC-13.4", "AC-13.5"], async () => {
  const p = await apri({ user: "ins" }); await tab(p, "Tessere");
  await p.locator(".item", { hasText: "Volpe · 4A" }).getByRole("button", { name: "Apri" }).click();
  await vedo(p, "2 tessere.");
  p.risposte.push("1"); await p.getByRole("button", { name: "🖨️ Stampa le tessere" }).click();
  await p.waitForFunction(() => window.__printed === 1);
  assert(await p.locator("#print .tess").count() === 2, "Tessere da stampare: " + await p.locator("#print .tess").count());
  const qr = await p.locator("#print .tess canvas").evaluateAll(c => c.map(x => x.getAttribute("data-qr")));
  assert(qr.join() === "BIBLIO:q7f3k9x2m1aa,BIBLIO:z8d2p4w6n3bb", "QR: " + qr);
  assert(await p.locator("#print .tess small").first().textContent() === "Primaria · Classe 4ª · Sezione A", "Nome classe sulla tessera");
  p.risposte.push("2"); await p.getByRole("button", { name: "🖨️ Stampa le tessere" }).click();
  await p.waitForFunction(() => window.__printed === 2);
  assert(await p.locator("#print .tess").count() === 1, "Dal numero 2: " + await p.locator("#print .tess").count());
});

prova("B39", "Prestito dall'elenco della classe: scadenza mostrata (oggi + 21 giorni), 'Libri di…'", ["AC-14.1", "AC-14.2", "AC-14.6", "AC-10.3"], async () => {
  const p = await apri({ user: "ins" }); await tab(p, "Prestiti");
  await p.getByRole("button", { name: "🤝 Nuovo prestito" }).click();
  const opz = await p.getByLabel("Classe").locator("option").allTextContents();
  assert(opz.length === 2 && opz[1].includes("Primaria · Classe 4ª · Sezione A"), "Classi nell'elenco: " + opz);
  await p.getByLabel("Classe").selectOption({ index: 1 });
  await p.locator(".kids .kid", { hasText: "Volpe 2" }).click();
  await vedo(p, "2 · Scansiona il libro"); await p.locator(".tess .disp", { hasText: "Volpe 2" }).waitFor();
  await vedo(p, "Nessun libro in prestito.");
  await scan(p, ISBN_DIARIO, 0);
  const atteso = await dataIt(p, giorno(21));
  await vedo(p, "✅ Prestito registrato: \"Diario di una schiappa\" a 🦊 Volpe 2. Da riportare entro il " + atteso + ".");
  await toast(p, "Prestito registrato!");
  await vedo(p, "1 · Chi prende il libro?");
  await p.getByLabel("Classe").selectOption({ index: 1 }); await p.locator(".kids .kid", { hasText: "Volpe 2" }).click();
  const r = p.locator(".list .item", { hasText: "Diario di una schiappa" }); await r.waitFor();
  assert((await r.textContent()).includes("Da riportare entro il " + atteso), "Scadenza nell'elenco: " + await r.textContent());
  const pr = (await db(p, "prestiti")).find(x => x.bambino === 12); assert(pr && pr.copia === 24 && pr.scadenza === giorno(21), "Prestito: " + JSON.stringify(pr));
});

prova("B40", "Prestito: 'Nuovo bambino' dall'elenco con promemoria per il registro", ["AC-13.2", "AC-13.3"], async () => {
  const p = await apri({ user: "ins", hash: "scansiona" });
  await p.getByLabel("Classe").selectOption({ index: 1 });
  await p.locator(".kids .kid", { hasText: "Nuovo bambino" }).click();
  await vedo(p, "✍️ Scrivi sul tuo elenco: Volpe 3 = nome del bambino.");
  await p.locator(".tess .disp", { hasText: "Volpe 3" }).waitFor();
});

prova("B41", "Prestito con il QR della tessera: il database sceglie la prima copia libera", ["AC-14.1", "AC-14.2"], async () => {
  const p = await apri({ user: "ins", hash: "scansiona" });
  await scanPoi(p, "BIBLIO:q7f3k9x2m1aa");
  await p.locator(".tess .disp", { hasText: "Volpe 1" }).waitFor();
  await vedo(p, "Libri di Volpe 1");
  await p.locator(".list .item", { hasText: "Pinocchio" }).waitFor();
  await scan(p, ISBN_PINOCCHIO);
  await vedo(p, "✅ Prestito registrato: \"Pinocchio\" a 🦊 Volpe 1.");
  const pr = (await db(p, "prestiti")).filter(x => x.bambino === 11 && x.restituito_il == null).map(x => x.copia).sort();
  assert(pr.join() === "21,22,25", "Copie in prestito a Volpe 1: " + pr);
  assert(await p.evaluate(() => window.__calls.some(c => c.t === "presta_libro")), "Non usa presta_libro");
});

prova("B42", "Prestito: tessera di un'altra classe (insegnante) rifiutata", ["AC-10.3"], async () => {
  const p = await apri({ user: "ins", hash: "scansiona" });
  await apriTessera(p); await scan(p, "BIBLIO:h5j7l9r2t4cc");
  await toast(p, "Tessera non trovata, o non è di una tua classe.");
});

prova("B43", "Prestito: libro prima della tessera / libro non catalogato (e nessun libro senza codice) / codice non valido", ["AC-14.3", "AC-14.5"], async () => {
  const p = await apri({ user: "ins", hash: "scansiona", seed: s => { s.libri.find(l => l.id === 5).isbn = isbn13("978880000088"); } });
  await apriTessera(p); await scan(p, ISBN_DIARIO); await toast(p, "Prima la tessera del bambino, poi il libro.");
  await scanPoi(p, "BIBLIO:q7f3k9x2m1aa");
  await scan(p, ISBN_STRANO); await vedo(p, "Questo libro non è ancora in catalogo: chiedi a una bibliotecaria di catalogarlo.");
  assert(await p.getByText("Non trovo questo codice").count() === 0, "Compare l'elenco dei libri senza codice anche se non ce ne sono");
  await p.waitForTimeout(1300);
  await scan(p, "12345"); await toast(p, "Questo non è il codice di un libro.");
});

prova("B44", "Prestito: tutte le copie fuori → messaggio; copia persa non prestata", ["AC-14.3", "AC-14.4"], async () => {
  const p = await apri({ user: "bib", hash: "scansiona" });
  await p.locator(".seg button", { hasText: "Prestito" }).click();
  await scanPoi(p, "BIBLIO:q7f3k9x2m1aa");
  await scan(p, ISBN_GRUFFALO);
  await vedo(p, "Tutte le copie di questo libro risultano in prestito.");
  await p.waitForTimeout(1300);
  await scan(p, ISBN_DIARIO); await vedo(p, "✅ Prestito registrato: \"Diario");
  await scanPoi(p, "BIBLIO:q7f3k9x2m1aa"); // dopo il prestito si torna al passo 1
  await scan(p, ISBN_DIARIO); await vedo(p, "Tutte le copie di questo libro risultano in prestito.");
  assert(!(await db(p, "prestiti")).some(x => x.copia === 28), "Prestata la copia persa");
});

prova("B45", "Prestito (insegnante): unica copia in prestito a un'altra classe → messaggio chiaro", ["AC-14.4", "AC-18.5"], async () => {
  const p = await apri({ user: "ins", hash: "scansiona" });
  await scanPoi(p, "BIBLIO:q7f3k9x2m1aa");
  await scan(p, ISBN_GRUFFALO);
  const m = p.locator(".msg.no"); await m.waitFor();
  const t = await m.textContent();
  assert(/Tutte le copie di questo libro risultano in prestito/.test(t), "Messaggio: " + t);
});

prova("B46", "Disponibili nel catalogo: cala dopo il prestito e torna su dopo la riconsegna (da 'Libri di…')", ["AC-01.5", "AC-14.6"], async () => {
  const p = await apri({ user: "ins", hash: "scansiona" });
  await scanPoi(p, "BIBLIO:z8d2p4w6n3bb");
  await scan(p, ISBN_DIARIO); await vedo(p, "✅ Prestito registrato");
  await tab(p, "Catalogo"); await libriVisibili(p);
  await p.locator(".book", { hasText: "Diario" }).locator(".badge", { hasText: "In prestito" }).waitFor();
  await tab(p, "Tessere"); await p.locator(".item", { hasText: "Volpe · 4A" }).getByRole("button", { name: "Apri" }).click();
  await p.locator(".kids .kid", { hasText: "Volpe 2" }).click();
  const r = p.locator(".list .item", { hasText: "Diario" }); await r.waitFor();
  await r.locator("button").click(); await toast(p, "Riconsegnato!");
  await vedo(p, "Nessun libro in prestito.");
  await tab(p, "Catalogo");
  await p.locator(".book", { hasText: "Diario" }).locator(".badge", { hasText: "C'è" }).waitFor();
});

prova("B47", "Riconsegna: un solo prestito aperto → chiuso subito", ["AC-15.1"], async () => {
  const p = await apri({ user: "bib", hash: "scansiona" });
  await p.locator(".seg button", { hasText: "Riconsegna" }).click();
  await scan(p, ISBN_PINOCCHIO, 1);
  await vedo(p, "✅ Riconsegnato: Pinocchio. Inquadra il prossimo!");
  assert((await db(p, "prestiti")).find(x => x.id === 31).restituito_il, "Prestito non chiuso");
});

prova("B48", "Riconsegna: libro in prestito a più bambini → chiede chi lo riporta", ["AC-15.2"], async () => {
  const p = await apri({ user: "bib", hash: "scansiona" });
  await p.locator(".seg button", { hasText: "Riconsegna" }).click();
  await scan(p, ISBN_MATILDA, 1);
  await vedo(p, "chi lo sta riportando?");
  const sc = await p.locator("button.item").allTextContents();
  assert(sc.length === 2 && sc.some(x => x.includes("Volpe 1 · 4A")) && sc.some(x => x.includes("Gufo 1 · 2B")), "Scelte: " + sc);
  await p.locator("button.item", { hasText: "Gufo 1" }).click();
  await vedo(p, "✅ Riconsegnato: Matilde");
  const pr = await db(p, "prestiti"); assert(pr.find(x => x.id === 34).restituito_il && !pr.find(x => x.id === 33).restituito_il, "Chiuso il prestito sbagliato");
});

prova("B49", "Riconsegna (insegnante): libro in prestito a un'altra classe non visibile", ["AC-10.3"], async () => {
  const p = await apri({ user: "ins", hash: "scansiona" });
  await p.locator(".seg button", { hasText: "Riconsegna" }).click();
  await scan(p, ISBN_GRUFFALO, 0);
  await vedo(p, "\"Il Gruffalò\" non risulta in prestito (o non a una tua classe).");
});

prova("B50", "Riconsegna: inquadrando una tessera si apre il bambino con i suoi libri", ["AC-15.5"], async () => {
  const p = await apri({ user: "ins", hash: "scansiona" });
  await p.locator(".seg button", { hasText: "Riconsegna" }).click();
  await scan(p, "BIBLIO:q7f3k9x2m1aa", 0);
  await vedo(p, "Libri di Volpe 1");
  await p.locator(".list .item", { hasText: "Matilde" }).waitFor();
});

prova("B51", "Prestiti in corso (bibliotecario): tutti, ordinati per scadenza, ritardi in evidenza", ["AC-15.3", "AC-15.4"], async () => {
  const p = await apri({ user: "bib" }); await tab(p, "Prestiti");
  await vedo(p, "4 libri in prestito · 1 in ritardo");
  const t = await p.locator(".list .item b").allTextContents();
  assert(t.join() === "Il Gruffalò,Matilde,Matilde,Pinocchio", "Ordine: " + t);
  const primo = p.locator(".list .item").first();
  assert(await primo.locator(".late").count() >= 1, "Il ritardo non è in arancione");
  const testo = await primo.textContent();
  assert(testo.includes("Gufo 1 · 2B"), "Manca il bambino: " + testo);
  assert(testo.includes("In ritardo di 5 giorni"), "Scaduto 5 giorni fa (ore 10): l'app scrive «" + (await primo.locator("span.late").textContent()) + "» invece di «In ritardo di 5 giorni»");
});

prova("B52", "Prestito scaduto ieri: alle 10 di mattina deve risultare 'In ritardo di 1 giorno'", ["AC-15.4"], async () => {
  const p = await apri({ user: "bib", seed: s => { s.prestiti[2].scadenza = giorno(-1); } }); await tab(p, "Prestiti");
  await p.locator(".list .item").first().waitFor();
  const all = await p.locator(".list .item").allTextContents();
  const m = all.find(x => x.includes("Volpe 1") && x.includes("Matilde"));
  assert(/In ritardo di 1 giorno/.test(m), "Scaduto ieri, ore 10: l'app scrive «" + m.replace(/.*?(Da riportare.*|In ritardo.*)/, "$1").replace("↩️", "") + "»");
  const info = await p.locator("p[role=status]").textContent();
  assert(/2 in ritardo/.test(info), "Contatore ritardi: " + info);
});

prova("B53", "Prestiti in corso (insegnante): solo le sue classi; riconsegna dalla lista", ["AC-15.3", "AC-10.3"], async () => {
  const p = await apri({ user: "ins" }); await tab(p, "Prestiti");
  await vedo(p, "libri in prestito");
  const t = await p.locator(".list .item b").allTextContents();
  assert(t.join() === "Matilde,Pinocchio", "L'insegnante vede: " + t);
  const info = await p.locator("p[role=status]").textContent();
  assert(info === "2 libri in prestito", "Totale: " + info);
  await p.locator(".list .item", { hasText: "Pinocchio" }).getByRole("button", { name: "Riconsegnato" }).click();
  await toast(p, "Riconsegnato!");
  assert(await p.locator(".list .item").count() === 1, "Riga non tolta");
});

prova("B54", "Prestiti: con un solo libro la frase è al singolare ('1 libro in prestito')", ["AC-18.5"], async () => {
  const p = await apri({ user: "ins", seed: s => { s.prestiti = s.prestiti.filter(x => x.id === 31); } }); await tab(p, "Prestiti");
  await p.locator(".list .item").first().waitFor();
  const info = await p.locator("p[role=status]").textContent();
  assert(info === "1 libro in prestito", "Scritto: «" + info + "»");
});

prova("B55", "Altro: cambio del nome, privacy, Esci", ["AC-11.5", "AC-17.3", "AC-08.8"], async () => {
  const p = await apri({ user: "ins" }); await tab(p, "Altro");
  await vedo(p, "ins@scuola.it · Insegnante");
  await vedo(p, "🔒 Privacy dei bambini");
  await p.getByLabel("Nome", { exact: true }).fill("Ilaria Rossi"); await p.getByRole("button", { name: "Salva il nome" }).click();
  await toast(p, "Salvato!");
  assert((await db(p, "profili")).find(x => x.id === "u-ins").nome === "Ilaria Rossi", "Nome non salvato");
  await tab(p, "Catalogo"); await vedo(p, "Ciao Ilaria Rossi!");
  await tab(p, "Altro"); await p.getByRole("button", { name: "Esci" }).click();
  await vedo(p, "Cosa leggiamo oggi?"); assert(await p.locator("#tab").isHidden(), "Barra ancora visibile dopo Esci");
});

prova("B56", "Impostazioni e Utenti: solo per l'amministratore", ["AC-10.5"], async () => {
  for (const u of ["bib", "ins"]) {
    const p = await apri({ user: u }); await tab(p, "Altro"); await vedo(p, "Il mio account");
    assert(await p.getByText("Impostazioni della scuola").count() === 0 && await p.getByText("👥 Utenti").count() === 0, u + " vede impostazioni/utenti");
    await p.ctx.close();
  }
  const a = await apri({ user: "admin" }); await tab(a, "Altro");
  await vedo(a, "🏫 Impostazioni della scuola"); await vedo(a, "👥 Utenti");
  assert(await a.getByLabel("Codice della scuola").inputValue() === "ARCOBALENO26", "Codice non mostrato");
  assert(await a.getByLabel("Giorni di prestito").inputValue() === "21", "Giorni non mostrati");
  assert(await a.getByLabel("Email degli amministratori designati").inputValue() === "admin@scuola.it", "Email designate non mostrate");
});

prova("B57", "Impostazioni: codice di meno di 8 caratteri rifiutato, salvataggio, il vecchio codice non vale più", ["AC-11.3", "AC-11.4"], async () => {
  const p = await apri({ user: "admin" }); await tab(p, "Altro");
  const cod = p.getByLabel("Codice della scuola"); await cod.waitFor();
  const salva = () => p.locator("form", { hasText: "Giorni di prestito" }).getByRole("button", { name: "Salva" }).click();
  await cod.fill("ab"); await salva();
  await toast(p, "Per sicurezza il codice deve avere da 8 a 16 lettere o numeri.");
  await cod.fill("abc12"); await salva(); await toast(p, "Per sicurezza il codice deve avere da 8 a 16 lettere o numeri.");
  await cod.fill("girasole2027"); await p.getByLabel("Giorni di prestito").fill("30"); await p.getByLabel("Nome della scuola").fill("IC Girasole");
  await salva(); await toast(p, "Salvato!");
  const i = (await db(p, "impostazioni"))[0];
  assert(i.codice_scuola === "GIRASOLE2027" && i.giorni_prestito === 30 && i.nome_scuola === "IC Girasole", JSON.stringify(i));
  await p.getByRole("button", { name: "Esci" }).click(); await vedo(p, "Cosa leggiamo oggi?");
  await p.getByRole("button", { name: "Entra nell'area insegnanti" }).click(); await p.getByRole("button", { name: "Registrati" }).click();
  await p.getByLabel("Email").fill("vecchio@scuola.it"); await p.getByLabel("Password").fill("segreta1"); await p.getByLabel("Codice della scuola").fill("ARCOBALENO26");
  await p.locator("form button[type=submit]").click(); await vedo(p, "Quasi fatto!");
  assert((await db(p, "profili")).find(x => x.email === "vecchio@scuola.it").attivo === false, "Il vecchio codice funziona ancora");
});

prova("B58", "Impostazioni: 'Email degli amministratori designati' salvate (una per riga), chi si registra con quella email diventa amministratore", ["AC-08.5", "AC-11.3"], async () => {
  const p = await apri({ user: "admin" }); await tab(p, "Altro");
  const t = p.getByLabel("Email degli amministratori designati"); await t.waitFor();
  await t.fill("admin@scuola.it\nDirigente@Istituto.edu.it, segreteria@istituto.edu.it\nnon-una-email");
  await p.locator("form", { hasText: "Giorni di prestito" }).getByRole("button", { name: "Salva" }).click();
  await toast(p, "Salvato!");
  const e = (await db(p, "impostazioni"))[0].email_amministratori;
  assert(JSON.stringify(e) === JSON.stringify(["admin@scuola.it", "dirigente@istituto.edu.it", "segreteria@istituto.edu.it"]), "Salvate: " + JSON.stringify(e));
  await p.getByRole("button", { name: "Esci" }).click(); await vedo(p, "Cosa leggiamo oggi?");
  await p.getByRole("button", { name: "Entra nell'area insegnanti" }).click(); await p.getByRole("button", { name: "Registrati" }).click();
  await p.getByLabel("Email").fill("dirigente@istituto.edu.it"); await p.getByLabel("Password").fill("segreta1");
  await p.locator("form button[type=submit]").click(); await vedo(p, "Quasi fatto!");
  const pr = (await db(p, "profili")).find(x => x.email === "dirigente@istituto.edu.it");
  assert(pr.ruolo === "amministratore" && pr.attivo, "Profilo: " + JSON.stringify(pr));
});

prova("B59", "Utenti e ruoli: cambio ruolo, disattivazione, l'admin non può togliersi i poteri", ["AC-11.1", "AC-11.2"], async () => {
  const p = await apri({ user: "admin" }); await tab(p, "Altro");
  await p.getByLabel("Ruolo di Ilaria Insegnante").waitFor();
  assert(await p.locator(".card", { hasText: "👥 Utenti" }).locator(".item").count() === 4, "Utenti mostrati");
  await p.getByLabel("Ruolo di Ilaria Insegnante").selectOption("bibliotecario"); await toast(p, "Salvato!");
  assert((await db(p, "profili")).find(x => x.id === "u-ins").ruolo === "bibliotecario", "Ruolo non cambiato");
  await p.locator(".item", { hasText: "bib@scuola.it" }).getByRole("checkbox").uncheck(); await toast(p, "Salvato!");
  assert((await db(p, "profili")).find(x => x.id === "u-bib").attivo === false, "Non disattivato");
  await p.getByLabel("Ruolo di Anna Admin").selectOption("insegnante");
  await toast(p, "Non puoi togliere i poteri a te stessa");
  assert(await p.getByLabel("Ruolo di Anna Admin").inputValue() === "amministratore", "Il menu non torna ad Amministratore");
  assert((await db(p, "profili")).find(x => x.id === "u-admin").ruolo === "amministratore", "Si è tolta i poteri");
});

prova("B60", "Fine anno: 'Passa in 5ª' con conferma; ultimo anno 'Chiudi la classe' libera l'animale; infanzia senza", ["AC-16.1", "AC-16.2", "AC-16.3", "AC-16.4"], async () => {
  const p = await apri({ user: "bib" }); await tab(p, "Tessere");
  await p.locator(".item", { hasText: "Volpe · 4A" }).getByRole("button", { name: "Apri" }).click();
  await p.getByRole("button", { name: "Passa in 5ª" }).click(); await toast(p, "Fatto!");
  assert(p.dialoghi.some(d => d.tipo === "confirm"), "Nessuna conferma chiesta");
  assert((await db(p, "classi")).find(x => x.id === 1).anno === 5, "Classe non avanzata");
  await p.locator(".item", { hasText: "Leone · 5C" }).getByRole("button", { name: "Apri" }).click();
  await p.getByRole("button", { name: "Chiudi la classe" }).click(); await toast(p, "Fatto!");
  assert((await db(p, "classi")).find(x => x.id === 3).attiva === false, "Classe non chiusa");
  assert(!(await p.locator(".animals button", { hasText: "Leone" }).isDisabled()), "L'animale Leone non torna libero");
  await p.locator(".item", { hasText: "Rana · Inf. Gialla" }).getByRole("button", { name: "Apri" }).click();
  await vedo(p, "Infanzia · Sezione Gialla");
  assert(await p.getByText("📅 Fine anno").count() === 0, "Infanzia con passaggio d'anno");
});

prova("B61", "Aprire direttamente index.html#scansiona e #tessere (staff): niente pagina bianca", ["AC-18.5"], async () => {
  for (const u of ["bib", "ins"]) {
    const a = await apri({ user: u, hash: "scansiona" });
    await vedo(a, "Scansiona"); await a.locator(".seg").waitFor();
    assert(await a.locator("#app .stack").count() > 0, u + ": #scansiona vuota");
    const b = await apri({ user: u, hash: "tessere" });
    await vedo(b, "Tessere"); await b.locator(".item", { hasText: "Volpe · 4A" }).waitFor();
    await a.ctx.close(); await b.ctx.close();
  }
  const v = await apri({ hash: "scansiona" }); await libriVisibili(v); // visitatore: torna al catalogo
});

prova("B62", "Nuovi messaggi: copia appena prestata da altri / sessione scaduta", ["AC-18.5"], async () => {
  const p = await apri({ user: "ins", hash: "scansiona", fail: { presta_libro: "duplicate key value violates unique constraint \"una_copia_un_prestito\"" } });
  await scanPoi(p, "BIBLIO:q7f3k9x2m1aa"); await scan(p, ISBN_DIARIO);
  await vedo(p, "Questa copia è appena stata prestata: riprova.");
  const q = await apri({ user: "ins", hash: "scansiona", fail: { presta_libro: "JWT expired" } });
  await scanPoi(q, "BIBLIO:q7f3k9x2m1aa"); await scan(q, ISBN_DIARIO);
  await vedo(q, "La sessione è scaduta: entra di nuovo.");
});

prova("B63", "Telefono 360 px: nessuna pagina scorre di lato", ["AC-18.1"], async () => {
  const vp = { width: 360, height: 740 };
  const a = await apri({ user: "admin", viewport: vp });
  await libriVisibili(a); await noScrollOrizzontale(a, "Catalogo");
  await tab(a, "Scansiona"); await scan(a, ISBN_TROVATO); await vedo(a, "✔ Trovato!"); await noScrollOrizzontale(a, "Scansiona/Cataloga (scheda libro)");
  await a.locator(".seg button", { hasText: "Prestito" }).click(); await a.getByLabel("Classe").selectOption({ index: 1 }); await a.locator(".kids .kid").first().waitFor();
  await noScrollOrizzontale(a, "Scansiona/Prestito (elenco bambini)");
  await a.locator(".kids .kid").first().click(); await a.locator(".tess").waitFor(); await a.waitForTimeout(200); await noScrollOrizzontale(a, "Prestito (tessera)");
  await tab(a, "Prestiti"); await a.locator(".list .item").first().waitFor(); await noScrollOrizzontale(a, "Prestiti");
  await tab(a, "Tessere"); await a.locator(".animals button").first().waitFor(); await noScrollOrizzontale(a, "Tessere");
  await a.locator(".item", { hasText: "Volpe · 4A" }).getByRole("button", { name: "Apri" }).click(); await a.locator(".kids .kid").first().waitFor(); await noScrollOrizzontale(a, "Pagina classe");
  await tab(a, "Altro"); await a.getByLabel("Ruolo di Anna Admin").waitFor(); await noScrollOrizzontale(a, "Altro (admin)");
  const v = await apri({ viewport: vp }); await libriVisibili(v); await noScrollOrizzontale(v, "Catalogo pubblico");
  await v.getByRole("button", { name: "Entra nell'area insegnanti" }).click(); await v.getByRole("button", { name: "Registrati" }).click(); await noScrollOrizzontale(v, "Registrati");
  const n = await apri({ user: "new", viewport: vp }); await vedo(n, "Codice della scuola"); await noScrollOrizzontale(n, "Codice della scuola");
});

prova("B64", "Pulsanti e campi alti almeno 44 px; pulsanti con sola icona hanno un'etichetta", ["AC-18.2"], async () => {
  const p = await apri({ user: "ins", viewport: { width: 360, height: 740 } });
  const problemi = [];
  async function misura(dove) {
    const r = await p.evaluate(() => [...document.querySelectorAll("#app button:not(.link), #app input.i, #app select.i, #app textarea.i, #tab button")].filter(e => e.offsetParent).map(e => ({ t: (e.getAttribute("aria-label") || e.textContent || e.tagName).trim().slice(0, 25), h: Math.round(e.getBoundingClientRect().height) })).filter(x => x.h < 44));
    r.forEach(x => problemi.push(dove + ": «" + x.t + "» " + x.h + "px"));
  }
  await libriVisibili(p); await misura("Catalogo");
  await tab(p, "Tessere"); await p.locator(".item").first().waitFor(); await misura("Tessere");
  await tab(p, "Scansiona"); await scanPoi(p, "BIBLIO:q7f3k9x2m1aa"); await p.locator(".list .item").first().waitFor(); await misura("Prestito");
  const senza = await p.evaluate(() => [...document.querySelectorAll("#app button")].filter(b => !b.getAttribute("aria-label") && !/[A-Za-zÀ-ú0-9]/.test(b.textContent)).map(b => "«" + b.textContent.trim() + "» in " + (b.closest(".item") ? "riga '" + b.closest(".item").querySelector("b").textContent + "'" : b.parentElement.className)));
  senza.forEach(s => problemi.push("Pulsante con sola icona senza etichetta: " + s));
  const uniq = [...new Set(problemi)];
  assert(!uniq.length, uniq.slice(0, 8).join(" ; "));
});

prova("B65", "Tablet/computer: il catalogo si dispone su più colonne", ["AC-18.3"], async () => {
  const p = await apri({ viewport: { width: 1024, height: 768 } }); await libriVisibili(p);
  const xs = await p.locator(".grid .book").evaluateAll(b => [...new Set(b.map(x => Math.round(x.getBoundingClientRect().left)))]);
  assert(xs.length >= 2, "Una sola colonna su 1024 px");
});

prova("B66", "Caratteri Fredoka e Nunito dal sito, nessuna richiesta a Google Fonts", ["AC-18.4", "AC-17.5"], async () => {
  const prima = tutteRichieste.length;
  const p = await apri(); await libriVisibili(p);
  await p.evaluate(() => document.fonts.ready);
  const f = await p.evaluate(() => ({ fred: document.fonts.check("700 16px Fredoka"), nun: document.fonts.check("400 16px Nunito"), h1: getComputedStyle(document.querySelector("h1")).fontFamily, body: getComputedStyle(document.body).fontFamily }));
  assert(f.fred && f.nun, "Font non caricati: " + JSON.stringify(f));
  assert(/Fredoka/.test(f.h1) && /Nunito/.test(f.body), "Font non usati: " + JSON.stringify(f));
  const mie = tutteRichieste.slice(prima);
  assert(mie.some(u => /127\.0\.0\.1.*fonts\/.*woff2/.test(u)), "Font non presi da sito/fonts");
  assert(!mie.some(u => /fonts\.(googleapis|gstatic)\.com/.test(u)), "Richiesta a Google Fonts");
});

prova("B67", "Visitatore: dal database chiede solo il catalogo (niente prestiti, tessere, classi, utenti)", ["AC-01.4", "AC-17.2"], async () => {
  const p = await apri(); await libriVisibili(p);
  const altro = (await p.evaluate(() => window.__calls)).filter(x => !(x.kind === "rpc" && x.t === "catalogo"));
  assert(!altro.length, "Richieste in più: " + JSON.stringify(altro));
});

prova("B68", "Catalogo con più di 1000 libri: li carica tutti a blocchi e la ricerca trova anche gli ultimi", ["AC-01.6"], async () => {
  const p = await apri({ seed: s => { for (let i = 0; i < 1300; i++) s.libri.push({ id: 5000 + i, isbn: null, titolo: "Libro numero " + String(i).padStart(4, "0"), autori: "Autore " + i, editore: "", anno: "", copertina: "", eta: null }); } });
  await libriVisibili(p);
  const info = await infoCatalogo(p);
  assert(/1305 libri/.test(info), "Conteggio: " + info);
  assert(await p.locator(".grid .book").count() === 300, "Righe mostrate: " + await p.locator(".grid .book").count());
  await cerca(p, "numero 1299");
  const t = await libriVisibili(p); assert(t.join() === "Libro numero 1299", "Ricerca oltre il millesimo: " + t);
  const chiamate = (await p.evaluate(() => window.__calls)).filter(x => x.t === "catalogo").length;
  assert(chiamate >= 2, "Caricato in un solo blocco");
});

prova("B69", "Database irraggiungibile: messaggio comprensibile, non pagina bianca", ["AC-19.3"], async () => {
  const p = await apri({ fail: { catalogo: "TypeError: Failed to fetch" } });
  await vedo(p, "Non riesco a collegarmi: controlla la connessione.");
  await vedo(p, "Catalogo");
});

prova("B70", "Database: i bambini non hanno colonne con dati personali; ruolo/attivo non modificabili direttamente", ["AC-17.1", "AC-10.7", "AC-13.1"], async () => {
  const sql = fs.readFileSync(path.join(ROOT, "supabase", "schema.sql"), "utf8");
  const bam = /create table if not exists public\.bambini \(([\s\S]*?)\n\);/.exec(sql)[1];
  assert(!/\b(nome|cognome|nascita|foto|email)\b/i.test(bam), "Colonne personali nella tabella bambini: " + bam);
  assert(/grant select, update \(nome\) on public\.profili to authenticated/.test(sql), "Su profili si può aggiornare più del nome");
  assert(!/grant[^;]*insert[^;]*on public\.(bambini|prestiti|copie)\b/.test(sql), "Inserimento diretto permesso su bambini/prestiti/copie");
  const app = fs.readFileSync(path.join(SITO, "app.js"), "utf8");
  assert(!/(data_nascita|nascita|codice_fiscale)/i.test(app), "L'app chiede dati personali dei bambini");
});

prova("B72", "Errore di rete nel caricare profilo/classi: schermata 'Niente collegamento' con 'Riprova'", ["AC-19.3"], async () => {
  const p = await apri({ user: "ins", fail: { profili: "TypeError: Failed to fetch" } });
  await vedo(p, "Niente collegamento"); await vedo(p, "Non riesco a collegarmi: controlla la connessione.");
  await p.evaluate(() => { delete window.__CFG.fail.profili; });
  await p.getByRole("button", { name: "Riprova" }).click();
  await vedo(p, "Ciao Ilaria Insegnante!");
  const q = await apri({ user: "bib", fail: { classi: "TypeError: Failed to fetch" } });
  await vedo(q, "Niente collegamento");
});

prova("B73", "Link dell'email scaduto (error_description nell'indirizzo): avviso comprensibile", ["AC-08.2", "AC-18.5"], async () => {
  const p = await apri({ hash: "error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired" });
  await toast(p, "Il link dell'email è scaduto o già usato: chiedine uno nuovo.");
  assert(!(await p.evaluate(() => location.hash)).includes("error"), "L'errore resta nell'indirizzo");
  await libriVisibili(p);
});

prova("B74", "Pulizia di fine anno (solo admin): conferma, poi 'Fatto: tolti N prestiti vecchi e M tessere.'", ["AC-17.1"], async () => {
  const p = await apri({ user: "admin", seed: s => {
    s.classi.push({ id: 9, ordine: "primaria", anno: 5, sezione: "Z", animale: "lupo", attiva: false });
    s.bambini.push({ id: 91, classe: 9, numero: 1, codice: "old1" }, { id: 92, classe: 9, numero: 2, codice: "old2" });
    s.prestiti.push({ id: 81, copia: 22, bambino: 91, insegnante: "u-bib", prestato_il: "2024-10-01T09:00:00Z", scadenza: "2024-10-22", restituito_il: "2024-10-20T09:00:00Z" });
  } });
  await tab(p, "Altro"); await vedo(p, "🧹 Pulizia di fine anno");
  await p.getByRole("button", { name: "Fai la pulizia" }).click();
  await toast(p, "Fatto: tolti 1 prestiti vecchi e 2 tessere.");
  assert(p.dialoghi.some(d => d.tipo === "confirm" && /pulizia/.test(d.testo)), "Nessuna conferma");
  assert((await db(p, "bambini")).length === 3 && (await db(p, "prestiti")).length === 4, "Cancellati dati sbagliati");
  const b = await apri({ user: "bib" }); await tab(b, "Altro"); await vedo(b, "Il mio account");
  assert(await b.getByText("Pulizia di fine anno").count() === 0, "Il bibliotecario vede la pulizia");
});

prova("B75", "Doppio tocco su un pulsante: l'azione parte una volta sola", ["AC-13.2"], async () => {
  const p = await apri({ user: "ins" }); await tab(p, "Tessere");
  await p.locator(".item", { hasText: "Volpe · 4A" }).getByRole("button", { name: "Apri" }).click();
  await vedo(p, "2 tessere.");
  await p.getByRole("button", { name: "➕ Nuovo bambino" }).dblclick();
  await toast(p, "Nuova tessera: Volpe 3"); await p.waitForTimeout(500);
  const n = (await db(p, "bambini")).filter(x => x.classe === 1).length;
  assert(n === 3, "Con il doppio tocco sono nate " + (n - 2) + " tessere");
});

prova("B76", "Google Libri non risponde: dopo circa 7 secondi si passa avanti (niente attesa infinita)", ["AC-03.4", "AC-03.5"], async () => {
  const p = await apri({ user: "bib" }); await scansionaCataloga(p);
  const t0 = Date.now(); await scan(p, ISBN_LENTO);
  await vedo(p, "Scrivi tu titolo e autore", 11000);
  const s = (Date.now() - t0) / 1000; assert(s >= 6 && s < 10.5, "Tempo di attesa: " + s.toFixed(1) + " s");
});

prova("B77", "Codice della scuola lungo (16 caratteri, permesso dalle impostazioni): si può scrivere in registrazione e nella schermata del codice", ["AC-08.3", "AC-08.4", "AC-11.3"], async () => {
  const COD = "SCUOLAARCOBALENO"; // 16 caratteri
  const p = await apri({ user: "new", seed: s => { s.impostazioni[0].codice_scuola = COD; } });
  await p.getByLabel("Codice della scuola").fill(COD);
  const v1 = await p.getByLabel("Codice della scuola").inputValue();
  await p.locator("form button[type=submit]").click();
  await p.waitForTimeout(500);
  const ok1 = (await db(p, "profili")).find(x => x.id === "u-new").attivo;
  const q = await apri({ seed: s => { s.impostazioni[0].codice_scuola = COD; } });
  await q.getByRole("button", { name: "Entra nell'area insegnanti" }).click(); await q.getByRole("button", { name: "Registrati" }).click();
  await q.getByLabel("Codice della scuola").fill(COD);
  const v2 = await q.getByLabel("Codice della scuola").inputValue();
  assert(ok1 && v1 === COD && v2 === COD, "Il campo taglia il codice: schermata codice «" + v1 + "», registrazione «" + v2 + "» (codice vero " + COD + ")");
});

/* ---------- novità: scheda del libro, gestione copie, prestito senza codice, "Lo prendo io", riconsegna da elenco ---------- */
const riga = (p, n) => p.locator(".list .item", { hasText: "Copia n. " + n });
async function scheda(p, titolo) { await libriVisibili(p); await p.locator(".book", { hasText: titolo }).click(); await p.getByRole("heading", { name: titolo, exact: true }).waitFor(); }
async function copieCaricate(p) { await p.waitForFunction(() => ![...document.querySelectorAll(".list p")].some(x => x.textContent.includes("Carico le copie")) && document.querySelector(".list"), null, { timeout: 5000 }); await p.waitForTimeout(100); }
const libroAtlanteConCopie = s => { s.copie.push({ id: 29, libro: 5, numero: 1, stato: "ok" }, { id: 30, libro: 5, numero: 2, stato: "ok" }); };
async function scegliBimbo(p, nome) { const v = await p.getByLabel("Classe").locator("option", { hasText: "🦊" }).getAttribute("value"); await p.getByLabel("Classe").selectOption(v); await p.locator(".kids .kid", { hasText: nome }).click(); await vedo(p, "2 · Scansiona il libro"); await p.waitForFunction(() => !!window.__scanCb); }

prova("B78", "Scheda del libro (visitatore): ogni libro del catalogo si tocca e apre la scheda con copertina grande, titolo, autore e disponibilità, senza copie; ricaricando su #libro si torna al catalogo", ["AC-01.1", "AC-01.4", "AC-10.1"], async () => {
  const p = await apri(); await libriVisibili(p);
  assert(await p.locator(".grid button.book").count() === 5, "I libri del catalogo non sono pulsanti");
  await scheda(p, "Diario di una schiappa");
  assert(p.url().endsWith("#libro"), "Indirizzo: " + p.url());
  await vedo(p, "Jeff Kinney"); await vedo(p, "C'è (1 copia libera)"); await vedo(p, "ISBN " + ISBN_DIARIO);
  const cov = p.locator(".scheda .cover"); const bb = await cov.boundingBox();
  assert(bb.width > 64, "Copertina non grande: " + bb.width + "px");
  assert((await cov.locator("img").getAttribute("src")).startsWith(NOSTRE), "Manca la copertina del nostro archivio");
  await p.waitForTimeout(300);
  assert(await p.getByText("📚 Copie").count() === 0, "Il visitatore vede le copie");
  assert(!(await p.evaluate(() => window.__calls.some(c => c.t === "copie_libro"))), "Il visitatore chiede copie_libro al database");
  assert(await p.getByRole("button", { name: /Persa|Togli|Aggiungi|📸/ }).count() === 0, "Il visitatore vede pulsanti di gestione");
  await p.getByRole("button", { name: "← Torna al catalogo" }).click(); assert((await libriVisibili(p)).length === 5, "Ritorno al catalogo");
  await p.locator(".book", { hasText: "Atlante" }).click(); await vedo(p, "Senza codice a barre"); await vedo(p, "Non disponibile");
  await p.reload(); await p.waitForFunction(() => document.getElementById("app").children.length > 0);
  assert((await libriVisibili(p)).length === 5, "Ricaricando su #libro non si torna al catalogo");
  const q = await apri({ user: "bib", hash: "libro" }); assert((await libriVisibili(q)).length === 5, "Aprendo #libro senza libro non si vede il catalogo");
});

prova("B79", "Scheda del libro (bibliotecario): elenco copie con stato, a chi è in prestito e scadenza; le copie perse non contano tra le disponibili", ["AC-01.1", "AC-01.5", "AC-10.4", "AC-14.4"], async () => {
  const p = await apri({ user: "bib" });
  await scheda(p, "Pinocchio"); await copieCaricate(p);
  await vedo(p, "C'è (1 copia libera)");
  const r1 = await riga(p, 1).textContent(), r2 = await riga(p, 2).textContent();
  const sc = await dataIt(p, giorno(10));
  assert(r1.includes("In prestito a 🦊 Volpe 1 · 4A") && r1.includes("Da riportare entro il " + sc), "Copia 1: " + r1);
  assert(r2.includes("C'è"), "Copia 2: " + r2);
  await p.getByRole("button", { name: "← Torna al catalogo" }).click();
  await scheda(p, "Diario di una schiappa"); await copieCaricate(p);
  await vedo(p, "C'è (1 copia libera)");
  assert((await riga(p, 2).textContent()).includes("⚠️ Persa") && await riga(p, 2).getByRole("button", { name: "Ritrovata" }).count() === 1, "Copia persa: " + await riga(p, 2).textContent());
  await p.getByRole("button", { name: "← Torna al catalogo" }).click();
  await scheda(p, "Il Gruffalò"); await copieCaricate(p);
  assert((await riga(p, 1).textContent()).includes("In prestito a 🦉 Gufo 1 · 2B"), "Gruffalò (bibliotecario vede tutte le classi): " + await riga(p, 1).textContent());
  await vedo(p, "Tutte le copie sono in prestito");
});

prova("B80", "Scheda del libro (insegnante): prestiti di altre classi anonimi; nessun pulsante di gestione del catalogo", ["AC-10.3", "AC-17.2"], async () => {
  const p = await apri({ user: "ins" });
  await scheda(p, "Matilde"); await copieCaricate(p);
  assert((await riga(p, 1).textContent()).includes("In prestito a 🦊 Volpe 1 · 4A"), "Copia 1: " + await riga(p, 1).textContent());
  const r2 = await riga(p, 2).textContent();
  assert(r2.includes("In prestito (a un'altra classe)") && !r2.includes("Gufo"), "Copia 2 (altra classe): " + r2);
  const vietati = await p.getByRole("button", { name: /^(Persa|Ritrovata)$|Togli|Aggiungi una copia|📸/ }).allTextContents();
  assert(!vietati.length, "L'insegnante vede: " + vietati);
  await p.getByRole("button", { name: "← Torna al catalogo" }).click();
  await scheda(p, "Diario di una schiappa"); await copieCaricate(p);
  assert(await p.getByRole("button", { name: "Ritrovata" }).count() === 0, "L'insegnante può segnare 'Ritrovata'");
});

prova("B81", "Scheda: 'Persa' e 'Ritrovata' (con conferma); segnare persa una copia in prestito chiude il prestito", ["AC-14.4", "AC-01.5", "AC-10.4"], async () => {
  const p = await apri({ user: "bib" });
  await scheda(p, "Pinocchio"); await copieCaricate(p);
  await riga(p, 2).getByRole("button", { name: "Persa" }).click();
  await toast(p, "Copia segnata come persa.");
  assert(p.dialoghi.some(d => d.tipo === "confirm" && d.testo.includes("copia n. 2 come persa")), "Nessuna conferma: " + JSON.stringify(p.dialoghi));
  assert((await db(p, "copie")).find(c => c.id === 22).stato === "persa", "Stato non salvato");
  await vedo(p, "Tutte le copie sono in prestito");
  await riga(p, 2).getByRole("button", { name: "Ritrovata" }).waitFor();
  await p.getByRole("button", { name: "← Torna al catalogo" }).click(); await libriVisibili(p);
  const t = await p.locator(".book", { hasText: "Pinocchio" }).textContent();
  assert(t.includes("1 copia") && t.includes("In prestito"), "Catalogo dopo la copia persa: " + t);
  await scheda(p, "Pinocchio"); await copieCaricate(p);
  await riga(p, 2).getByRole("button", { name: "Ritrovata" }).click(); await toast(p, "Copia di nuovo disponibile.");
  assert((await db(p, "copie")).find(c => c.id === 22).stato === "ok", "Ritrovata non salvata");
  await vedo(p, "C'è (1 copia libera)");
  await riga(p, 1).getByRole("button", { name: "Persa" }).click(); await toast(p, "Copia segnata come persa.");
  assert(p.dialoghi.some(d => d.testo.includes("copia n. 1") && d.testo.includes("Il prestito viene chiuso.")), "La conferma non avvisa che il prestito si chiude");
  assert((await db(p, "prestiti")).find(x => x.id === 31).restituito_il, "Il prestito della copia persa resta aperto");
});

prova("B82", "Scheda: '🗑️' toglie una copia non in prestito (con conferma); se nel frattempo è stata prestata il database rifiuta con messaggio chiaro", ["AC-10.4", "AC-14.4"], async () => {
  const p = await apri({ user: "bib" });
  await scheda(p, "Pinocchio"); await copieCaricate(p);
  assert(await riga(p, 1).getByRole("button", { name: "Togli la copia n. 1" }).count() === 0, "Si può togliere una copia in prestito");
  p.annulla = 1; await riga(p, 2).getByRole("button", { name: "Togli la copia n. 2" }).click(); await p.waitForTimeout(400);
  assert((await db(p, "copie")).some(c => c.id === 22), "Tolta anche se ho annullato");
  await riga(p, 2).getByRole("button", { name: "Togli la copia n. 2" }).click(); await toast(p, "Copia tolta.");
  assert(!(await db(p, "copie")).some(c => c.id === 22), "Copia non tolta");
  assert(await riga(p, 2).count() === 0, "La riga della copia tolta resta");
  await p.getByRole("button", { name: "← Torna al catalogo" }).click();
  await scheda(p, "Diario di una schiappa"); await copieCaricate(p);
  await p.evaluate(() => window.__db.prestiti.push({ id: 77, copia: 24, bambino: 12, per_adulto: false, adulto: null, adulto_nome: null, insegnante: "u-ins", prestato_il: new Date().toISOString(), scadenza: "2099-01-01", restituito_il: null }));
  await riga(p, 1).getByRole("button", { name: "Togli la copia n. 1" }).click();
  await toast(p, "Questa copia è in prestito: prima registra la riconsegna.");
  assert((await db(p, "copie")).some(c => c.id === 24), "Tolta una copia in prestito");
});

prova("B83", "Scheda: '🗑️ Togli il libro dal catalogo' con conferma; toglie copie e foto, torna al catalogo; rifiutato se una copia è in prestito", ["AC-10.4", "AC-06.6"], async () => {
  const p = await apri({ user: "bib" });
  await scheda(p, "Diario di una schiappa");
  const btn = p.getByRole("button", { name: "🗑️ Togli il libro dal catalogo" });
  p.annulla = 1; await btn.click(); await p.waitForTimeout(400);
  assert((await db(p, "libri")).some(l => l.id === 3), "Tolto anche se ho annullato");
  await btn.click(); await toast(p, "Libro tolto dal catalogo.");
  assert(p.dialoghi.some(d => d.tipo === "confirm" && d.testo.includes("Diario di una schiappa") && /annullare/.test(d.testo)), "Conferma: " + JSON.stringify(p.dialoghi));
  const t = await libriVisibili(p);
  assert(t.length === 4 && !t.includes("Diario di una schiappa"), "Catalogo dopo: " + t);
  assert(!(await db(p, "copie")).some(c => c.libro === 3), "Restano copie del libro tolto");
  assert((await p.evaluate(() => window.__removed)).includes("3-1700000000000.jpg"), "La foto della copertina resta nell'archivio");
  await scheda(p, "Pinocchio");
  await p.getByRole("button", { name: "🗑️ Togli il libro dal catalogo" }).click();
  await toast(p, "Una copia di questo libro è in prestito: prima registra la riconsegna.");
  assert((await db(p, "libri")).some(l => l.id === 1), "Tolto un libro con una copia in prestito");
});

prova("B84", "Scheda: '➕ Aggiungi una copia' (anche a un libro senza copie) aggiorna disponibilità ed elenco", ["AC-04.2", "AC-10.4"], async () => {
  const p = await apri({ user: "bib" });
  await scheda(p, "Atlante dei sogni"); await copieCaricate(p);
  await vedo(p, "Nessuna copia."); await vedo(p, "Non disponibile");
  await p.getByRole("button", { name: "➕ Aggiungi una copia" }).click(); await toast(p, "Aggiunta la copia n. 1.");
  await vedo(p, "C'è (1 copia libera)"); await riga(p, 1).waitFor();
  await p.getByRole("button", { name: "➕ Aggiungi una copia" }).click(); await toast(p, "Aggiunta la copia n. 2.");
  assert((await db(p, "copie")).filter(c => c.libro === 5).map(c => c.numero).join() === "1,2", "Copie: " + JSON.stringify((await db(p, "copie")).filter(c => c.libro === 5)));
  await p.getByRole("button", { name: "← Torna al catalogo" }).click(); await libriVisibili(p);
  assert((await p.locator(".book", { hasText: "Atlante" }).textContent()).includes("2 copie"), "Il catalogo non si aggiorna");
});

prova("B85", "Prestito senza codice a barre: '📕 Cercalo per titolo' elenca tutti i libri con filtro; toccandone uno si fa il prestito; 'Non è nessuno di questi' riaccende la fotocamera", ["AC-14.7"], async () => {
  const p = await apri({ user: "ins", hash: "scansiona" });
  await scegliBimbo(p, "Volpe 2");
  const apriElenco = () => p.getByRole("button", { name: "📕 Libro senza codice a barre? Cercalo per titolo" }).click();
  await apriElenco(); await vedo(p, "Cerca il libro per titolo e toccalo: faccio il prestito.");
  const voci = p.locator(".card .list button.item");
  await voci.first().waitFor(); assert(await voci.count() === 5, "Libri nell'elenco: " + await voci.count());
  await p.getByRole("button", { name: "Non è nessuno di questi" }).click();
  assert(await voci.count() === 0, "L'elenco non si chiude");
  await scan(p, ISBN_PINOCCHIO); await vedo(p, "✅ Prestito registrato: \"Pinocchio\" a 🦊 Volpe 2");
  await scegliBimbo(p, "Volpe 2");
  await apriElenco(); await voci.first().waitFor();
  await p.getByPlaceholder("Cerca il titolo…").fill("schiappa");
  await p.waitForFunction(() => document.querySelectorAll(".card .list button.item").length === 1);
  await voci.first().click();
  await vedo(p, "✅ Prestito registrato: \"Diario di una schiappa\" a 🦊 Volpe 2"); await toast(p, "Prestito registrato!");
  const pr = (await db(p, "prestiti")).filter(x => x.bambino === 12).map(x => x.copia).sort().join();
  assert(pr === "22,24", "Prestiti di Volpe 2: " + pr);
  assert(!(await p.evaluate(() => window.__calls.some(c => c.t === "collega_isbn"))), "Cercando per titolo non si deve collegare nessun codice");
});

prova("B86", "ISBN sconosciuto nel prestito: elenco dei soli libri senza codice; toccandone uno il codice viene collegato e si fa il prestito; la volta dopo è riconosciuto subito (prestito e riconsegna)", ["AC-14.8", "AC-14.3"], async () => {
  const p = await apri({ user: "ins", hash: "scansiona", seed: libroAtlanteConCopie });
  await scegliBimbo(p, "Volpe 2");
  await scan(p, ISBN_STRANO);
  await vedo(p, "Non trovo questo codice. Il libro è stato catalogato senza codice a barre?");
  const voci = p.locator(".card .list button.item"); await voci.first().waitFor();
  const t = await voci.allTextContents();
  assert(t.length === 1 && t[0].includes("Atlante dei sogni"), "Nell'elenco devono esserci solo i libri senza codice: " + t);
  await voci.first().click();
  await vedo(p, "✅ Prestito registrato: \"Atlante dei sogni\" a 🦊 Volpe 2");
  assert((await db(p, "libri")).find(l => l.id === 5).isbn === ISBN_STRANO, "Il codice non è stato collegato al libro");
  await scanPoi(p, "BIBLIO:q7f3k9x2m1aa");
  await scan(p, ISBN_STRANO);
  await vedo(p, "✅ Prestito registrato: \"Atlante dei sogni\" a 🦊 Volpe 1");
  const n = await p.evaluate(() => window.__calls.filter(c => c.t === "collega_isbn").length);
  assert(n === 1, "collega_isbn chiamata " + n + " volte (la seconda volta il codice doveva essere riconosciuto subito)");
  await p.locator(".seg button", { hasText: "Riconsegna" }).click(); await p.waitForFunction(() => !!window.__scanCb);
  await scan(p, ISBN_STRANO); await vedo(p, "chi lo sta riportando?");
});

prova("B87", "collega_isbn: codice già usato da un altro libro o libro che ha già un codice → messaggi chiari, nessun prestito; nel database solo staff, solo ISBN-13", ["AC-14.9"], async () => {
  const sql = fs.readFileSync(path.join(ROOT, "supabase", "schema.sql"), "utf8");
  const f = (/create or replace function public\.collega_isbn[\s\S]*?end \$\$;/.exec(sql) || [""])[0];
  const mancano = [["solo staff", /sono_staff\(\)/], ["solo ISBN-13", /\^\[0-9\]\{13\}\$/], ["codice già usato", /Questo libro è già in catalogo\./], ["libro con codice", /isbn is null[\s\S]*Questo libro ha già un codice\./]].filter(x => !x[1].test(f)).map(x => x[0]);
  assert(f && !mancano.length, "Nel database collega_isbn non controlla: " + mancano.join(", "));
  assert(/revoke all on function public\.collega_isbn[^;]*anon/.test(sql) && /grant execute on function public\.collega_isbn\(bigint, text\) to authenticated;/.test(sql), "Permessi di collega_isbn");
  const p = await apri({ user: "ins", hash: "scansiona", seed: libroAtlanteConCopie });
  await scegliBimbo(p, "Volpe 2"); await scan(p, ISBN_STRANO);
  const voce = p.locator(".card .list button.item", { hasText: "Atlante" }); await voce.waitFor();
  await p.evaluate(i => window.__db.libri.push({ id: 998, isbn: i, titolo: "Altro libro", autori: "", editore: "", anno: "", copertina: "", eta: null }), ISBN_STRANO);
  await voce.click(); await toast(p, "Questo libro è già in catalogo.");
  const q = await apri({ user: "ins", hash: "scansiona", seed: libroAtlanteConCopie });
  await scegliBimbo(q, "Volpe 2"); await scan(q, ISBN_STRANO);
  const v2 = q.locator(".card .list button.item", { hasText: "Atlante" }); await v2.waitFor();
  await q.evaluate(i => { window.__db.libri.find(l => l.id === 5).isbn = i; }, isbn13("978880000066"));
  await v2.click(); await toast(q, "Questo libro ha già un codice.");
  assert(!(await db(p, "prestiti")).some(x => x.copia === 29 || x.copia === 30) && !(await db(q, "prestiti")).some(x => x.copia === 29 || x.copia === 30), "Prestito fatto nonostante il rifiuto");
});

prova("B88", "'📚 Lo prendo io': prestito a nome dell'insegnante (presta_a_me), poi si vede in Prestiti, nella scheda del libro, in 'I tuoi libri' e si riconsegna", ["AC-14.1", "AC-14.2", "AC-15.1", "AC-15.3"], async () => {
  const p = await apri({ user: "ins", hash: "scansiona" });
  await p.getByRole("button", { name: "📚 Lo prendo io (insegnante)" }).click();
  await vedo(p, "👩‍🏫 Prestito a te: Ilaria Insegnante"); await vedo(p, "I tuoi libri"); await vedo(p, "Nessun libro in prestito.");
  await p.waitForFunction(() => !!window.__scanCb);
  await scan(p, ISBN_DIARIO);
  const sc = await dataIt(p, giorno(21));
  await vedo(p, "✅ Prestito registrato: \"Diario di una schiappa\" a 👩‍🏫 Ilaria Insegnante. Da riportare entro il " + sc + ".");
  await toast(p, "Prestito registrato!"); await vedo(p, "1 · Chi prende il libro?");
  const pr = (await db(p, "prestiti")).find(x => x.copia === 24 && !x.restituito_il);
  assert(pr && pr.per_adulto === true && pr.adulto === "u-ins" && pr.bambino == null && pr.adulto_nome === "Ilaria Insegnante" && pr.scadenza === giorno(21), "Prestito: " + JSON.stringify(pr));
  assert(await p.evaluate(() => window.__calls.some(c => c.t === "presta_a_me")), "Non usa presta_a_me");
  await tab(p, "Prestiti"); await vedo(p, "3 libri in prestito");
  assert((await p.locator(".list .item", { hasText: "Diario" }).textContent()).includes("👩‍🏫 Ilaria Insegnante"), "In Prestiti non si vede chi ha il libro");
  await tab(p, "Scansiona"); await p.getByRole("button", { name: "📚 Lo prendo io (insegnante)" }).click();
  await p.locator(".list .item", { hasText: "Diario di una schiappa" }).waitFor();
  await tab(p, "Catalogo"); await scheda(p, "Diario di una schiappa"); await copieCaricate(p);
  assert((await riga(p, 1).textContent()).includes("In prestito a 👩‍🏫 Ilaria Insegnante"), "Scheda: " + await riga(p, 1).textContent());
  await tab(p, "Scansiona"); await p.locator(".seg button", { hasText: "Riconsegna" }).click(); await p.waitForFunction(() => !!window.__scanCb);
  await scan(p, ISBN_DIARIO); await vedo(p, "✅ Riconsegnato: Diario di una schiappa.");
  assert((await db(p, "prestiti")).find(x => x.id === pr.id).restituito_il, "Prestito non chiuso");
});

prova("B89", "Prestiti degli adulti: l'insegnante vede solo i propri, chi cataloga li vede tutti con '👩‍🏫 nome'", ["AC-10.3", "AC-15.3"], async () => {
  const seed = s => { s.prestiti.push({ id: 35, copia: 22, bambino: null, per_adulto: true, adulto: "u-bib", adulto_nome: "Bruno Biblio", insegnante: "u-bib", prestato_il: "2026-12-15T09:00:00Z", scadenza: giorno(14), restituito_il: null }); };
  const i = await apri({ user: "ins", seed }); await tab(i, "Prestiti"); await vedo(i, "libri in prestito");
  assert((await i.locator("p[role=status]").textContent()) === "2 libri in prestito" && await i.getByText("Bruno Biblio").count() === 0, "L'insegnante vede il prestito di un'altra persona");
  await tab(i, "Scansiona"); await i.locator(".seg button", { hasText: "Riconsegna" }).click(); await i.locator(".list .item").first().waitFor();
  assert(await i.getByText("Bruno Biblio").count() === 0, "In Riconsegna l'insegnante vede il prestito di un'altra persona");
  const b = await apri({ user: "bib", seed }); await tab(b, "Prestiti"); await vedo(b, "5 libri in prestito");
  assert((await b.locator(".list .item", { hasText: "Bruno Biblio" }).textContent()).includes("👩‍🏫 Bruno Biblio"), "Il bibliotecario non vede il prestito adulto");
});

prova("B90", "Prestito, passo 1: prima la classe del bambino, poi 'Lo prendo io', poi il link della tessera; la fotocamera si accende solo toccando il link", ["AC-14.1", "AC-18.5"], async () => {
  const p = await apri({ user: "ins", hash: "scansiona" });
  await vedo(p, "1 · Chi prende il libro?"); await vedo(p, "Scegli la classe del bambino");
  const y = async loc => (await loc.boundingBox()).y;
  const ySel = await y(p.getByLabel("Classe")), yIo = await y(p.getByRole("button", { name: "📚 Lo prendo io (insegnante)" })), yTes = await y(p.getByRole("button", { name: "🎫 Il bambino ha la tessera? Scansionala" }));
  assert(ySel < yIo && yIo < yTes, "Ordine sbagliato (classe " + ySel + ", Lo prendo io " + yIo + ", tessera " + yTes + ")");
  await p.waitForTimeout(500);
  assert(await p.locator(".cam").count() === 0 && !(await p.evaluate(() => !!window.__scanCb)), "La fotocamera si accende senza toccare il link");
  await p.getByLabel("Classe").selectOption({ index: 1 }); await p.locator(".kids .kid", { hasText: "Nuovo bambino" }).waitFor();
  await p.getByRole("button", { name: "🎫 Il bambino ha la tessera? Scansionala" }).click();
  await p.locator(".cam").waitFor(); await p.waitForFunction(() => !!window.__scanCb);
  assert(await p.getByRole("button", { name: "🎫 Il bambino ha la tessera? Scansionala" }).count() === 0, "Il link resta dopo averlo toccato");
});

prova("B91", "Riconsegna senza scansione: 'Oppure scegli dai libri in prestito' con ricerca (titolo o chi ce l'ha) e pulsante ↩️ con etichetta", ["AC-15.1", "AC-15.3", "AC-18.2"], async () => {
  const p = await apri({ user: "bib", hash: "scansiona" });
  await p.locator(".seg button", { hasText: "Riconsegna" }).click();
  await vedo(p, "Inquadra il codice a barre del libro"); await vedo(p, "Oppure scegli dai libri in prestito");
  const voci = p.locator(".list .item"); await voci.first().waitFor();
  assert(await voci.count() === 4, "Prestiti aperti nell'elenco: " + await voci.count());
  await p.getByLabel("Cerca tra i libri in prestito").fill("gufo");
  await p.waitForFunction(() => document.querySelectorAll(".list .item").length === 2, null, { timeout: 2000 });
  const t = await voci.locator("b").allTextContents(); assert(t.sort().join() === "Il Gruffalò,Matilde", "Cerca 'gufo': " + t);
  await p.getByLabel("Cerca tra i libri in prestito").fill("pinocchio");
  await p.waitForFunction(() => document.querySelectorAll(".list .item").length === 1, null, { timeout: 2000 });
  await p.getByLabel("Cerca tra i libri in prestito").fill("");
  await p.waitForFunction(() => document.querySelectorAll(".list .item").length === 4, null, { timeout: 2000 });
  await p.getByRole("button", { name: "Riconsegna: Il Gruffalò" }).click();
  await vedo(p, "✅ Riconsegnato: Il Gruffalò.");
  await p.waitForFunction(() => document.querySelectorAll(".list .item").length === 3, null, { timeout: 3000 });
  assert((await db(p, "prestiti")).find(x => x.id === 32).restituito_il, "Prestito non chiuso");
  const i = await apri({ user: "ins", hash: "scansiona" });
  await i.locator(".seg button", { hasText: "Riconsegna" }).click(); await i.locator(".list .item").first().waitFor();
  assert(await i.locator(".list .item").count() === 2, "L'insegnante vede " + await i.locator(".list .item").count() + " prestiti (attesi 2: solo le sue classi)");
});

prova("B92", "Elenchi con un titolo lunghissimo (360 px): titolo al massimo su 2 righe, nessuna riga esce dallo schermo", ["AC-18.1"], async () => {
  const LUNGO = "Il meraviglioso e incredibilmente lunghissimo viaggio di Pinocchiopiùlungodelmondosenzaspazi attraverso le montagne, i mari e le città d'Italia";
  const seed = s => { s.libri.push({ id: 6, isbn: isbn13("978880000044"), titolo: LUNGO, autori: "Autrice con un nome molto lungo davvero", editore: "", anno: "", copertina: "", eta: "primaria" }); s.copie.push({ id: 40, libro: 6, numero: 1, stato: "ok" }); s.prestiti.push({ id: 41, copia: 40, bambino: 11, insegnante: "u-ins", prestato_il: "2026-12-12T09:00:00Z", scadenza: giorno(9), restituito_il: null }); };
  const p = await apri({ user: "bib", seed, viewport: { width: 360, height: 740 } });
  const problemi = [];
  async function controlla(dove) {
    const r = await p.evaluate(() => {
      const out = [], W = document.documentElement.clientWidth;
      document.querySelectorAll("#app .item, #app .book").forEach(el => {
        const b = el.querySelector("b, h3"); if (!b || !b.textContent.includes("lunghissimo")) return;
        const lh = parseFloat(getComputedStyle(b).lineHeight) || 20;
        if (b.getBoundingClientRect().height > lh * 2 + 2) out.push("titolo su " + Math.round(b.getBoundingClientRect().height / lh) + " righe");
        if (el.getBoundingClientRect().right > W + 1) out.push("riga larga fino a " + Math.round(el.getBoundingClientRect().right) + "px su " + W);
        el.querySelectorAll("button").forEach(x => { if (x.getBoundingClientRect().right > W + 1) out.push("pulsante fuori schermo"); });
      });
      return { out, sw: document.documentElement.scrollWidth, cw: W };
    });
    r.out.forEach(x => problemi.push(dove + ": " + x));
    if (r.sw > r.cw) problemi.push(dove + ": la pagina scorre di lato (" + r.sw + " su " + r.cw + ")");
  }
  await libriVisibili(p); await controlla("Catalogo");
  await tab(p, "Prestiti"); await p.locator(".list .item").first().waitFor(); await controlla("Prestiti");
  await tab(p, "Scansiona"); await p.locator(".seg button", { hasText: "Riconsegna" }).click(); await p.locator(".list .item").first().waitFor(); await controlla("Riconsegna");
  await p.locator(".seg button", { hasText: "Prestito" }).click(); await scegliBimbo(p, "Volpe 1"); await p.locator(".list .item", { hasText: "lunghissimo" }).waitFor(); await controlla("Libri di Volpe 1");
  await p.getByRole("button", { name: "📕 Libro senza codice a barre? Cercalo per titolo" }).click(); await p.locator(".card .list button.item").first().waitFor(); await controlla("Prestito per titolo");
  const uniq = [...new Set(problemi)];
  assert(!uniq.length, uniq.join(" ; "));
});

prova("B93", "Il sito carica vendor.js e app.js con '?v=…' (per aggiornare la cache) e funziona lo stesso", ["AC-19.1"], async () => {
  const html = fs.readFileSync(path.join(SITO, "index.html"), "utf8");
  assert(/src="vendor\.js\?v=[^"]+"/.test(html) && /src="app\.js\?v=[^"]+"/.test(html), "index.html non usa ?v= per vendor.js e app.js");
  const prima = tutteRichieste.length;
  const p = await apri(); await libriVisibili(p);
  const r = tutteRichieste.slice(prima);
  assert(r.some(u => /\/app\.js\?v=/.test(u)) && r.some(u => /\/vendor\.js\?v=/.test(u)), "Richieste: " + r.filter(u => /\.js/.test(u)).join(", "));
});

prova("B94", "Scheda del libro su telefono (360 px): niente scorrimento di lato, pulsanti alti almeno 44 px, '🗑️' con etichetta", ["AC-18.1", "AC-18.2"], async () => {
  const p = await apri({ user: "admin", viewport: { width: 360, height: 740 } });
  await scheda(p, "Pinocchio"); await copieCaricate(p); await p.waitForTimeout(200);
  await noScrollOrizzontale(p, "Scheda del libro");
  const bassi = await p.evaluate(() => [...document.querySelectorAll("#app button:not(.link)")].filter(e => e.offsetParent && e.getBoundingClientRect().height < 44).map(e => "«" + (e.getAttribute("aria-label") || e.textContent).trim().slice(0, 30) + "» " + Math.round(e.getBoundingClientRect().height) + "px"));
  const senza = await p.evaluate(() => [...document.querySelectorAll("#app button")].filter(b => !b.getAttribute("aria-label") && !/[A-Za-zÀ-ú0-9]/.test(b.textContent)).map(b => b.textContent.trim()));
  assert(!bassi.length && !senza.length, (bassi.length ? "Pulsanti bassi: " + bassi.join(", ") : "") + (senza.length ? " Senza etichetta: " + senza.join(", ") : ""));
});

prova("B71", "Nessun errore nella console del browser durante tutte le prove", ["AC-18.7"], async () => {
  const e = consoleErrori.filter(x => x.prova !== "B69");
  assert(!e.length, e.length + " errori, es.: " + e.slice(0, 5).map(x => x.prova + ": " + x.testo).join(" | "));
  assert(!esterne.length, "Richieste a siti non previsti: " + esterne.slice(0, 5).join(", "));
});

/* ---------- esecuzione ---------- */
(async () => {
  const srv = await avviaServer();
  BASE = "http://127.0.0.1:" + srv.address().port;
  browser = await chromium.launch();
  const risultati = [];
  for (const p of PROVE) {
    if (SOLO && !SOLO.includes(p.id) && p.id !== "B71") continue;
    if (SCELTE && !SCELTE.includes(p.id) && p.id !== "B71") continue;
    provaCorrente = p.id;
    const t0 = Date.now(); let esito = "superata", dettaglio = "";
    const prima = new Set(browser.contexts());
    try {
      await Promise.race([p.fn(), new Promise((_, ko) => setTimeout(() => ko(new Error("tempo scaduto (30 s)")), 30000))]);
    } catch (e) {
      esito = "fallita"; dettaglio = String(e.message || e).split("\n")[0].slice(0, 700);
      if (process.env.DEBUG) for (const c of browser.contexts()) if (!prima.has(c)) for (const pg of c.pages()) {
        const txt = await pg.evaluate(() => document.body.innerText + "\nTOAST: " + JSON.stringify(window.__toastVisti)).catch(x => String(x));
        console.log("       [pagina] " + txt.replace(/\n+/g, " | ").slice(0, 1500));
      }
    }
    for (const c of browser.contexts()) if (!prima.has(c)) await c.close().catch(() => {});
    risultati.push({ id: p.id, descrizione: p.descr, requisiti: p.ac, esito, dettaglio, ms: Date.now() - t0 });
    console.log((esito === "superata" ? "OK   " : "FAIL ") + p.id + " " + p.descr + (dettaglio ? "\n       → " + dettaglio : ""));
  }
  await browser.close(); srv.close();
  const ok = risultati.filter(r => r.esito === "superata").length;
  console.log("\nProve: " + risultati.length + " · superate: " + ok + " · fallite: " + (risultati.length - ok));
  if (!SOLO) fs.writeFileSync(path.join(__dirname, "risultati.json"), JSON.stringify({ data: new Date().toISOString(), totale: risultati.length, superate: ok, fallite: risultati.length - ok, prove: risultati }, null, 2));
})();
