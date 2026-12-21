// Crea la dashboard delle prove automatiche (cartella di uscita: sito/prove).
// Uso: node tester/dashboard.js <risultati.json> <storia-precedente.json|-> <cartella-uscita> [commit] [link-esecuzione] [impatto.json] [java cucumber.json] [triage.json]
// (senza triage.json cerca triage.json accanto a risultati.json)
// Nessuna dipendenza: legge i risultati di run-tests.js e aggiunge questa esecuzione allo storico (ultimi 7 giorni).
const fs = require("fs");
const path = require("path");

const [risFile, storiaFile, outDir, commit = "", runUrl = "", impFile = "", javaFile = "", triageArg = ""] = process.argv.slice(2);
let conf = { batterie: {}, prove: {}, fumo: [] };
try { conf = JSON.parse(fs.readFileSync(path.join(__dirname, "batterie.json"), "utf8")); } catch (e) {}
let imp = { tutte: true, batterie: Object.keys(conf.batterie), motivi: [] };
try { if (impFile) imp = JSON.parse(fs.readFileSync(impFile, "utf8")); } catch (e) {}
const ris = JSON.parse(fs.readFileSync(risFile, "utf8"));
let storia = [];
try { if (storiaFile && storiaFile !== "-") storia = JSON.parse(fs.readFileSync(storiaFile, "utf8")); } catch (e) { storia = []; }
if (!Array.isArray(storia)) storia = [];
// triage dei fallimenti (tester/triage.js): solo consigli, non cambia nessun esito
let triage = null;
try { const tf = triageArg || path.join(path.dirname(risFile), "triage.json"); if (fs.existsSync(tf)) triage = JSON.parse(fs.readFileSync(tf, "utf8")); } catch (e) { triage = null; }

// risultati della versione Java (Cucumber-JVM, report json): una sezione a parte, NON sommata alle prove JavaScript
let java = null;
if (javaFile) {
  try {
    const scenari = [];
    JSON.parse(fs.readFileSync(javaFile, "utf8")).forEach(f => (f.elements || []).filter(e => e.type === "scenario").forEach(e => {
      const passi = e.steps || [];
      const ko = passi.find(x => x.result && x.result.status !== "passed");
      const tag = (e.tags || []).map(t => t.name);
      scenari.push({
        id: (tag.find(t => /^@B\d+$/.test(t)) || "").slice(1), descrizione: e.name, esito: ko ? "fallita" : "superata",
        dettaglio: ko ? (ko.result.error_message || ko.result.status).split("\n")[0].slice(0, 300) : "",
        ms: Math.round(passi.reduce((a, x) => a + ((x.result && x.result.duration) || 0), 0) / 1e6),
        gherkin: passi.map(x => x.keyword.trim() + " " + x.name), feature: f.uri ? f.uri.split("/").pop() : ""
      });
    }));
    if (!scenari.length) throw new Error("nessuno scenario nel report");
    java = { totale: scenari.length, superate: scenari.filter(x => x.esito === "superata").length, scenari };
    java.fallite = java.totale - java.superate;
  } catch (e) {
    java = { totale: 0, superate: 0, fallite: 1, scenari: [], errore: "Le prove Java non hanno prodotto risultati (" + e.message + "): guarda il registro su GitHub" };
  }
}
const durata = ris.prove.reduce((a, p) => a + (p.ms || 0), 0);
const requisiti = new Set(), reqKo = new Set();
ris.prove.forEach(p => (p.requisiti || []).forEach(r => { requisiti.add(r); if (p.esito !== "superata") reqKo.add(r); }));
const voce = { data: ris.data, commit: commit.slice(0, 7), run: runUrl, totale: ris.totale, superate: ris.superate, fallite: ris.fallite, ms: durata, completo: !!imp.tutte, batterie: imp.batterie };
// esito per batteria
const perBatteria = {};
Object.keys(conf.batterie).forEach(b => {
  const prove = ris.prove.filter(p => (conf.prove[p.id] || []).includes(b));
  // "eseguita" guardando le prove che hanno girato davvero (le fumo girano sempre e non contano)
  const vere = prove.filter(p => !(conf.fumo || []).includes(p.id));
  perBatteria[b] = { nome: conf.batterie[b].nome, eseguita: vere.length > 0 || (imp.tutte && prove.length > 0), totale: prove.length, fallite: prove.filter(p => p.esito !== "superata").length };
});
// giro completo se hanno girato tutte le prove previste
const fatte = new Set(ris.prove.map(p => p.id));
if (Object.keys(conf.prove).length && Object.keys(conf.prove).every(id => fatte.has(id))) imp.tutte = true;
voce.completo = !!imp.tutte;
ris.prove.forEach(p => { p.batterie = conf.prove[p.id] || []; p.fumo = (conf.fumo || []).includes(p.id); });
// lo storico tiene solo le esecuzioni degli ultimi 7 giorni: le più vecchie si cancellano da sole
const SETTE_GIORNI = 7 * 24 * 3600 * 1000, adesso = Date.parse(ris.data) || Date.now();
storia = storia.filter(s => s && s.data !== voce.data && adesso - Date.parse(s.data) < SETTE_GIORNI).concat([voce]).slice(-200);

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, "storia.json"), JSON.stringify(storia, null, 1));
fs.writeFileSync(path.join(outDir, "risultati.json"), JSON.stringify(ris, null, 1));
if (triage) fs.writeFileSync(path.join(outDir, "triage.json"), JSON.stringify(triage, null, 1));

// distintivo (badge) come quelli di GitHub
const okTutto = ris.fallite === 0 && (!java || java.fallite === 0);
const testoBadge = ris.superate + "/" + ris.totale;
fs.writeFileSync(path.join(outDir, "badge.svg"),
  `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="20" role="img" aria-label="prove: ${testoBadge}"><rect width="58" height="20" rx="3" fill="#555"/><rect x="58" width="70" height="20" rx="3" fill="${okTutto ? "#0aac23" : "#dc3c3d"}"/><rect x="55" width="6" height="20" fill="${okTutto ? "#0aac23" : "#dc3c3d"}"/><g fill="#fff" font-family="Verdana,sans-serif" font-size="11"><text x="8" y="14">prove</text><text x="66" y="14">${okTutto ? "✓" : "✗"} ${testoBadge}</text></g></svg>`);

// riassunto per la pagina dell'esecuzione su GitHub
if (process.env.GITHUB_STEP_SUMMARY) {
  const righe = ris.prove.filter(p => p.esito !== "superata").map(p => `| ❌ ${p.id} | ${p.descrizione.replace(/\|/g, "/")} | ${(p.dettaglio || "").replace(/\|/g, "/").slice(0, 200)} |`);
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,
    `## ${okTutto ? "✅" : "❌"} Prove: ${ris.superate} superate su ${ris.totale}\n\n` +
    (imp.tutte ? "Giro **completo**: tutte le batterie.\n\n" : "Giro **parziale**: " + (imp.batterie.map(b => conf.batterie[b] ? conf.batterie[b].nome : b).join(", ") || "solo prove fumo") + "\n\n" + (imp.motivi || []).map(m => "- " + m).join("\n") + "\n\n") +
    (righe.length ? "| Prova | Cosa controlla | Perché è fallita |\n|---|---|---|\n" + righe.join("\n") + "\n" : "Tutte le prove sono superate.\n") +
    (java ? `\n### ☕ Versione Java: ${java.superate} superate su ${java.totale}\n` + (java.errore ? java.errore + "\n" : java.scenari.filter(x => x.esito !== "superata").map(x => `- ❌ ${x.id} ${x.descrizione}: ${x.dettaglio.replace(/\|/g, "/")}`).join("\n") + "\n") : "") +
    "\nDashboard: https://elisaa88.github.io/biblioteca-scuola/prove/\n");
}

const dati = JSON.stringify({ ris, storia, requisiti: requisiti.size, reqKo: reqKo.size, durata, imp, perBatteria, java, triage })
  .replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");

const html = `<!DOCTYPE html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Prove automatiche · Biblioteca di scuola</title>
<meta name="robots" content="noindex">
<style>
@font-face{font-family:Fredoka;font-weight:600;src:url(../fonts/fredoka-latin-600-normal.woff2) format("woff2")}
@font-face{font-family:Fredoka;font-weight:700;src:url(../fonts/fredoka-latin-700-normal.woff2) format("woff2")}
@font-face{font-family:Nunito;font-weight:400;src:url(../fonts/nunito-latin-400-normal.woff2) format("woff2")}
@font-face{font-family:Nunito;font-weight:700;src:url(../fonts/nunito-latin-700-normal.woff2) format("woff2")}
@font-face{font-family:Nunito;font-weight:800;src:url(../fonts/nunito-latin-800-normal.woff2) format("woff2")}
:root{--ink:#1E1B3A;--muted:#5d5a78;--line:#E6E1F5;--bg:#F7F4FF;--card:#fff;--good:#0aac23;--bad:#dc3c3d;--violet:#6C47FF}
*{box-sizing:border-box}
body{margin:0;font-family:Nunito,system-ui,sans-serif;color:var(--ink);background:var(--bg)}
main{max-width:1100px;margin:0 auto;padding:20px 16px 60px;display:flex;flex-direction:column;gap:18px}
h1,h2{font-family:Fredoka,Nunito,sans-serif;margin:0}
h1{font-size:1.6rem}h2{font-size:1.15rem}
.muted{color:var(--muted)}.small{font-size:.85rem}
a{color:var(--violet);font-weight:700}
.card{background:var(--card);border-radius:18px;padding:16px;box-shadow:0 6px 20px -12px rgba(30,27,58,.25)}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px}
.tile{background:var(--card);border-radius:18px;padding:14px 16px;box-shadow:0 6px 20px -12px rgba(30,27,58,.25)}
.tile .lab{font-weight:800;font-size:.85rem;color:var(--muted)}
.tile .num{font-family:Fredoka,Nunito,sans-serif;font-size:2.1rem;font-weight:700;line-height:1.1;margin-top:4px}
.tile .sub{font-size:.8rem;color:var(--muted)}
.esito{white-space:nowrap;display:inline-flex;align-items:center;gap:6px;font-weight:800;padding:4px 12px;border-radius:999px}
.esito.ok{background:#E3F6E6;color:#0b6b1c}.esito.ko{background:#FCE4E4;color:#9b1c1c}
.bar{display:flex;height:12px;border-radius:999px;overflow:hidden;background:var(--line);gap:2px;margin-top:10px}
.bar i{display:block}
.legend{display:flex;gap:16px;flex-wrap:wrap;font-size:.85rem;font-weight:700;color:var(--muted)}
.legend span{display:inline-flex;align-items:center;gap:6px}
.sw{width:12px;height:12px;border-radius:3px;display:inline-block}
.chart{position:relative;margin-top:10px}
.chart svg{display:block;width:100%;height:auto;overflow:visible}
.tip{position:absolute;pointer-events:none;background:var(--ink);color:#fff;border-radius:10px;padding:8px 10px;font-size:.8rem;line-height:1.35;white-space:nowrap;transform:translate(-50%,-100%);display:none;z-index:2}
.filtri{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.chip{border:2px solid var(--line);background:#fff;border-radius:999px;padding:8px 14px;font:inherit;font-weight:800;cursor:pointer;min-height:40px;color:var(--ink)}
.chip[aria-pressed=true]{background:var(--ink);color:#fff;border-color:var(--ink)}
input[type=search]{flex:1;min-width:180px;border:2px solid var(--line);border-radius:14px;padding:9px 12px;font:inherit}
table{width:100%;border-collapse:collapse;font-size:.9rem}
th{text-align:left;font-size:.78rem;color:var(--muted);font-weight:800;padding:8px;border-bottom:2px solid var(--line)}
td{padding:9px 8px;border-bottom:1px solid var(--line);vertical-align:top}
td.id{font-weight:800;white-space:nowrap}
td.req{font-size:.78rem;color:var(--muted)}
td.ms{white-space:nowrap;color:var(--muted);text-align:right}
.det{display:block;margin-top:4px;color:#9b1c1c;font-size:.8rem;overflow-wrap:anywhere}
.scroll{overflow-x:auto}
.batt{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px}
.bt{border:2px solid var(--line);border-radius:14px;padding:10px 12px;display:flex;flex-direction:column;gap:4px;text-align:left;font:inherit;background:#fff;cursor:pointer;color:var(--ink)}
.bt b{font-family:Fredoka,Nunito,sans-serif;font-size:1rem}
.bt.salt{background:#F4F2FA;color:var(--muted);border-style:dashed}
.bt[aria-pressed=true]{border-color:var(--ink);box-shadow:0 0 0 2px var(--ink) inset}
.bw.open{grid-column:1/-1}
.bw .bt{width:100%}
.bt .apri{font-size:.78rem;color:var(--violet);font-weight:800}
.blist{list-style:none;margin:8px 0 0;padding:0;border:2px solid var(--line);border-radius:14px;overflow:hidden}
.blist li{display:flex;gap:10px;padding:10px 12px;border-top:1px solid var(--line);align-items:flex-start}
.blist li:first-child{border-top:0}
.blist .bid{font-weight:800;white-space:nowrap;min-width:3.2em}
.gk{margin-top:6px}
.gk summary{font-size:.8rem}
.gk ol{list-style:none;margin:6px 0 0;padding:8px 10px;background:#F7F6FC;border-radius:10px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:.78rem;line-height:1.5;overflow-wrap:anywhere}
.gk li{padding:0;border:0;display:block}
.gk .kw{font-weight:800;color:var(--violet)}
.gk .kw.and{padding-left:1.2em}
select{border:2px solid var(--line);border-radius:14px;padding:9px 12px;font:inherit;background:#fff;min-height:40px}
details summary{cursor:pointer;font-weight:800;color:var(--violet)}
.tri{list-style:none;margin:8px 0 0;padding:0;display:flex;flex-direction:column;gap:10px}
.tri>li{border:2px solid var(--line);border-left-width:6px;border-radius:14px;padding:10px 12px;display:flex;flex-direction:column;gap:4px}
.tri>li.bug{border-left-color:#dc3c3d}.tri>li.prova-rotta{border-left-color:#e0a100}.tri>li.instabile{border-left-color:#6C47FF}.tri>li.ambiente{border-left-color:#5d5a78}
.tri .cat{font-family:Fredoka,Nunito,sans-serif;font-weight:700}
.tri .chi{font-size:.75rem;font-weight:800;color:var(--muted);background:#F4F2FA;border-radius:999px;padding:2px 8px;white-space:nowrap}
.tri .err{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:.75rem;white-space:pre-wrap;background:#F7F6FC;border-radius:10px;padding:8px;margin:4px 0 0;overflow-wrap:anywhere}
.tcat{display:inline-block;margin-top:4px;font-size:.78rem;font-weight:800}
@media (max-width:640px){td.req,th.req,td.ms,th.ms{display:none}}
</style></head>
<body><main>
<header style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:flex-end">
  <div><div class="muted small" style="font-weight:800">📚 Biblioteca di scuola</div><h1>Prove automatiche</h1></div>
  <div id="stato"></div>
</header>
<p class="muted small" id="quando" style="margin:-8px 0 0"></p>
<section class="tiles" id="tiles" aria-label="Numeri principali"></section>
<section class="card" id="triage"><h2>🔎 Triage dei fallimenti</h2>
  <p class="muted small" style="margin:6px 0 0">Per ogni prova fallita, un'ipotesi sul perché: 🐞 bug dell'app · 🔧 prova da aggiornare · 🎲 prova instabile · 🌩️ ambiente.
  È un consiglio (regole fisse e, se disponibile, un modello AI gratuito): l'esito delle prove non cambia e decide sempre una persona.</p>
  <p id="triRiass" style="margin:8px 0 0;font-weight:800"></p>
  <ul class="tri" id="triLista"></ul>
  <p class="muted small" id="triNota" style="margin:8px 0 0"></p>
</section>
<section class="card"><h2>Batterie</h2>
  <p class="muted small" id="giro" style="margin:6px 0 10px"></p>
  <div class="batt" id="batt"></div>
  <details style="margin-top:10px"><summary>Perché sono state scelte queste batterie</summary><ul id="motivi" class="small"></ul></details>
</section>
<section class="card"><h2>Andamento degli ultimi 7 giorni</h2>
  <div class="legend" style="margin-top:8px"><span><i class="sw" style="background:var(--good)"></i>✅ Superate</span><span><i class="sw" style="background:var(--bad)"></i>❌ Fallite</span></div>
  <div class="chart" id="chart"><div class="tip" id="tip"></div></div>
  <details style="margin-top:10px"><summary>Vedi come tabella</summary><div class="scroll"><table id="tstoria"></table></div></details>
</section>
<section class="card" style="display:flex;flex-direction:column;gap:12px"><h2>Tutte le prove</h2>
  <div class="filtri" role="group" aria-label="Filtra le prove">
    <button class="chip" data-f="" aria-pressed="true">Tutte</button>
    <button class="chip" data-f="fallita" aria-pressed="false">❌ Fallite</button>
    <button class="chip" data-f="superata" aria-pressed="false">✅ Superate</button>
    <select id="sbatt" aria-label="Batteria"><option value="">Tutte le batterie</option></select>
    <input type="search" id="cerca" placeholder="Cerca per numero, descrizione o requisito (es. AC-14)…" aria-label="Cerca tra le prove">
  </div>
  <p class="muted small" id="conteggio" style="margin:0"></p>
  <div class="scroll"><table><thead><tr><th>Esito</th><th>Prova</th><th>Cosa controlla</th><th class="req">Requisiti</th><th class="ms">Durata</th></tr></thead><tbody id="righe"></tbody></table></div>
</section>
<section class="card" id="java" hidden><h2>☕ Versione Java (IntelliJ)</h2>
  <p class="muted small" style="margin:6px 0 10px">Gli stessi scenari Gherkin della batteria ↩️ Riconsegna, con le step definition in Java
  (Maven + Cucumber-JVM + JUnit 5 + Playwright per Java). Sono contati a parte: non entrano nei numeri qui sopra.</p>
  <p id="javaRiass" style="margin:0 0 8px;font-weight:800"></p>
  <ul class="blist" id="javaLista"></ul>
</section>
<p class="muted small">Le prove girano da sole su GitHub a ogni modifica dell'app, con un database finto: non toccano i dati veri.</p>
</main>
<script>
var D = ${dati};
var R = D.ris, S = D.storia;
function el(t, a, c) { var e = document.createElement(t); for (var k in a || {}) e.setAttribute(k, a[k]); [].concat(c == null ? [] : c).forEach(function (x) { e.append(x && x.nodeType ? x : String(x)); }); return e; }
function quando(d) { try { return new Date(d).toLocaleString("it-IT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); } catch (e) { return d; } }
function sec(ms) { return ms >= 60000 ? Math.round(ms / 60000) + " min" : (ms / 1000).toFixed(1).replace(".", ",") + " s"; }
var jKo = D.java ? D.java.fallite : 0, tutte = R.fallite === 0 && jKo === 0;
document.getElementById("stato").append(el("span", { class: "esito " + (tutte ? "ok" : "ko") }, tutte ? "✅ Tutte superate" : R.fallite ? "❌ " + R.fallite + (R.fallite === 1 ? " prova fallita" : " prove fallite") : "❌ Java: " + jKo + (jKo === 1 ? " scenario fallito" : " scenari falliti")));
var ult = S[S.length - 1] || {};
var q = document.getElementById("quando");
q.append("Ultima esecuzione: " + quando(R.data) + (ult.commit ? " · versione " + ult.commit + " " : " "));
if (ult.run) q.append(el("a", { href: ult.run }, "dettagli su GitHub"));
var pct = R.totale ? Math.round(R.superate / R.totale * 100) : 0;
var prima = S.length > 1 ? S[S.length - 2] : null;
var tiles = [
  ["Prove", R.totale, prima ? (R.totale - prima.totale >= 0 ? "+" : "") + (R.totale - prima.totale) + " rispetto alla volta prima" : "prima esecuzione"],
  ["✅ Superate", R.superate, pct + "% del totale"],
  ["❌ Fallite", R.fallite, R.fallite ? "da correggere" : "nessuna"],
  ["Requisiti coperti", D.requisiti, D.reqKo ? D.reqKo + " con prove fallite" : "tutti con prove superate"],
  ["Durata", sec(D.durata), "tempo di tutte le prove"]
];
var T = document.getElementById("tiles");
tiles.forEach(function (t, i) {
  var box = el("div", { class: "tile" }, [el("div", { class: "lab" }, t[0]), el("div", { class: "num" }, t[1]), el("div", { class: "sub" }, t[2])]);
  if (i === 1) { var b = el("div", { class: "bar", role: "img", "aria-label": pct + "% superate" }); b.append(el("i", { style: "width:" + pct + "%;background:var(--good)" }), el("i", { style: "flex:1;background:" + (R.fallite ? "var(--bad)" : "var(--line)") })); box.append(b); }
  T.append(box);
});
// scenario Gherkin di una prova BDD (Cucumber)
function gherkin(p, aperto) {
  if (!p.gherkin || !p.gherkin.length) return null;
  var ol = el("ol");
  p.gherkin.forEach(function (r) { var k = r.split(" ")[0]; ol.append(el("li", null, [el("span", { class: "kw" + (/^(And|But)$/.test(k) ? " and" : "") }, k), " " + r.slice(k.length + 1)])); });
  var d = el("details", { class: "gk" }, [el("summary", null, "🥒 Scenario Gherkin" + (p.feature ? " · " + p.feature : "")), ol]);
  if (aperto) d.open = true;
  return d;
}
// triage dei fallimenti
var TRI = {};
(function () {
  var X = D.triage, riass = document.getElementById("triRiass"), ul = document.getElementById("triLista"), nota = document.getElementById("triNota");
  if (!R.fallite) { riass.textContent = "✅ Nessun fallimento da analizzare."; return; }
  if (!X || !X.voci) { riass.textContent = "Triage non eseguito in questo giro."; return; }
  if (!X.voci.length) { riass.textContent = "Nessun fallimento da analizzare."; return; }
  var nomi = { "bug": "🐞 Bug probabile", "prova-rotta": "🔧 Prova da aggiornare", "instabile": "🎲 Instabile", "ambiente": "🌩️ Ambiente" };
  riass.textContent = Object.keys(X.conteggio).map(function (k) { return nomi[k] + ": " + X.conteggio[k]; }).join(" · ");
  X.voci.forEach(function (v) {
    var f = v.finale; TRI[v.id + "|" + v.descrizione] = f;
    var li = el("li", { class: f.categoria }, [
      el("div", { style: "display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between" }, [el("span", { class: "cat" }, f.icona + " " + f.nome), el("span", { class: "chi", title: "chi ha deciso la categoria" }, (f.decisoDa.indexOf("AI") === 0 ? "🤖 " : "📏 ") + f.decisoDa + " · confidenza " + f.confidenza)]),
      el("div", null, [el("b", null, v.id + " "), v.descrizione]),
      el("div", { class: "small" }, [el("b", null, "Perché: "), f.perche]),
      el("div", { class: "small" }, [el("b", null, "Cosa fare: "), f.azione]),
      el("div", { class: "small muted" }, "Esito ufficiale: ❌ fallita · ripetuta una volta: " + (v.ripetizione === "passata" ? "✅ passata (quindi instabile)" : v.ripetizione === "fallita" ? "❌ fallita di nuovo" : v.ripetizione))
    ]);
    var det = el("details", null, [el("summary", { class: "small" }, "Dettagli: errore e altri pareri")]);
    if (v.passo) det.append(el("div", { class: "small" }, "Passo: " + v.passo.parola + " " + v.passo.testo + (v.passo.dove ? " (" + v.passo.dove + ")" : "")));
    det.append(el("pre", { class: "err" }, v.errore || "-"));
    if (f.decisoDa.indexOf("AI") === 0) det.append(el("div", { class: "small" }, "📏 Parere delle regole (" + v.regola.regola + "): " + nomi[v.regola.categoria] + " – " + v.regola.perche.join(" ")));
    else if (v.ai) det.append(el("div", { class: "small" }, "🤖 Parere dell'AI: " + nomi[v.ai.categoria] + " – " + v.ai.perche + (v.ai.scartata ? " (" + v.ai.scartata + ")" : "")));
    li.append(det); ul.append(li);
  });
  nota.textContent = "Ripetizione: " + X.ripetizione + ". AI: " + (X.ai.usata ? X.ai.modello + ", " + X.ai.nota : X.ai.nota) + ".";
})();
// versione Java
(function () {
  var J = D.java; if (!J) return;
  document.getElementById("java").hidden = false;
  document.getElementById("javaRiass").textContent = J.errore ? "❌ " + J.errore : (J.fallite ? "❌ " : "✅ ") + J.superate + " superate su " + J.totale;
  var ul = document.getElementById("javaLista");
  J.scenari.slice().sort(function (a, c) { return (a.esito === "superata") - (c.esito === "superata"); }).forEach(function (p) {
    var ok = p.esito === "superata", d = el("div", null, p.descrizione);
    if (!ok && p.dettaglio) d.append(el("span", { class: "det" }, "→ " + p.dettaglio));
    var g = gherkin(p, !ok); if (g) d.append(g);
    ul.append(el("li", null, [el("span", null, ok ? "✅" : "❌"), el("span", { class: "bid" }, p.id || "–"), d]));
  });
})();
// batterie
(function () {
  var I = D.imp || {}, PB = D.perBatteria || {};
  document.getElementById("giro").textContent = I.tutte ? "Giro completo: sono girate tutte le batterie." : "Giro parziale: sono girate solo le batterie toccate dalla modifica, più le prove fumo (sempre).";
  var box = document.getElementById("batt"), sel = document.getElementById("sbatt");
  Object.keys(PB).forEach(function (k) {
    var b = PB[k];
    var stato = !b.eseguita ? "⏭️ non toccata, saltata" : b.fallite ? "❌ " + b.fallite + " fallite su " + b.totale : "✅ " + b.totale + " superate";
    var bt = el("button", { class: "bt" + (b.eseguita ? "" : " salt"), type: "button", "aria-expanded": "false", "aria-pressed": "false", "data-b": k }, [el("b", null, b.nome), el("span", { class: "small" }, stato), el("span", { class: "apri" }, "▾ Mostra le prove")]);
    var wrap = el("div", { class: "bw" }, bt);
    bt.addEventListener("click", function () {
      var aperta = wrap.classList.contains("open");
      box.querySelectorAll(".bw.open").forEach(function (w) { w.classList.remove("open"); var x = w.querySelector(".blist"); if (x) x.remove(); w.querySelector(".bt").setAttribute("aria-expanded", "false"); w.querySelector(".apri").textContent = "▾ Mostra le prove"; });
      if (aperta) return;
      var lista = el("ul", { class: "blist" });
      R.prove.filter(function (p) { return (p.batterie || []).indexOf(k) >= 0; })
        .sort(function (a, c) { return (a.esito === "superata") - (c.esito === "superata"); })
        .forEach(function (p) {
          var ok = p.esito === "superata", d = el("div", null, p.descrizione);
          if (!ok && p.dettaglio) d.append(el("span", { class: "det" }, "→ " + p.dettaglio));
          var g = gherkin(p, !ok); if (g) d.append(g);
          lista.append(el("li", null, [el("span", null, ok ? "✅" : "❌"), el("span", { class: "bid" }, p.id), d]));
        });
      if (!lista.children.length) lista.append(el("li", null, b.eseguita ? "Nessuna prova." : "Saltata in questo giro: nessuna prova eseguita."));
      wrap.classList.add("open"); wrap.append(lista);
      bt.setAttribute("aria-expanded", "true"); wrap.querySelector(".apri").textContent = "▴ Chiudi";
      wrap.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    box.append(wrap);
    sel.append(el("option", { value: k }, b.nome));
  });
  var ul = document.getElementById("motivi");
  (I.motivi && I.motivi.length ? I.motivi : [I.tutte ? "giro completo (di notte, lanciato a mano o per una modifica comune a tutto)" : "nessun motivo registrato"]).forEach(function (m) { ul.append(el("li", null, m)); });
  sel.addEventListener("change", function () { aggiornaBatt(); disegna(); });
})();
function aggiornaBatt() { var v = document.getElementById("sbatt").value; document.querySelectorAll(".bt").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.b === v ? "true" : "false"); }); }
// grafico: barre impilate per esecuzione (superate in basso, fallite sopra), 2px di spazio
(function () {
  var box = document.getElementById("chart"), tip = document.getElementById("tip");
  var W = Math.max(320, Math.round(box.clientWidth || 760)), dati = S.slice(W < 600 ? -12 : -30), H = W < 600 ? 200 : 220, L = 34, B = 26, top = 10;
  var max = Math.max.apply(null, dati.map(function (s) { return s.totale; }).concat([1]));
  var passo = max <= 10 ? 2 : max <= 50 ? 10 : 20; max = Math.ceil(max / passo) * passo;
  var ns = "http://www.w3.org/2000/svg";
  function s(t, a) { var e = document.createElementNS(ns, t); for (var k in a) e.setAttribute(k, a[k]); return e; }
  var svg = s("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": "Prove superate e fallite nelle ultime " + dati.length + " esecuzioni" });
  var y = function (v) { return top + (H - top - B) * (1 - v / max); };
  for (var v = 0; v <= max; v += passo) {
    svg.append(s("line", { x1: L, x2: W, y1: y(v), y2: y(v), stroke: v ? "#EEEAF7" : "#C9C3DD", "stroke-width": 1 }));
    var tx = s("text", { x: L - 6, y: y(v) + 4, "text-anchor": "end", "font-size": 11, fill: "#5d5a78" }); tx.textContent = v; svg.append(tx);
  }
  var slot = (W - L) / Math.max(dati.length, 8), bw = Math.min(28, slot * 0.6);
  dati.forEach(function (d, i) {
    var cx = L + slot * i + slot / 2, x = cx - bw / 2;
    var yOk = y(d.superate), yTot = y(d.totale), base = y(0);
    var g = s("g", {});
    if (d.superate) g.append(s("path", { d: barra(x, yOk, bw, base - yOk, d.fallite ? 0 : 4), fill: "#0aac23" }));
    if (d.fallite) g.append(s("path", { d: barra(x, yTot, bw, Math.max(yOk - yTot - 2, 2), 4), fill: "#dc3c3d" }));
    var hit = s("rect", { x: cx - slot / 2, y: top, width: slot, height: H - top - B, fill: "transparent", tabindex: 0, "aria-label": quando(d.data) + ": " + d.superate + " superate, " + d.fallite + " fallite" });
    function mostra() { tip.style.display = "block"; tip.innerHTML = ""; tip.append(el("b", null, quando(d.data) + (d.completo === false ? " · parziale" : "")), el("br"), "✅ " + d.superate + " superate", el("br"), "❌ " + d.fallite + " fallite" + (d.commit ? " · " + d.commit : "")); var r = box.getBoundingClientRect(), k = r.width / W; tip.style.left = Math.min(Math.max(cx * k, 70), r.width - 70) + "px"; tip.style.top = (yTot * k - 6) + "px"; }
    hit.addEventListener("mouseenter", mostra); hit.addEventListener("focus", mostra);
    hit.addEventListener("mouseleave", function () { tip.style.display = "none"; }); hit.addEventListener("blur", function () { tip.style.display = "none"; });
    if (i === dati.length - 1 || i === 0) { var lb = s("text", { x: cx, y: H - 8, "text-anchor": "middle", "font-size": 11, fill: "#5d5a78" }); lb.textContent = i === dati.length - 1 ? "ultima" : quando(d.data).split(",")[0]; svg.append(lb); }
    g.append(hit); svg.append(g);
  });
  function barra(x, y0, w, h, r) { r = Math.min(r, h, w / 2); return "M" + x + "," + (y0 + h) + "V" + (y0 + r) + "Q" + x + "," + y0 + " " + (x + r) + "," + y0 + "H" + (x + w - r) + "Q" + (x + w) + "," + y0 + " " + (x + w) + "," + (y0 + r) + "V" + (y0 + h) + "Z"; }
  box.insertBefore(svg, tip);
  var ts = document.getElementById("tstoria");
  ts.append(el("tr", null, ["Quando", "Versione", "Superate", "Fallite", "Totale"].map(function (h) { return el("th", null, h); })));
  S.slice().reverse().forEach(function (d) { ts.append(el("tr", null, [quando(d.data), d.commit || "-", d.superate, d.fallite, d.totale].map(function (v) { return el("td", null, v); }))); });
})();
// tabella delle prove con filtri
var filtro = "", cerca = document.getElementById("cerca"), righe = document.getElementById("righe"), cont = document.getElementById("conteggio");
function disegna() {
  var t = cerca.value.trim().toLowerCase();
  var vis = R.prove.filter(function (p) {
    if (filtro && p.esito !== filtro) return false;
    var sb = document.getElementById("sbatt").value;
    if (sb && (p.batterie || []).indexOf(sb) < 0) return false;
    return !t || (p.id + " " + p.descrizione + " " + (p.requisiti || []).join(" ")).toLowerCase().indexOf(t) >= 0;
  });
  vis.sort(function (a, b) { return (a.esito === "superata") - (b.esito === "superata"); });
  righe.innerHTML = "";
  vis.forEach(function (p) {
    var ok = p.esito === "superata";
    var desc = el("td", null, p.descrizione);
    if (!ok && p.dettaglio) desc.append(el("span", { class: "det" }, "→ " + p.dettaglio));
    var tr = !ok && TRI[p.id + "|" + p.descrizione]; if (tr) desc.append(el("a", { class: "tcat", href: "#triage" }, "🔎 " + tr.icona + " " + tr.nome));
    var g = gherkin(p, false); if (g) desc.append(g);
    var tagId = [p.id]; if (p.fumo) tagId.push(el("br"), el("span", { class: "small muted", title: "prova fumo: gira sempre" }, "💨 fumo")); if (p.tipo === "bdd") tagId.push(el("br"), el("span", { class: "small muted", title: "prova BDD scritta in Gherkin (Cucumber)" }, "🥒 BDD"));
    righe.append(el("tr", null, [el("td", null, el("span", { class: "esito " + (ok ? "ok" : "ko") }, ok ? "✅ OK" : "❌ No")), el("td", { class: "id" }, tagId), desc, el("td", { class: "req" }, (p.requisiti || []).join(", ")), el("td", { class: "ms" }, sec(p.ms || 0))]));
  });
  cont.textContent = vis.length + (vis.length === 1 ? " prova" : " prove");
}
document.querySelectorAll(".chip").forEach(function (b) { b.addEventListener("click", function () { filtro = b.dataset.f; document.querySelectorAll(".chip").forEach(function (c) { c.setAttribute("aria-pressed", c === b ? "true" : "false"); }); disegna(); }); });
cerca.addEventListener("input", disegna);
if (R.fallite) document.querySelector('.chip[data-f="fallita"]').click(); else disegna();
</script></body></html>`;
fs.writeFileSync(path.join(outDir, "index.html"), html);
console.log("Dashboard creata in " + outDir + " · " + ris.superate + "/" + ris.totale + " superate");
process.exitCode = 0;
