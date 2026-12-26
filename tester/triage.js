// Triage dei fallimenti: per ogni prova fallita dice se è più probabilmente
//   🐞 un bug vero dell'app · 🔧 una prova rotta/da aggiornare · 🎲 una prova instabile (flaky) · 🌩️ un problema di ambiente
// con il perché e cosa fare. Le prove restano deterministiche: il triage gira DOPO, legge i risultati e NON cambia mai l'esito
// (tester/risultati.json non viene toccato) né modifica codice. Propone, decide la persona.
//
// Strato 1 (sempre): regole fisse e spiegabili + UNA ripetizione delle prove fallite, solo per capire se sono instabili.
// Strato 2 (facoltativo): un parere di un modello AI gratuito (GitHub Models, con il GITHUB_TOKEN del workflow).
//   Si accende con TRIAGE_AI=1 e un GITHUB_TOKEN; se manca, è lento (30 s) o sbaglia, restano le regole e il report lo dice.
//
// Uso:  node tester/triage.js                          (file cambiati = modifiche non ancora salvate rispetto a HEAD)
//       node tester/triage.js --prima <sha> --dopo <sha>   (in CI: file cambiati tra le due versioni)
//       --senza-ripetere   non ripete le prove fallite (più veloce)
// Variabili: TRIAGE_AI=1 · GITHUB_TOKEN · TRIAGE_MODELLO (predefinito openai/gpt-4.1-mini)
//            TRIAGE_AI_URL (predefinito https://models.github.ai/inference/chat/completions) · TRIAGE_AI_MAX (scenari al modello, predefinito 3)
// Scrive tester/triage.json e, su GitHub Actions, un riassunto nel Job Summary.
"use strict";
const fs = require("fs");
const path = require("path");
const { execFileSync, spawnSync } = require("child_process");

const RADICE = path.join(__dirname, "..");
const RISULTATI = path.join(__dirname, "risultati.json");
const USCITA = path.join(__dirname, "triage.json");
const REPORT_BDD = path.join(__dirname, "cucumber.json");
const MAX_RIPETIZIONI = 20;           // oltre, il problema è quasi sempre generale: non si ripete tutto

const CATEGORIE = {
  "bug": { icona: "🐞", nome: "Bug probabile dell'app" },
  "prova-rotta": { icona: "🔧", nome: "Prova rotta / da aggiornare" },
  "instabile": { icona: "🎲", nome: "Prova instabile (flaky)" },
  "ambiente": { icona: "🌩️", nome: "Ambiente / infrastruttura" }
};

/* ---------- 1. raccolta delle prove (evidenze) ---------- */
function argomento(nome) { const i = process.argv.indexOf(nome); return i > 0 ? process.argv[i + 1] || "" : ""; }
const git = (...a) => execFileSync("git", a, { cwd: RADICE, encoding: "utf8", maxBuffer: 50 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] });
const GENERATI = ["tester/risultati.json", "tester/risultato.txt", "tester/triage.json", "tester/cucumber.json", "impatto.json"];

// file cambiati: tra due versioni (CI) oppure modifiche non salvate (in locale)
function fileCambiati(prima, dopo) {
  try {
    if (prima && !/^0+$/.test(prima) && dopo) return { come: prima.slice(0, 7) + "…" + dopo.slice(0, 7), file: git("diff", "--name-only", prima, dopo).split("\n").filter(Boolean), diff: git("diff", "-U0", prima, dopo, "--", "sito", "tester") };
    const file = git("diff", "--name-only", "HEAD").split("\n").concat(git("ls-files", "--others", "--exclude-standard").split("\n")).filter(f => f && !GENERATI.includes(f));
    return { come: "modifiche locali rispetto all'ultimo commit", file, diff: git("diff", "-U0", "HEAD", "--", "sito", "tester", ":!tester/risultati.json", ":!tester/risultato.txt") };
  } catch (e) { return { come: "non disponibile (" + String(e.message).split("\n")[0] + ")", file: [], diff: "" }; }
}
function tipoFile(f) {
  if (/^sito\/prove\//.test(f)) return "altro";
  if (/^sito\//.test(f)) return "app";
  if (/^tester\/(features|steps)\//.test(f) || /^tester\/(run-tests|fake-vendor)\.js$/.test(f) || f === "cucumber.js") return "prove";
  if (/^(package(-lock)?\.json|\.github\/)/.test(f)) return "infra";
  return "altro";
}

// righe tolte (-) e aggiunte (+) del diff, con il file a cui appartengono
function righeDiff(diff) {
  const out = []; let file = "";
  for (const r of diff.split("\n")) {
    const m = /^\+\+\+ b\/(.+)$/.exec(r); if (m) { file = m[1]; continue; }
    if (/^(---|\+\+\+) /.test(r)) continue;
    if (/^[+-]/.test(r)) out.push({ file, segno: r[0], testo: r.slice(1) });
  }
  return out;
}

// testi che la prova si aspettava: tra virgolette nel passo Gherkin e nel messaggio d'errore
function testiAttesi(p) {
  const fonti = [(p.passo && p.passo.testo) || "", p.errore || p.dettaglio || ""];
  const out = new Set();
  for (const t of fonti) for (const m of t.matchAll(/"([^"\n]{3,200})"|«([^»\n]{3,200})»|'([^'\n]{3,200})'/g)) out.add((m[1] || m[2] || m[3]).trim());
  return [...out].filter(t => !/^(u-|https?:)/.test(t)).slice(0, 6);
}
// pezzi di un testo (le parti tra punteggiatura), per riconoscerlo anche se nell'app è costruito a pezzi
function pezzi(t) { return t.split(/[:.!?«»"'·,()…\[\]]/).map(x => x.trim()).filter(x => x.length >= 5); }
// solo la parte diversa tra due righe (con un po' di contesto), per spiegare il cambiamento in breve
function differenza(a, b) {
  a = a.trim(); b = b.trim(); let i = 0, j = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  const da = Math.max(0, i - 15), taglia = (t) => (da > 0 ? "…" : "") + t.slice(da, Math.min(t.length, t.length - j + 15)) + (j > 15 ? "…" : "");
  return [taglia(a).slice(0, 120), taglia(b).slice(0, 120)];
}
const senzaColori = t => String(t || "").replace(/\u001b\[[0-9;]*m/g, "");

let SORGENTI_APP = null, DATI_PROVA = null;
// i dati della scuola di prova (titoli, animali…) arrivano dal database finto, non dal codice dell'app: non contano
function datiProva() {
  if (DATI_PROVA != null) return DATI_PROVA;
  DATI_PROVA = "";
  for (const f of ["tester/run-tests.js", "tester/steps/dati.js"]) try { DATI_PROVA += fs.readFileSync(path.join(RADICE, f), "utf8"); } catch (e) {}
  return DATI_PROVA;
}
function sorgentiApp() {
  if (SORGENTI_APP != null) return SORGENTI_APP;
  SORGENTI_APP = "";
  for (const f of ["sito/app.js", "sito/index.html"]) try { SORGENTI_APP += fs.readFileSync(path.join(RADICE, f), "utf8") + "\n"; } catch (e) {}
  return SORGENTI_APP;
}
// quanti pezzi del testo atteso esistono oggi nel codice dell'app
function cercaNelSito(testo) {
  const src = sorgentiApp(), dati = datiProva();
  const ps = pezzi(testo).filter(x => src.includes(x) || !dati.includes(x)); if (!ps.length) return null; const trovati = ps.filter(x => src.includes(x));
  return { testo, pezzi: ps.length, trovati: trovati.length, mancanti: ps.filter(x => !src.includes(x)) };
}

/* ---------- 2. tipo di errore ---------- */
const AMBIENTE = [
  [/ECONNREFUSED|ECONNRESET|EADDRINUSE|ENOTFOUND|EAI_AGAIN|ETIMEDOUT|socket hang up/i, "errore di rete o porta (connessione rifiutata/interrotta)"],
  [/Executable doesn't exist|browserType\.launch|Failed to launch|playwright install|Host system is missing dependencies/i, "il browser (Chromium) non parte o non è installato"],
  [/Cannot find (module|package)|MODULE_NOT_FOUND|ERR_MODULE_NOT_FOUND/i, "manca una libreria (npm ci non fatto o non riuscito)"],
  [/ENOSPC|ENOMEM|JavaScript heap out of memory|Killed/i, "macchina senza spazio o memoria"],
  [/Browser has been closed|browser has disconnected|Target crashed|Page crashed/i, "il browser si è chiuso o è andato in crash durante la prova"]
];
function tipoErrore(p) {
  const e = String(p.errore || p.dettaglio || "");
  if (p.id === "AVVIO" || p.id === "BDD") { const a = AMBIENTE.find(([re]) => re.test(e)); return { tipo: "ambiente", nota: (a ? a[1] : "le prove non sono partite") }; }
  // B71 raccoglie errori della console dell'app: è un controllo sull'app, non sull'ambiente
  if (p.id !== "B71") { const a = AMBIENTE.find(([re]) => re.test(e)); if (a) return { tipo: "ambiente", nota: a[1] }; }
  if (p.stato === "undefined" || /Undefined\. Implement with the following snippet/i.test(e)) return { tipo: "passo-mancante", nota: "il passo Gherkin non ha una step definition" };
  if (p.stato === "ambiguous" || /Multiple step definitions match/i.test(e)) return { tipo: "passo-mancante", nota: "il passo Gherkin corrisponde a più step definition" };
  if (/^(TypeError|ReferenceError|SyntaxError|RangeError)\b|is not a function|is not defined|Cannot read propert/m.test(e)) {
    const doveProva = /tester[\\/]/.test(e + "\n" + (p.stack || "")) || (p.passo && /^tester\//.test(p.passo.dove));
    return { tipo: "codice-prova", nota: "errore di programmazione (" + e.split("\n")[0].slice(0, 120) + ")" + (doveProva ? " nel codice delle prove" : "") };
  }
  const attesa = /Timeout \d+ms exceeded|tempo scaduto|function timed out|timed out after/i.test(e);
  if (attesa) {
    const m = /waiting for (.+)/.exec(e);
    return { tipo: "attesa", nota: "la prova ha aspettato qualcosa che non è arrivato" + (m ? " (" + m[1].trim().slice(0, 140) + ")" : "") };
  }
  return { tipo: "asserzione", nota: "l'app ha risposto diversamente da come si aspettava la prova" };
}

/* ---------- 3. le regole ---------- */
function classifica(p, ctx) {
  const te = tipoErrore(p);
  const perche = [te.nota.charAt(0).toUpperCase() + te.nota.slice(1) + "."];
  const cambiApp = ctx.file.filter(f => tipoFile(f) === "app"), cambiProve = ctx.file.filter(f => tipoFile(f) === "prove");
  const fileProva = [];
  if (p.feature) fileProva.push("tester/features/" + p.feature);
  if (p.passo && p.passo.dove) fileProva.push(p.passo.dove.split(":")[0]);
  if (p.tipo !== "bdd") fileProva.push("tester/run-tests.js");
  const provaToccata = fileProva.filter(f => ctx.file.includes(f));
  const dove = p.passo && p.passo.dove ? " (" + p.passo.dove + ")" : p.tipo === "bdd" && p.feature ? " (tester/features/" + p.feature + ")" : " (tester/run-tests.js, prova " + p.id + ")";
  const r = (categoria, confidenza, regola, azione) => ({ categoria, confidenza, regola, perche, azione });

  if (ctx.file.length) perche.push("File cambiati: " + (cambiApp.length ? "app → " + cambiApp.join(", ") : "nessuno dell'app") + "; " + (cambiProve.length ? "prove → " + cambiProve.join(", ") : "nessuno delle prove") + ".");
  else perche.push("Nessun file cambiato da confrontare (" + ctx.come + ").");

  // R1 ambiente: rete, browser, librerie, macchina
  if (te.tipo === "ambiente") {
    if (p.ripetizione === "passata") perche.push("Ripetuta una volta: è passata, quindi il problema era passeggero.");
    return r("ambiente", "alta", "R1 errore di ambiente",
      p.id === "AVVIO" || p.id === "BDD" ? "Le prove non sono partite: guarda il registro della CI (passo \"Installa Playwright, Cucumber e Chromium\"), poi rilancia il workflow. Non è un problema dell'app."
        : "Rilancia il workflow (Actions → Re-run). Se si ripete, controlla installazione di Chromium/npm o la rete; l'app probabilmente non c'entra.");
  }
  // R2 instabile: alla ripetizione è passata
  if (p.ripetizione === "passata") {
    perche.push("Ripetuta una volta con lo stesso codice: è PASSATA. Stesso codice, esito diverso = prova instabile. L'esito ufficiale resta «fallita».");
    return r("instabile", "alta", "R2 passata alla ripetizione",
      "Cerca un'attesa fissa (waitForTimeout) o un controllo fatto prima che la pagina sia pronta" + dove + ": aspetta un segnale preciso (un testo, un elemento). Non ignorarla: le prove instabili nascondono i bug.");
  }
  if (p.ripetizione === "fallita") perche.push("Ripetuta una volta: è fallita di nuovo, quindi non è un caso.");
  // R3 passo Gherkin senza step definition (o con due)
  if (te.tipo === "passo-mancante")
    return r("prova-rotta", "alta", "R3 passo Gherkin senza step definition",
      "Controlla la frase del passo nel .feature: deve essere uguale a quella di una step definition in tester/steps/ (o scrivine una nuova).");
  // R4 errore di programmazione nel codice delle prove
  if (te.tipo === "codice-prova" && /nel codice delle prove/.test(te.nota))
    return r("prova-rotta", provaToccata.length || cambiProve.length ? "alta" : "media", "R4 errore di programmazione nella prova",
      "Correggi il codice della prova" + dove + ": l'errore è nello script della prova, non nell'app.");

  // testi attesi: esistono ancora nell'app? sono stati cambiati da questa modifica?
  const attesi = testiAttesi(p), diff = righeDiff(ctx.diff || "");
  const nelSito = attesi.map(cercaNelSito).filter(Boolean);
  const assenti = nelSito.filter(x => x.trovati < x.pezzi);
  for (const x of nelSito) perche.push("Testo atteso «" + x.testo.slice(0, 80) + "»: " + (x.trovati === x.pezzi ? "esiste nel codice dell'app (almeno in un punto)." : x.trovati ? "nell'app ci sono solo " + x.trovati + " pezzi su " + x.pezzi + " (manca «" + x.mancanti[0] + "»)." : "non c'è nel codice dell'app."));
  // la modifica all'app ha tolto proprio quel testo?
  const toltoDallApp = diff.filter(d => d.segno === "-" && tipoFile(d.file) === "app" && attesi.some(a => pezzi(a).some(x => d.testo.includes(x))));
  // la modifica alle prove ha scritto proprio quel testo?
  const scrittoNellaProva = diff.filter(d => d.segno === "+" && tipoFile(d.file) === "prove" && attesi.some(a => d.testo.includes(a) || pezzi(a).some(x => d.testo.includes(x))));
  if (toltoDallApp.length) {
    const messo = diff.find(d => d.segno === "+" && d.file === toltoDallApp[0].file);
    const [via, su] = differenza(toltoDallApp[0].testo, messo ? messo.testo : "");
    perche.push("La modifica a " + toltoDallApp[0].file + " ha cambiato proprio quel testo: prima «" + via + "»" + (messo ? ", ora «" + su + "»" : " (riga tolta)") + ".");
  }
  if (scrittoNellaProva.length) perche.push("La modifica alle prove ha scritto proprio quel testo atteso, in " + scrittoNellaProva[0].file + ": «" + scrittoNellaProva[0].testo.trim().slice(0, 100) + "».");

  // R5 la prova è stata cambiata per aspettarsi un testo che l'app non ha
  if (scrittoNellaProva.length && assenti.length && !toltoDallApp.length)
    return r("prova-rotta", "alta", "R5 prova modificata con un'attesa che l'app non ha",
      "Correggi l'attesa nella prova (" + scrittoNellaProva[0].file + "): il testo scritto non esiste nell'app. Se invece l'app DEVE mostrarlo, è un requisito nuovo da far sviluppare.");
  // R6 l'app ha cambiato proprio il testo che la prova controlla
  if (toltoDallApp.length)
    return r("bug", "media", "R6 l'app ha cambiato il testo controllato dalla prova",
      "Se il cambio di testo NON era voluto è un bug: ripristina il testo in " + toltoDallApp[0].file + ". Se era voluto (requisito cambiato), aggiorna l'attesa della prova" + dove + " e il requisito.");
  // R7 attesa scaduta su qualcosa che non esiste, con le prove modificate
  if (te.tipo === "attesa" && (provaToccata.length || cambiProve.length) && !cambiApp.length)
    return r("prova-rotta", assenti.length || provaToccata.length ? "alta" : "media", "R7 attesa scaduta dopo una modifica alle sole prove",
      "La modifica ha toccato solo le prove (" + (provaToccata[0] || cambiProve[0]) + "): controlla il selettore o il testo atteso" + dove + ".");
  // R8 asserzione diversa con l'app modificata
  if (te.tipo === "asserzione" && cambiApp.length && !cambiProve.length)
    return r("bug", "media", "R8 valore diverso dopo una modifica all'app",
      "Guarda cosa è cambiato in " + cambiApp.join(", ") + ": la prova si aspettava il comportamento di prima. Se è voluto, aggiorna la prova" + dove + ".");
  // R9 attesa scaduta con l'app modificata: qualcosa non compare più
  if (te.tipo === "attesa" && cambiApp.length && !cambiProve.length)
    return r("bug", "media", "R9 qualcosa non compare più dopo una modifica all'app",
      "Apri l'app sulla stessa pagina e verifica a mano se l'elemento atteso c'è. Se manca è un bug in " + cambiApp.join(", ") + "; se è stato cambiato apposta, aggiorna la prova" + dove + ".");
  // R10 asserzione con le prove modificate e l'app no
  if (te.tipo === "asserzione" && (provaToccata.length || cambiProve.length) && !cambiApp.length)
    return r("prova-rotta", "media", "R10 valore diverso dopo una modifica alle sole prove",
      "L'app non è cambiata ma la prova sì: ricontrolla il valore atteso" + dove + ".");
  // R11 errore di programmazione non nel codice delle prove (raro: di solito arriva dalla pagina)
  if (te.tipo === "codice-prova")
    return r("bug", "bassa", "R11 errore di programmazione",
      "Leggi lo stack: se le righe sono in sito/ è un bug dell'app, se sono in tester/ è la prova da correggere.");
  // R12 nessun indizio dai file: si decide dal tipo di errore, con poca sicurezza
  if (te.tipo === "asserzione")
    return r("bug", "bassa", "R12 valore diverso, senza modifiche che lo spieghino",
      "Riproduci a mano il caso descritto dalla prova. Se l'app sbaglia è un bug; se la prova dipende da date o dati che cambiano col tempo, è la prova da sistemare" + dove + ".");
  return r(assenti.length ? "prova-rotta" : "bug", "bassa", "R13 attesa scaduta, senza modifiche che la spieghino",
    assenti.length ? "Il testo/elemento atteso non c'è nel codice dell'app: probabilmente la prova è da aggiornare" + dove + "."
      : "Il testo atteso esiste nell'app ma non è comparso: riproduci a mano il caso; se l'app non lo mostra è un bug.");
}

/* ---------- 4. ripetizione una volta (solo per riconoscere le instabili) ---------- */
function ripeti(fallite) {
  const out = new Map(); // chiave id|descrizione → "passata" | "fallita"
  out.registro = [];
  const daRipetere = fallite.filter(p => p.id !== "AVVIO" && p.id !== "BDD").slice(0, MAX_RIPETIZIONI);
  const classiche = new Set(), bdd = new Set();
  for (const p of daRipetere) {
    if (p.tipo === "bdd") { bdd.add(p.id); continue; }
    classiche.add(p.id);
    // B71 controlla gli errori di console delle altre prove: si ripete insieme a quelle citate
    if (p.id === "B71") for (const m of String(p.dettaglio || "").matchAll(/\b(B\d+):/g)) classiche.add(m[1]);
  }
  const env = Object.assign({}, process.env, { PROVE: "" });
  if (classiche.size) {
    const r = spawnSync(process.execPath, [path.join(__dirname, "run-tests.js"), [...classiche].join(",")], { cwd: RADICE, env, encoding: "utf8", timeout: 15 * 60000, maxBuffer: 20 * 1024 * 1024 });
    const testo = senzaColori((r.stdout || "") + (r.stderr || ""));
    out.registro.push("$ node tester/run-tests.js " + [...classiche].join(","), ...testo.split("\n").filter(x => /^(OK  |FAIL|Prove:|\s+→)/.test(x)).slice(0, 40));
    const finita = /\nProve: \d+/.test(testo);
    for (const p of daRipetere.filter(x => x.tipo !== "bdd")) {
      const m = new RegExp("^(OK  |FAIL) " + p.id + " ", "m").exec(testo);
      out.set(p.id + "|" + p.descrizione, m ? (m[1] === "OK  " ? "passata" : "fallita") : finita ? "non ripetuta" : "fallita");
    }
  }
  if (bdd.size) {
    // la ripetizione riscrive cucumber.json: si salva quello del primo giro e lo si rimette a posto dopo
    const copia = fs.existsSync(REPORT_BDD) ? fs.readFileSync(REPORT_BDD) : null;
    try {
      const r = spawnSync(process.execPath, [path.join(__dirname, "esegui-bdd.js"), [...bdd].join(",")], { cwd: RADICE, env, encoding: "utf8", timeout: 15 * 60000, maxBuffer: 20 * 1024 * 1024 });
      out.registro.push("$ node tester/esegui-bdd.js " + [...bdd].join(","), ...senzaColori((r.stdout || "") + (r.stderr || "")).split("\n").filter(x => /^(FAIL|Prove BDD:|\s+→)/.test(x)).slice(0, 40));
      let report = [];
      try { report = JSON.parse(fs.readFileSync(REPORT_BDD, "utf8")); } catch (e) {}
      const esiti = new Map();
      for (const f of report) for (const sc of f.elements || []) {
        const id = ((sc.tags || []).map(t => t.name).find(t => /^@B\d+$/.test(t)) || "@?").slice(1);
        const ko = (sc.steps || []).some(s => s.result && s.result.status !== "passed");
        esiti.set(id + "|" + sc.name, ko ? "fallita" : "passata");
      }
      for (const p of daRipetere.filter(x => x.tipo === "bdd")) out.set(p.id + "|" + p.descrizione, esiti.get(p.id + "|" + p.descrizione) || "fallita");
    } finally {
      if (copia) fs.writeFileSync(REPORT_BDD, copia); else if (fs.existsSync(REPORT_BDD)) fs.unlinkSync(REPORT_BDD);
    }
  }
  return out;
}

/* ---------- 5. strato AI (facoltativo, gratuito: GitHub Models) ---------- */
// toglie tutto ciò che potrebbe essere un dato personale o un segreto: al modello vanno solo testi di prove ed errori
function pulisci(t, max) {
  return String(t || "")
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "<email>")
    .replace(/https?:\/\/[^\s'"`)»]+/g, "<url>")
    .replace(/\beyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]+/g, "<token>")
    .replace(/\b[A-Za-z0-9_\-]{32,}\b/g, "<codice>")
    .replace(/\/(home|Users|root|tmp|runner)\/[^\s:)]+\//g, "")
    .slice(0, max);
}
function riassuntoPerAI(p, t) {
  return {
    id: p.id, tipo: p.tipo === "bdd" ? "scenario Cucumber" : "prova Playwright",
    scenario: pulisci(p.descrizione, 200),
    passo: p.passo ? pulisci(p.passo.parola + " " + p.passo.testo + (p.passo.dove ? " [" + p.passo.dove + "]" : ""), 250) : "",
    errore: pulisci(p.errore || p.dettaglio, 600),
    stack: pulisci(p.stack || "", 300),
    file_cambiati: t.fileCambiati.slice(0, 15),
    ripetizione: p.ripetizione,
    parere_regole: { categoria: t.regola.categoria, regola: t.regola.regola, perche: pulisci(t.regola.perche.join(" "), 600) }
  };
}
const ISTRUZIONI = "Sei un esperto di test automation. Ricevi prove automatiche fallite (Playwright e Cucumber) di una web app per la biblioteca di una scuola. " +
  "Per ognuna scegli UNA categoria: \"bug\" (bug vero dell'app), \"prova-rotta\" (la prova è sbagliata o da aggiornare), \"instabile\" (flaky: fallisce a caso) " +
  "o \"ambiente\" (rete, browser, installazione). Usa le evidenze: tipo di errore, file cambiati (sito/ = app, tester/ = prove), esito della ripetizione. " +
  "\"instabile\" solo se la ripetizione è \"passata\". Rispondi SOLO con JSON: {\"risultati\":[{\"id\":\"…\",\"categoria\":\"…\",\"perche\":\"…\",\"azione\":\"…\",\"confidenza\":\"alta|media|bassa\"}]}. " +
  "perche e azione in italiano semplice, al massimo 2 frasi ciascuno.";

// chiamata al modello: separata e con fetch e indirizzo sostituibili, così si prova con un server finto
async function chiediAlModello(riassunti, o = {}) {
  const url = o.url || process.env.TRIAGE_AI_URL || "https://models.github.ai/inference/chat/completions";
  const token = o.token !== undefined ? o.token : process.env.GITHUB_TOKEN;
  const modello = o.modello || process.env.TRIAGE_MODELLO || "openai/gpt-4.1-mini";
  if (!token) throw new Error("manca GITHUB_TOKEN");
  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), o.timeoutMs || 30000);
  try {
    const res = await (o.fetch || fetch)(url, {
      method: "POST", signal: ctrl.signal,
      headers: { "Authorization": "Bearer " + token, "Content-Type": "application/json", "Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
      body: JSON.stringify({ model: modello, temperature: 0, max_tokens: 900, response_format: { type: "json_object" },
        messages: [{ role: "system", content: ISTRUZIONI }, { role: "user", content: JSON.stringify({ fallimenti: riassunti }) }] })
    });
    if (!res.ok) throw new Error("risposta " + res.status + " " + String(await res.text().catch(() => "")).slice(0, 160));
    const grezzo = await res.text();
    let j; try { j = JSON.parse(grezzo); } catch (e) {
      throw new Error("risposta " + res.status + " non in JSON (" + (res.headers && res.headers.get ? res.headers.get("content-type") : "?") + "): " + grezzo.slice(0, 120).replace(/\s+/g, " "));
    }
    const testo = j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content || "";
    const m = /\{[\s\S]*\}/.exec(testo); if (!m) throw new Error("risposta senza JSON");
    const lista = (JSON.parse(m[0]).risultati || []).filter(x => x && CATEGORIE[x.categoria] && x.id);
    return { modello, risultati: lista.map(x => ({ id: String(x.id), categoria: x.categoria, perche: String(x.perche || "").slice(0, 400), azione: String(x.azione || "").slice(0, 400), confidenza: /^(alta|media|bassa)$/.test(x.confidenza) ? x.confidenza : "bassa" })) };
  } catch (e) {
    throw new Error(e.name === "AbortError" ? "nessuna risposta entro " + Math.round((o.timeoutMs || 30000) / 1000) + " s" : e.message);
  } finally { clearTimeout(timer); }
}

/* ---------- 6. giro completo ---------- */
async function triage(o = {}) {
  const t0 = Date.now();
  let ris;
  try { ris = JSON.parse(fs.readFileSync(o.risultati || RISULTATI, "utf8")); }
  catch (e) { ris = { data: new Date().toISOString(), totale: 1, superate: 0, fallite: 1, prove: [{ id: "AVVIO", descrizione: "Le prove non hanno prodotto risultati", requisiti: [], esito: "fallita", dettaglio: "tester/risultati.json mancante o illeggibile: " + e.message }] }; }
  const fallite = ris.prove.filter(p => p.esito !== "superata");
  for (const p of fallite) { p.errore = senzaColori(p.errore); p.dettaglio = senzaColori(p.dettaglio); }
  const ctx = fileCambiati(o.prima, o.dopo);
  const report = { data: new Date().toISOString(), risultatiDel: ris.data, fallite: fallite.length, fileCambiati: { come: ctx.come, file: ctx.file },
    ripetizione: "", ai: { usata: false, nota: "" }, conteggio: {}, voci: [],
    principio: "Il triage è un consiglio: l'esito ufficiale delle prove non cambia (resta quello di tester/risultati.json)." };

  // ripetizione una volta
  let rip = new Map();
  if (!fallite.length) report.ripetizione = "nessuna prova da ripetere";
  else if (o.senzaRipetere) report.ripetizione = "saltata (--senza-ripetere)";
  else {
    const t = Date.now(); rip = ripeti(fallite);
    report.registroRipetizione = rip.registro;
    report.ripetizione = !rip.size ? "nessuna prova ripetibile (le prove non sono partite: si ripete il giro intero rilanciando il workflow)" : "ripetute una volta " + rip.size + " prove fallite in " + Math.round((Date.now() - t) / 1000) + " s" + (fallite.length > MAX_RIPETIZIONI ? " (solo le prime " + MAX_RIPETIZIONI + ")" : "");
  }
  for (const p of fallite) {
    p.ripetizione = rip.get(p.id + "|" + p.descrizione) || (p.id === "AVVIO" || p.id === "BDD" ? "non ripetibile" : "non ripetuta");
    const regola = classifica(p, ctx);
    report.voci.push({ id: p.id, descrizione: p.descrizione, tipo: p.tipo === "bdd" ? "bdd" : "classica", feature: p.feature || "", tag: p.tag || [],
      requisiti: p.requisiti || [], passo: p.passo || null, errore: String(p.errore || p.dettaglio || "").split("\n").slice(0, 4).join("\n").slice(0, 600),
      stack: p.stack || "", esitoUfficiale: "fallita", ripetizione: p.ripetizione, regola, ai: null, finale: null, fileCambiati: ctx.file });
  }

  // strato AI: solo se acceso, con token, per al massimo N voci (prima le più incerte)
  const accesa = o.ai !== undefined ? o.ai : process.env.TRIAGE_AI === "1";
  const voci = report.voci;
  if (!voci.length) report.ai.nota = "nessun fallimento da analizzare";
  else if (!accesa) report.ai.nota = "strato AI spento (TRIAGE_AI non è 1): solo regole";
  else if (!(o.token || process.env.GITHUB_TOKEN)) report.ai.nota = "manca GITHUB_TOKEN: solo regole";
  else {
    const max = Number(process.env.TRIAGE_AI_MAX || 3);
    const ordine = { bassa: 0, media: 1, alta: 2 };
    const scelte = voci.slice().sort((a, b) => ordine[a.regola.confidenza] - ordine[b.regola.confidenza]).slice(0, max);
    // chiave unica per ogni voce (gli Scenario Outline hanno più righe con lo stesso numero di prova)
    const chiavi = scelte.map((v, i) => voci.filter(x => x.id === v.id).length > 1 ? v.id + "#" + (i + 1) : v.id);
    try {
      const r = await chiediAlModello(scelte.map((v, i) => Object.assign(riassuntoPerAI(v, { fileCambiati: ctx.file, regola: v.regola }), { id: chiavi[i] })), o);
      report.ai = { usata: true, modello: r.modello, nota: "parere chiesto per " + scelte.length + " di " + voci.length + " fallimenti" };
      scelte.forEach((v, i) => { const a = r.risultati.find(x => x.id === chiavi[i]); if (a) v.ai = Object.assign({ modello: r.modello }, a); });
    } catch (e) { report.ai.nota = "strato AI non disponibile (" + e.message + "): solo regole"; }
  }
  // decisione finale: la regola se è sicura, altrimenti il parere dell'AI (se c'è). L'AI non dice mai "instabile" senza la prova della ripetizione.
  for (const v of voci) {
    let daAI = v.ai && v.regola.confidenza !== "alta";
    if (daAI && v.ai.categoria === "instabile" && v.ripetizione !== "passata") { daAI = false; v.ai.scartata = "«instabile» senza una ripetizione passata: tenuta la regola"; }
    const base = daAI ? v.ai : v.regola;
    v.finale = { categoria: base.categoria, icona: CATEGORIE[base.categoria].icona, nome: CATEGORIE[base.categoria].nome, confidenza: base.confidenza,
      perche: daAI ? v.ai.perche : v.regola.perche.join(" "), azione: base.azione, decisoDa: daAI ? "AI (" + v.ai.modello + ")" : "regola " + v.regola.regola.split(" ")[0] };
    report.conteggio[base.categoria] = (report.conteggio[base.categoria] || 0) + 1;
  }
  report.ms = Date.now() - t0;
  return report;
}

function riassuntoMarkdown(r) {
  if (!r.voci.length) return "## 🔎 Triage dei fallimenti\n\nNessun fallimento da analizzare.\n";
  const righe = r.voci.map(v => "| " + v.finale.icona + " " + v.finale.nome + " | " + v.id + " " + v.descrizione.replace(/\|/g, "/").slice(0, 90) + " | " + v.finale.azione.replace(/\|/g, "/").slice(0, 220) + " | " + v.finale.decisoDa + " · " + v.finale.confidenza + " |");
  return "## 🔎 Triage dei fallimenti\n\n" + Object.keys(r.conteggio).map(k => CATEGORIE[k].icona + " " + CATEGORIE[k].nome + ": **" + r.conteggio[k] + "**").join(" · ") + "\n\n" +
    "| Categoria | Prova | Cosa fare | Deciso da |\n|---|---|---|---|\n" + righe.join("\n") + "\n\n" +
    "_Ripetizione: " + r.ripetizione + ". AI: " + (r.ai.usata ? r.ai.modello + " (" + r.ai.nota + ")" : r.ai.nota) + ". " + r.principio + "_\n";
}

module.exports = { triage, classifica, tipoErrore, chiediAlModello, pulisci, riassuntoPerAI, riassuntoMarkdown, CATEGORIE };

if (require.main === module) (async () => {
  const r = await triage({ prima: argomento("--prima"), dopo: argomento("--dopo"), senzaRipetere: process.argv.includes("--senza-ripetere") });
  fs.writeFileSync(USCITA, JSON.stringify(r, null, 2));
  console.log("🔎 Triage dei fallimenti: " + (r.voci.length ? r.voci.length + " da analizzare" : "nessun fallimento da analizzare"));
  for (const v of r.voci) {
    console.log("\n" + v.finale.icona + " " + v.id + " " + v.descrizione + "\n   → " + v.finale.nome + " (confidenza " + v.finale.confidenza + ", deciso da " + v.finale.decisoDa + ")");
    console.log("   ripetizione: " + v.ripetizione);
    console.log("   perché: " + v.finale.perche);
    console.log("   cosa fare: " + v.finale.azione);
    if (v.ai && !v.finale.decisoDa.startsWith("AI")) console.log("   parere AI: " + v.ai.categoria + " – " + v.ai.perche + (v.ai.scartata ? " [" + v.ai.scartata + "]" : ""));
  }
  console.log("\nRipetizione: " + r.ripetizione + "\nAI: " + (r.ai.usata ? r.ai.modello + " – " + r.ai.nota : r.ai.nota) + "\nScritto in tester/triage.json. " + r.principio);
  if (process.env.GITHUB_STEP_SUMMARY) try { fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, riassuntoMarkdown(r)); } catch (e) {}
})().catch(e => { console.error("Triage non riuscito (le prove e il loro esito non cambiano):", e); process.exitCode = 0; });
