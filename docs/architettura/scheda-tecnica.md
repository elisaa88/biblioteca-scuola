# Scheda tecnica – Biblioteca di scuola

Autore: Donato (architetto) · 18 dicembre 2026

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
  end
  GB["Google Libri API<br/>(chiave limitata al sito)"]
  OL["Open Library<br/>+ covers.openlibrary.org"]
  T -- "1. scarica la pagina<br/>(index.html, app.js, vendor.js, font)" --> P
  T -- "2. accesso" --> AU
  T -- "3. letture/scritture (API REST)" --> DB
  T -- "4. foto copertine" --> ST
  T -- "5. dati del libro dall'ISBN" --> GB
  T -- "5b. riserva + copertine" --> OL
  AU -. "email di conferma" .-> T
```

Versione semplice (ASCII):

```
  [Telefono] --scarica l'app--> [GitHub Pages]  <--pubblica-- [GitHub Actions] <--commit-- [Repository]
      |
      +--accesso-----------> [Supabase Auth] --email di conferma--> (casella dell'insegnante)
      +--dati (con regole)--> [Supabase Database PostgreSQL]
      +--foto copertine----> [Supabase Storage "copertine"]
      +--cerca ISBN/titolo-> [Google Libri]  --se non trova--> [Open Library]
```

Punto chiave: **non c'è un server nostro**. Il sito è solo un insieme di file; tutta la logica di sicurezza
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
| Pubblicazione | GitHub Actions → GitHub Pages | `.github/workflows/sito.yml` |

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
  profili ||--o{ libri : "cataloga"
```

| Tabella | Cosa contiene | Note |
|---|---|---|
| `impostazioni` | una sola riga: nome scuola, codice della scuola, giorni di prestito (21) | la legge solo l'amministratore |
| `profili` | insegnanti/bibliotecari/amministratori: email, nome, ruolo, attivo | nasce da sola alla registrazione (trigger `nuovo_profilo`) |
| `classi` | ordine (infanzia/primaria/secondaria), anno, sezione, **animale**, attiva | animale unico tra le classi attive |
| `mie_classi` | quali classi segue ogni insegnante | |
| `bambini` | **solo** classe + numero + codice casuale del QR | nessun nome, nessuna data di nascita |
| `libri` | ISBN, titolo, autori, editore, anno, copertina (indirizzo), età | ISBN unico: stesso ISBN = copia in più |
| `copie` | libro + numero della copia + stato (ok/persa/rovinata) | |
| `prestiti` | copia, bambino, insegnante, data, scadenza, data di riconsegna | una copia non può avere due prestiti aperti |

Funzioni nel database (fanno i controlli dei permessi al loro interno):
`catalogo()` (catalogo pubblico con copie e disponibili, anche per chi non è entrato), `entra_con_codice`,
`imposta_utente`, `elenco_utenti`, `nuovo_bambino`, `aggiungi_copia`, `presta`, `restituisci`,
più gli aiuti `mio_ruolo`, `sono_staff`, `posso_catalogare`, `sono_admin`, `mia_classe`.

Chi vede cosa:

| | Bambini (senza account) | Insegnante | Bibliotecario | Amministratore |
|---|---|---|---|---|
| Catalogo e disponibilità | ✔ | ✔ | ✔ | ✔ |
| Catalogare, foto copertine | | | ✔ | ✔ |
| Tessere e prestiti | | solo sue classi | tutte | tutte |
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
   poi `aggiungi_copia` assegna il numero di copia.
7. Libro senza codice: "✍️ Libro senza codice" → ricerca per titolo → scelta o scrittura a mano.
8. Dal catalogo, toccando una copertina si può rifare la foto in qualsiasi momento.

### Prestito
1. "Scansiona" → "🤝 Prestito".
2. Inquadra il QR della tessera, oppure sceglie classe → bambino, oppure "➕ Nuovo bambino"
   (la tessera nasce qui, al primo prestito: l'insegnante scrive sul suo elenco cartaceo "Volpe 14 = nome").
3. Inquadra il codice a barre del libro → l'app trova una copia libera → funzione `presta`
   (controlla classe, stato della copia, prestito già aperto) → scadenza = oggi + giorni di prestito.
4. Sotto compaiono i libri che il bambino ha in prestito.

### Riconsegna
1. "Scansiona" → "↩️ Riconsegna" (o "Prestiti" → ↩️ accanto al libro).
2. Inquadra il libro: se è in prestito a un solo bambino viene chiuso subito (`restituisci`);
   se ci sono più copie in prestito chiede quale bambino lo riporta.
3. Inquadrando una tessera, apre i libri di quel bambino.

### Avanzamento di classe (fine anno)
1. Bibliotecario → "Tessere" → apre la classe → "📅 Fine anno".
2. "Passa in 5ª": cambia solo l'anno; animale, sezione, tessere e QR restano uguali.
3. Ultimo anno: "Chiudi la classe" → la classe diventa non attiva, l'animale torna libero, le tessere restano
   archiviate (vedi la proposta di pulizia nella revisione, punto 12).

## 5. Come si aggiorna l'app

```
modifica in sito/  →  commit su main  →  GitHub Actions "Pubblica il sito"  →  GitHub Pages (1-2 minuti)
```
- Il workflow parte solo se cambia qualcosa in `sito/` o nel workflow stesso; si può anche avviare a mano
  (GitHub → Actions → "Pubblica il sito" → Run workflow).
- Dopo la pubblicazione sul telefono basta ricaricare la pagina (il sito non ha cache offline).
- `vendor.js` si rigenera solo quando si vuole aggiornare una libreria (esbuild), non a ogni modifica.

Modifiche al database:
- Si fanno con il connettore Supabase (o SQL Editor di Supabase) e **si riportano sempre** in
  `supabase/schema.sql`, così il file resta la "fotografia" fedele del database.
- Lo schema è rieseguibile (`create if not exists`, `create or replace`, `drop policy if exists`).
- Attenzione: le cose aggiunte dopo (funzione `catalogo()`, bucket `copertine` e le sue regole) vanno ricopiate
  in `schema.sql` se non ci sono già.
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
