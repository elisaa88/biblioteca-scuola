// Passi della batteria ↩️ Riconsegna (tester/features/riconsegna.feature).
"use strict";
const { Given, When, Then } = require("@cucumber/cucumber");
const T = require("../run-tests.js");

const { nomeClasse, dati, libro, bambino, prestiti, lista, prestitoNeiSemi } = require("./dati.js");

/* ---------- Given: i dati di partenza ---------- */
Given("{string} è in prestito solo a {string}", async function (titolo, chi) {
  const a = prestiti(await dati(this), titolo, true).map(x => x.chi);
  T.assert(a.length === 1 && a[0] === chi, "«" + titolo + "» è in prestito a: " + lista(a));
});
Given("{string} è in prestito a {string}", async function (titolo, chi) {
  const a = prestiti(await dati(this), titolo, true).map(x => x.chi);
  T.assert(a.includes(chi), "«" + titolo + "» è in prestito a: " + lista(a));
});
Given("{string} non è in prestito a nessuno", async function (titolo) {
  const a = prestiti(await dati(this), titolo, true).map(x => x.chi);
  T.assert(!a.length, "«" + titolo + "» è in prestito a: " + lista(a));
});
Given("ci sono {int} prestiti aperti", async function (n) {
  const a = (await this.tabella("prestiti")).filter(p => !p.restituito_il);
  T.assert(a.length === n, "Prestiti aperti: " + a.length);
});
Given("la classe {string} non è una sua classe", async function (classe) {
  const d = await dati(this), uid = this.uid();
  const mie = d.mie_classi.filter(m => m.insegnante === uid).map(m => nomeClasse(d.classi.find(c => c.id === m.classe)));
  T.assert(!mie.includes(classe), "La " + classe + " è tra le sue classi: " + lista(mie));
});
// aggiunge un prestito a un adulto PRIMA che l'app si apra (dati della scuola di prova)
Given("{string} è in prestito all'adulto {string}", function (titolo, nome) {
  if (this.pagina) throw new Error("Questo passo va prima di aprire l'app");
  this.semi.push(s => prestitoNeiSemi(s, titolo, { adulto: nome }));
});
Given("{string} è stato prestato a {string}", function (titolo, nome) {
  if (this.pagina) throw new Error("Questo passo va prima di aprire l'app");
  this.semi.push(s => prestitoNeiSemi(s, titolo, { bambino: nome }));
});

/* ---------- When: le azioni ---------- */
async function apriRiconsegna() {
  const p = await this.p();
  const bottone = p.locator(".seg button", { hasText: "Riconsegna" });
  if (!(await bottone.count())) { await T.tab(p, "Scansiona"); await bottone.waitFor(); }
  const g = await p.evaluate(() => window.__scanGen || 0);
  await bottone.click();
  await p.waitForFunction(g => (window.__scanGen || 0) > g && !!window.__scanCb, g, { timeout: 5000 });
}
async function scansionaLibro(titolo) {
  const isbn = libro(await dati(this), titolo).isbn;
  T.assert(isbn, "«" + titolo + "» non ha il codice a barre");
  await T.scan(await this.p(), isbn);
}
// stessa azione come When (l'azione dello scenario) o come Given al passato (preparazione)
When("apre la riconsegna", apriRiconsegna);
Given("ha aperto la riconsegna", apriRiconsegna);
When("scansiona il codice a barre di {string}", scansionaLibro);
Given("ha scansionato il codice a barre di {string}", async function (titolo) {
  const p = await this.p();
  await scansionaLibro.call(this, titolo);
  await p.locator("button.item").first().waitFor({ timeout: 5000 }).catch(() => {});
});
When("inquadra la tessera di {string}", async function (nome) {
  const b = bambino(await dati(this), nome), p = await this.p();
  await T.apriTessera(p);   // nel prestito tocca prima "Il bambino ha la tessera?"; nella riconsegna lo scanner è già acceso
  await T.scan(p, "BIBLIO:" + b.codice);
});
When("sceglie {string}", async function (testo) { await (await this.p()).locator("button.item", { hasText: testo }).click(); });
When("presta {string} a {string} con la tessera", async function (titolo, nome) {
  const d = await dati(this), p = await this.p();
  await T.tab(p, "Scansiona");
  await T.scanPoi(p, "BIBLIO:" + bambino(d, nome).codice);
  await T.scan(p, libro(d, titolo).isbn);
  await T.vedo(p, "✅ Prestito registrato");
});
async function libriDelBambino(nome) {
  const [bimbo, classe] = nome.split(" · "), animale = bimbo.replace(/ \d+$/, "");
  const p = await this.p();
  await T.tab(p, "Tessere");
  await p.locator(".item", { hasText: animale + " · " + classe }).getByRole("button", { name: "Apri" }).click();
  await p.locator(".kids .kid", { hasText: bimbo }).click();
}
When("apre i libri di {string} dalla pagina Tessere", libriDelBambino);
Given("ha aperto i libri di {string} dalla pagina Tessere", libriDelBambino);
When("tocca la riconsegna di {string}", async function (titolo) {
  const r = (await this.p()).locator(".list .item", { hasText: titolo });
  await r.waitFor(); await r.locator("button").click();
});
When("tocca {string} sulla riga di {string}", async function (bottone, titolo) {
  await (await this.p()).locator(".list .item", { hasText: titolo }).getByRole("button", { name: bottone }).click();
});
When("cerca {string} tra i libri in prestito", async function (testo) { await (await this.p()).getByLabel("Cerca tra i libri in prestito").fill(testo); });
When("svuota la ricerca", async function () { await (await this.p()).getByLabel("Cerca tra i libri in prestito").fill(""); });

/* ---------- Then: i controlli ---------- */
async function statoPrestito(w, titolo, chi, aperto) {
  const p = await w.p(), fine = Date.now() + 3000;
  for (;;) {
    const a = prestiti(await dati(w), titolo, false).filter(x => x.chi === chi);
    T.assert(a.length, "Nessun prestito di «" + titolo + "» a " + chi);
    if (a.every(x => !x.p.restituito_il === aperto)) return;
    if (Date.now() > fine) throw new Error("Il prestito di «" + titolo + "» a " + chi + (aperto ? " è stato chiuso" : " non è stato chiuso"));
    await p.waitForTimeout(150);
  }
}
Then("il prestito di {string} a {string} risulta chiuso", function (titolo, chi) { return statoPrestito(this, titolo, chi, false); });
Then("il prestito di {string} a {string} risulta ancora aperto", function (titolo, chi) { return statoPrestito(this, titolo, chi, true); });

Then("può scegliere solo tra {string} e {string}", async function (a, b) {
  const p = await this.p(); await p.locator("button.item").first().waitFor();
  const sc = await p.locator("button.item").allTextContents();
  T.assert(sc.length === 2 && sc.some(x => x.includes(a)) && sc.some(x => x.includes(b)), "Scelte: " + sc.join(" | "));
});
Then("nell'elenco c'è {string}", async function (testo) { await (await this.p()).locator(".list .item", { hasText: testo }).waitFor({ timeout: 5000 }); });
Then("nel catalogo {string} risulta {string}", async function (titolo, stato) {
  const p = await this.p();
  await T.tab(p, "Catalogo"); await T.libriVisibili(p);
  await p.locator(".book", { hasText: titolo }).locator(".badge", { hasText: stato }).waitFor({ timeout: 5000 });
});
Then("l'elenco dei prestiti ha {int} riga/righe", async function (n) {
  const p = await this.p();
  try { await p.waitForFunction(n => document.querySelectorAll(".list .item").length === n, n, { timeout: 3000 }); }
  catch (e) { throw new Error("Righe nell'elenco: " + await p.locator(".list .item").count() + " invece di " + n); }
});
Then("l'elenco dei prestiti mostra in ordine {string} e {string}", async function (a, b) {
  const p = await this.p(); await p.locator(".list .item").first().waitFor();
  const t = await p.locator(".list .item b").allTextContents();
  T.assert(t.join() === [a, b].join(), "L'elenco mostra: " + t.join(", "));
});
Then("l'elenco dei prestiti mostra solo {string} e {string}", async function (a, b) {
  const p = await this.p();
  await p.waitForFunction(() => document.querySelectorAll(".list .item").length === 2, null, { timeout: 3000 }).catch(() => {});
  const t = await p.locator(".list .item b").allTextContents();
  T.assert(t.slice().sort().join() === [a, b].sort().join(), "L'elenco mostra: " + t.join(", "));
});
Then("la riga di {string} con {string} mostra {string}", async function (titolo, chi, testo) {
  const r = (await this.p()).locator(".list .item", { hasText: titolo }).filter({ hasText: chi });
  await r.first().waitFor({ timeout: 5000 });
  const t = await r.first().textContent();
  T.assert(t.includes(testo), "La riga dice: " + t);
});
