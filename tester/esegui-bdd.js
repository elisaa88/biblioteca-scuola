// Fa girare le prove BDD (Cucumber, file tester/features/*.feature) e ne aggiunge i risultati
// a tester/risultati.json, insieme alle prove classiche, così la dashboard le mostra tutte.
// Uso:  node tester/esegui-bdd.js            tutte (oppure quelle in PROVE, scelte dall'analisi d'impatto in CI)
//       node tester/esegui-bdd.js B47,B48    solo alcune (non tocca risultati.json)
"use strict";
const fs = require("fs");
const path = require("path");

const RADICE = path.join(__dirname, "..");
const FEATURES = path.join(__dirname, "features");
const RISULTATI = path.join(__dirname, "risultati.json");
const REPORT = path.join(__dirname, "cucumber.json");

// --vedi: apre il browser con la finestra e rallenta ogni azione (in locale)
if (process.argv.includes("--vedi")) process.env.VEDI = "1";
const ARGS = process.argv.slice(2).filter(a => a !== "--vedi");
const SOLO = ARGS[0] ? ARGS[0].split(",").filter(Boolean) : null;
const SCELTE = !SOLO && process.env.PROVE ? process.env.PROVE.split(",").filter(Boolean) : null;

// numeri di prova presenti nei .feature (@B47…)
const presenti = new Set();
for (const f of fs.readdirSync(FEATURES).filter(f => f.endsWith(".feature")))
  for (const m of fs.readFileSync(path.join(FEATURES, f), "utf8").matchAll(/@(B\d+)\b/g)) presenti.add(m[1]);

// dal report JSON di Cucumber al formato di risultati.json
function leggiReport() {
  if (!fs.existsSync(REPORT)) return [];
  const out = [];
  for (const feature of JSON.parse(fs.readFileSync(REPORT, "utf8"))) for (const sc of feature.elements || []) {
    const tag = (sc.tags || []).map(t => t.name);
    const id = (tag.find(t => /^@B\d+$/.test(t)) || "@?").slice(1);
    const passi = sc.steps || [];
    const ko = passi.find(s => s.result && s.result.status !== "passed");
    const errore = ko ? (ko.result.error_message || ko.result.status).split("\n").find(r => r.trim()) || ko.result.status : "";
    out.push({
      id, descrizione: sc.name, requisiti: tag.filter(t => /^@AC-/.test(t)).map(t => t.slice(1)),
      esito: ko ? "fallita" : "superata",
      dettaglio: ko ? ((ko.keyword || "").trim() + " " + (ko.name || "") + " → " + errore).trim().slice(0, 700) : "",
      ms: Math.round(passi.reduce((a, s) => a + ((s.result && s.result.duration) || 0), 0) / 1e6),
      tipo: "bdd", feature: path.basename(feature.uri || ""),
      // per il triage (tester/triage.js): passo che fallisce, messaggio completo, tag
      ...(ko ? { errore: String(ko.result.error_message || ko.result.status).slice(0, 2000), stato: ko.result.status,
        passo: { parola: (ko.keyword || "").trim(), testo: ko.name || "", dove: (ko.match && ko.match.location) || "" }, tag } : {}),
      gherkin: passi.filter(s => !s.hidden && /^(Given|When|Then|And|But)$/.test((s.keyword || "").trim())).map(s => s.keyword.trim() + " " + s.name)
    });
  }
  return out;
}

function unisci(nuove) {
  let r = { data: new Date().toISOString(), totale: 0, superate: 0, fallite: 0, prove: [] };
  if (fs.existsSync(RISULTATI)) try { r = JSON.parse(fs.readFileSync(RISULTATI, "utf8")); } catch (e) {}
  const ids = new Set(nuove.map(p => p.id));
  r.prove = r.prove.filter(p => !ids.has(p.id)).concat(nuove);
  r.totale = r.prove.length; r.superate = r.prove.filter(p => p.esito === "superata").length; r.fallite = r.totale - r.superate;
  fs.writeFileSync(RISULTATI, JSON.stringify(r, null, 2));
}

(async () => {
  const lista = SOLO || SCELTE;
  let tags;
  if (lista) {
    const qui = lista.filter(id => presenti.has(id));
    if (!qui.length) { console.log("Prove BDD: nessuna da far girare per questa modifica."); return; }
    tags = qui.map(id => "@" + id).join(" or ");
  }
  if (fs.existsSync(REPORT)) fs.unlinkSync(REPORT);
  const { loadConfiguration, runCucumber } = require("@cucumber/cucumber/api");
  process.chdir(RADICE);
  const { runConfiguration } = await loadConfiguration({ provided: tags ? { tags } : {} });
  const { success } = await runCucumber(runConfiguration);
  const nuove = leggiReport();
  // Cucumber fallito ma nessuno scenario fallito (es. il browser non parte in BeforeAll): deve diventare rosso, non verde
  if (!success && !nuove.some(p => p.esito !== "superata")) {
    const msg = process.__erroreAvvioBdd || "Cucumber non è andato a buon fine (errore fuori dagli scenari): guarda il registro";
    nuove.push({ id: "BDD", descrizione: "Le prove Cucumber non sono partite", requisiti: [], esito: "fallita", dettaglio: msg.split("\n")[0].slice(0, 700), errore: msg.slice(0, 2000), ms: 0, tipo: "bdd" });
  }
  const ok = nuove.filter(p => p.esito === "superata").length;
  nuove.filter(p => p.esito !== "superata").forEach(p => console.log("FAIL " + p.id + " " + p.descrizione + "\n       → " + p.dettaglio));
  console.log("\nProve BDD: " + nuove.length + " · superate: " + ok + " · fallite: " + (nuove.length - ok));
  if (!SOLO) unisci(nuove);
})().catch(e => {
  // se Cucumber non parte, la dashboard deve diventare rossa (non verde per finta)
  console.error(e); process.exitCode = 1;
  if (!SOLO) unisci([{ id: "BDD", descrizione: "Le prove Cucumber non sono partite", requisiti: [], esito: "fallita", dettaglio: String(e && e.message || e).slice(0, 700), ms: 0, tipo: "bdd" }]);
});
