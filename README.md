# 📚 Biblioteca di scuola

App per la biblioteca di un istituto comprensivo (infanzia, primaria, secondaria di primo grado): catalogo con
scanner del codice a barre, prestiti e riconsegne con tessere anonime (ogni classe ha un animale: "Volpe 13"),
ruoli per amministratori, bibliotecari e insegnanti. Pensata prima per il telefono. Nessun dato personale dei bambini.

- **App**: https://elisaa88.github.io/biblioteca-scuola/
- **Dashboard delle prove automatiche**: https://elisaa88.github.io/biblioteca-scuola/prove/

Come è fatta: sito statico (HTML + JavaScript, senza build) su **GitHub Pages**; database, accesso e foto su
**Supabase** (PostgreSQL, UE), con tutte le regole di sicurezza nel database. Prove con **Playwright** e
**Cucumber/Gherkin** (JavaScript) e una copia in **Java** (Maven); CI/CD con **GitHub Actions**.

## Struttura delle cartelle

```
sito/                 l'app: index.html, app.js (tutta la logica), vendor.js (librerie), fonts/, manifest
supabase/
  schema.sql          tabelle, regole di sicurezza (RLS) e funzioni del database
  functions/          funzione edge copia-copertina
tester/               prove automatiche JavaScript (Playwright + Cucumber), triage, dashboard
  features/           scenari Gherkin (Prestiti, Riconsegna)
  steps/              step definition
tester-java/          la batteria Riconsegna in Java (Maven, Cucumber-JVM, JUnit 5, Playwright Java)
.github/workflows/    sito.yml: prove, dashboard e pubblicazione
design/               anteprima dello stile
docs/                 documenti (vedi sotto)
cucumber.js           configurazione di Cucumber
package.json          dipendenze e comandi npm delle prove
```

## Far girare le prove sul proprio computer

Le prove usano il sito vero (`sito/`) con un **Supabase finto** in memoria (`tester/fake-vendor.js`):
non toccano mai i dati veri e non serve nessuna chiave.

### JavaScript (Node.js 22 o più recente)

Una volta sola, nella cartella del repository:
```
npm ci
npx playwright install chromium
```

| Cosa | Comando |
|---|---|
| Tutto (classiche + BDD) | `npm test` |
| Solo le prove classiche | `npm run test:e2e` (alcune: `node tester/run-tests.js B01,B16`) |
| Solo gli scenari BDD | `npm run test:bdd` (alcuni: `node tester/esegui-bdd.js B47,B105`) |
| Con il browser visibile e rallentato | `node tester/esegui-bdd.js B47 --vedi` (tutti: `npm run test:vedi`; vale anche per `run-tests.js`) |
| Per tag con Cucumber | `npx cucumber-js --tags "@fumo"` |
| Quali batterie toccherebbe l'ultima modifica | `node tester/impatto.js HEAD~1 HEAD` |
| Triage delle prove fallite | `node tester/triage.js` (più veloce: `--senza-ripetere`) |
| Dashboard in locale | `node tester/dashboard.js tester/risultati.json - prove-out` e poi aprire `prove-out/index.html` |

I risultati vanno in `tester/risultati.json` (e `tester/triage.json`). In VS Code conviene l'estensione **Cucumber**
(le impostazioni sono già in `.vscode/`).

### Java (IntelliJ IDEA o Maven, Java 21)

Dentro `tester-java/`:
```
mvn exec:java -e -Dexec.classpathScope=test -Dexec.mainClass=com.microsoft.playwright.CLI -Dexec.args="install chromium"
mvn test
mvn test -Dcucumber.filter.tags="@B47" -Dvedi=true
```
In IntelliJ: aprire la cartella `tester-java`, JDK 21, plugin Cucumber for Java e Gherkin, poi ▶️ su
`RunCucumberTest`. Istruzioni complete in [`tester-java/README.md`](tester-java/README.md).

### Vedere l'app in locale
`python3 -m http.server 8000 -d sito` e poi aprire http://localhost:8000 . Attenzione: l'app si collega al database
**vero** su Supabase. In locale la ricerca su Google Libri e la copia delle copertine non funzionano (chiave e funzione
edge accettano solo il sito pubblicato); la fotocamera funziona su `localhost`.

## CI/CD

A ogni modifica su `main` (in `sito/`, `tester/`, `tester-java/`, workflow, `package.json`…), ogni notte e a mano,
GitHub Actions fa girare le prove (solo le batterie toccate, tutte di notte), il triage dei fallimenti, crea la
dashboard e pubblica app + dashboard su GitHub Pages. Il semaforo è rosso se una prova fallisce (il sito si pubblica
lo stesso). Lo schema del database e la funzione edge **non** passano dalla CI: si applicano su Supabase a mano.

## Documenti

| File | Cosa contiene |
|---|---|
| [`CLAUDE.md`](CLAUDE.md) | regole del progetto e punto di partenza per una sessione con Claude |
| [`docs/stato-progetto.md`](docs/stato-progetto.md) | cosa è fatto, cosa è in sospeso, come riprendere |
| [`docs/architettura/architettura.md`](docs/architettura/architettura.md) | architettura e pipeline (con diagrammi) |
| [`docs/architettura/scheda-tecnica.md`](docs/architettura/scheda-tecnica.md) | dati, funzioni del database, flussi, costi |
| [`docs/architettura/decisioni.md`](docs/architettura/decisioni.md) | registro delle decisioni |
| [`docs/architettura/revisione-robustezza.md`](docs/architettura/revisione-robustezza.md) | revisioni e punti aperti |
| [`docs/requisiti.md`](docs/requisiti.md), [`docs/tracciabilita.md`](docs/tracciabilita.md), [`docs/business.md`](docs/business.md) | requisiti, copertura delle prove, documento di business |
| [`docs/impara-test-automation.md`](docs/impara-test-automation.md) | guida per imparare la test automation con questo progetto |
