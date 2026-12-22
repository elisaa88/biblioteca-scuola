# Biblioteca di scuola – regole del progetto

Punto di partenza per ogni sessione nuova. Stato e cose in sospeso: `docs/stato-progetto.md`.
Come è fatta: `docs/architettura/architettura.md`. Per gli umani su GitHub: `README.md`.

## Con l'utente
- Parla SEMPRE in italiano, in modo semplice: l'utente è principiante e non programma.
- Guidala un passo alla volta; quando serve un'azione sua (GitHub, Supabase…), spiega dove toccare e chiedi uno screenshot se si blocca.
- Le prove si aggiungono e si eseguono SOLO quando lo chiede lei: consumano token.
  Dopo una modifica fai solo il controllo veloce della sintassi (`node --check sito/app.js`).
- Gli agenti Elisa, Giovanna e Donato si chiamano SOLO quando lo chiede lei.
- Mai dati personali dei bambini (nomi, foto, date di nascita) nell'app, nel codice, nei dati di prova o in chat.
- Mai chiavi segrete Supabase (`service_role`, password del database) in chat, nel codice o nel repository.
  Nel sito ci sono solo chiavi pubbliche (Supabase `sb_publishable_…`, Google Libri limitata al sito).

## Il progetto
- App per la biblioteca di un istituto (infanzia, primaria, secondaria di primo grado; fino a ~2000 bambini, ~1000+ libri).
- App: https://elisaa88.github.io/biblioteca-scuola/ · Dashboard prove: https://elisaa88.github.io/biblioteca-scuola/prove/
- Sito statico su GitHub Pages (`sito/`: `index.html`, `app.js` senza build, `vendor.js` con le librerie);
  database, accesso, foto e una funzione edge (`copia-copertina`) su **Supabase** (PostgreSQL, UE, progetto `dbmbudlxtdbmcjdjcsdz`).
  Niente versione su Claude: lo scanner usa la fotocamera, bloccata nell'app Claude.
- Catalogazione: scansione dell'ISBN col telefono (dati da Google Libri / Open Library); libri senza codice:
  ricerca per titolo o scrittura a mano (il codice si può collegare dopo, al primo prestito). Stesso ISBN = copia in più.
  Copertine: foto col telefono o copia automatica nel nostro storage (mai link esterni: privacy).
- Accesso: email e password (conferma via email) + codice della scuola. Google predisposto ma spento (`GOOGLE_ON = false`).
- Ruoli: amministratore (designato per email nelle impostazioni; gestisce utenti, ruoli, codice, giorni), bibliotecario
  (cataloga), insegnante (prestiti delle sue classi, "📚 Lo prendo io" per sé), bambini senza account (solo catalogo).
  Permessi applicati dal database (Row Level Security + funzioni).
- Privacy dei minori: il bambino è "animale + numero" (es. Volpe 13 · Primaria · 4ª · Sezione A), tessera con QR
  facoltativa, nata al primo prestito. Il nome vero resta solo sull'elenco cartaceo dell'insegnante.
  A settembre la classe avanza (animale e sezione restano).
- Stile: giovanile, prima il telefono (barra in basso, pulsante fotocamera al centro), caratteri Fredoka e Nunito
  salvati nel sito, niente Google Fonts. Vedi `design/anteprima-stile.html`.

## Dove sta cosa
- `sito/app.js` diviso in sezioni `/* ---------- nome ---------- */`: l'analisi d'impatto delle prove le usa
  (sezione nuova → aggiungerla in `tester/batterie.json`, "codice").
- `supabase/schema.sql`: fotografia del database. Le modifiche al database si fanno con il connettore Supabase
  e si riportano SEMPRE qui. Funzione edge in `supabase/functions/` (si pubblica a parte, non con la CI).
- `tester/`: prove JS (classiche in `run-tests.js`, Gherkin in `features/` + `steps/`), Supabase finto `fake-vendor.js`,
  `batterie.json`, `impatto.js`, `triage.js`, `dashboard.js`. `tester-java/`: Riconsegna in Java (Maven).
- `.github/workflows/sito.yml`: job prove, prove-java, dashboard, pubblica, semaforo; parte a ogni push su `main`
  in `sito/`/`tester/`/`tester-java/`…, ogni notte e a mano. Il sito si pubblica anche con prove fallite.
- `docs/`: requisiti, tracciabilità, business (Giovanna); `docs/architettura/` (Donato); `docs/impara-test-automation.md`.

## Comandi (dalla radice; Node 22)
```
npm ci && npx playwright install chromium     # una volta
npm test                                      # tutte le prove (classiche + BDD)
node tester/run-tests.js B01,B16              # alcune prove classiche
node tester/esegui-bdd.js B47,B105 [--vedi]   # alcuni scenari BDD (--vedi = browser visibile e lento)
node tester/impatto.js HEAD~1 HEAD            # quali batterie toccherebbe l'ultima modifica
node tester/triage.js --senza-ripetere        # triage dei fallimenti in locale
cd tester-java && mvn test                    # prove Java
python3 -m http.server 8000 -d sito           # app in locale (usa il database VERO)
```

## Agenti (solo su richiesta)
- Tester "Elisa": `.claude/agents/tester.md` (prove in `tester/`; Prestiti e Riconsegna in Gherkin)
- Project manager "Giovanna": `.claude/agents/project-manager.md` (documenti in `docs/`)
- Architetto "Donato": `.claude/agents/architetto.md` (documenti in `docs/architettura/`)

## In sospeso (dettagli in `docs/stato-progetto.md`)
Codice della scuola da cambiare (almeno 8 caratteri) · regole prestiti (21 giorni, nessun limite) da confermare ·
tessere da decidere con le insegnanti · tracciabilità di Giovanna da aggiornare · prova dal vivo dell'AI del triage
su un ramo che non pubblica · triage Java assente · revisione N1–N12.
