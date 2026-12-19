// Passi della batteria 🤝 Prestiti (tester/features/prestiti.feature).
"use strict";
const { Given, When, Then } = require("@cucumber/cucumber");
const T = require("../run-tests.js");
const { dati, libro, bambino, prestiti, lista, conDate } = require("./dati.js");

// un codice a barre valido che non è di nessun libro del catalogo di prova
const CODICE_NUOVO = T.isbn13("978880000099");
const libriDaScegliere = ".card .list button.item";

function primaDiAprire(w) { if (w.pagina) throw new Error("Questo passo va prima di aprire l'app"); }

/* ---------- Given: dati di partenza (prima di aprire l'app) ---------- */
Given("tutti i libri del catalogo hanno il codice a barre", function () {
  primaDiAprire(this);
  this.semi.push(s => { let n = 80; s.libri.forEach(l => { if (!l.isbn) l.isbn = T.isbn13("9788800000" + n++); }); });
});
Given("{string} non ha il codice a barre e ha {int} copie", function (titolo, n) {
  primaDiAprire(this);
  this.semi.push(s => {
    const l = s.libri.find(x => x.titolo === titolo); if (!l) throw new Error("Libro non trovato: " + titolo);
    l.isbn = null; s.copie = s.copie.filter(c => c.libro !== l.id);
    for (let i = 1; i <= n; i++) s.copie.push({ id: 700 + i, libro: l.id, numero: i, stato: "ok" });
  });
});
Given("il prestito di {string} a {string} è scaduto ieri", function (titolo, chi) {
  primaDiAprire(this);
  this.semi.push(s => {
    const a = prestiti(s, titolo, true).filter(x => x.chi === chi);
    if (!a.length) throw new Error("Nessun prestito di «" + titolo + "» a " + chi);
    a.forEach(x => { x.p.scadenza = T.giorno(-1); });
  });
});
Given("l'unico prestito aperto è {string} a {string}", function (titolo, chi) {
  primaDiAprire(this);
  this.semi.push(s => {
    const tieni = prestiti(s, titolo, true).filter(x => x.chi === chi).map(x => x.p);
    if (tieni.length !== 1) throw new Error("Prestiti di «" + titolo + "» a " + chi + ": " + tieni.length);
    s.prestiti = s.prestiti.filter(p => p.restituito_il || p === tieni[0]);
  });
});
Given("il database risponde al prestito con l'errore {string}", function (errore) {
  primaDiAprire(this);
  this.fail = Object.assign({}, this.fail, { presta_libro: errore });
});
Given("la copia {int} di {string} è segnata come persa", async function (n, titolo) {
  const d = await dati(this), c = d.copie.find(x => x.libro === libro(d, titolo).id && x.numero === n);
  T.assert(c && c.stato === "persa", "La copia " + n + " di «" + titolo + "» è: " + (c ? c.stato : "inesistente"));
});

/* ---------- scelta del bambino ---------- */
async function scegliClasse(classe) {
  const p = await this.p(), m = /^(\d)(.+)$/.exec(classe);
  const testo = m ? "Classe " + m[1] + "ª · Sezione " + m[2] : classe;
  const v = await p.getByLabel("Classe").locator("option", { hasText: testo }).getAttribute("value");
  await p.getByLabel("Classe").selectOption(v);
}
async function scegliBambino(nome) {
  const [bimbo, classe] = nome.split(" · ");
  await scegliClasse.call(this, classe);
  const p = await this.p();
  await p.locator(".kids .kid", { hasText: bimbo }).click();
  await T.vedo(p, "2 · Scansiona il libro"); await p.waitForFunction(() => !!window.__scanCb, null, { timeout: 5000 });
}
Given("ha scelto la classe {string}", scegliClasse);
Given("ha scelto il bambino {string}", scegliBambino);
When("sceglie il bambino {string}", scegliBambino);
When("tocca il bambino {string}", async function (testo) { await (await this.p()).locator(".kids .kid", { hasText: testo }).click(); });

Given("ha scelto la modalità {string}", async function (modo) { await (await this.p()).locator(".seg button", { hasText: modo }).click(); });
Given("ha acceso la fotocamera per la tessera", async function () { await T.apriTessera(await this.p()); });
Given("ha inquadrato la tessera di {string}", async function (nome) {
  await T.scanPoi(await this.p(), "BIBLIO:" + bambino(await dati(this), nome).codice);   // aspetta lo scanner per il libro
});

/* ---------- codici a barre ---------- */
When("scansiona il codice {string}", async function (codice) { await T.scan(await this.p(), codice); });
async function scansionaCodiceNuovo() { this.codice = CODICE_NUOVO; await T.scan(await this.p(), CODICE_NUOVO); }
When("scansiona un codice a barre che non è in catalogo", scansionaCodiceNuovo);
Given("ha scansionato un codice a barre che non è in catalogo", async function () {
  await scansionaCodiceNuovo.call(this);
  await (await this.p()).locator(libriDaScegliere).first().waitFor({ timeout: 5000 });
});
When("scansiona di nuovo quel codice a barre", async function () { await T.scan(await this.p(), this.codice); });
Given("ha prestato {string} a {string} collegando un codice a barre nuovo", async function (titolo, nome) {
  const p = await this.p();
  await T.tab(p, "Scansiona");
  await scegliBambino.call(this, nome);
  await scansionaCodiceNuovo.call(this);
  await p.locator(libriDaScegliere, { hasText: titolo }).click();
  await T.vedo(p, "✅ Prestito registrato"); await T.vedo(p, "1 · Chi prende il libro?");
});
Given("intanto quel codice a barre è stato dato a un altro libro", async function () {
  await (await this.p()).evaluate(i => window.__db.libri.push({ id: 998, isbn: i, titolo: "Altro libro", autori: "", editore: "", anno: "", copertina: "", eta: null }), this.codice);
});
Given("intanto {string} ha ricevuto un altro codice a barre", async function (titolo) {
  await (await this.p()).evaluate(a => { window.__db.libri.find(l => l.titolo === a[0]).isbn = a[1]; }, [titolo, T.isbn13("978880000066")]);
});

/* ---------- elenco dei libri da scegliere (senza codice a barre) ---------- */
Given("ha cercato {string} tra i libri da scegliere", async function (testo) {
  const p = await this.p(); await p.locator(libriDaScegliere).first().waitFor();
  await p.getByPlaceholder("Cerca il titolo…").fill(testo);
});
When("tocca il libro {string} nell'elenco", async function (titolo) {
  const v = (await this.p()).locator(libriDaScegliere, { hasText: titolo });
  await v.first().waitFor({ timeout: 5000 }); await v.first().click();
});
Then("l'elenco dei libri da scegliere ha {int} riga/righe", async function (n) {
  const p = await this.p();
  try { await p.waitForFunction(a => document.querySelectorAll(a[0]).length === a[1], [libriDaScegliere, n], { timeout: 3000 }); }
  catch (e) { throw new Error("Libri nell'elenco: " + await p.locator(libriDaScegliere).count() + " invece di " + n); }
});
Then("l'elenco dei libri da scegliere mostra solo {string}", async function (titolo) {
  const p = await this.p(); await p.locator(libriDaScegliere).first().waitFor({ timeout: 5000 });
  const t = await p.locator(libriDaScegliere).allTextContents();
  T.assert(t.length === 1 && t[0].includes(titolo), "Nell'elenco: " + t.join(" | "));
});

/* ---------- scheda del libro ---------- */
When("apre la scheda di {string}", async function (titolo) { const p = await this.p(); await T.scheda(p, titolo); await T.copieCaricate(p); });
Then("la copia {int} mostra {string}", async function (n, testo) {
  const t = await T.riga(await this.p(), n).textContent();
  T.assert(t.includes(testo), "La copia " + n + " dice: " + t);
});

/* ---------- Then: controlli sullo schermo ---------- */
Then("le modalità sono {string} e {string}", async function (a, b) {
  const m = await (await this.p()).locator(".seg button").allTextContents();
  T.assert(m.join() === [a, b].join(), "Modalità: " + m.join(", "));
});
Then("dall'alto in basso si vedono, in quest'ordine:", async function (tabella) {
  const p = await this.p(), voci = tabella.raw().map(r => r[0]), y = [];
  for (const v of voci) {
    const perNome = p.getByLabel(v, { exact: true });
    const loc = (await perNome.count()) ? perNome.first() : p.getByRole("button", { name: v }).first();
    await loc.waitFor({ timeout: 5000 }); y.push((await loc.boundingBox()).y);
  }
  T.assert(y.every((v, i) => i === 0 || v > y[i - 1]), "Ordine sullo schermo: " + voci.map((v, i) => v + " (" + Math.round(y[i]) + "px)").join(", "));
});
Then("la fotocamera è spenta", async function () {
  const p = await this.p(); await p.waitForTimeout(500);
  T.assert(await p.locator(".cam").count() === 0 && !(await p.evaluate(() => !!window.__scanCb)), "La fotocamera è accesa");
});
Then("la fotocamera è accesa", async function () {
  await (await this.p()).waitForFunction(() => !!window.__scanCb, null, { timeout: 5000 }).catch(() => { throw new Error("La fotocamera non si è accesa"); });
});
Then("nell'elenco delle classi c'è solo {string}", async function (classe) {
  const o = (await (await this.p()).getByLabel("Classe").locator("option").allTextContents()).slice(1);   // la prima è "Scegli la classe…"
  T.assert(o.length === 1 && o[0].includes(classe), "Classi nell'elenco: " + o.join(" | "));
});
Then("la tessera mostra {string}", async function (testo) { await (await this.p()).locator(".tess .disp", { hasText: testo }).waitFor({ timeout: 5000 }); });
Then("la riga di {string} mostra {string}", async function (titolo, testo) {
  const p = await this.p(), atteso = await conDate(p, testo), r = p.locator(".list .item", { hasText: titolo }).first();
  await r.waitFor({ timeout: 5000 });
  const t = await r.textContent();
  T.assert(t.includes(atteso), "La riga di «" + titolo + "» dice: " + t);
});
Then("l'elenco dei prestiti mostra, in quest'ordine:", async function (tabella) {
  const p = await this.p(); await p.locator(".list .item").first().waitFor();
  const t = await p.locator(".list .item b").allTextContents(), attesi = tabella.raw().map(r => r[0]);
  T.assert(t.join() === attesi.join(), "L'elenco mostra: " + t.join(", "));
});
Then("la riga {int} è segnata in ritardo", async function (n) {
  T.assert(await (await this.p()).locator(".list .item").nth(n - 1).locator(".late").count() >= 1, "La riga " + n + " non è segnata in ritardo (arancione)");
});
Then("la riga {int} mostra {string}", async function (n, testo) {
  const t = await (await this.p()).locator(".list .item").nth(n - 1).textContent();
  T.assert(t.includes(testo), "La riga " + n + " dice: " + t);
});

/* ---------- Then: controlli nel database ---------- */
async function finoA(w, controllo) {   // riprova per 3 secondi: il database finto si aggiorna dopo lo schermo
  const fine = Date.now() + 3000;
  for (;;) { try { return controllo(await dati(w)); } catch (e) { if (Date.now() > fine) throw e; await (await w.p()).waitForTimeout(150); } }
}
Then("il libro {string} risulta in prestito a {string} con scadenza tra {int} giorni", function (titolo, chi, n) {
  return finoA(this, d => {
    const a = prestiti(d, titolo, true).filter(x => x.chi === chi);
    T.assert(a.length === 1, "«" + titolo + "» è in prestito a: " + lista(prestiti(d, titolo, true).map(x => x.chi)));
    T.assert(a[0].p.scadenza === T.giorno(n), "Scadenza " + a[0].p.scadenza + " invece di " + T.giorno(n));
  });
});
Then("{string} ha in prestito {int} copie di {string}", function (chi, n, titolo) {
  return finoA(this, d => {
    const a = prestiti(d, titolo, true).filter(x => x.chi === chi);
    T.assert(a.length === n, chi + " ha " + a.length + " copie di «" + titolo + "»");
  });
});
Then("la copia {int} di {string} non è in prestito", async function (n, titolo) {
  const d = await dati(this), c = d.copie.find(x => x.libro === libro(d, titolo).id && x.numero === n);
  T.assert(!d.prestiti.some(p => p.copia === c.id && !p.restituito_il), "La copia " + n + " di «" + titolo + "» è stata prestata");
});
Then("nessuna copia di {string} è in prestito", async function (titolo) {
  const a = prestiti(await dati(this), titolo, true);
  T.assert(!a.length, "«" + titolo + "» è in prestito a: " + lista(a.map(x => x.chi)));
});
Then("{string} ora ha quel codice a barre", async function (titolo) {
  const l = libro(await dati(this), titolo);
  T.assert(l.isbn === this.codice, "Il libro ha il codice " + l.isbn + " invece di " + this.codice);
});
async function chiamate(w, fn) { return (await w.p()).evaluate(f => window.__calls.filter(c => c.t === f).length, fn); }
Then("l'app ha usato la funzione {string} del database", async function (fn) { T.assert(await chiamate(this, fn) > 0, "L'app non ha usato " + fn); });
Then("l'app non ha usato la funzione {string} del database", async function (fn) { T.assert(await chiamate(this, fn) === 0, "L'app ha usato " + fn); });
Then("l'app ha usato la funzione {string} del database {int} volta/volte", async function (fn, n) {
  const c = await chiamate(this, fn); T.assert(c === n, fn + " usata " + c + " volte invece di " + n);
});
