# Registro delle decisioni – Biblioteca di scuola

Autore: Donato (architetto) · 18 dicembre 2026 · aggiornato il 22 dicembre 2026
Quadro generale di oggi: [`architettura.md`](architettura.md).
Ogni decisione: cosa abbiamo scelto, perché, cosa abbiamo scartato, cosa tenere d'occhio.

---

## D1 · Supabase invece di Firebase
- **Decisione:** database, accesso e file su Supabase (PostgreSQL), regione UE (Irlanda).
- **Perché:** dati in Europa (GDPR, scuola con minori); database relazionale adatto a libri/copie/prestiti/classi;
  regole di sicurezza scritte nel database (RLS) e controllabili; piano gratuito sufficiente; SQL standard,
  quindi i dati si possono portare altrove.
- **Alternative:** Firebase (Firestore) – regole meno adatte a dati con relazioni, server di base negli USA,
  conteggi e collegamenti più scomodi; Google Fogli/Apps Script – niente vera sicurezza per ruoli; server nostro –
  costi e manutenzione.
- **Da tenere d'occhio:** pausa del progetto gratuito dopo 7 giorni senza uso; nessun backup scaricabile sul piano gratuito.

## D2 · Nessun nome dei bambini nell'app
- **Decisione:** il bambino è "animale della classe + numero" (es. Volpe 13). Il nome vero sta solo
  sull'elenco cartaceo dell'insegnante.
- **Perché:** minimizzazione dei dati (GDPR, art. 5 e 8): se il database venisse esposto non ci sarebbero
  dati personali dei minori; niente consenso dei genitori da raccogliere per l'app; più semplice per la scuola.
- **Alternative:** nome e cognome (rischio alto, serve informativa e base giuridica); iniziali (comunque
  riconducibili in una classe); codice numerico puro (più difficile da ricordare per i bambini).
- **Da tenere d'occhio:** lo storico dei prestiti resta collegato alla tessera → prevedere la cancellazione
  periodica (vedi revisione, punto 12).

## D3 · La tessera nasce al primo prestito
- **Decisione:** non si caricano elenchi di classe; la tessera si crea quando il bambino prende il primo libro
  (o con "Nuovo bambino"); numero progressivo nella classe.
- **Perché:** nessun lavoro iniziale per le insegnanti; esistono solo tessere davvero usate; nessun elenco
  da importare (che conterrebbe nomi).
- **Alternative:** creare tutte le tessere a settembre (lavoro e tessere inutili); importare il registro (dati personali).
- **Da tenere d'occhio:** doppio tocco crea due tessere (revisione, punto 14).

## D4 · Codice della scuola per entrare
- **Decisione:** chi si registra scrive il codice della scuola; se è giusto diventa subito "insegnante" attiva.
  ~~Il primo utente registrato è amministratore.~~ **Superato il 18/12/2026:** diventa amministratore solo chi si
  registra con un'email dell'elenco "amministratori designati" (`impostazioni.email_amministratori`, si scrive in
  Altro → Impostazioni), anche senza codice. L'amministratore può cambiare ruoli e disattivare.
- **Perché:** le insegnanti entrano da sole senza aspettare l'amministratore; nessuna lista di email da gestire.
- **Alternative:** approvazione manuale di ogni utente (più sicuro, più lavoro); solo account della scuola
  (Google Workspace del dominio) – ottimo se la scuola lo ha, da valutare quando si accende Google.
- **Da tenere d'occhio:** il codice attuale è corto e i tentativi non sono limitati (revisione, punto 10 e N7);
  cambiarlo con uno di almeno 8 caratteri (dal 19/12 l'app non ne salva di più corti) e se circola fuori dalla scuola.

## D5 · Chiave di Google Libri nel sito
- **Decisione:** chiave API di Google Books scritta in `app.js`, limitata al sito `https://elisaa88.github.io/*`
  e alla sola Books API; ricerca con `country=IT`; Open Library come riserva.
- **Perché:** senza chiave la quota gratuita è condivisa con tutti e Google risponde spesso "troppe richieste";
  una chiave in un sito statico è per forza visibile, quindi la si protegge con i limiti (sito + API).
- **Alternative:** nascondere la chiave in una Edge Function di Supabase (più sicuro, più complesso, per ora
  non serve); solo Open Library (meno libri italiani).
- **Da tenere d'occhio:** quota giornaliera (~1000 richieste); se il sito cambia indirizzo va aggiornato il limite della chiave.

## D6 · Foto delle copertine nello storage di Supabase
- **Decisione:** foto scattata col telefono, rimpicciolita nel telefono (300×450 JPEG ≈ 40 KB) e salvata nel
  bucket pubblico `copertine` (solo JPEG, max 400 KB). Caricare e cancellare: solo chi cataloga.
  Se non c'è foto: copertina di Google Libri, poi Open Library dall'ISBN, poi segnaposto.
- **Perché:** molti libri per bambini non hanno copertina online; il file piccolo sta comodamente nel piano
  gratuito; bucket pubblico = le immagini si vedono anche nel catalogo dei bambini senza account.
- **Alternative:** salvare l'immagine dentro il database (pesante); Google Drive (permessi complicati);
  solo copertine online (molti buchi).
- **Da tenere d'occhio:** le copertine online fanno arrivare a Google/Open Library l'IP dei dispositivi dei
  bambini → **superato da D11** (dal 19/12 tutte le copertine stanno nel nostro storage). Le copertine non devono
  mai ritrarre bambini (sono foto di libri: indicarlo a chi cataloga).

## D7 · Catalogo pubblico come funzione del database
- **Decisione:** la vista `catalogo` è stata sostituita dalla funzione `public.catalogo()` (`security definer`),
  eseguibile anche da chi non è entrato (`anon`). Restituisce solo i dati dei libri + numero di copie e di disponibili.
- **Perché:** i bambini devono vedere se un libro "c'è" senza poter leggere tabelle di prestiti e tessere;
  la funzione calcola i disponibili sui prestiti reali ma non li espone. Una vista normale avrebbe richiesto di
  aprire le tabelle a tutti o avrebbe mostrato numeri sbagliati.
- **Alternative:** vista con `security_invoker` (i bambini non vedrebbero i prestiti → disponibilità sbagliata);
  colonna "disponibili" aggiornata da trigger (più parti da mantenere).
- **Da tenere d'occhio:** il consulente di Supabase la segnala come "funzione eseguibile da anon": è voluto.
  Non aggiungere mai alla funzione colonne su bambini, classi o prestiti.

## D8 · Sito su GitHub Pages, repository pubblico
- **Decisione:** il sito (`sito/`) è pubblicato con GitHub Actions su GitHub Pages, repository pubblico.
- **Perché:** gratis, HTTPS incluso (necessario per la fotocamera), aggiornamento automatico a ogni modifica,
  nessun server da gestire. Il codice pubblico non è un problema: non contiene segreti (chiave Supabase
  pubblica, chiave Google limitata) e la sicurezza è nel database.
- **Alternative:** Netlify/Vercel (equivalenti, un account in più); Supabase hosting (non adatto a siti statici
  semplici); repository privato con Pages (richiede piano a pagamento).
- **Da tenere d'occhio:** non mettere mai nel repository password, chiavi segrete (`service_role`) o elenchi
  di classi; GitHub Pages non permette intestazioni di sicurezza → usare una Content-Security-Policy in `<meta>`.

## D9 · Niente versione dentro Claude, app nel browser
- **Decisione:** l'app vive solo nel browser del telefono (installabile in home), non come artefatto di Claude.
- **Perché:** lo scanner usa la fotocamera, bloccata nell'app Claude.

## D10 · Permessi decisi dal database, non dall'app
- **Decisione:** ogni permesso (chi cataloga, chi presta a quali classi, chi gestisce utenti) è controllato
  da regole RLS e da funzioni con controllo del ruolo; l'app nasconde solo i pulsanti.
- **Perché:** l'app è un file pubblico che chiunque può modificare sul proprio telefono; solo il database è affidabile.
  Un utente disattivato perde i permessi alla richiesta successiva, senza dover chiudere la sessione.

## D11 · Copertine solo dal nostro archivio, copiate da una funzione edge
- **Decisione (19/12/2026):** il libro può avere solo una copertina del nostro bucket `copertine` (vincolo
  `libri_copertina_nostra` nel database). Se chi cataloga non scatta la foto, il telefono chiama la funzione edge
  `copia-copertina`, che scarica la copertina da Google Libri / Open Library e la salva da noi. Le copertine
  esterne già presenti sono state svuotate.
- **Perché:** i bambini aprono il catalogo dai loro dispositivi: così nessuna richiesta parte verso Google o Open
  Library (niente IP dei minori fuori dall'UE). Il controllo sta nel database, quindi vale anche per chiamate dirette.
- **Alternative:** lasciare le copertine esterne e scriverlo nell'informativa (più semplice, meno privacy); copiare
  dal telefono (impossibile: i siti esterni non lo permettono, CORS); proxy di immagini (un servizio in più).
- **Da tenere d'occhio:** la funzione edge si pubblica a parte, non con GitHub Actions; il vincolo contiene
  l'indirizzo del progetto Supabase (se si cambia progetto, aggiornare vincolo e indirizzi insieme); le copertine
  svuotate si possono recuperare con un pulsante (revisione 19/12, N10); per cancellare file dal telefono serve la
  regola di lettura sullo storage (N6).

## D12 · Prestiti alle insegnanti nella stessa tabella dei prestiti
- **Decisione (19/12/2026):** "Lo prendo io" crea una riga in `prestiti` con `per_adulto = true`, `adulto` (id
  dell'insegnante) e `adulto_nome` (copia del nome al momento del prestito), senza bambino. Il vincolo
  `prestiti_chi` impone o un bambino o un'insegnante. Ogni insegnante vede i propri; chi cataloga vede tutti.
- **Perché:** disponibilità, riconsegna, scadenze e "una copia, un prestito" funzionano uguali senza duplicare
  codice; nessun dato dei bambini coinvolto.
- **Alternative:** tabella separata per gli adulti (doppio lavoro su catalogo e riconsegna); tessera finta
  "Insegnante" in una classe finta (confonde le classi e le statistiche).
- **Da tenere d'occhio:** il nome dell'insegnante resta nel prestito anche se cambia nome o viene cancellata
  (è un adulto della scuola: va bene, ed è cancellato dalla pulizia dopo 12 mesi); senza nome nel profilo si
  legge solo "Insegnante" (revisione 19/12, N8).

## D13 · Libri senza codice a barre: codice collegato al primo prestito
- **Decisione (19/12/2026):** un libro catalogato senza ISBN può ricevere il codice la prima volta che
  un'insegnante lo scansiona per un prestito (`collega_isbn`); in alternativa si presta cercandolo per titolo.
- **Perché:** molti libri vecchi o donati non hanno codice in catalogo ma ce l'hanno stampato; così si "aggiusta"
  il catalogo lavorando, senza una giornata di ricatalogazione.
- **Alternative:** solo ricerca per titolo (più lento a ogni prestito); collegamento solo da parte della
  bibliotecaria (più sicuro, ma rimanda il problema).
- **Da tenere d'occhio:** un tocco sbagliato lega per sempre il codice al libro sbagliato → servono conferma,
  elenco filtrato e "Togli il codice a barre" nella scheda (revisione 19/12, N1). Se gli errori capitano,
  ripiegare sull'alternativa "solo la bibliotecaria collega".

---

Decisioni sulle prove automatiche e sulla CI/CD (19–21/12/2026)

## D14 · Prove sul sito vero con un Supabase finto
- **Decisione:** le prove aprono `sito/` con un piccolo server locale e sostituiscono `vendor.js` con
  `tester/fake-vendor.js` (database Supabase in memoria che imita regole e funzioni, scanner e QR finti);
  Google Libri e Open Library sono finti. Orologio fermo alle 10 di oggi.
- **Perché:** nessun rischio per i dati veri dei bambini e della scuola; nessuna chiave segreta in CI; prove veloci e
  ripetibili; si possono provare casi difficili (rete lenta, errori del database, due persone insieme).
- **Alternative:** un progetto Supabase di prova (più realistico, ma un secondo progetto da tenere allineato e
  chiavi da proteggere); prove sul database vero (vietato: dati dei minori).
- **Da tenere d'occhio:** il database finto va aggiornato a mano quando cambiano `schema.sql` o le funzioni: le regole
  vere del database **non** sono provate dalla CI (solo B102 legge il file SQL).

## D15 · Un solo workflow: prove, dashboard e pubblicazione insieme
- **Decisione:** `.github/workflows/sito.yml` con i job `prove`, `prove-java`, `dashboard`, `pubblica`, `semaforo`.
  Il sito si pubblica **anche se una prova fallisce**; il semaforo rosso avvisa. Dashboard pubblicata in `/prove/`
  sullo stesso GitHub Pages.
- **Perché:** l'utente vede sempre i risultati in una pagina semplice, senza entrare in GitHub; una correzione urgente
  dell'app non resta bloccata da una prova da aggiornare.
- **Alternative:** bloccare la pubblicazione se le prove falliscono (più sicuro, ma blocca il lavoro di una principiante);
  dashboard su un servizio esterno (un account in più).
- **Da tenere d'occhio:** prima di dire alle insegnanti "ricaricate", guardare che la dashboard sia verde.

## D16 · Analisi d'impatto, prove fumo e giro notturno
- **Decisione:** a ogni push girano solo le batterie toccate (sezioni di `app.js` e tabella dei file in
  `tester/batterie.json`) più 6 prove fumo; ogni notte e a mano gira tutto. La dashboard tiene 7 giorni di storia
  (`prove/storia.json` riletto dal sito pubblicato).
- **Perché:** giri più corti a ogni modifica; il giro notturno ripara quello che l'analisi d'impatto avesse saltato.
- **Da tenere d'occhio:** una sezione nuova di `app.js` va aggiunta a `batterie.json` ("codice"), altrimenti fa girare
  tutto; un `.feature` o file di passi nuovo va aggiunto in "file" e "prove". Il workflow non parte per modifiche
  solo a `supabase/` o `docs/`: una modifica allo schema si prova al giro notturno o lanciandolo a mano.

## D17 · BDD con Cucumber/Gherkin per Prestiti e Riconsegna
- **Decisione:** le batterie 🤝 Prestiti e ↩️ Riconsegna sono scenari Gherkin (parole chiave in inglese, frasi in
  italiano, un solo `When` per scenario, tag `@Bnn`, `@AC-nn.m`, `@fumo`); le altre restano in `run-tests.js` finché
  l'utente non chiede di convertirle. Node 22 obbligatorio (Cucumber 13).
- **Perché:** gli scenari si leggono come i requisiti di Giovanna; è anche una palestra per imparare
  (`docs/impara-test-automation.md`).

## D18 · Copia Java della batteria Riconsegna
- **Decisione:** `tester-java/` (Maven, Cucumber-JVM, JUnit 5, PicoContainer, Playwright Java) con lo stesso
  `riconsegna.feature`, sullo stesso sito e lo stesso database finto; gira sempre tutta in parallelo (job `prove-java`)
  ed è una sezione a parte della dashboard.
- **Perché:** scopo didattico (struttura tipica dei progetti aziendali, IntelliJ).
- **Da tenere d'occhio:** due copie dello stesso `.feature` da tenere uguali; niente triage per Java.

## D19 · Triage dei fallimenti: regole prima, AI solo come consiglio
- **Decisione:** `tester/triage.js` gira dopo le prove: regole fisse (R1–R13) + una ripetizione delle fallite per
  riconoscere le instabili + parere facoltativo di un modello gratuito di **GitHub Models** (`openai/gpt-4.1-mini`,
  con il `GITHUB_TOKEN` del workflow, permesso `models: read`). Non cambia mai l'esito né il codice.
- **Perché:** le prove devono restare deterministiche; l'AI aiuta a capire "di chi è la colpa" senza decidere.
  Gratis, nessuna chiave da gestire.
- **Alternative:** AI dentro le prove (risultati non ripetibili); modelli a pagamento (costi e chiavi).
- **Da tenere d'occhio:** limiti d'uso del piano gratuito; al modello va solo il testo di prove ed errori (nessun dato
  personale: le prove usano dati finti); la parte AI non è ancora stata vista funzionare su un giro reale con
  fallimenti (da provare su un ramo che non pubblica).
