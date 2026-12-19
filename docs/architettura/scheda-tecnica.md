# Scheda tecnica – Biblioteca di scuola

Autore: Donato (architetto) · 18 dicembre 2026 · aggiornata il 19 dicembre 2026

## 1. I pezzi e come si parlano

```mermaid
flowchart LR
  T["📱 Telefono / computer<br/>(browser Chrome o Safari)"]
  subgraph GH["GitHub (gratis)"]
    R["Repository<br/>cartella sito/"]
    A["GitHub Actions<br/>workflow sito.yml"]
    P["GitHub Pages<br/>elisaa88.github.io/biblioteca-scuola"]
    R -- "ogni commit su main" --> A -- "pubblica" --> P
  end
  subgraph SB["Supabase – Irlanda (UE)"]
    AU["Auth<br/>email + password"]
    DB["Database PostgreSQL<br/>tabelle + regole RLS + funzioni"]
    ST["Storage<br/>bucket 'copertine'"]
    EF["Funzione edge<br/>copia-copertina"]
  end
  GB["Google Libri API<br/>(chiave limitata al sito)"]
  OL["Open Library<br/>+ covers.openlibrary.org"]
  T -- "1. scarica la pagina<br/>(index.html, app.js, vendor.js, font)" --> P
  T -- "2. accesso" --> AU
  T -- "3. letture/scritture (API REST)" --> DB
  T -- "4. foto copertine" --> ST
  T -- "4b. copia copertina trovata" --> EF
  EF -- "scarica" --> GB
  EF -- "scarica" --> OL
  EF -- "salva" --> ST
  T -- "5. dati del libro dall'ISBN<br/>(solo chi cataloga)" --> GB
  T -- "5b. riserva" --> OL
  AU -. "email di conferma" .-> T
```

Versione semplice (ASCII):

```
  [Telefono] --scarica l'app--> [GitHub Pages]  <--pubblica-- [GitHub Actions] <--commit-- [Repository]
      |
      +--accesso-----------> [Supabase Auth] --email di conferma--> (casella dell'insegnante)
      +--dati (con regole)--> [Supabase Database PostgreSQL]
      +--foto copertine----> [Supabase Storage "copertine"]
      +--copia copertina---> [Funzione edge copia-copertina] --scarica da Google/Open Library--> [Storage "copertine"]
      +--cerca ISBN/titolo-> [Google Libri]  --se non trova--> [Open Library]   (solo chi cataloga)
```

Le copertine che vedono i bambini arrivano **solo** dal nostro storage (UE): il database rifiuta qualsiasi altro
indirizzo (vincolo `libri_copertina_nostra`).

Punto chiave: **non c'è un server nostro** (a parte una piccola funzione edge su Supabase che copia le copertine). Il sito è solo un insieme di file; tutta la logica di sicurezza
è nel database (regole RLS e funzioni). Il telefono parla direttamente con Supabase usando una chiave
pubblica: chi la conosce non può fare niente di più di quello che le regole permettono.

## 2. Tecnologie

| Cosa | Tecnologia | Dove |
|---|---|---|
| Pagina | HTML5 + CSS (un solo file) | `sito/index.html` |
| Logica dell'app | JavaScript (un solo file, senza build) | `sito/app.js` |
| Librerie | supabase-js 2.120.1 (collegamento a Supabase), @zxing/browser (lettura codici a barre e QR), qrcode (disegno QR tessere), unite in un file con esbuild | `sito/vendor.js` |
| Caratteri | Fredoka (titoli), Nunito (testo), file woff2 salvati nel sito | `sito/fonts/` |
| Installabile sul telefono | manifest PWA (icona in home) | `sito/manifest.webmanifest` |
| Database | PostgreSQL (Supabase), linguaggio SQL e PL/pgSQL | `supabase/schema.sql` |
| Sicurezza dati | Row Level Security + funzioni `security definer` + permessi sulle colonne | `supabase/schema.sql` |
| Accesso | Supabase Auth (email+password con conferma; Google predisposto ma spento) | Supabase |
| File | Supabase Storage, bucket pubblico `copertine` (solo JPEG, max 400 KB) | Supabase |
| Dati dei libri | Google Books API (country=IT, chiave limitata), Open Library (riserva) | servizi esterni |
| Funzione server | Supabase Edge Function `copia-copertina` (Deno/TypeScript), controllo del JWT attivo | `supabase/functions/copia-copertina/index.ts` |
| Pubblicazione | GitHub Actions → GitHub Pages; il workflow scrive la versione (`?v=` + 7 caratteri del commit) in `index.html` | `.github/workflows/sito.yml` |

## 3. Modello dei dati

```mermaid
erDiagram
  auth_users ||--|| profili : "1 profilo per account"
  profili ||--o{ mie_classi : "segue"
  classi ||--o{ mie_classi : "è seguita da"
  classi ||--o{ bambini : "contiene tessere"
  libri ||--o{ copie : "ha copie"
  copie ||--o{ prestiti : "viene prestata"
  bambini ||--o{ prestiti : "prende"
  profili ||--o{ prestiti : "registra"
  profili ||--o{ prestiti : "prende (Lo prendo io)"
  profili ||--o{ libri : "cataloga"
```

| Tabella | Cosa contiene | Note |
|---|---|---|
| `impostazioni` | una sola riga: nome scuola, codice della scuola, giorni di prestito (21) | la legge solo l'amministratore |
| `profili` | insegnanti/bibliotecari/amministratori: email, nome, ruolo, attivo | nasce da sola alla registrazione (trigger `nuovo_profilo`) |
| `classi` | ordine (infanzia/primaria/secondaria), anno, sezione, **animale**, attiva | animale unico tra le classi attive |
| `mie_classi` | quali classi segue ogni insegnante | |
| `bambini` | **solo** classe + numero + codice casuale del QR | nessun nome, nessuna data di nascita |
| `libri` | ISBN (può mancare), titolo, autori, editore, anno, copertina (indirizzo), età, creato_da | ISBN unico: stesso ISBN = copia in più. `copertina` vuota o del nostro storage (vincolo `libri_copertina_nostra`). `creato_da` lo scrive il database |
| `copie` | libro + numero della copia + stato (ok/persa/rovinata) | cancellando un libro si cancellano le copie (e il loro storico prestiti) |
| `prestiti` | copia, bambino **oppure** insegnante (`per_adulto`, `adulto`, `adulto_nome`), chi l'ha registrato, data, scadenza, data di riconsegna | una copia non può avere due prestiti aperti; vincolo `prestiti_chi`: o un bambino o un'insegnante, mai tutti e due né nessuno |

Funzioni nel database (fanno i controlli dei permessi al loro interno; tutte `security definer` con
`search_path` fisso; solo `catalogo()` è eseguibile da chi non è entrato):

| Funzione | Chi | Cosa fa |
|---|---|---|
| `catalogo()` | tutti | catalogo pubblico con numero di copie e disponibili |
| `entra_con_codice(codice)` | utente registrato | attiva il profilo se il codice della scuola è giusto |
| `imposta_utente`, `elenco_utenti` | amministratore | ruoli e attivazione |
| `nuovo_bambino(c)` | insegnante della classe | nuova tessera (numero successivo) |
| `aggiungi_copia(l)` | chi cataloga | nuova copia con numero successivo (blocco per libro) |
| `presta_libro(libro_id, bambino_id)` | insegnante della classe | sceglie nel database la prima copia libera e registra il prestito |
| `presta_a_me(libro_id)` | ogni insegnante | "Lo prendo io": prestito a nome dell'insegnante (`per_adulto`) |
| `restituisci(copia_id)` | ogni insegnante | chiude il prestito aperto di quella copia (anche di altre classi) |
| `collega_isbn(libro_id, codice)` | ogni insegnante | dà il codice a barre (13 cifre) a un libro catalogato senza; rifiuta se il codice è già usato o il libro ne ha già uno |
| `copie_libro(libro_id)` | ogni insegnante | copie di un libro: stato, in prestito, scadenza; il bambino solo se è di una tua classe; il nome dell'insegnante per "Lo prendo io" |
| `segna_copia(copia_id, nuovo)` | chi cataloga | ok / persa / rovinata (persa o rovinata chiude il prestito aperto) |
| `togli_copia(copia_id)`, `togli_libro(libro_id)` | chi cataloga | cancella copia o libro, se nessuna copia è in prestito; `togli_libro` restituisce l'indirizzo della copertina da cancellare |
| `pulizia_privacy()` | amministratore | cancella prestiti riconsegnati da più di 12 mesi e tessere delle classi chiuse senza prestiti aperti |
| `presta(copia_id, bambino_id)` | — | vecchia, non più usata dall'app (da togliere) |

Aiuti: `mio_ruolo`, `sono_staff`, `posso_catalogare`, `sono_admin`, `mia_classe`.

Funzione edge `copia-copertina` (Supabase, chiamata dal telefono di chi cataloga dopo il salvataggio):
1. controlla con il token dell'utente che possa catalogare (`posso_catalogare`), altrimenti 403;
2. prova l'indirizzo della copertina trovata e/o `covers.openlibrary.org/b/isbn/…` – solo da `books.google.com`,
   `books.googleusercontent.com`, `covers.openlibrary.org`; massimo 8 secondi; solo JPEG tra 1,5 e 400 KB;
3. se il libro non ha già una copertina, salva il file in `copertine/<id>-<ora>.jpg` e scrive l'indirizzo nel libro
   (con la chiave di servizio, che resta solo dentro Supabase). CORS: solo `https://elisaa88.github.io`.

Regole sui prestiti (`pre_leggi`): un'insegnante legge i prestiti dei bambini delle sue classi e i **suoi**
prestiti "Lo prendo io"; chi cataloga legge tutto.

Chi vede cosa:

| | Bambini (senza account) | Insegnante | Bibliotecario | Amministratore |
|---|---|---|---|---|
| Catalogo e disponibilità | ✔ | ✔ | ✔ | ✔ |
| Catalogare, foto copertine | | | ✔ | ✔ |
| Scheda del libro (copie e a chi sono) | solo dati del libro | copie; bambino solo se della sua classe | tutto | tutto |
| Segnare copie perse, togliere copie/libri | | | ✔ | ✔ |
| Tessere e prestiti | | solo sue classi + i suoi "Lo prendo io" | tutte | tutte |
| Prendere un libro a proprio nome | | ✔ | ✔ | ✔ |
| Utenti e impostazioni | | | | ✔ |

## 4. Flussi principali

### Registrazione
1. L'insegnante apre il sito → "Entra nell'area insegnanti" → "Registrati".
2. Scrive nome, email, password e **codice della scuola**.
3. Supabase Auth crea l'account e manda l'email di conferma; il trigger `nuovo_profilo` crea il profilo:
   attivo se il codice è giusto (il primissimo utente diventa amministratore).
4. Tocca il link nell'email (meglio sullo stesso telefono) → torna sul sito già dentro.
5. Se il codice era sbagliato, l'app chiede il codice (`entra_con_codice`).
6. L'amministratore in "Altro → Utenti" può cambiare il ruolo (Bibliotecaria/o) o disattivare.

### Catalogazione con foto
1. Bibliotecario → pulsante centrale "Scansiona" → "📚 Cataloga".
2. Inquadra il codice a barre: l'app controlla che sia un ISBN valido.
3. Cerca nel database se il libro c'è già → se sì propone "Aggiungi la copia n. X".
4. Se no cerca su Google Libri, poi Open Library (scheda e ricerca); mostra titolo, autore, copertina.
5. Facoltativo: "📸 Aggiungi foto della copertina" → fotocamera del telefono → la foto viene rimpicciolita
   (300×450, JPEG) nel telefono.
6. "Salva": crea il libro, carica la foto nello storage `copertine` e ne scrive l'indirizzo nel libro,
   poi `aggiungi_copia` assegna il numero di copia. Senza foto, il telefono chiede alla funzione edge
   `copia-copertina` di copiare nel nostro storage la copertina trovata online.
7. Libro senza codice: "✍️ Libro senza codice" → ricerca per titolo → scelta o scrittura a mano (ISBN vuoto).
8. Dal catalogo si apre la **scheda del libro**: foto della copertina, "➕ Aggiungi una copia", per ogni copia
   "Persa"/"Ritrovata" e 🗑️, "Togli il libro dal catalogo".

### Prestito
1. "Scansiona" → "🤝 Prestito" → "1 · Chi prende il libro?".
2. Sceglie classe → bambino (o "➕ Nuovo bambino": la tessera nasce qui, l'insegnante scrive sul suo elenco
   cartaceo "Volpe 14 = nome"); oppure "📚 Lo prendo io (insegnante)"; oppure, se il bambino ha la tessera, la scansiona.
3. "2 · Scansiona il libro": `presta_libro` (o `presta_a_me`) sceglie nel database la prima copia libera →
   scadenza = oggi + giorni di prestito.
4. Libro senza codice a barre: "📕 Cercalo per titolo" → lo tocca → prestito. Se si scansiona un codice che non
   è in catalogo, l'app propone i libri catalogati senza codice: toccandone uno, `collega_isbn` gli salva il codice.
5. Fatto il prestito si torna al passo 1 con il messaggio verde "Prestito registrato… entro il …".

### Riconsegna
1. "Scansiona" → "↩️ Riconsegna" (o "Prestiti" → ↩️ accanto al libro).
2. Inquadra il libro: se c'è un solo prestito aperto visibile viene chiuso subito (`restituisci`);
   se ce ne sono più chiede chi lo riporta. Inquadrando una tessera apre i libri di quel bambino.
3. Sotto la fotocamera: elenco dei libri in prestito con ricerca (titolo o "Volpe 13"/nome dell'insegnante) e ↩️.
   L'insegnante vede solo le sue classi e i suoi "Lo prendo io" (vedi revisione, N2).

### Avanzamento di classe (fine anno)
1. Bibliotecario → "Tessere" → apre la classe → "📅 Fine anno".
2. "Passa in 5ª": cambia solo l'anno; animale, sezione, tessere e QR restano uguali.
3. Ultimo anno: "Chiudi la classe" → la classe diventa non attiva, l'animale torna libero, le tessere restano
   archiviate; l'amministratore in "Altro" può fare la "Pulizia di fine anno" (`pulizia_privacy`).

## 5. Come si aggiorna l'app

```
modifica in sito/  →  commit su main  →  GitHub Actions "Pubblica il sito"  →  GitHub Pages (1-2 minuti)
```
- Il workflow parte solo se cambia qualcosa in `sito/` o nel workflow stesso; si può anche avviare a mano
  (GitHub → Actions → "Pubblica il sito" → Run workflow).
- Dopo la pubblicazione sul telefono basta ricaricare la pagina (il sito non ha cache offline). Il workflow
  sostituisce `__V__` in `index.html` con il commit (`app.js?v=abc1234`), così i telefoni non tengono il vecchio
  `app.js`; `index.html` può restare in memoria fino a ~10 minuti su GitHub Pages.
- La funzione edge si pubblica a parte (connettore Supabase o `supabase functions deploy copia-copertina`),
  non con GitHub Actions: dopo una modifica a `supabase/functions/` ricordarsi di ripubblicarla.
- `vendor.js` si rigenera solo quando si vuole aggiornare una libreria (esbuild), non a ogni modifica.

Modifiche al database:
- Si fanno con il connettore Supabase (o SQL Editor di Supabase) e **si riportano sempre** in
  `supabase/schema.sql`, così il file resta la "fotografia" fedele del database.
- Lo schema è rieseguibile (`create if not exists`, `create or replace`, `drop policy if exists`).
- `schema.sql` al 19/12 corrisponde al database (controllato: funzioni, regole, vincoli); le parti aggiunte
  dopo la prima versione sono in fondo al file, a blocchi con un titolo.
- Prima di una modifica rischiosa: esportare i dati (Supabase → Table Editor → Export CSV), perché sul piano
  gratuito non ci sono copie di sicurezza scaricabili.

## 6. Costi e limiti dei piani gratuiti

Costo attuale: **0 €**. Valori indicativi a fine 2026: controllarli sulle pagine dei prezzi prima di decisioni importanti.

| Servizio | Piano | Limiti che contano per noi | Siamo dentro? |
|---|---|---|---|
| Supabase | Free | database 500 MB; storage 1 GB; traffico circa 5 GB/mese; 50.000 utenti attivi/mese; **il progetto va in pausa dopo 7 giorni senza uso** (si riattiva dal pannello); email di Auth incluse molto limitate (poche all'ora); nessun backup scaricabile | Sì: 1000 libri ≈ pochi MB; 1000 copertine × 40 KB ≈ 40 MB. Attenzione alla pausa durante le vacanze e al limite email quando si registrano tante insegnanti insieme |
| Supabase | Pro (se serve) | circa 25 $/mese: niente pausa, backup giornalieri, email e limiti più alti | Solo se la pausa o i backup diventano un problema |
| GitHub Pages | gratis (repository pubblico) | sito fino a 1 GB, traffico indicativo 100 GB/mese | Sì: il sito pesa meno di 1 MB |
| GitHub Actions | gratis per repository pubblici | minuti illimitati | Sì |
| Google Books API | gratis | circa 1000 richieste al giorno per la chiave | Sì: anche una giornata intensa di catalogazione resta sotto |
| Open Library | gratis, senza chiave | chiede di non fare richieste a raffica | Sì (usata solo come riserva) |

Consigli: (1) mettere un promemoria per aprire l'app almeno una volta a settimana nelle vacanze, oppure accettare
la riattivazione a mano; (2) se le email di conferma non arrivano a tante insegnanti insieme, configurare un
servizio email (SMTP) in Supabase → Authentication → SMTP (es. quello della scuola); (3) esportare i dati in CSV
una volta al mese.
