# Revisione di robustezza – Biblioteca di scuola

Autore: Donato (architetto) · 18 dicembre 2026
Materiale controllato: `sito/app.js` (942 righe), `sito/index.html`, `supabase/schema.sql`,
più lo stato reale del database (consigli di sicurezza di Supabase, regole dello storage "copertine").

Gravità: **alta** = blocca il lavoro o dà un risultato sbagliato in un caso normale;
**media** = succede in casi meno frequenti o crea confusione; **bassa** = rifinitura o difesa in più.

---

## Riepilogo

| # | Gravità | Problema in breve |
|---|---|---|
| 1 | alta | Ricaricando la pagina su "Scansiona" o "Tessere" l'app resta **bianca** |
| 2 | alta | Un'insegnante non riesce a prestare un libro con più copie se una copia è in prestito a un'altra classe |
| 3 | alta | Con il link di conferma email (o di nuova password) aperto su un altro telefono/browser non succede niente |
| 4 | media | Se il salvataggio si interrompe a metà, riprovando esce "Questo libro è già in catalogo" e la copia non si aggiunge |
| 5 | media | Fotocamera ancora accesa quando si apre la foto della copertina (alcuni Android falliscono o ricaricano la pagina) |
| 6 | media | La fotocamera può restare accesa in sottofondo dopo aver cambiato pagina |
| 7 | media | Ricerca del libro senza tempo massimo: "Cerco il libro…" può restare per sempre |
| 8 | media | Errori del database ignorati in molti punti: messaggi sbagliati invece di "problema di rete" |
| 9 | media | Utente disattivato o sessione scaduta mentre usa l'app: liste vuote e messaggi poco chiari |
| 10 | media | Codice della scuola indovinabile per tentativi (6 caratteri, tentativi illimitati) |
| 11 | media | Un'insegnante può "prendersi" qualsiasi classe e chiuderla o cambiarle l'anno |
| 12 | media | Storico dei prestiti conservato per sempre (privacy dei minori) |
| 13 | media | Le copertine esterne fanno arrivare a Google/Open Library l'indirizzo IP dei telefoni dei bambini |
| 14 | media | Doppio tocco su "Nuovo bambino" crea due tessere |
| 15 | media | Prestito in contemporanea sulla stessa copia: messaggio sbagliato "Questo libro è già in catalogo" |
| 16 | bassa | Prestazioni: regole del database ricalcolate riga per riga; ricerca ridisegna 300 libri a ogni lettera |
| 17 | bassa | Altre rifiniture (elenco in fondo) |

Cose **già fatte bene** (da non toccare): tutto il testo arriva nella pagina con `textContent`/nodi di testo
(nessun `innerHTML`: niente XSS); le copertine si caricano solo da indirizzi `https://`; i permessi veri
stanno nel database (RLS + funzioni con controllo del ruolo), quindi un utente disattivato non può fare danni
anche se il suo telefono "crede" di essere ancora attivo; due prestiti sulla stessa copia sono impossibili
(indice unico); numeri di copia e di tessera assegnati con blocco (niente doppioni); nessun nome dei bambini;
codice della tessera casuale (12 caratteri esadecimali, non indovinabile a mano); bottone "Salva" della
catalogazione disattivato durante il salvataggio; fotocamera negata gestita con un messaggio chiaro.

---

## 1. Pagina bianca ricaricando su "Scansiona" o "Tessere" — ALTA

- **Cosa vede l'utente:** l'insegnante usa lo scanner, chiude il browser, lo riapre (o tocca "ricarica"):
  la pagina resta vuota. Succede sempre, perché l'app scrive `#scansiona` nell'indirizzo.
- **Dove:** `app.js` riga 266 (lo stato `S` non ha `opts`), poi righe 474, 625, 639, 749 leggono `S.opts.modo`,
  `S.opts.bimbo`, `S.opts.classe`. All'avvio (riga 937) la vista viene presa dall'indirizzo ma `S.opts` è
  `undefined` → errore JavaScript → niente disegnato.
- **Correzione:** riga 266, aggiungere `opts: {}` allo stato iniziale:
  `var S = { session: null, profilo: null, recupero: false, vista: "catalogo", opts: {}, classi: [], mie: [], filtroEta: "", cerca: "" };`
  In più, per sicurezza, in `disegna()` racchiudere `$app.appendChild(f())` in `try { … } catch (e) { $app.appendChild(h("p",{class:"msg no"},"Qualcosa non è andato: ricarica la pagina.")); console.error(e); }`.

## 2. Prestito impossibile per l'insegnante se un'altra classe ha già una copia — ALTA

- **Cosa vede l'utente:** il libro ha 2 copie; la copia n.1 è in prestito alla classe Volpe. Un'insegnante
  della classe Rana scansiona lo stesso libro: compare "Questa copia è già in prestito" anche se la copia n.2 è libera.
- **Dove:** `app.js` righe 648-653. La scelta della copia libera è fatta sul telefono leggendo `prestiti`,
  ma la regola `pre_leggi` (`schema.sql` riga 279) fa vedere all'insegnante solo i prestiti delle **sue**
  classi: la copia n.1 sembra libera e il database la rifiuta. Per il bibliotecario funziona (vede tutto).
- **Correzione:** spostare la scelta della copia nel database, con una sola chiamata:
  ```sql
  create or replace function public.presta_libro(libro_id bigint, bambino_id bigint) returns public.prestiti
  language plpgsql security definer set search_path = public as $$
  declare cp bigint; p public.prestiti; cl bigint;
  begin
    if not public.sono_staff() then raise exception 'Non hai i permessi'; end if;
    select classe into cl from public.bambini where id = bambino_id;
    if cl is null then raise exception 'Tessera non trovata'; end if;
    if not public.mia_classe(cl) then raise exception 'Questa tessera non è di una tua classe'; end if;
    perform pg_advisory_xact_lock(2, libro_id::int);
    select c.id into cp from public.copie c
     where c.libro = libro_id and c.stato = 'ok'
       and not exists (select 1 from public.prestiti x where x.copia = c.id and x.restituito_il is null)
     order by c.numero limit 1;
    if cp is null then raise exception 'Tutte le copie sono in prestito'; end if;
    insert into public.prestiti (copia, bambino, insegnante, scadenza)
    values (cp, bambino_id, auth.uid(), current_date + (select giorni_prestito from public.impostazioni where id = 1))
    returning * into p;
    return p;
  end $$;
  revoke all on function public.presta_libro(bigint, bigint) from public, anon;
  grant execute on function public.presta_libro(bigint, bigint) to authenticated;
  ```
  e in `app.js` sostituire le righe 648-653 con `var r = await sb.rpc("presta_libro", { libro_id: l.data.id, bambino_id: bimbo.id });`
  (aggiungere in `errMsg` la frase "Tutte le copie sono in prestito" con il suggerimento della riconsegna).

## 3. Conferma email / nuova password aperte su un altro dispositivo — ALTA (per la facilità d'uso)

- **Cosa vede l'utente:** si registra dal computer di scuola, apre l'email sul telefono e tocca il link:
  si apre il catalogo come se nulla fosse, nessun messaggio. Con "Password dimenticata" è peggio: non compare
  la pagina per scegliere la nuova password e resta bloccata.
- **Dove:** `app.js` riga 265 (`flowType: "pkce"`): con questo metodo il link funziona solo nello **stesso
  browser** dove è stata fatta la richiesta. Gli errori che Supabase mette nell'indirizzo
  (`?error_description=…` o `#error=…`) non vengono mai mostrati (riga 935-941).
- **Correzione (due parti):**
  1. All'avvio leggere gli errori dall'indirizzo e mostrare un messaggio chiaro:
     se c'è `error_description` → toast "Email confermata! Ora entra con email e password" (per la conferma
     l'email risulta comunque confermata) oppure "Il link è scaduto o è stato aperto su un altro telefono:
     richiedilo di nuovo da qui" (per la password); poi pulire l'indirizzo con `history.replaceState`.
  2. Per la password: in Supabase → Authentication → Email Templates → "Reset password" usare un link con
     `{{ .TokenHash }}` (`{{ .SiteURL }}?token_hash={{ .TokenHash }}&type=recovery`) e nel sito chiamare
     `sb.auth.verifyOtp({ token_hash, type: "recovery" })`: funziona su qualsiasi dispositivo.
     Stessa cosa si può fare per la conferma (`type: "email"`).

## 4. Salvataggio interrotto a metà → "Questo libro è già in catalogo" — MEDIA

- **Cosa vede l'utente:** rete debole; tocca "Salva", il libro viene creato ma la copia no (errore di rete).
  Ritocca "Salva": esce "Questo libro è già in catalogo" e non riesce ad aggiungere la copia. Nel catalogo
  il libro appare con "0 copie / Non disponibile".
  Stessa cosa se due insegnanti catalogano lo stesso libro nello stesso momento.
- **Dove:** `app.js` righe 548-557: dopo l'inserimento l'`id` non viene ricordato; il secondo tentativo reinserisce.
- **Correzione:** dopo la riga 553 aggiungere `b.id = id; esiste = true;` (così il nuovo tentativo aggiunge
  solo la copia). Se l'inserimento fallisce con il codice `23505` e il libro ha un ISBN, rileggere l'id
  (`select id from libri where isbn = …`) e continuare con `aggiungi_copia`. Meglio ancora: una sola funzione
  nel database `cataloga_libro(...)` che crea libro (se manca) e copia nella stessa transazione.

## 5. Fotocamera accesa mentre si scatta la foto della copertina — MEDIA

- **Cosa vede l'utente:** tocca "📸 Aggiungi foto della copertina": su alcuni Android l'app fotocamera dice
  "fotocamera in uso" oppure, tornando, il browser ha ricaricato la pagina e la scheda del libro è sparita.
- **Dove:** `app.js` righe 526-528 e 223-224: lo scanner è solo "in pausa" (riga 503, un'etichetta), ma la
  fotocamera resta aperta mentre si apre `<input capture>`.
- **Correzione:** in `scegliFoto()` chiamare `stopScan()` prima di `inp.click()`; nella scheda, dopo
  "Salva"/"Annulla", ridisegnare il pannello (`vai("scansiona", { modo: "cataloga" })`) che riaccende lo scanner.
  Ricordarsi anche `URL.revokeObjectURL` dell'anteprima (riga 529).

## 6. Fotocamera che resta accesa in sottofondo — MEDIA

- **Cosa vede l'utente:** apre "Scansiona", e prima che la fotocamera parta tocca "Prestiti": la lucina
  della fotocamera resta accesa, la batteria cala; in rari casi un codice letto "di nascosto" fa partire un'azione.
- **Dove:** `app.js` righe 243-256: `stopScan()` ferma solo lo scanner già pronto; quello che sta ancora
  partendo (attesa del permesso) si registra dopo, quando la pagina è già cambiata.
- **Correzione:** dopo `await reader.decodeFromConstraints(...)`, se `!document.body.contains(video)` chiamare
  subito `ctl.stop()` e non salvarlo in `scanCtl`; altrimenti fermare il vecchio `scanCtl` prima di sostituirlo.
  Fermare lo scanner anche quando la pagina va in secondo piano (`document.addEventListener("visibilitychange", …)`).

## 7. "Cerco il libro…" senza fine — MEDIA

- **Dove:** `app.js` righe 144-187 (`fetch` verso Google Libri / Open Library senza tempo massimo).
- **Cosa vede l'utente:** con rete lenta o Open Library lenta (succede spesso) aspetta per minuti, lo scanner è in pausa.
- **Correzione:** funzione `fetchT(url, ms)` con `AbortController` e 7 secondi; dopo il tempo passa alla fonte
  successiva e alla fine mostra la scheda "Scrivi tu titolo e autore".

## 8. Errori del database ignorati — MEDIA

- **Dove:** `app.js` righe 276-277 (`caricaProfilo`), 281-284 (`caricaClassi`), 505 (libro già presente),
  592 (`bimboDaCodice`), 608, 667, 689-692, 833: si legge `r.data` senza guardare `r.error`.
- **Cosa vede l'utente:** con rete assente: "Tessera non trovata", "Nessun libro in prestito", oppure
  (riga 505) il libro già in catalogo viene trattato come nuovo; se fallisce `caricaProfilo` l'insegnante
  si ritrova nel catalogo pubblico come se non fosse entrata.
- **Correzione:** una funzione unica `function ok(r) { if (r.error) throw r.error; return r.data; }` usata
  ovunque, con `try/catch` che mostra `errMsg(e)`; in `caricaProfilo` se c'è errore non azzerare il profilo
  ma mostrare "Non riesco a collegarmi: controlla la connessione" con il pulsante "Riprova".

## 9. Sessione scaduta / utente disattivato mentre usa l'app — MEDIA

- **Sicurezza:** a posto. Il database controlla il profilo a ogni richiesta (`mio_ruolo()` legge `attivo`),
  quindi un utente disattivato non può più leggere né scrivere, anche se il telefono resta aperto.
- **Cosa vede l'utente:** liste vuote senza spiegazione, oppure "Non hai i permessi per farlo"; con la sessione
  scaduta (telefono rimasto in tasca offline) compare il testo inglese "JWT expired".
- **Dove:** `app.js` righe 72-85 (`errMsg`) e 925-934 (non si ricarica il profilo quando si torna all'app).
- **Correzione:** in `errMsg` tradurre `/JWT expired|invalid JWT|refresh token/i` in "La sessione è scaduta:
  entra di nuovo." e mandare alla pagina di accesso; quando si riceve "Non hai i permessi" ricaricare il profilo
  (`aggiornaSessione(S.session)` + `disegna()`), così l'utente vede "il tuo account non è attivo";
  ricaricare il profilo anche su `visibilitychange` (quando si riapre l'app).

## 10. Codice della scuola indovinabile per tentativi — MEDIA

- **Dove:** `schema.sql` riga 11 (codice di 6 caratteri esadecimali = circa 16 milioni di combinazioni) e
  righe 66-75 (`entra_con_codice` senza limite di tentativi). Chiunque può registrarsi con una sua email e
  poi provare codici a raffica con un programma.
- **Cosa succede:** in qualche giorno di tentativi automatici un estraneo diventerebbe "insegnante" e vedrebbe
  le tessere (anonime) e i prestiti. Nessun nome di bambino è esposto, ma è comunque un accesso non voluto.
- **Correzione:** (a) codice di almeno 8 caratteri lettere+numeri (l'amministratore lo cambia in "Altro");
  (b) contare i tentativi: colonna `tentativi_codice int default 0` e `ultimo_tentativo timestamptz` in `profili`,
  e in `entra_con_codice` rifiutare dopo 5 errori in un'ora; (c) in alternativa più sicura: i nuovi utenti
  restano "non attivi" finché l'amministratore non li attiva (c'è già la spunta "Attivo").

## 11. Insegnante che modifica o chiude classi non sue — MEDIA

- **Dove:** `schema.sql` riga 255 (`mc_aggiungi`: un'insegnante può segnarsi su **qualsiasi** classe) e
  riga 250 (`cl_modifica`: chi ha la classe "sua" può cambiare `anno`, `sezione`, `attiva`).
- **Cosa succede:** un'insegnante, anche per errore tramite chiamate dirette, può chiudere la classe di un'altra
  (le tessere spariscono dall'elenco) o vedere i prestiti di tutte le classi.
- **Correzione:** `cl_modifica` solo per chi cataloga: `using (public.posso_catalogare()) with check (public.posso_catalogare())`
  (l'app mostra "Fine anno" già solo a loro). Per `mie_classi` decidere: va bene così (scuola piccola, fiducia)
  oppure l'assegnazione la fa il bibliotecario. Consiglio: lasciarla libera ma registrare chi si è aggiunto e quando.

## 12. Storico dei prestiti per sempre — MEDIA (privacy dei minori)

- **Dove:** tabella `prestiti` (`schema.sql` riga 173): i prestiti restituiti restano per sempre, collegati
  alla tessera. Con l'elenco cartaceo si risale a cosa ha letto ogni bambino negli anni.
- **Correzione:** regola di conservazione: a fine anno scolastico cancellare i prestiti restituiti da più di
  12 mesi (o togliere il collegamento al bambino tenendo solo il conteggio per le statistiche), e cancellare le
  tessere delle classi chiuse. Si può fare con un pulsante "Pulizia di fine anno" per l'amministratore, o con
  `pg_cron` (gratuito su Supabase). Scriverlo anche nell'informativa privacy della scuola.

## 13. Copertine esterne e IP dei bambini — MEDIA (privacy)

- **Dove:** `app.js` righe 95-111: il catalogo pubblico, aperto dai bambini, carica le copertine da
  `books.google.com` e `covers.openlibrary.org`. Ogni immagine fa conoscere a quei servizi l'indirizzo IP del
  dispositivo (il `no-referrer` c'è già, bene).
- **Correzione consigliata:** al momento della catalogazione salvare **sempre** la copertina nello storage
  "copertine" (foto scattata, oppure – se possibile – copia dell'immagine trovata), così i bambini scaricano
  solo da Supabase (UE). In alternativa minima: scriverlo nell'informativa. Aggiungere anche un controllo nel
  database sugli indirizzi ammessi: `check (copertina = '' or copertina ~ '^https://(dbmbudlxtdbmcjdjcsdz\.supabase\.co|books\.google\.com|covers\.openlibrary\.org)/')`.

## 14. Doppio tocco su "Nuovo bambino" — MEDIA

- **Dove:** `app.js` righe 612-617 e 815-818: il pulsante non si disattiva durante la chiamata.
- **Cosa vede l'utente:** due tessere nuove (es. Volpe 14 e Volpe 15) e confusione sull'elenco cartaceo.
- **Correzione:** `btn.disabled = true` prima di `sb.rpc("nuovo_bambino")`, riattivato alla fine; stessa cosa
  per i pulsanti "↩️" (righe 672, 730) e per "Passa in …ª" (riga 824).

## 15. Messaggio sbagliato nel prestito simultaneo — MEDIA

- **Dove:** `app.js` riga 82: qualsiasi `duplicate key` diventa "Questo libro è già in catalogo". Se due
  insegnanti prestano la stessa copia nello stesso istante, il database blocca giustamente il secondo
  (indice `una_copia_un_prestito`), ma il messaggio è sbagliato.
- **Correzione:** prima della riga 82 aggiungere
  `if (/una_copia_un_prestito/.test(m)) return "Questa copia è appena stata prestata: riprova.";`
  (con la funzione del punto 2 il caso diventa quasi impossibile).

## 16. Prestazioni con 1000+ libri e 2000 bambini — BASSA

- Funzione `catalogo()`: con ~1000 libri è veloce (indici su `copie(libro, numero)` e prestiti aperti già presenti).
  Scarica circa 300 KB alla prima apertura: va bene.
- **Regole RLS** (`schema.sql` righe 235-280): `public.sono_staff()` viene ricalcolata per **ogni riga**.
  Correzione consigliata da Supabase: scrivere `using ((select public.sono_staff()))` (stessa cosa per
  `posso_catalogare()`, `sono_admin()`, `auth.uid()`), così si calcola una volta per richiesta.
- Manca un indice su `prestiti(bambino)` (usato in "Libri di Volpe 13", riga 667):
  `create index if not exists prestiti_bambino on public.prestiti (bambino) where restituito_il is null;`
- `app.js` riga 377: la ricerca ridisegna fino a 300 schede a ogni lettera digitata; su telefoni vecchi
  scatta. Correzione: attendere 200 ms dall'ultima lettera (`clearTimeout/setTimeout`).
- `vistaPrestiti` (riga 722) non pagina: oltre 1000 prestiti aperti l'elenco si taglia senza avviso.
  Improbabile, ma basta usare `.range()` come per il catalogo.

## 17. Rifiniture — BASSA

- **Stampa tessere** (righe 843-851): funziona (QR su canvas, colori forzati in stampa). Sulla tessera
  è stampata la classe (es. "4ª"): l'anno dopo la tessera stampata resta con la classe vecchia (il QR però
  funziona). Suggerimento: stampare solo animale + numero + sezione. Il `prompt` "dal numero…" non è comodo
  sul telefono: meglio due pulsanti "Tutte" / "Solo le nuove".
- **Fotocamera negata** (riga 258): messaggio chiaro; aggiungere un pulsante "Riprova" e, quando è
  "NotReadableError", il testo "La fotocamera è usata da un'altra app: chiudila e riprova".
- `prompt()` per scrivere l'ISBN (riga 496) è bloccato in alcuni browser interni (es. aperto da WhatsApp):
  meglio un campo nella pagina.
- Copertine sostituite: il vecchio file resta nello storage (riga 214). Poco spazio (circa 40 KB l'una), si può
  lasciare. Nota: la regola di cancellazione nello storage esiste, ma senza una regola di lettura (`select`) su
  `storage.objects` la cancellazione dall'app potrebbe non funzionare; se servirà, aggiungere la `select` per chi cataloga.
- `libri.creato_da` è scrivibile dal telefono (grant riga 290): meglio `default auth.uid()` e toglierlo dal grant.
- Lock condivisi: `pg_advisory_xact_lock(c)` per classi e `(l)` per libri usano lo stesso spazio di numeri
  (classe 5 e libro 5 si aspettano a vicenda per un attimo). Innocuo; si può usare la forma a due numeri
  `pg_advisory_xact_lock(1, c::int)` / `(2, l::int)`.
- `restituisci()` permette a qualsiasi insegnante di chiudere qualsiasi prestito: va bene (al banco della
  biblioteca serve), ma registrare chi ha fatto la riconsegna (`restituito_da uuid`).
- `presta()` non controlla che la classe del bambino sia ancora attiva.
- Supabase → Authentication: attivare la "protezione password rubate" (avviso del consulente di sicurezza;
  disponibile dal piano Pro – sul piano gratuito chiedere password di almeno 8 caratteri).
- Nuove funzioni create in futuro sono eseguibili da `anon` per impostazione di Supabase: aggiungere una volta
  `alter default privileges in schema public revoke execute on functions from anon, public;`.
- `index.html`: aggiungere una Content-Security-Policy in `<meta>` (GitHub Pages non permette intestazioni):
  `default-src 'self'; img-src 'self' https: blob: data:; connect-src 'self' https://dbmbudlxtdbmcjdjcsdz.supabase.co wss://dbmbudlxtdbmcjdjcsdz.supabase.co https://www.googleapis.com https://openlibrary.org; style-src 'self' 'unsafe-inline'; script-src 'self'; font-src 'self'`
  (da provare: se la libreria dello scanner usa `wasm` serve `'wasm-unsafe-eval'`).
- Consulente di sicurezza Supabase: segnala che `catalogo()` è eseguibile da `anon` e le altre funzioni da
  `authenticated`. È **voluto**: `catalogo()` restituisce solo dati dei libri e tutte le altre controllano il ruolo dentro.

---

## Ordine di lavoro consigliato

1. Punto 1 (una riga) e punto 15 (una riga) – subito.
2. Punto 2 (funzione `presta_libro`) e punto 4 – prima di iniziare i prestiti veri.
3. Punti 3, 5, 6, 7, 8, 9, 14 – prima di dare l'app a tutte le insegnanti.
4. Punti 10, 11 (sicurezza) – prima di distribuire il codice della scuola.
5. Punti 12, 13 (privacy) – da decidere con la dirigenza e scrivere nell'informativa.
6. Il resto quando c'è tempo.
