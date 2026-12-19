// Passi comuni a tutte le batterie: entrare, navigare, vedere testi e avvisi.
"use strict";
const { Given, When, Then } = require("@cucumber/cucumber");
const T = require("../run-tests.js");
const { conDate } = require("./dati.js");

Given("l'utente {string} è entrato nell'app", function (ruolo) { this.entra(ruolo); });
When("l'utente {string} entra nell'app", async function (ruolo) { this.entra(ruolo); await this.p(); });

async function apriPagina(nome) { await T.tab(await this.p(), nome); }
When("apre la pagina {string}", apriPagina);
Given("ha aperto la pagina {string}", apriPagina);
async function toccaPulsante(nome) { await (await this.p()).getByRole("button", { name: nome }).click(); }
When("tocca il pulsante {string}", toccaPulsante);
Given("ha toccato il pulsante {string}", toccaPulsante);

Then("vede {string}", async function (testo) { const p = await this.p(); await T.vedo(p, await conDate(p, testo)); });
Then("non vede {string}", async function (testo) {
  const p = await this.p(); await p.waitForTimeout(200);
  const n = await p.getByText(testo).count();
  T.assert(n === 0, "«" + testo + "» compare " + n + " volte, ma non dovrebbe esserci");
});
Then("compare l'avviso {string}", async function (testo) { await T.toast(await this.p(), testo); });
Then("il riepilogo dice {string}", async function (testo) {
  const p = await this.p();
  await p.waitForFunction(() => { const s = document.querySelector("p[role=status]"); return s && !/Carico/.test(s.textContent); }, null, { timeout: 5000 });
  const t = (await p.locator("p[role=status]").first().textContent()).trim();
  T.assert(t === testo, "Il riepilogo dice «" + t + "» invece di «" + testo + "»");
});
