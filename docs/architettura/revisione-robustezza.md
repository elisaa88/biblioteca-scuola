# Revisione di robustezza – Biblioteca di scuola

Autore: Donato (architetto) · 18 dicembre 2026
Materiale controllato: `sito/app.js` (942 righe), `sito/index.html`, `supabase/schema.sql`,
più lo stato reale del database (consigli di sicurezza di Supabase, regole dello storage "copertine").

> **Stato al 22/12/2026 (Donato).** Dopo la seconda revisione (19/12) **non** sono cambiati né l'app (`sito/app.js`,
> ultimo cambio 949ef1e del 19/12) né `supabase/schema.sql`: sono cambiate solo prove, CI e documenti. Quindi:
> - punti della prima revisione ancora aperti: **10** (codice della scuola) e parte del **17**;
> - punti **N1–N12** della seconda revisione: tutti **ancora aperti**. Unico passo avanti su N7: salvando le
>   impostazioni l'app accetta solo codici da 8 a 16 lettere o numeri, ma il codice in uso va cambiato dall'amministratrice
>   e `entra_con_codice` non limita ancora i tentativi;
> - nuove osservazioni sulla pipeline: vedi "Terza revisione" in fondo.
> Il database vero **non** è stato ricontrollato il 22/12.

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

---
---

# Seconda revisione – novità dopo il 18/12

Autore: Donato (architetto) · 19 dicembre 2026
Materiale controllato: diff da `3489ebd` a `949ef1e` (`sito/app.js`, `sito/index.html`, `supabase/schema.sql`,
`supabase/functions/copia-copertina/index.ts`, `.github/workflows/sito.yml`) e il database vero
(funzioni, regole RLS, permessi sulle colonne, vincoli, bucket, consulente di sicurezza, funzione edge pubblicata).
Solo lettura: nessuna modifica al database né al sito.

Gravità: **urgente** = dato sbagliato o rovinato in un caso normale; **consigliato** = scomodo, confuso o
rischio basso ma reale; **facoltativo** = rifinitura.

## Stato dei punti della prima revisione

Risolti: 1 (pagina bianca), 2 (`presta_libro` nel database), 3 (link email: ora metodo "implicit" + messaggio
di link scaduto), 4, 5, 6, 7 (`fetchT` 7 s), 8 in parte, 9 in parte, 11 (`cl_modifica` solo per chi cataloga),
12 (`pulizia_privacy`), 13 (copertine solo dal nostro archivio), 14 (`unaVolta` su tutti gli `onclick`),
15, 16 (regole con `(select …)` e indici), parte del 17 (`creato_da` dal database, privilegi predefiniti tolti ad `anon`).
**Ancora aperti:** 10 (codice della scuola di 6 caratteri senza limite di tentativi – controllato sul database:
`entra_con_codice` invariata), 17 (protezione password rubate, `presta_libro` non controlla se la classe è attiva,
regola di lettura dello storage, CSP).

## Riepilogo delle novità

| # | Gravità | Problema in breve |
|---|---|---|
| N1 | urgente | Un'insegnante può dare per sbaglio il codice a barre al libro sbagliato (`collega_isbn`), senza conferma e senza modo di annullare |
| N2 | urgente | Riconsegna: l'insegnante non vede i prestiti delle altre classi → con due copie fuori chiude il prestito sbagliato; i libri di altre classi "non risultano in prestito" |
| N3 | consigliato | Riconsegna con la fotocamera: il libro ancora inquadrato fa sparire il "✅ Riconsegnato" e scrive "non risulta in prestito"; errori di rete scambiati per "non è in catalogo" |
| N4 | consigliato | Dopo il prestito si torna al passo 1: per il secondo libro dello stesso bambino bisogna ri-scegliere classe e bambino |
| N5 | consigliato | "Cercalo per titolo" nel prestito: non dice quali libri sono disponibili, si ferma a 1000 libri, la ricerca non ignora gli accenti |
| N6 | consigliato | Le copertine dei libri tolti (e quelle sostituite) restano online: manca la regola di lettura sullo storage, la cancellazione dal telefono non fa niente |
| N7 | consigliato | Codice della scuola (punto 10): ora conta di più, perché un'insegnante può collegare codici, prendere libri a suo nome e chiudere prestiti di tutti |
| N8 | consigliato | Prestiti "Lo prendo io" di insegnanti senza nome: tutti risultano "Insegnante", non si sa chi ha il libro |
| N9 | facoltativo | Funzione `copia-copertina`: due chiamate insieme lasciano un file orfano; i redirect non sono ricontrollati |
| N10 | facoltativo | Copertine perse con la migrazione: i libri catalogati prima non hanno più copertina |
| N11 | facoltativo | "Copia persa" chiude il prestito come se fosse stato riconsegnato |
| N12 | facoltativo | Altre rifiniture (elenco in fondo) |

Cose **fatte bene** nelle novità: tutte le funzioni nuove (`collega_isbn`, `copie_libro`, `segna_copia`,
`togli_copia`, `togli_libro`, `presta_a_me`, `pulizia_privacy`) sono `security definer` con `search_path` fisso,
controllano il ruolo dentro e – verificato sul database – **non** sono eseguibili da `anon`; `copie_libro` mostra
il bambino solo alle insegnanti della sua classe ("a un'altra classe" alle altre); il vincolo `prestiti_chi`
impedisce prestiti senza nessuno o con bambino e insegnante insieme; il vincolo `libri_copertina_nostra` rende
impossibile (anche con chiamate dirette) mettere copertine esterne → nessun IP dei bambini verso Google/Open Library;
il bucket accetta solo JPEG fino a 400 KB; la funzione edge controlla `posso_catalogare` con il token dell'utente,
ha l'elenco dei siti ammessi, tempo massimo 8 s, controllo di tipo e dimensione, CORS solo dal nostro sito, e la
versione pubblicata è identica a quella nel repository; `presta_libro`, `presta_a_me` e `aggiungi_copia` usano lo
stesso blocco per libro (niente doppi prestiti della stessa copia); `togli_copia`/`togli_libro` rifiutano copie in
prestito; ogni pulsante ignora il doppio tocco; `?v=` nel workflow fa scaricare ai telefoni la versione nuova.

---

## N1. Codice a barre collegato al libro sbagliato — URGENTE

- **Cosa succede:** un'insegnante scansiona un libro che non è in catalogo (o che la bibliotecaria ha catalogato
  con un altro ISBN, per esempio un'altra edizione). L'app mostra l'elenco di **tutti** i libri catalogati senza
  codice e dice "toccalo". Se ne tocca uno sbagliato (elenchi lunghi, titoli simili), `collega_isbn` scrive per
  sempre quel codice sul libro sbagliato e fa subito il prestito. Da quel momento: ogni scansione di quel codice
  presta il titolo sbagliato; quando la bibliotecaria catalogherà il libro vero, l'app dirà "È già in catalogo:
  diventa la copia n. 2" e aggiungerà la copia **al libro sbagliato**. Nell'app non c'è modo di togliere il codice.
- **Dove:** `app.js` righe 807-834 (`senzaCodice`, tocco singolo alla riga 821-822); `schema.sql`
  `collega_isbn` (eseguibile da qualsiasi insegnante, nessuna traccia di chi l'ha fatto).
- **Correzione:**
  1. Riga 822: prima di `collega_isbn` chiedere conferma con il titolo:
     `if (isbn && !confirm("Il codice " + isbn + " è proprio di \"" + b.titolo + "\"? Lo salvo per sempre su questo libro.")) return;`
  2. Mostrare l'elenco dei libri senza codice **solo dopo** che l'insegnante ha scritto almeno 2 lettere del titolo
     (non tutto l'elenco subito), così sceglie tra pochi titoli giusti.
  3. Nella scheda del libro (`vistaLibro`, solo per chi cataloga), se il libro ha ISBN, pulsante
     "Togli il codice a barre" → `sb.from("libri").update({ isbn: null }).eq("id", b.id)` (permesso già dato dal
     database: colonna `isbn` aggiornabile da chi cataloga).
  4. Nel database, registrare chi ha collegato: `alter table libri add column isbn_collegato_da uuid;` e in
     `collega_isbn` `update … set isbn = codice, isbn_collegato_da = auth.uid() …`. Facoltativo: permettere il
     collegamento solo a chi cataloga e, per le insegnanti, fare solo il prestito senza salvare il codice.

## N2. Riconsegna di libri di altre classi — URGENTE

- **Cosa succede:** al banco della biblioteca un'insegnante (non bibliotecaria) riceve i libri. Le regole
  (`pre_leggi`) le fanno vedere solo i prestiti delle **sue** classi:
  (a) scansiona un libro prestato a un'altra classe → "non risulta in prestito (o non a una tua classe)": non può
  chiuderlo, anche se il database glielo permetterebbe (`restituisci` vale per tutti);
  (b) caso peggiore: il libro ha 2 copie fuori, una a un suo bambino e una a un'altra classe. Il libro riportato è
  quello dell'altra classe, ma l'app ne vede uno solo e **chiude subito il prestito del suo bambino** (riga 875,
  `if (lista.length === 1) return rendi(lista[0])`). Risultato: il suo bambino risulta senza libro, l'altro ancora con il libro.
- **Dove:** `app.js` righe 856-881 (`pannelloRendi`, lettura da `prestiti`) e l'elenco righe 897-901.
- **Correzione (senza toccare il database):** nella scansione usare `copie_libro`, che vede **tutte** le copie in
  prestito del libro, anche di altre classi (senza dire quale bambino):
  ```js
  var r = await sb.rpc("copie_libro", { libro_id: l.data.id });
  if (r.error) throw r.error;
  var fuori = r.data.filter(function (c) { return c.in_prestito; });
  if (!fuori.length) return res.appendChild(h("p", { class: "msg info" }, "\"" + l.data.titolo + "\" non risulta in prestito."));
  if (fuori.length === 1) return rendi({ copia: fuori[0].copia });
  // più copie fuori: si chiede chi lo riporta
  fuori.forEach(function (c) {
    var chi = c.adulto_nome ? "👩‍🏫 " + c.adulto_nome
      : c.bambino_numero ? (function (cl) { return animale(cl.animale).e + " " + codiceBimbo({ numero: c.bambino_numero }, cl); })(classe(c.classe) || {})
      : "Un bambino di un'altra classe (copia n. " + c.numero + ")";
    res.appendChild(h("button", { class: "item", type: "button", onclick: function () { return rendi({ copia: c.copia }); } }, h("div", { class: "grow" }, h("b", null, chi))));
  });
  ```
  (`rendi` usa già solo `x.copia`.) Per l'elenco sotto la fotocamera si può lasciare "solo le mie classi", ma
  scriverlo chiaramente: "Qui vedi i prestiti delle tue classi: per gli altri inquadra il libro".

## N3. Riconsegna con la fotocamera: messaggi che si sovrascrivono — CONSIGLIATO

- **Cosa vede l'utente:** inquadra il libro → "✅ Riconsegnato". Tiene il libro davanti alla fotocamera ancora
  3 secondi → lo scanner lo rilegge (il blocco dei doppioni dura 2,5 s) → il messaggio diventa "non risulta in
  prestito". Pensa che non abbia funzionato. Con rete assente compare "Questo libro non è in catalogo".
- **Dove:** `app.js` righe 859-879: lo scanner non va in pausa durante l'elaborazione; `l.error` e `r.error`
  non controllati; manca `try/catch` (un errore di rete non mostra niente).
- **Correzione:** all'inizio della funzione `cam.pause(true)` e alla fine (anche in caso di errore)
  `setTimeout(function () { cam.pause(false); }, 1500)`; ricordare l'ultimo ISBN riconsegnato e, se torna entro
  10 secondi, ignorarlo; `if (l.error) throw l.error;` e `try { … } catch (e) { res.appendChild(h("p", { class: "msg no" }, errMsg(e))); }`.

## N4. Secondo libro allo stesso bambino — CONSIGLIATO (facilità d'uso)

- **Cosa vede l'utente:** Volpe 13 prende due libri. Dopo il primo l'app torna a "1 · Chi prende il libro?":
  deve riscegliere la classe e il bambino. La lista "Libri di Volpe 13" e il pulsante "✔ Fatto, prossimo bambino"
  non si vedono quasi mai.
- **Dove:** `app.js` riga 803 (`presta` → `vai(… { fatto })`) e righe 762-764.
- **Correzione:** passare anche chi ha preso il libro: `vai("scansiona", { modo: "presta", fatto: …, ultimo: adulto ? { adulto: true } : { bimbo: bimbo } })`
  e sotto il messaggio verde mettere il pulsante
  `h("button", { class: "btn w", onclick: function () { vai("scansiona", Object.assign({ modo: "presta" }, S.opts.ultimo)); } }, "➕ Un altro libro a " + nome)`.
  Ricordare anche la classe scelta l'ultima volta (`S.ultimaClasse`) e preselezionarla nel menu: per una classe
  intera si risparmiano due tocchi a bambino.

## N5. "Libro senza codice? Cercalo per titolo" — CONSIGLIATO

- **Cosa vede l'utente:** con 100 libri cerca per titolo e lo trova (bene), ma non sa se c'è: tocca un libro
  con tutte le copie fuori e solo dopo legge l'errore. Scrivendo "perche" non trova "Perché…" (accenti).
  Oltre 1000 libri l'elenco si taglia senza avviso.
- **Dove:** `app.js` righe 809-821 (`select … limit(1000)` sulla tabella `libri`).
- **Correzione:** usare `catalogoCache || await leggiCatalogo()` (già paginato e con `disponibili`), filtrare con
  una funzione `norm(s) { return String(s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }`,
  mettere prima i disponibili e mostrare accanto "🟢 c'è" / "🔴 in prestito" (stesso badge del catalogo).
  Per il caso con codice letto (`isbn`) filtrare `!b.isbn`. Stessa funzione `norm` anche nel catalogo e nella riconsegna.

## N6. Copertine che restano online dopo la cancellazione — CONSIGLIATO

- **Cosa succede:** "Togli il libro" e "Cambia la foto" chiedono allo storage di cancellare il vecchio file, ma
  Supabase per cancellare vuole anche il permesso di **lettura** (`select`) su `storage.objects`, che non c'è
  (verificato: esistono solo `copertine_carica` e `copertine_cancella`). La cancellazione fallisce in silenzio
  (`.then(function(){}, function(){})`) e il file resta pubblico. Non è un dato dei bambini, ma una foto
  sbagliata (es. con una mano o un volto) non si riesce più a togliere dall'app.
- **Correzione (SQL, da applicare e copiare in `schema.sql`):**
  ```sql
  drop policy if exists copertine_leggi on storage.objects;
  create policy copertine_leggi on storage.objects for select to authenticated
    using (bucket_id = 'copertine' and (select public.posso_catalogare()));
  ```
  (il bucket è già pubblico per vedere le immagini: questa regola serve solo a elencare/cancellare).
  In `app.js` righe 255 e 451 mostrare un avviso se la cancellazione restituisce errore o 0 file.

## N7. Codice della scuola ancora debole — CONSIGLIATO (sicurezza)

- Punto 10 della prima revisione, ancora aperto (codice di 6 caratteri esadecimali, tentativi illimitati).
  Con le novità un estraneo entrato come "insegnante" potrebbe anche: collegare codici sbagliati ai libri (N1),
  prendere libri a suo nome (`presta_a_me`), chiudere prestiti di tutti (`restituisci`).
- **Correzione:** quella del punto 10: codice di almeno 8 caratteri lettere+numeri e limite di 5 tentativi l'ora;
  oppure nuovi utenti "non attivi" finché l'amministratore non li attiva.

## N8. "Lo prendo io" senza nome — CONSIGLIATO

- **Dove:** `presta_a_me` scrive `adulto_nome = coalesce(nome, 'Insegnante')`; il nome nel profilo è facoltativo.
- **Cosa vede l'utente:** nella scheda del libro e in Riconsegna più righe "👩‍🏫 Insegnante": la bibliotecaria
  non sa chi sollecitare.
- **Correzione:** nella vista del prestito "Lo prendo io", se `S.profilo.nome` è vuoto chiedere il nome prima
  (campo in pagina, salvato con `sb.from("profili").update({ nome }).eq("id", S.session.user.id)`); in
  `presta_a_me` usare come riserva la parte dell'email prima della "@" (dato di un adulto, non di un bambino).

## N9. Funzione `copia-copertina` — FACOLTATIVO

- Due chiamate quasi insieme per lo stesso libro (doppio salvataggio, due bibliotecarie): entrambe vedono
  `copertina` vuota, caricano due file e l'ultima vince → un file orfano. Correzione: riga
  `admin.from("libri").update({ copertina: pub }).eq("id", id).eq("copertina", "")` e, se non aggiorna righe,
  cancellare il file appena caricato.
- `redirect: "follow"`: l'elenco dei siti ammessi è controllato solo sul primo indirizzo (Open Library rimanda ad
  archive.org, quindi serve seguire). Rischio basso (sono siti noti); per rigore: `redirect: "manual"`, leggere
  `Location` e accettare solo `*.archive.org`, `*.googleusercontent.com`.
- Il file viene scaricato tutto prima di controllare la dimensione: controllare prima `content-length` (> 400000 → scarta).
- Il vincolo `libri_copertina_nostra` contiene l'indirizzo del progetto: se un giorno il database venisse
  spostato in un altro progetto Supabase, vincolo e indirizzi delle copertine vanno aggiornati insieme (annotato in D11).

## N10. Copertine dei libri catalogati prima — FACOLTATIVO

- La migrazione ha svuotato tutte le copertine esterne (oggi: 1 libro su 2 ha ISBN ma nessuna copertina).
- **Correzione:** in "Altro", per l'amministratore, pulsante "Recupera le copertine mancanti" che per ogni libro
  con ISBN e senza copertina chiama `copia-copertina` (uno alla volta, una pausa di 1 s tra l'uno e l'altro per
  rispetto di Open Library) e alla fine dice quante ne ha trovate.

## N11. Copia persa = prestito "riconsegnato" — FACOLTATIVO

- `segna_copia(…, 'persa')` chiude il prestito mettendo `restituito_il = now()`: nello storico sembra
  riconsegnato. Per le statistiche (e per parlarne con la famiglia tramite l'insegnante) aggiungere
  `alter table prestiti add column esito text not null default 'reso' check (esito in ('reso','perso'));`
  e in `segna_copia` scrivere `esito = 'perso'`.

## N12. Rifiniture

- La vecchia funzione `presta(copia_id, bambino_id)` non è più usata dall'app ma è ancora eseguibile: si può
  togliere (`drop function public.presta(bigint, bigint);`) per avere meno porte aperte.
- `togli_copia`/`togli_libro` cancellano anche lo storico dei prestiti di quelle copie (`on delete cascade`):
  va bene per la privacy, ma le statistiche dei libri tolti spariscono. Da sapere, non da cambiare.
- Le conferme usano `confirm()`: in alcuni browser interni (aperto da WhatsApp/Telegram) non compare e la risposta
  è "no" → il pulsante sembra non fare niente. Consigliare nell'informativa di aprire l'app da Chrome/Safari o
  dall'icona in home; più avanti sostituire con una piccola finestra nella pagina.
- `?v=` nel workflow: bene per `app.js` e `vendor.js`. `index.html` stesso resta in memoria su GitHub Pages fino a
  10 minuti: dopo una pubblicazione, aspettare 10 minuti prima di dire alle insegnanti "ricaricate".
  Aprendo `sito/index.html` in locale si vede `?v=__V__`: è normale.
- Riconsegna e Prestiti leggono i prestiti aperti senza `range()`: oltre 1000 prestiti aperti l'elenco si taglia
  (improbabile).
- `presta_libro` e `presta_a_me` non controllano che la copia/libro non sia in una classe chiusa, né un numero
  massimo di libri per bambino: decidere con le insegnanti se serve un limite (es. 2 libri).

## Ordine di lavoro consigliato (seconda revisione)

1. N1 (conferma + "Togli il codice") e N2 (riconsegna con `copie_libro`) – prima dei prestiti veri con tutte le insegnanti.
2. N3, N4, N5 – facilità d'uso al banco, poche righe ciascuno.
3. N6 (una regola SQL) e N7 (codice della scuola) – prima di distribuire il codice.
4. N8 – insieme a N4.
5. Il resto quando c'è tempo.

---

# Terza revisione – prove e CI/CD (22/12/2026)

Autore: Donato (architetto) · 22 dicembre 2026
Materiale controllato: `.github/workflows/sito.yml`, `tester/` (impatto, batterie, triage, dashboard, esegui-bdd),
`tester-java/`. Solo lettura, nessuna prova fatta girare.

| # | Gravità | Osservazione | Proposta |
|---|---|---|---|
| C1 | consigliato | Il workflow non parte per modifiche solo a `supabase/` (anche se `batterie.json` le collega a "tutte"): una modifica a `schema.sql` si prova solo al giro notturno | aggiungere `supabase/**` ai `paths` del workflow, oppure lanciarlo a mano dopo ogni modifica allo schema |
| C2 | consigliato | Le regole vere del database (RLS, funzioni) non sono provate: le prove usano il database finto | prima di modifiche importanti, controllo con il connettore Supabase (consulente di sicurezza) e confronto con `fake-vendor.js` |
| C3 | consigliato | La parte AI del triage non è mai stata vista lavorare su un giro con fallimenti; un ramo diverso da `main` oggi non fa partire il workflow (solo `main`, notte, a mano) | provarla su un ramo con un workflow (o un job) che **non** pubblica, rompendo apposta una prova |
| C4 | facoltativo | `tester/risultati.json` e `tester/risultato.txt` sono nel repository ma sono generati dalle prove (`cucumber.json` è invece in `.gitignore`; `triage.json` non è in nessuno dei due e resta come file nuovo): ogni giro in locale li cambia | decidere: tenerli come "ultima fotografia" oppure aggiungerli a `.gitignore` |
| C5 | facoltativo | `tester/triage.js` e `tester-java/` non sono nella tabella "file" di `batterie.json`: una modifica lì non fa girare prove JS (la Java gira comunque sempre) | va bene così; da sapere |
| C6 | facoltativo | `riconsegna.feature` esiste in due copie (JS e Java) | quando si cambia uno scenario di Riconsegna, cambiarlo in tutte e due |
| C7 | facoltativo | `concurrency: pages` con `cancel-in-progress`: due push ravvicinati cancellano il primo giro | va bene (pubblica sempre l'ultimo); la storia della dashboard salta quel giro |
| C8 | facoltativo | Funzione `presta` vecchia ancora nel database e nei `grant`; manca la Content-Security-Policy in `<meta>` (D8) | togliere `presta` e aggiungere la CSP al prossimo cambio dello schema/del sito |
