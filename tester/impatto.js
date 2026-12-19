// Analisi d'impatto: dalle righe cambiate tra due versioni capisce quali batterie di prove far girare.
// Uso: node tester/impatto.js <commit-prima> <commit-dopo>
// Stampa una sola riga JSON: {"tutte":bool,"batterie":[...],"prove":[...],"motivi":[...]}
// Regole (in tester/batterie.json):
//   - "codice": per ogni sezione di sito/app.js (riga "/* ---------- nome ---------- */" o "// --- nome ---") le batterie toccate
//   - "file": per gli altri file, un prefisso di percorso e le batterie toccate ("*" = tutte)
//   - "fumo": prove che girano sempre
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const RADICE = path.join(__dirname, "..");
const conf = JSON.parse(fs.readFileSync(path.join(__dirname, "batterie.json"), "utf8"));
const [prima, dopo] = process.argv.slice(2);
const git = (...a) => execFileSync("git", a, { cwd: RADICE, encoding: "utf8", maxBuffer: 50 * 1024 * 1024 });

function fine(tutte, batterie, motivi) {
  const tutteLe = Object.keys(conf.batterie);
  const scelte = tutte ? tutteLe : tutteLe.filter(b => batterie.has(b));
  const prove = Object.keys(conf.prove).filter(id => tutte || conf.fumo.includes(id) || (conf.prove[id] || []).some(b => batterie.has(b)));
  console.log(JSON.stringify({ tutte, batterie: scelte, prove, motivi }));
  process.exit(0);
}

const motivi = [];
const batt = new Set();
if (!prima || /^0+$/.test(prima) || !dopo) fine(true, batt, ["nessuna versione precedente: giro completo"]);
let cambiati;
try { cambiati = git("diff", "--name-only", prima, dopo).split("\n").filter(Boolean); }
catch (e) { fine(true, batt, ["versione precedente non trovata: giro completo"]); }

function aggiungi(lista, perche) {
  if (lista === "*" || (Array.isArray(lista) && lista.includes("*"))) fine(true, batt, motivi.concat([perche + " → tutte le batterie"]));
  (lista || []).forEach(b => batt.add(b));
  motivi.push(perche + " → " + ((lista || []).join(", ") || "nessuna batteria"));
}

// sezioni di app.js nella versione nuova: [riga di inizio, nome]
function sezioni(testo) {
  const out = [];
  testo.split("\n").forEach((r, i) => {
    const m = /\/\*\s*-{3,}\s*(.+?)\s*-{3,}\s*\*\/|^\s*\/\/\s*-{3}\s*(.+?)\s*-{3}\s*$/.exec(r);
    if (m) out.push([i + 1, (m[1] || m[2]).trim()]);
  });
  return out;
}
function sezioneDi(sez, riga) { let nome = "inizio"; for (const [r, n] of sez) { if (r <= riga) nome = n; else break; } return nome; }

for (const f of cambiati) {
  if (f === "sito/app.js") {
    let nuovo = "";
    try { nuovo = git("show", dopo + ":sito/app.js"); } catch (e) { aggiungi("*", "sito/app.js cancellato"); }
    const sez = sezioni(nuovo);
    const toccate = new Set();
    git("diff", "-U0", prima, dopo, "--", "sito/app.js").split("\n").forEach(r => {
      const m = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/.exec(r);
      if (!m) return;
      const da = +m[1], n = m[2] === undefined ? 1 : +m[2];
      if (n === 0) toccate.add(sezioneDi(sez, Math.max(da, 1)));
      for (let k = da; k < da + n; k++) toccate.add(sezioneDi(sez, k));
    });
    for (const s of toccate) {
      const chiave = Object.keys(conf.codice).find(k => s.toLowerCase().startsWith(k.toLowerCase()));
      aggiungi(chiave ? conf.codice[chiave] : "*", "app.js, sezione «" + s + "»" + (chiave ? "" : " (sezione nuova, non ancora collegata)"));
    }
    continue;
  }
  const regola = conf.file.find(r => f === r.percorso || f.startsWith(r.percorso));
  if (regola) aggiungi(regola.batterie, f);
  else motivi.push(f + " → nessuna prova necessaria");
}
fine(false, batt, motivi);
