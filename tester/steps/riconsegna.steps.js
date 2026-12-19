// Passi della batteria ↩️ Riconsegna (tester/features/riconsegna.feature).
"use strict";
const { Given, When, Then } = require("@cucumber/cucumber");
const T = require("../run-tests.js");

/* ---------- aiuti sui dati della scuola di prova ---------- */
const maiuscola = s => s.charAt(0).toUpperCase() + s.slice(1);
const nomeClasse = c => c.ordine === "infanzia" ? c.sezione : (c.anno || "") + c.sezione;     // "4A"
const nomeBambino = (d, b) => { const c = d.classi.find(x => x.id === b.classe); return maiuscola(c.animale) + " " + b.numero + " · " + nomeClasse(c); }; // "Volpe 1 · 4A"

async function dati(w) {
  const d = {};
  for (const t of ["libri", "copie", "prestiti", "bambini", "classi", "mie_classi"]) d[t] = await w.tabella(t);
  return d;
}
function libro(d, titolo) {
  const l = d.libri.find(x => x.titolo === titolo);
  if (!l) throw new Error("Nel catalogo di prova non c'è «" + titolo + "»");
  return l;
}
function bambino(d, nome) {
  const b = d.bambini.find(x => nomeBambino(d, x) === nome);
  if (!b) throw new Error("Nella scuola di prova non c'è il bambino «" + nome + "»");
  return b;
}
// prestiti di un libro (tutte le sue copie), con il nome di chi ce l'ha
function prestiti(d, titolo, soloAperti) {
  const copie = d.copie.filter(c => c.libro === libro(d, titolo).id).map(c => c.id);
  return d.prestiti.filter(p => copie.includes(p.copia) && (!soloAperti || !p.restituito_il))
    .map(p => ({ p, chi: p.bambino ? nomeBambino(d, d.bambini.find(b => b.id === p.bambino)) : "adulto " + p.adulto_nome }));
}
const lista = a => a.length ? a.join(", ") : "nessuno";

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
  this.semi.push(s => {
    const l = s.libri.find(x => x.titolo === titolo), adulto = s.profili.find(x => x.nome === nome);
    if (!l || !adulto) throw new Error("Libro o adulto non trovati: " + titolo + " / " + nome);
    const occupate = s.prestiti.filter(p => !p.restituito_il).map(p => p.copia);
    const copia = s.copie.find(c => c.libro === l.id && c.stato === "ok" && !occupate.includes(c.id));
    if (!copia) throw new Error("Nessuna copia libera di «" + titolo + "»");
    s.prestiti.push({ id: 900 + s.prestiti.length, copia: copia.id, bambino: null, per_adulto: true, adulto: adulto.id, adulto_nome: nome,
      insegnante: adulto.id, prestato_il: "2026-12-15T09:00:00Z", scadenza: T.giorno(14), restituito_il: null });
  });
});

// aggiunge un prestito a un bambino PRIMA che l'app si apra
Given("{string} è stato prestato a {string}", function (titolo, nome) {
  if (this.pagina) throw new Error("Questo passo va prima di aprire l'app");
  this.semi.push(s => {
    const l = s.libri.find(x => x.titolo === titolo), b = s.bambini.find(x => nomeBambino(s, x) === nome);
    if (!l || !b) throw new Error("Libro o bambino non trovati: " + titolo + " / " + nome);
    const occupate = s.prestiti.filter(p => !p.restituito_il).map(p => p.copia);
    const copia = s.copie.find(c => c.libro === l.id && c.stato === "ok" && !occupate.includes(c.id));
    if (!copia) throw new Error("Nessuna copia libera di «" + titolo + "»");
    s.prestiti.push({ id: 900 + s.prestiti.length, copia: copia.id, bambino: b.id, insegnante: "u-ins",
      prestato_il: "2026-12-15T09:00:00Z", scadenza: T.giorno(14), restituito_il: null });
  });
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
  const b = bambino(await dati(this), nome);
  await T.scan(await this.p(), "BIBLIO:" + b.codice);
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
