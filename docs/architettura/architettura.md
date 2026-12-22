# Architettura – Biblioteca di scuola (com'è oggi)

Autore: Donato (architetto) · 22 dicembre 2026
Documento di partenza per chi apre il repository senza conoscere la storia. I dettagli su tabelle, funzioni del
database e flussi sono nella [scheda tecnica](scheda-tecnica.md); il perché delle scelte nel
[registro delle decisioni](decisioni.md); i punti deboli nella [revisione di robustezza](revisione-robustezza.md);
cosa è fatto e cosa manca in [`../stato-progetto.md`](../stato-progetto.md).

---

## 1. Il quadro in breve

- **App**: un sito statico (HTML + un solo file JavaScript, senza build) in `sito/`, pubblicato su **GitHub Pages**:
  https://elisaa88.github.io/biblioteca-scuola/ . Pensato per il telefono, installabile in home (PWA senza cache offline).
- **Dati e accesso**: **Supabase** (PostgreSQL, Auth, Storage, una funzione edge), regione UE (Irlanda).
  Non c'è un server nostro: **tutta la sicurezza è nel database** (Row Level Security + funzioni `security definer`).
- **Prove automatiche**: Playwright + Cucumber (JavaScript) in `tester/`, una copia Java in `tester-java/`.
  Le prove usano un **Supabase finto in memoria** (`tester/fake-vendor.js`): non toccano mai i dati veri.
- **CI/CD**: un solo workflow GitHub Actions (`.github/workflows/sito.yml`) che fa le prove, crea la **dashboard**
  (https://elisaa88.github.io/biblioteca-scuola/prove/) e pubblica sito e dashboard insieme.
- **Costo**: 0 € (piani gratuiti; limiti nella scheda tecnica, §6).

## 2. Componenti e collegamenti

```mermaid
flowchart LR
  subgraph Utenti
    B["👧 Bambini<br/>(senza account: solo catalogo)"]
    I["👩‍🏫 Insegnanti / bibliotecari / amministratori<br/>(telefono, browser)"]
  end
  subgraph GH["GitHub (gratis, repository pubblico)"]
    R["Repository<br/>sito/ · tester/ · tester-java/ · supabase/ · docs/"]
    A["GitHub Actions<br/>sito.yml"]
    P["GitHub Pages<br/>/ = app · /prove/ = dashboard"]
    M["GitHub Models<br/>(AI gratuita del triage)"]
    R --> A --> P
    A -. "solo riassunto delle prove fallite" .-> M
  end
  subgraph SB["Supabase (UE)"]
    AU["Auth<br/>email + password<br/>(Google predisposto, spento)"]
    DB["PostgreSQL<br/>tabelle + RLS + funzioni"]
    ST["Storage<br/>bucket 'copertine'"]
    EF["Edge function<br/>copia-copertina"]
  end
  GB["Google Libri API"]
  OL["Open Library"]
  B -- "scarica l'app" --> P
  I -- "scarica l'app" --> P
  B -- "catalogo() (anon)" --> DB
  B -- "immagini copertine" --> ST
  I --> AU
  I -- "letture/scritture con la chiave pubblica" --> DB
  I -- "foto copertina" --> ST
  I -- "ISBN / titolo (solo chi cataloga)" --> GB
  I -- "riserva" --> OL
  I -- "copia la copertina trovata" --> EF
  EF --> GB
  EF --> OL
  EF -- "salva" --> ST
```

Punti chiave:
- I dispositivi dei bambini parlano **solo** con GitHub Pages e Supabase (UE): le copertine stanno tutte nel nostro
  storage (vincolo `libri_copertina_nostra`); Google Libri e Open Library li usa solo chi cataloga.
- Nel sito ci sono solo chiavi **pubbliche**: Supabase `sb_publishable_…` (protetta dalle regole del database) e la
  chiave Google Libri (limitata al sito e alla Books API). La chiave segreta Supabase (`service_role`) vive solo
  dentro la funzione edge: **mai** nel codice, nel repository o in chat.

### Ruoli e permessi (decisi dal database)

| Ruolo | Come si ottiene | Cosa può fare |
|---|---|---|
| Bambino | nessun account | catalogo pubblico con copie disponibili (`catalogo()`) |
| Insegnante | si registra con il **codice della scuola** (o lo scrive dopo, `entra_con_codice`) | tessere e prestiti delle sue classi, "📚 Lo prendo io", riconsegna, collegare un ISBN a un libro senza codice |
| Bibliotecario | lo sceglie l'amministratore in "Altro → Utenti" | in più: catalogare, foto copertine, copie perse, togliere copie/libri, fine anno delle classi; vede tutti i prestiti |
| Amministratore | si registra con un'email tra gli **amministratori designati** (Altro → Impostazioni) o viene promosso | in più: utenti e ruoli, impostazioni (codice, giorni di prestito, email designate), pulizia di fine anno |

Il "primo registrato diventa amministratore" **non vale più** (dal 18/12/2026).

### Funzioni principali dell'app (sezioni di `sito/app.js`)
Catalogo pubblico · accesso e registrazione · **Scansiona** (pulsante centrale) con tre modi: 📚 Cataloga,
🤝 Prestito, ↩️ Riconsegna · scheda del libro (copie, a chi sono, copie perse, togliere) · Prestiti in corso ·
Tessere e classi (animale, QR, fine anno) · Altro (account, utenti, impostazioni, pulizia).
- **Prestito**: prima si sceglie la classe e il bambino (o "➕ Nuovo bambino"), oppure "📚 Lo prendo io"
  (prestito a nome dell'insegnante, `presta_a_me`); la tessera QR è facoltativa. Poi si scansiona il libro;
  il database sceglie la copia libera.
- **Libri senza codice a barre**: si catalogano cercando per titolo o scrivendo a mano (ISBN vuoto); si prestano
  "📕 cercandoli per titolo"; se poi qualcuno scansiona il loro codice, `collega_isbn` lo salva sul libro scelto.
- **Copertine**: foto col telefono (rimpicciolita a 300×450 JPEG) oppure copia automatica dalla funzione edge.
  Non c'è lettura automatica del testo della copertina (OCR).
- **Scadenza**: oggi + `giorni_prestito` (21 di base). Nessun limite di libri per bambino.

## 3. Pipeline CI/CD

Workflow `.github/workflows/sito.yml` ("Prove e pubblicazione del sito").

**Quando parte:**
- push su `main` che tocca `sito/**`, `tester/**`, `tester-java/**`, il workflow, `cucumber.js`, `package.json`,
  `package-lock.json` (non `docs/`, non `supabase/`, non i `.md` della radice);
- ogni notte alle 01:17 UTC (giro completo);
- a mano: Actions → "Prove e pubblicazione del sito" → Run workflow (giro completo).
- Un solo giro alla volta (`concurrency: pages`): un giro nuovo cancella quello in corso.

```mermaid
flowchart TD
  T["push su main / notte / a mano"] --> PR
  T --> PJ
  subgraph PR["job prove (Node 22)"]
    direction TB
    P1["npm ci + Chromium"] --> P2["impatto.js: quali batterie?<br/>(push: righe cambiate; notte/a mano: tutte)"]
    P2 --> P3["run-tests.js (prove classiche)<br/>esegui-bdd.js (Cucumber)"]
    P3 --> P4["triage.js: regole + 1 ripetizione<br/>+ parere GitHub Models (solo consiglio)"]
    P4 --> P5["artefatto risultati-js<br/>risultati.json, impatto.json, triage.json, risultato.txt"]
  end
  subgraph PJ["job prove-java (Java 21, Maven)"]
    J1["mvn test<br/>Riconsegna in Java, sempre tutta"] --> J2["artefatto risultati-java<br/>cucumber.json"]
  end
  P5 --> D
  J2 --> D
  D["job dashboard<br/>scarica storia.json dal sito pubblicato<br/>dashboard.js → prove-out/ (7 giorni di storia)"] --> PU
  PU["job pubblica<br/>sito/ + sito/prove/, __V__ → commit<br/>GitHub Pages"] --> S
  S["job semaforo<br/>rosso se fallite JS + Java > 0"]
```

Dettagli:
- **Esito delle prove ≠ pubblicazione**: i passi di prova hanno `continue-on-error`; il sito si pubblica sempre,
  con la dashboard aggiornata. Il job **semaforo** diventa rosso se qualche prova (JS o Java) è fallita.
- **Se le prove non partono** la dashboard diventa rossa (prova finta "AVVIO" o "BDD"), mai verde per sbaglio.
- **Analisi d'impatto** (`tester/impatto.js` + `tester/batterie.json`): per `sito/app.js` guarda in quale
  **sezione** (righe `/* ---------- nome ---------- */`) cadono le righe cambiate e sceglie le batterie collegate;
  per gli altri file usa la tabella `file` (es. `sito/index.html` → interfaccia; `supabase/`, workflow,
  `run-tests.js`, `fake-vendor.js` → tutte). Sezione nuova non collegata = tutte. Le prove **fumo**
  (B01, B09, B16, B47, B71, B105) girano sempre. Prova in locale: `node tester/impatto.js HEAD~1 HEAD`.
- **Storia di 7 giorni**: `dashboard.js` scarica `prove/storia.json` dal sito pubblicato, aggiunge il giro e
  tiene solo gli ultimi 7 giorni (massimo 200 giri). Gli artefatti di GitHub durano 7 giorni.
- **Versione dei file**: nel job pubblica `sed` sostituisce `__V__` in `sito/index.html` con i primi 7 caratteri
  del commit (`vendor.js?v=…`, `app.js?v=…`), così i telefoni scaricano sempre l'ultima versione.
- **Permessi del workflow**: `contents: read`, `models: read` (per il triage AI), `pages: write`, `id-token: write`.
  Nessun segreto Supabase serve alla CI.

## 4. Le prove automatiche

```
tester/
  run-tests.js     prove "classiche" Playwright (70 numeri) + strumenti comuni (server locale, dati di prova)
  fake-vendor.js   Supabase FINTO in memoria + scanner e QR finti (sostituisce sito/vendor.js)
  features/        scenari Gherkin: riconsegna.feature, prestiti.feature (50 numeri, 54 scenari con gli Examples)
  steps/           step definition JS (mondo.js = World e hook, dati.js, comuni/prestiti/riconsegna.steps.js)
  esegui-bdd.js    lancia Cucumber e unisce i risultati in risultati.json
  batterie.json    8 batterie, prove fumo, sezioni di app.js e file → batterie
  impatto.js       analisi d'impatto
  triage.js        triage dei fallimenti
  dashboard.js     crea la dashboard (index.html, storia.json, badge.svg…)
tester-java/       la batteria Riconsegna in Java (Maven, Cucumber-JVM, JUnit 5, PicoContainer, Playwright Java)
```

- Numeri di prova da **B01 a B120**. Le batterie 🤝 Prestiti e ↩️ Riconsegna sono in Gherkin (regola: un solo
  `When` per scenario); B102 (controllo del file SQL di `collega_isbn`) resta tra le classiche. Le altre 6 batterie
  (Catalogo, Accesso, Catalogazione, Classi e tessere, Amministrazione, Interfaccia) sono in `run-tests.js`.
- Ultimo giro completo registrato nel repository (`tester/risultati.json`, 19/12/2026): **124 prove, 124 superate**
  (70 classiche + 54 scenari BDD).
- Le prove girano alle "10 di oggi" (orologio fermo), con una scuola di prova (IC Arcobaleno, codice ARCOBALENO26,
  utenti admin/bib/ins/new@scuola.it). Le chiamate a Google Libri/Open Library sono finte.
- **Java**: `tester-java/` riusa `sito/` e `tester/fake-vendor.js`; 18 scenari (15 + gli Examples di B100).
  Nella dashboard è una **sezione a parte**, non sommata alle prove JavaScript. Non ha il triage.

### Triage dei fallimenti (`tester/triage.js`)
Gira dopo le prove, anche se falliscono, e **non cambia mai l'esito**: propone, decide la persona.
1. Raccoglie per ogni prova fallita: tag, passo, errore, file cambiati (`sito/` = app, `tester/` = prove).
2. Ripete **una volta** le prove fallite (massimo 20) solo per riconoscere le instabili.
3. Regole fisse R1–R13 → 🐞 bug probabile, 🔧 prova da aggiornare, 🎲 instabile, 🌩️ ambiente, con confidenza.
4. Se `TRIAGE_AI=1` e c'è `GITHUB_TOKEN` (in CI sì): parere di **GitHub Models** (modello `openai/gpt-4.1-mini`,
   cambiabile con la variabile di repository `TRIAGE_MODELLO`), massimo 3 scenari per giro, 30 s di tempo; al modello
   va solo il testo delle prove e degli errori. Conta solo se la regola non è sicura. Se l'AI non risponde restano le regole.
5. Scrive `tester/triage.json`, la sezione "🔎 Triage dei fallimenti" della dashboard e il Job Summary su GitHub.

### Dashboard `/prove/`
Generata da `tester/dashboard.js` (nessuna dipendenza) in `prove-out/`, pubblicata come `sito/prove/`:
`index.html` (riquadri per batteria – toccandone uno si vedono solo le sue prove –, andamento di 7 giorni,
cosa ha scelto l'analisi d'impatto, triage, sezione Java, collegamento al giro su GitHub), `storia.json`,
`risultati.json`, `triage.json`, `badge.svg`, `risultato.txt`.

## 5. Cose superate (non valgono più)

| Prima | Oggi | Da quando |
|---|---|---|
| Il primo utente registrato diventa amministratore | Amministratori designati per email (`email_amministratori`) | 18/12/2026 |
| Copertine prese direttamente da Google/Open Library | Solo copertine del nostro storage (D11) | 19/12/2026 |
| Vista `catalogo` | Funzione `catalogo()` (D7) | 18/12/2026 |
| `presta(copia, bambino)` | `presta_libro(libro, bambino)` e `presta_a_me(libro)`; `presta` è rimasta nel database da togliere | 18-19/12/2026 |
| Prestito: prima la tessera | Prima classe → bambino (o "Lo prendo io"), tessera facoltativa | 19/12/2026 |
| Workflow "Pubblica il sito" (solo pubblicazione) | Workflow "Prove e pubblicazione del sito" (prove, dashboard, pubblica, semaforo) | 19-21/12/2026 |
| Prestiti e Riconsegna in `run-tests.js` | Scenari Gherkin in `tester/features/` | 19/12/2026 |
| (in CLAUDE.md) "foto della copertina con lettura del testo nel browser" per i libri senza codice | Mai realizzata: ricerca per titolo o scrittura a mano | — |

## 6. Rischi e punti aperti principali
- Codice della scuola corto e tentativi non limitati (revisione 10 / N7): cambiarlo con uno di almeno 8 caratteri.
- Revisione del 19/12: N1–N12 ancora aperti (nessuna modifica all'app dopo il 19/12).
- Supabase gratuito: pausa dopo 7 giorni senza uso, nessun backup scaricabile → esportare i CSV.
- La funzione edge e `schema.sql` non passano dalla CI: si pubblicano/applicano a mano e vanno tenuti allineati.
