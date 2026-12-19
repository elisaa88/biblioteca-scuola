// Aiuti sui dati della scuola di prova, usati dai passi di più batterie (nessun passo qui dentro).
"use strict";
const T = require("../run-tests.js");

const maiuscola = s => s.charAt(0).toUpperCase() + s.slice(1);
const nomeClasse = c => c.ordine === "infanzia" ? c.sezione : (c.anno || "") + c.sezione;     // "4A"
const nomeBambino = (d, b) => { const c = d.classi.find(x => x.id === b.classe); return maiuscola(c.animale) + " " + b.numero + " · " + nomeClasse(c); }; // "Volpe 1 · 4A"

// tutte le tabelle che servono, lette dal database finto (senza i filtri di sicurezza)
async function dati(w) {
  const d = {};
  for (const t of ["libri", "copie", "prestiti", "bambini", "classi", "mie_classi", "profili"]) d[t] = await w.tabella(t);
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
// prestiti di un libro (tutte le sue copie), con il nome di chi ce l'ha: "Volpe 1 · 4A" oppure "👩‍🏫 Ilaria Insegnante"
function prestiti(d, titolo, soloAperti) {
  const copie = d.copie.filter(c => c.libro === libro(d, titolo).id).map(c => c.id);
  return d.prestiti.filter(p => copie.includes(p.copia) && (!soloAperti || !p.restituito_il))
    .map(p => ({ p, chi: p.bambino ? nomeBambino(d, d.bambini.find(b => b.id === p.bambino)) : "👩‍🏫 " + p.adulto_nome }));
}
const lista = a => a.length ? a.join(", ") : "nessuno";

// "[oggi + 21 giorni]" dentro un testo atteso → la data come la scrive l'app ("9 gennaio")
async function conDate(p, testo) {
  let out = testo;
  for (const m of testo.matchAll(/\[oggi \+ (\d+) giorni\]/g)) out = out.replace(m[0], await T.dataIt(p, T.giorno(Number(m[1]))));
  return out;
}

// prestito aggiunto ai dati PRIMA che l'app si apra (prima copia libera del libro)
function prestitoNeiSemi(s, titolo, chi) {
  const l = s.libri.find(x => x.titolo === titolo);
  if (!l) throw new Error("Libro non trovato: " + titolo);
  const occupate = s.prestiti.filter(p => !p.restituito_il).map(p => p.copia);
  const copia = s.copie.find(c => c.libro === l.id && c.stato === "ok" && !occupate.includes(c.id));
  if (!copia) throw new Error("Nessuna copia libera di «" + titolo + "»");
  const base = { id: 900 + s.prestiti.length, copia: copia.id, prestato_il: "2026-12-15T09:00:00Z", scadenza: T.giorno(14), restituito_il: null };
  if (chi.adulto) {
    const a = s.profili.find(x => x.nome === chi.adulto);
    if (!a) throw new Error("Adulto non trovato: " + chi.adulto);
    s.prestiti.push(Object.assign(base, { bambino: null, per_adulto: true, adulto: a.id, adulto_nome: a.nome, insegnante: a.id }));
  } else {
    const b = s.bambini.find(x => nomeBambino(s, x) === chi.bambino);
    if (!b) throw new Error("Bambino non trovato: " + chi.bambino);
    s.prestiti.push(Object.assign(base, { bambino: b.id, insegnante: "u-ins" }));
  }
}

module.exports = { maiuscola, nomeClasse, nomeBambino, dati, libro, bambino, prestiti, lista, conDate, prestitoNeiSemi };
