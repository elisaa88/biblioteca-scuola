// Il "mondo" di Cucumber: cosa ricorda ogni scenario (chi è entrato, i dati in più, le pagine aperte)
// e gli hook che accendono e spengono browser e sito di prova.
// Usa gli stessi strumenti delle prove classiche (tester/run-tests.js): Supabase finto, scanner finto, ecc.
"use strict";
const { setWorldConstructor, setDefaultTimeout, BeforeAll, AfterAll, Before, After } = require("@cucumber/cucumber");
const T = require("../run-tests.js");

setDefaultTimeout((process.env.VEDI ? 120 : 30) * 1000);   // con --vedi ogni azione è rallentata

// nomi dei ruoli nelle frasi → account della scuola di prova
const RUOLI = { amministratore: "admin", bibliotecario: "bib", insegnante: "ins" };

class Mondo {
  constructor() { this.ruolo = null; this.semi = []; this.fail = null; this.pagina = null; this.pagine = []; }
  // apre l'app solo quando serve davvero, così i "Given" che aggiungono dati possono stare in qualsiasi ordine
  async p() {
    if (!this.pagina) {
      if (!this.ruolo) throw new Error("Manca il passo: l'utente \"…\" è entrato nell'app");
      const semi = this.semi;
      this.pagina = await T.apri({ user: RUOLI[this.ruolo], seed: s => semi.forEach(f => f(s)), fail: this.fail });
      this.pagine.push(this.pagina);
    }
    return this.pagina;
  }
  entra(ruolo) {
    if (!RUOLI[ruolo]) throw new Error("Ruolo sconosciuto: " + ruolo + " (validi: " + Object.keys(RUOLI).join(", ") + ")");
    this.ruolo = ruolo; this.pagina = null;
  }
  uid() { return "u-" + RUOLI[this.ruolo]; }
  // il database finto completo (senza i filtri di sicurezza): serve per preparare e controllare i dati
  async tabella(nome) { return T.db(await this.p(), nome); }
}
setWorldConstructor(Mondo);

// se il browser o il sito di prova non partono, esegui-bdd.js lo scrive nei risultati (altrimenti sembrerebbe "0 scenari, tutto ok")
BeforeAll(async () => { try { await T.avvia(); } catch (e) { process.__erroreAvvioBdd = String(e && e.message || e); throw e; } });
AfterAll(async () => { await T.ferma(); });

Before(function ({ pickle }) {
  const id = (pickle.tags.find(t => /^@B\d+$/.test(t.name)) || { name: "@?" }).name.slice(1);
  this.idProva = id; T.impostaProva(id);
  this.erroriPrima = T.consoleErrori.length; this.esternePrima = T.esterne.length;
});

// ogni scenario fallisce anche se il browser ha scritto errori in console o ha chiamato siti non previsti
After(async function () {
  for (const p of this.pagine) await p.ctx.close().catch(() => {});
  const err = T.consoleErrori.slice(this.erroriPrima), est = T.esterne.slice(this.esternePrima);
  if (err.length) throw new Error("Errori nella console del browser: " + err.slice(0, 3).map(e => e.testo).join(" | "));
  if (est.length) throw new Error("Richieste a siti non previsti: " + est.slice(0, 3).join(", "));
});
