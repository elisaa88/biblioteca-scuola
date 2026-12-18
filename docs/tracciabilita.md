# Biblioteca di scuola – tracciabilità requisiti → prove

Versione 1.1 · 18/12/2026 · a cura di Giovanna (project manager)

Validazione delle prove automatiche di Elisa (`tester/run-tests.js`, 77 prove B01–B77) rispetto a `docs/requisiti.md` v1.1 (19 BR, 110 AC).
Esiti di partenza: `tester/risultato.txt` del 18/12/2026 (70 superate, 7 fallite). Le 7 fallite (B24, B33, B51, B52, B54, B64, B77) sono state corrette nell'app e qui sono **considerate superate**.

Stati:
- **coperto** = c'è almeno una prova automatica superata che verifica il criterio;
- **coperto in parte** = la prova c'è ed è superata, ma manca un caso importante (vedi Note);
- **scoperto** = criterio automatizzabile senza nessuna prova;
- **solo a mano** = criterio [M]: va verificato a mano (le prove indicate aiutano, ma non bastano).

🔄 = criterio cambiato nella v1.1 · 🆕 = criterio nuovo nella v1.1.

> **Attenzione (limite di tutte le prove):** le prove girano con un Supabase **finto** in memoria (`tester/fake-vendor.js`).
> Le regole vere del database (permessi RLS, vincoli, funzioni come `collega_isbn` e `pulizia_privacy`) non sono eseguite:
> B70 legge solo il testo dello schema. Per i criteri "il database rifiuta…" la copertura è quindi della **logica dell'app**, non del database vero.

| BR | AC | Tipo | Cosa si verifica | Prove | Stato | Note |
|---|---|---|---|---|---|---|
| BR-01 | AC-01.1 | Automatica | Senza entrare, aprendo il sito si vede il catalogo con titolo, autore, numero di copie e stato ("C'è" /… | B01, B04 | **coperto** |  |
| BR-01 | AC-01.2 | Automatica | La ricerca per titolo o autore filtra l'elenco mentre si scrive. | B02 | **coperto** |  |
| BR-01 | AC-01.3 | Automatica | I filtri "Infanzia", "Primaria", "Medie", "Disponibili" mostrano solo i libri giusti; "Tutti" li mostra tutti. | B03 | **coperto** |  |
| BR-01 | AC-01.4 | Automatica | Chi non è entrato non riceve dal database prestiti, tessere, classi, utenti né impostazioni (solo i dati… | B67 | **coperto** | Verificato sulle richieste che l'app fa (database finto). |
| BR-01 | AC-01.5 | Automatica | Il numero di copie disponibili cala di 1 dopo un prestito e torna su dopo la riconsegna. | B46 | **coperto** |  |
| BR-01 | AC-01.6 | Automatica | Con più di 1000 libri il catalogo li carica tutti (a blocchi) e la ricerca trova anche quelli oltre il… | B68 | **coperto** |  |
| BR-02 | AC-02.1 | Automatica | Nel catalogo a elenco ogni libro ha una copertina piccola (miniatura, circa 56 px di larghezza) accanto al… | B01 | **coperto** |  |
| BR-02 | 🔄 AC-02.2 | Automatica | Nel catalogo si mostra solo la copertina salvata nel nostro archivio (storage "copertine"); se non c'è, il… | B05 | **coperto** | Nessuna richiesta a Google/Open Library dal catalogo. |
| BR-02 | 🔄 AC-02.3 | Automatica | Se la copertina del nostro archivio non si carica (errore o immagine vuota) appare il segnaposto 📕, senza… | B05 | **coperto in parte** | Provato solo "copertina assente → 📕"; manca il caso "foto del nostro archivio che non si carica". |
| BR-02 | AC-02.4 | A mano | Su un telefono reale le copertine sono leggibili e l'elenco scorre fluido con centinaia di libri. | — | **solo a mano** |  |
| BR-02 | 🆕 AC-02.5 | Automatica | Quando si cataloga un libro che su Google Libri o Open Library ha una copertina, il server la copia da… | B16 | **coperto in parte** | B16 controlla che l'app chieda la copia al server (copia-copertina). La funzione del server, la copia da Open Library e il vincolo del database non sono provati. |
| BR-03 | AC-03.1 | A mano | Il bibliotecario apre "Scansiona → Cataloga", inquadra il codice a barre ISBN col telefono e il libro… | B16 (scanner finto) | **solo a mano** | La logica è provata; la fotocamera vera solo a mano. |
| BR-03 | AC-03.2 | Automatica | Codici ISBN-10 e ISBN-13 (978/979) validi sono accettati; l'ISBN-10 viene convertito in ISBN-13; codici… | B19, B20 | **coperto** |  |
| BR-03 | AC-03.3 | Automatica | Se si inquadra una tessera (QR) appare "Questa è una tessera, non un libro". | B19 | **coperto** |  |
| BR-03 | 🔄 AC-03.4 | Automatica | Titolo, autore, editore, anno e copertina vengono presi da Google Libri; se Google non trova, da Open… | B16, B18, B76 | **coperto** |  |
| BR-03 | AC-03.5 | Automatica | Se nessun archivio trova il libro appare "Scrivi tu titolo e autore" con i campi vuoti da compilare. | B17, B76 | **coperto** |  |
| BR-03 | AC-03.6 | Automatica | Senza titolo il libro non si salva (messaggio "Scrivi il titolo."). | B17 | **coperto** |  |
| BR-03 | AC-03.7 | Automatica | Dopo il salvataggio appare "✅ Salvato: … (copia n. X). Inquadra il prossimo!", la fotocamera riparte e il… | B16, B22 | **coperto** |  |
| BR-03 | AC-03.8 | A mano | "⌨️ Scrivi il codice" permette di inserire l'ISBN a mano quando la fotocamera non legge. | B30 | **solo a mano** | La scrittura a mano è provata (B30); il caso "fotocamera che non legge" solo a mano. |
| BR-03 | AC-03.9 | Automatica | La chiave di Google Libri è inviata nelle richieste; la limitazione "solo da questo sito" è impostata… | B16 | **coperto** | Chiave nelle richieste: provato. Limite "solo da questo sito" nella console Google: a mano. |
| BR-03 | 🆕 AC-03.10 | Automatica | Ogni ricerca online (Google Libri, Open Library, anche la ricerca per titolo) ha un tempo massimo di 7… | B76 | **coperto in parte** | Provato solo Google Libri lento sulla scansione; mancano Open Library lenta e la ricerca per titolo lenta. |
| BR-04 | AC-04.1 | Automatica | Scansionando un ISBN già in catalogo appare "✔ È già in catalogo: diventa la copia n. X" e il pulsante… | B21 | **coperto** |  |
| BR-04 | AC-04.2 | Automatica | Le copie dello stesso libro sono numerate 1, 2, 3… senza buchi né doppioni, anche se due persone… | B21 | **coperto in parte** | Numerazione 1-2-3 provata; manca il caso "due persone aggiungono una copia nello stesso momento". |
| BR-04 | AC-04.3 | Automatica | Il database rifiuta due libri con lo stesso ISBN. | B31 | **coperto** | Su database finto; il vincolo vero è nello schema. |
| BR-05 | AC-05.1 | Automatica | "✍️ Libro senza codice" apre la ricerca per titolo (e autore): mostra fino a 8 risultati con copertina… | B27 | **coperto in parte** | Provato con Google Libri; manca la riserva Open Library nella ricerca per titolo e il limite di 8 risultati. |
| BR-05 | AC-05.2 | Automatica | Toccando un risultato con ISBN valido si segue lo stesso percorso della scansione (incluso "copia in più"… | B28 | **coperto** |  |
| BR-05 | AC-05.3 | Automatica | Toccando un risultato senza ISBN si apre la scheda precompilata e il libro si salva senza ISBN. | B27 | **coperto** |  |
| BR-05 | AC-05.4 | Automatica | "Non lo trovo: lo scrivo io" apre la scheda vuota (con il titolo già scritto nella ricerca). | B29 | **coperto** |  |
| BR-05 | AC-05.5 | Automatica | Nella scheda si può scegliere l'età (Infanzia/Primaria/Medie), facoltativa. | B16 | **coperto** |  |
| BR-06 | AC-06.1 | Automatica | Nella schermata di catalogazione, se il libro non ha copertina, c'è il pulsante ben visibile "📸 Aggiungi… | B22, B25 | **coperto** |  |
| BR-06 | AC-06.2 | A mano | Toccando il pulsante (o la copertina) si apre direttamente la fotocamera posteriore del telefono; scattata… | B22 (foto finta) | **solo a mano** | Anteprima e "Foto pronta" provate; apertura della fotocamera posteriore solo a mano. |
| BR-06 | AC-06.3 | Automatica | Al salvataggio la foto viene rimpicciolita (massimo circa 300×450, JPEG) e caricata nello storage… | B22, B23 | **coperto** |  |
| BR-06 | AC-06.4 | Automatica | Se il caricamento della foto fallisce, il libro e la copia vengono salvati lo stesso e appare "Libro… | B24 | **coperto** | B24 era fallita, corretta nell'app. |
| BR-06 | AC-06.5 | Automatica | Nel catalogo, il bibliotecario/amministratore può toccare una copertina per fotografarla (sulle copertine… | B26 | **coperto** |  |
| BR-06 | AC-06.6 | Automatica | Solo bibliotecari e amministratori possono caricare file nello storage "copertine"; insegnanti e… | — | **scoperto** | Nessuna prova che lo storage rifiuti il caricamento a insegnanti e visitatori (B26 prova solo i pulsanti). |
| BR-07 | AC-07.1 | Automatica | Due bibliotecari che lavorano sullo stesso database vedono i libri l'uno dell'altro (alla riapertura del… | — | **scoperto** | Nessuna prova con due bibliotecari sullo stesso database. |
| BR-07 | AC-07.2 | Automatica | Se due persone salvano lo stesso ISBN nuovo quasi insieme, il secondo riceve "Questo libro è già in… | B31 | **coperto** |  |
| BR-07 | AC-07.3 | Automatica | Per ogni libro resta salvato chi l'ha catalogato e quando. | B16 | **coperto** |  |
| BR-08 | AC-08.1 | Automatica | La registrazione chiede nome e cognome, email, password (almeno 6 caratteri) e codice della scuola. | B10 | **coperto** |  |
| BR-08 | AC-08.2 | A mano | Dopo la registrazione arriva automaticamente un'email con il link di conferma; finché non si conferma,… | B08, B73 | **solo a mano** | Messaggio "Prima conferma l'email" provato; l'arrivo dell'email vera solo a mano. |
| BR-08 | AC-08.3 | Automatica | Con il codice della scuola giusto l'account è attivo subito come insegnante, senza attivazione manuale… | B10, B77 | **coperto** | B77 era fallita, corretta nell'app. |
| BR-08 | AC-08.4 | Automatica | Con il codice sbagliato o vuoto l'account resta non attivo: all'ingresso viene chiesto il codice ("Codice… | B13, B57, B77 | **coperto** |  |
| BR-08 | 🔄 AC-08.5 | Automatica | Diventa amministratore attivo solo chi si registra con un'email presente nell'elenco "Email degli… | B58 | **coperto** |  |
| BR-08 | AC-08.6 | Automatica | Messaggi di errore in italiano semplice: email/password sbagliate, email già registrata, password corta,… | B07, B10 | **coperto in parte** | Provati: email/password sbagliate, email già registrata, password corta. Mancano "troppi tentativi" e "nessuna connessione" all'accesso. |
| BR-08 | AC-08.7 | A mano | "Password dimenticata" manda un link via email; aprendolo si sceglie la nuova password e si entra. | B11, B12 | **solo a mano** | Richiesta del link e schermata "Nuova password" provate; email vera solo a mano. |
| BR-08 | AC-08.8 | Automatica | "Esci" chiude la sessione e riporta al catalogo pubblico. | B14, B55 | **coperto** |  |
| BR-08 | 🆕 AC-08.9 | Automatica | Il campo "Codice della scuola" (in registrazione e nella schermata del codice) accetta codici fino a 16… | B77 | **coperto** | B77 era fallita, corretta nell'app. |
| BR-08 | 🆕 AC-08.10 | A mano | I link delle email (conferma e "Password dimenticata") funzionano anche se aperti su un dispositivo… | — | **solo a mano** | Da provare con un'email vera: richiesta dal computer, link aperto sul telefono. |
| BR-08 | 🆕 AC-08.11 | Automatica | Se il link dell'email è scaduto o già usato, appare "Il link dell'email è scaduto o già usato: chiedine… | B73 | **coperto** |  |
| BR-09 | AC-09.1 | Automatica | Finché l'accesso Google non è configurato, il pulsante "Entra con Google" non compare. | B06 | **coperto** |  |
| BR-09 | AC-09.2 | A mano | Quando sarà acceso, chi entra con Google e non ha ancora inserito il codice della scuola vede la schermata… | — | **solo a mano** |  |
| BR-10 | AC-10.1 | Automatica | Visitatore (senza account): solo catalogo; nessuna barra in basso. | B01, B15 | **coperto** |  |
| BR-10 | AC-10.2 | Automatica | Insegnante: Prestiti, Scansiona (Prestito, Riconsegna), Tessere, Altro; non vede "Cataloga" e il database… | B32 | **coperto in parte** | Provato che l'insegnante non vede "Cataloga"; manca il rifiuto del database se prova a inserire/modificare libri o copie. |
| BR-10 | AC-10.3 | Automatica | Insegnante: vede tessere e prestiti solo delle classi segnate come "Mie"; il database rifiuta un prestito… | B36, B39, B42, B49, B53 | **coperto** | Su database finto (le regole vere sono nello schema). |
| BR-10 | AC-10.4 | Automatica | Bibliotecario: tutto quello dell'insegnante, più catalogare e vedere tutte le classi. | B16, B34, B44, B51 | **coperto** |  |
| BR-10 | AC-10.5 | Automatica | Amministratore: tutto quello del bibliotecario, più gestione utenti e impostazioni; nessun altro ruolo può… | B56 | **coperto** |  |
| BR-10 | AC-10.6 | Automatica | Un utente non attivo non ha alcun permesso (come un visitatore). | B13 | **coperto in parte** | Provata la schermata del codice; manca la prova che il database non dia dati a un utente non attivo. |
| BR-10 | AC-10.7 | Automatica | Nessuno può cambiarsi da solo ruolo o stato "attivo" scrivendo direttamente nel database (solo tramite le… | B70 | **coperto** | Controllo sul testo dello schema. |
| BR-11 | AC-11.1 | Automatica | In "Altro → Utenti" l'amministratore vede tutti gli utenti (nome, email) e può cambiare ruolo e "Attivo";… | B59 | **coperto** |  |
| BR-11 | AC-11.2 | Automatica | L'amministratore non può togliere a se stesso il ruolo di amministratore né disattivarsi. | B59 | **coperto** |  |
| BR-11 | 🔄 AC-11.3 | Automatica | In "Impostazioni della scuola" si cambiano nome della scuola, codice della scuola (da 8 a 16 lettere o… | B56, B57, B77 | **coperto in parte** | Provati codice corto rifiutato, codice di 16 caratteri, salvataggio. Mancano codice di 17+ caratteri e limiti dei giorni (0 e 121). |
| BR-11 | AC-11.4 | Automatica | Cambiato il codice, quello vecchio non funziona più per le nuove registrazioni. | B57 | **coperto** |  |
| BR-11 | AC-11.5 | Automatica | Ogni utente può cambiare il proprio nome in "Il mio account". | B55 | **coperto** |  |
| BR-11 | 🆕 AC-11.6 | Automatica | In "Impostazioni della scuola" l'amministratore scrive le "Email degli amministratori designati" (una per… | B56, B58 | **coperto** |  |
| BR-11 | 🆕 AC-11.7 | A mano | La registrazione è protetta solo dal codice della scuola (nessuna approvazione manuale): l'amministratore… | — | **solo a mano** | Serve una procedura/promemoria per settembre. |
| BR-12 | AC-12.1 | Automatica | Una classe si crea scegliendo ordine (Infanzia/Primaria/Secondaria), classe (1ª–5ª primaria, 1ª–3ª medie,… | B33, B35 | **coperto** | B33 era fallita, corretta nell'app. |
| BR-12 | AC-12.2 | Automatica | Due classi attive non possono avere lo stesso animale (gli animali già usati sono spenti) né la stessa… | B33, B34 | **coperto** |  |
| BR-12 | AC-12.3 | Automatica | L'insegnante che crea una classe se la ritrova già tra le "Mie"; può segnare/togliere altre classi con "+… | B33, B36 | **coperto** |  |
| BR-12 | AC-12.4 | Automatica | Il nome della classe è mostrato come "Primaria · Classe 4ª · Sezione A" (o "Infanzia · Sezione B"). | B33, B35 | **coperto** |  |
| BR-13 | AC-13.1 | Automatica | Il bambino è identificato solo da "animale della classe + numero" (es. Volpe 13); non esiste alcun campo… | B37, B70 | **coperto** |  |
| BR-13 | AC-13.2 | Automatica | La tessera nasce al primo prestito ("➕ Nuovo bambino" nella scelta del bambino) o dalla pagina della… | B37, B40, B75 | **coperto in parte** | Manca il caso "due insegnanti creano una tessera nello stesso momento". |
| BR-13 | AC-13.3 | Automatica | Alla creazione appare il promemoria "Scrivi sul tuo elenco: Volpe 13 = nome del bambino". | B40 | **coperto** |  |
| BR-13 | AC-13.4 | Automatica | La tessera mostra animale, "Animale + numero", nome della classe e un QR con un codice casuale non… | B38 | **coperto** |  |
| BR-13 | AC-13.5 | A mano | "🖨️ Stampa le tessere" stampa le tessere della classe (anche "dal numero N in poi"), due per riga, a… | B38 | **solo a mano** | Contenuto della stampa provato; carta, colori e ritaglio solo a mano. |
| BR-14 | AC-14.1 | A mano | "Nuovo prestito": si inquadra il QR della tessera (oppure si sceglie classe e bambino dall'elenco), poi il… | B39, B41 | **solo a mano** | Percorso provato con scanner finto; fotocamera vera solo a mano. |
| BR-14 | AC-14.2 | Automatica | Viene prestata la prima copia libera in buono stato; la scadenza è oggi + giorni di prestito delle… | B39, B41 | **coperto** |  |
| BR-14 | 🔄 AC-14.3 | Automatica | Se tutte le copie sono fuori appare "Tutte le copie di questo libro risultano in prestito…"; se il codice… | B43, B44 | **coperto in parte** | ⚠️ B43 va aggiornata: con il nuovo prestito senza codice (AC-14.8) il messaggio cambia e il catalogo di prova ha un libro senza codice ("Atlante dei sogni"), quindi B43 probabilmente non passa più. Da rieseguire. |
| BR-14 | AC-14.4 | Automatica | Una copia non può essere prestata a due bambini insieme, né se è segnata persa o rovinata. | B44, B45 | **coperto** |  |
| BR-14 | AC-14.5 | Automatica | Se si inquadra un libro al posto della tessera appare "Prima la tessera del bambino, poi il libro." | B43 | **coperto** |  |
| BR-14 | AC-14.6 | Automatica | Sotto la tessera compare l'elenco "Libri di Volpe 13" con le scadenze, e si può fare la riconsegna da lì. | B39, B41, B46 | **coperto** |  |
| BR-14 | 🆕 AC-14.7 | Automatica | Dopo aver scelto il bambino c'è il pulsante "📕 Libro senza codice a barre? Cercalo per titolo": apre… | — | **scoperto** | Nessuna prova del pulsante "Libro senza codice a barre? Cercalo per titolo". |
| BR-14 | 🆕 AC-14.8 | Automatica | Se si scansiona un ISBN valido che non è in catalogo, l'app mostra "Non trovo questo codice. Il libro è… | — | **scoperto** | Nessuna prova: è proprio il caso segnalato dall'utente (libro registrato che non viene riconosciuto al prestito). |
| BR-14 | 🆕 AC-14.9 | Automatica | `collega_isbn` funziona solo per utenti attivi dello staff; rifiuta un codice che non è un ISBN-13, un… | — | **scoperto** | Nessuna prova dei rifiuti di collega_isbn (il database finto non ha questa funzione). |
| BR-15 | AC-15.1 | A mano | "Riconsegna": si inquadra il codice del libro e, se c'è un solo prestito aperto, viene chiuso subito ("✅… | B47 | **solo a mano** | Logica provata; fotocamera vera solo a mano. |
| BR-15 | AC-15.2 | Automatica | Se il libro è in prestito a più bambini, l'app chiede quale bambino lo sta riportando. | B48 | **coperto** |  |
| BR-15 | AC-15.3 | Automatica | "Prestiti" elenca i prestiti aperti (delle proprie classi per l'insegnante, tutti per… | B51, B53 | **coperto** | B51 era fallita, corretta nell'app. |
| BR-15 | AC-15.4 | Automatica | I prestiti scaduti sono segnati "In ritardo di N giorni" in arancione; gli altri "Da riportare entro il …". | B51, B52 | **coperto** | B51 e B52 erano fallite, corrette nell'app. |
| BR-15 | AC-15.5 | Automatica | Inquadrando una tessera nella riconsegna si apre il bambino con i suoi libri. | B50 | **coperto** |  |
| BR-16 | AC-16.1 | Automatica | Bibliotecario/amministratore, nella pagina della classe, con "Passa in Nª" fa avanzare la classe di un… | B60 | **coperto** |  |
| BR-16 | AC-16.2 | Automatica | All'ultimo anno (5ª primaria, 3ª media) il pulsante diventa "Chiudi la classe": la classe non è più attiva… | B60 | **coperto** |  |
| BR-16 | AC-16.3 | Automatica | Prima di avanzare o chiudere viene chiesta conferma. | B60 | **coperto** |  |
| BR-16 | AC-16.4 | Automatica | Le classi dell'infanzia non hanno "passa d'anno" (non hanno numero di classe). | B60 | **coperto** |  |
| BR-17 | AC-17.1 | Automatica | Nel database non esiste nessuna colonna con dati personali dei bambini (nome, cognome, nascita, foto, email). | B70 | **coperto** |  |
| BR-17 | AC-17.2 | Automatica | Il catalogo pubblico non espone tessere, prestiti, classi né utenti. | B67 | **coperto** |  |
| BR-17 | AC-17.3 | Automatica | In "Altro" c'è il riquadro "🔒 Privacy dei bambini" che spiega di tenere l'elenco "codice = nome" solo su… | B55 | **coperto** |  |
| BR-17 | AC-17.4 | A mano | Il database è nella regione UE (controllo nel pannello Supabase). | — | **solo a mano** |  |
| BR-17 | AC-17.5 | Automatica | Il sito non carica risorse da Google Fonts né da altri servizi di tracciamento. | B05, B66 | **coperto** |  |
| BR-17 | 🆕 AC-17.6 | Automatica | "🧹 Pulizia di fine anno" (solo amministratore, con conferma) cancella i prestiti restituiti da più di 12… | B74 | **coperto in parte** | Provati conferma, messaggio, solo admin. Mancano: tessera di classe chiusa con libro ancora fuori (deve restare) e prestito chiuso da meno di 12 mesi (deve restare). Logica provata sul database finto. |
| BR-18 | AC-18.1 | Automatica | Su telefono (larghezza 360–430 px) nessuna pagina ha scorrimento orizzontale; la barra in basso ha… | B09, B15, B63 | **coperto** |  |
| BR-18 | AC-18.2 | Automatica | Pulsanti e campi sono alti almeno 44–48 px; tutti i pulsanti con sola icona hanno un'etichetta per i… | B64 | **coperto** | B64 era fallita, corretta nell'app. |
| BR-18 | AC-18.3 | Automatica | Su tablet e computer l'elenco del catalogo si dispone su più colonne. | B65 | **coperto** |  |
| BR-18 | AC-18.4 | Automatica | Titoli in Fredoka e testo in Nunito, caricati dal sito stesso (cartella `sito/fonts`). | B66 | **coperto** |  |
| BR-18 | AC-18.5 | Automatica | Tutti i messaggi all'utente sono in italiano semplice (niente codici di errore tecnici). | B45, B54, B61, B62, B73 | **coperto** | B54 era fallita, corretta nell'app. |
| BR-18 | AC-18.6 | A mano | Prova d'uso con un'insegnante non esperta: cataloga un libro, crea una tessera e fa un prestito senza… | — | **solo a mano** |  |
| BR-18 | AC-18.7 | A mano | Funziona su Chrome Android e Safari iPhone (fotocamera inclusa) e su un computer con Chrome/Edge/Firefox. | B71 | **solo a mano** | B71: nessun errore in Chrome durante le prove; Safari/Android veri solo a mano. |
| BR-18 | 🆕 AC-18.8 | Automatica | Un doppio tocco su un pulsante fa partire l'azione una volta sola (nessuna tessera, copia o prestito… | B75 | **coperto in parte** | Provato solo su "Nuovo bambino"; mancano Salva (catalogazione) e prestito. |
| BR-19 | AC-19.1 | A mano | Il sito è pubblicato su GitHub Pages e funziona con Supabase Free, Google Libri con chiave gratuita e Open… | — | **solo a mano** |  |
| BR-19 | AC-19.2 | A mano | Esiste una guida semplice per l'amministratore su come riattivare Supabase dopo la pausa per inattività. | — | **solo a mano** |  |
| BR-19 | AC-19.3 | Automatica | Quando il database non risponde l'app mostra un messaggio comprensibile ("Non riesco a collegarmi:… | B69, B72 | **coperto** |  |
| BR-19 | 🆕 AC-19.4 | Automatica | Se dopo l'accesso non si riescono a caricare il profilo o le classi, appare la schermata "Niente… | B72 | **coperto** |  |
## Riepilogo

| | Numero | % sui 93 automatizzabili |
|---|---|---|
| Criteri totali | 110 (93 automatizzabili, 17 a mano) | |
| Coperti (prova superata) | 75 | 81% |
| Coperti in parte | 13 | 14% |
| Scoperti | 5 | 5% |
| Solo a mano | 17 | – (9 hanno anche una prova automatica di supporto) |

- Prove di Elisa: 77, tutte collegate ad almeno un criterio; 77 su 77 superate (contando le 7 corrette), **ma B43 va rieseguita** (vedi AC-14.3).
- Rispetto alla v1.0: 13 criteri nuovi (8 già coperti in tutto o in parte da B16, B56, B58, B72–B77; 3 scoperti: AC-14.7, AC-14.8, AC-14.9; 2 a mano: AC-08.10, AC-11.7).

## Prove mancanti (da chiedere a Elisa, quando l'utente lo decide)

In ordine di importanza:

1. **Prestito di un libro senza codice a barre – AC-14.7, AC-14.8 (scoperti).** È il problema segnalato dall'utente: libro registrato che al prestito non viene riconosciuto.
   - Scansione di un ISBN sconosciuto → compare l'elenco dei soli libri senza codice ("Atlante dei sogni") → tocco → il codice viene collegato e il prestito registrato → alla scansione successiva lo stesso codice è riconosciuto subito.
   - Pulsante "📕 Libro senza codice a barre? Cercalo per titolo" → ricerca → tocco → prestito; "Non è nessuno di questi" riaccende la fotocamera.
   - Con 1000+ libri: la ricerca nell'elenco trova anche i libri oltre il millesimo (oggi l'app ne carica al massimo 1000).
2. **Aggiornare B43 – AC-14.3.** Con la nuova funzione il messaggio per un libro non catalogato è cambiato ("…chiedi a una bibliotecaria di catalogarlo.") e appare solo se non esistono libri senza codice; il catalogo di prova ne ha uno, quindi B43 quasi certamente fallisce. Va riscritta e rieseguita.
3. **Rifiuti di `collega_isbn` – AC-14.9 (scoperto).** Codice già usato da un altro libro, libro che ha già un codice, codice non valido, visitatore/utente non attivo. Serve aggiungere la funzione al database finto.
4. **Permessi dello storage copertine – AC-06.6 (scoperto).** Un'insegnante o un visitatore che prova a caricare una copertina riceve un rifiuto.
5. **Due bibliotecari insieme – AC-07.1 (scoperto).** Il libro catalogato da uno compare nel catalogo dell'altro.
6. **Pulizia di fine anno, casi da non cancellare – AC-17.6.** Tessera di classe chiusa con un libro ancora fuori; prestito chiuso da meno di 12 mesi.
7. **Copertine – AC-02.3, AC-02.5.** Foto del nostro archivio che non si carica → 📕; copertina presa da Open Library copiata nel nostro archivio; il database rifiuta un indirizzo di copertina esterno.
8. **Permessi del database lato insegnante – AC-10.2, AC-10.6.** Inserire/modificare un libro da insegnante; leggere dati da utente non attivo.
9. **Casi di contemporaneità – AC-04.2, AC-13.2.** Due persone aggiungono una copia o una tessera nello stesso momento.
10. **Rifiniture**: tempo massimo 7 s anche per Open Library e ricerca per titolo (AC-03.10); doppio tocco su "Salva" e sul prestito (AC-18.8); messaggi "troppi tentativi" e "nessuna connessione" all'accesso (AC-08.6); codice di 17+ caratteri e giorni di prestito 0/121 (AC-11.3); riserva Open Library nella ricerca per titolo (AC-05.1).

Verifiche a mano ancora da fare: tutte le 17 [M] (nessuna risulta fatta). Le più urgenti: AC-08.10 (link email aperto su un altro dispositivo), AC-14.1/AC-15.1/AC-03.1 (fotocamera vera), AC-18.7 (iPhone e Android), AC-17.4 (regione UE).

## Domande aperte per l'utente

Le 11 domande del documento di business sono ancora tutte aperte: per alcune l'app ha già un comportamento provvisorio, che va confermato.

1. **Durata del prestito**: va bene 21 giorni? Uguale per infanzia, primaria e medie? *(Oggi: 21 giorni per tutti, modificabile nelle impostazioni.)*
2. **Libri per bambino**: quanti al massimo insieme? *(Oggi: nessun limite.)*
3. **Libri persi o rovinati**: chi li segna e cosa succede? Serve un pulsante "Perso/Rovinato".
4. **Ritardi**: basta l'elenco "in ritardo" o servono promemoria (es. foglio da stampare per classe)?
5. **Chiusura della classe con libri ancora fuori**: bloccare o chiudere comunque? *(Oggi: si chiude comunque; la pulizia di fine anno conserva le tessere che hanno ancora libri fuori.)*
6. **Correggere o cancellare un libro già catalogato**: serve subito? *(Ora è più importante: se si collega il codice al libro sbagliato, dall'app non si può correggere.)*
7. **Chi crea classi e tessere**: anche le insegnanti o solo bibliotecari/amministratore? *(Oggi: anche le insegnanti.)*
8. **Rinnovo del prestito** senza riportare il libro: serve?
9. **"Mie classi"**: l'insegnante se le segna da sola o le assegna l'amministratore? *(Oggi: da sola.)*
10. **Backup**: chi scarica una copia del catalogo e ogni quanto?
11. **Pausa di Supabase d'estate**: chi la riattiva a settembre?

Nuove domande nate dalle novità v1.1:

12. **Collegare il codice a un libro senza codice**: va bene che lo possa fare anche un'insegnante durante il prestito, o solo bibliotecari/amministratore?
13. **Codice della scuola a settembre**: chi lo cambia, e come lo comunica alle insegnanti (email, riunione, foglio)? Vogliamo un promemoria nell'app?
14. **Amministratori designati**: quali email mettiamo nell'elenco (dirigente, referente biblioteca, segreteria)?
15. **Pulizia di fine anno**: va bene tenere i prestiti chiusi per 12 mesi? Chi la fa e quando (es. a fine giugno)?
