# Biblioteca di scuola – regole del progetto

## Con l'utente
- Parla SEMPRE in italiano, in modo semplice: l'utente è principiante e non programma.
- Guidala un passo alla volta; quando serve un'azione sua (GitHub, Supabase…), spiega dove toccare e chiedi uno screenshot se si blocca.
- Le prove (tester) si aggiungono e si eseguono SOLO quando lo chiede lei: consumano token.
  Dopo una modifica fai solo il controllo veloce della sintassi dello script.

## Il progetto
- App per la biblioteca di un istituto (infanzia, primaria, secondaria di primo grado; fino a ~2000 bambini, ~1000+ libri).
- Sito su GitHub Pages (cartella `sito/`), database e accesso su **Supabase** (PostgreSQL, regione UE).
  Niente versione su Claude: lo scanner usa la fotocamera, bloccata nell'app Claude.
- Catalogazione: scansione del codice a barre ISBN col telefono (dati da Google Libri / Open Library);
  per i libri senza codice, foto della copertina (lettura del testo nel browser, poi ricerca) o scrittura a mano.
  Più insegnanti insieme sullo stesso database; stesso ISBN = copia in più.
- Accesso: Google oppure email e password (conferma via email) + codice della scuola.
- Ruoli: amministratore (gestisce utenti e ruoli), bibliotecario (cataloga), insegnante (prestiti delle sue classi),
  bambini senza account (solo catalogo). Permessi applicati dal database (Row Level Security).
- Privacy dei minori: nessun dato personale dei bambini nell'app. Ogni classe ha un animale; il bambino è
  "animale + numero" (es. Volpe 13 · Primaria · 4ª · Sezione A), tessera con QR. La tessera nasce al primo prestito.
  Il nome vero resta solo sull'elenco cartaceo dell'insegnante. A settembre la classe avanza (animale e sezione restano).
- Stile: giovanile e moderno, prima il telefono (barra in basso, pulsante fotocamera al centro), caratteri
  Fredoka (titoli) e Nunito (testo) salvati nel sito, niente servizi Google Fonts. Vedi `design/anteprima-stile.html`.

## Agenti (solo su richiesta)
- Tester "Elisa": `.claude/agents/tester.md` (prove Playwright in `tester/run-tests.js`; batterie Riconsegna e Prestiti in Cucumber/Gherkin in `tester/features/`)
- Project manager "Giovanna": `.claude/agents/project-manager.md` (documenti in `docs/`)
- Architetto "Donato": `.claude/agents/architetto.md` (documenti in `docs/architettura/`)
