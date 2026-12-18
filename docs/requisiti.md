# Biblioteca di scuola – requisiti

Versione 1.0 · 18/12/2026 · a cura di Giovanna (project manager)

Legenda verifica: **[A]** = verificabile con prova automatica (tester Elisa, cartella `tester/`);
**[M]** = verificabile solo a mano (telefono vero, fotocamera, email reale, giudizio visivo).

---

## BR-01 Catalogo pubblico per tutti
Chiunque (anche i bambini, senza account) vede l'elenco dei libri della biblioteca.
- **AC-01.1** [A] Senza entrare, aprendo il sito si vede il catalogo con titolo, autore, numero di copie e stato ("C'è" / "In prestito" / "Non disponibile").
- **AC-01.2** [A] La ricerca per titolo o autore filtra l'elenco mentre si scrive.
- **AC-01.3** [A] I filtri "Infanzia", "Primaria", "Medie", "Disponibili" mostrano solo i libri giusti; "Tutti" li mostra tutti.
- **AC-01.4** [A] Chi non è entrato non riceve dal database prestiti, tessere, classi, utenti né impostazioni (solo i dati della funzione `catalogo()`).
- **AC-01.5** [A] Il numero di copie disponibili cala di 1 dopo un prestito e torna su dopo la riconsegna.
- **AC-01.6** [A] Con più di 1000 libri il catalogo li carica tutti (a blocchi) e la ricerca trova anche quelli oltre il millesimo.

## BR-02 Copertine reali piccole nel catalogo
- **AC-02.1** [A] Nel catalogo a elenco ogni libro ha una copertina piccola (miniatura, circa 56 px di larghezza) accanto al testo, non un riquadro grande.
- **AC-02.2** [A] Ordine delle fonti: foto/copertina salvata → copertina di Open Library dall'ISBN → segnaposto piccolo 📕 (nessun riquadro colorato grande).
- **AC-02.3** [A] Se un'immagine non si carica (errore o immagine vuota) si passa da sola alla fonte successiva, senza icone rotte.
- **AC-02.4** [M] Su un telefono reale le copertine sono leggibili e l'elenco scorre fluido con centinaia di libri.

## BR-03 Catalogare con la scansione del codice a barre
- **AC-03.1** [M] Il bibliotecario apre "Scansiona → Cataloga", inquadra il codice a barre ISBN col telefono e il libro viene letto (suono/vibrazione) senza scrivere nulla.
- **AC-03.2** [A] Codici ISBN-10 e ISBN-13 (978/979) validi sono accettati; l'ISBN-10 viene convertito in ISBN-13; codici non validi danno il messaggio "Questo non sembra il codice di un libro".
- **AC-03.3** [A] Se si inquadra una tessera (QR) appare "Questa è una tessera, non un libro".
- **AC-03.4** [A] Titolo, autore, editore, anno e copertina vengono presi da Google Libri; se Google non trova, da Open Library.
- **AC-03.5** [A] Se nessun archivio trova il libro appare "Scrivi tu titolo e autore" con i campi vuoti da compilare.
- **AC-03.6** [A] Senza titolo il libro non si salva (messaggio "Scrivi il titolo.").
- **AC-03.7** [A] Dopo il salvataggio appare "✅ Salvato: … (copia n. X). Inquadra il prossimo!", la fotocamera riparte e il contatore "Oggi hai catalogato N libri" aumenta.
- **AC-03.8** [M] "⌨️ Scrivi il codice" permette di inserire l'ISBN a mano quando la fotocamera non legge.
- **AC-03.9** [A] La chiave di Google Libri è inviata nelle richieste; la limitazione "solo da questo sito" è impostata nella console Google ([M] per il controllo nella console).

## BR-04 Stesso ISBN = copia in più
- **AC-04.1** [A] Scansionando un ISBN già in catalogo appare "✔ È già in catalogo: diventa la copia n. X" e il pulsante "Aggiungi la copia n. X"; non si crea un secondo libro.
- **AC-04.2** [A] Le copie dello stesso libro sono numerate 1, 2, 3… senza buchi né doppioni, anche se due persone aggiungono una copia nello stesso momento.
- **AC-04.3** [A] Il database rifiuta due libri con lo stesso ISBN.

## BR-05 Libri senza codice a barre
- **AC-05.1** [A] "✍️ Libro senza codice" apre la ricerca per titolo (e autore): mostra fino a 8 risultati con copertina piccola, da Google Libri o, in riserva, Open Library.
- **AC-05.2** [A] Toccando un risultato con ISBN valido si segue lo stesso percorso della scansione (incluso "copia in più" se già presente).
- **AC-05.3** [A] Toccando un risultato senza ISBN si apre la scheda precompilata e il libro si salva senza ISBN.
- **AC-05.4** [A] "Non lo trovo: lo scrivo io" apre la scheda vuota (con il titolo già scritto nella ricerca).
- **AC-05.5** [A] Nella scheda si può scegliere l'età (Infanzia/Primaria/Medie), facoltativa.

## BR-06 Foto della copertina
- **AC-06.1** [A] Nella schermata di catalogazione, se il libro non ha copertina, c'è il pulsante ben visibile "📸 Aggiungi foto della copertina"; se ce l'ha, "📸 Cambia foto della copertina".
- **AC-06.2** [M] Toccando il pulsante (o la copertina) si apre direttamente la fotocamera posteriore del telefono; scattata la foto si vede l'anteprima e il pulsante diventa "✅ Foto pronta (tocca per rifarla)".
- **AC-06.3** [A] Al salvataggio la foto viene rimpicciolita (massimo circa 300×450, JPEG) e caricata nello storage "copertine"; il libro mostra poi quella foto nel catalogo.
- **AC-06.4** [A] Se il caricamento della foto fallisce, il libro e la copia vengono salvati lo stesso e appare "Libro salvato, ma la copertina no: …".
- **AC-06.5** [A] Nel catalogo, il bibliotecario/amministratore può toccare una copertina per fotografarla (sulle copertine mancanti c'è il segno 📸); gli insegnanti e i visitatori no.
- **AC-06.6** [A] Solo bibliotecari e amministratori possono caricare file nello storage "copertine"; insegnanti e visitatori ricevono un rifiuto. Le copertine sono visibili a tutti.

## BR-07 Più persone catalogano insieme
- **AC-07.1** [A] Due bibliotecari che lavorano sullo stesso database vedono i libri l'uno dell'altro (alla riapertura del catalogo).
- **AC-07.2** [A] Se due persone salvano lo stesso ISBN nuovo quasi insieme, il secondo riceve "Questo libro è già in catalogo" e non nasce un doppione.
- **AC-07.3** [A] Per ogni libro resta salvato chi l'ha catalogato e quando.

## BR-08 Registrazione e accesso con email
- **AC-08.1** [A] La registrazione chiede nome e cognome, email, password (almeno 6 caratteri) e codice della scuola.
- **AC-08.2** [M] Dopo la registrazione arriva automaticamente un'email con il link di conferma; finché non si conferma, l'accesso dà "Prima conferma l'email…".
- **AC-08.3** [A] Con il codice della scuola giusto l'account è attivo subito come insegnante, senza attivazione manuale dell'amministratore.
- **AC-08.4** [A] Con il codice sbagliato o vuoto l'account resta non attivo: all'ingresso viene chiesto il codice ("Codice sbagliato. Controlla e riprova." se errato) e non si vede nulla dell'area insegnanti.
- **AC-08.5** [A] Il primissimo utente registrato diventa amministratore attivo.
- **AC-08.6** [A] Messaggi di errore in italiano semplice: email/password sbagliate, email già registrata, password corta, troppi tentativi, nessuna connessione.
- **AC-08.7** [M] "Password dimenticata" manda un link via email; aprendolo si sceglie la nuova password e si entra.
- **AC-08.8** [A] "Esci" chiude la sessione e riporta al catalogo pubblico.

## BR-09 Accesso con Google (previsto, non attivo)
- **AC-09.1** [A] Finché l'accesso Google non è configurato, il pulsante "Entra con Google" non compare.
- **AC-09.2** [M] Quando sarà acceso, chi entra con Google e non ha ancora inserito il codice della scuola vede la schermata "Codice della scuola" e diventa attivo solo con il codice giusto.

## BR-10 Ruoli e permessi (applicati dal database)
- **AC-10.1** [A] Visitatore (senza account): solo catalogo; nessuna barra in basso.
- **AC-10.2** [A] Insegnante: Prestiti, Scansiona (Prestito, Riconsegna), Tessere, Altro; **non** vede "Cataloga" e il database gli rifiuta inserimento/modifica/cancellazione di libri e copie.
- **AC-10.3** [A] Insegnante: vede tessere e prestiti solo delle classi segnate come "Mie"; il database rifiuta un prestito a una tessera di un'altra classe ("Questa tessera non è di una tua classe").
- **AC-10.4** [A] Bibliotecario: tutto quello dell'insegnante, più catalogare e vedere tutte le classi.
- **AC-10.5** [A] Amministratore: tutto quello del bibliotecario, più gestione utenti e impostazioni; nessun altro ruolo può leggere o cambiare impostazioni ed elenco utenti.
- **AC-10.6** [A] Un utente non attivo non ha alcun permesso (come un visitatore).
- **AC-10.7** [A] Nessuno può cambiarsi da solo ruolo o stato "attivo" scrivendo direttamente nel database (solo tramite le funzioni previste).

## BR-11 Gestione utenti e impostazioni (amministratore)
- **AC-11.1** [A] In "Altro → Utenti" l'amministratore vede tutti gli utenti (nome, email) e può cambiare ruolo e "Attivo"; ogni modifica si salva subito ("Salvato!").
- **AC-11.2** [A] L'amministratore non può togliere a se stesso il ruolo di amministratore né disattivarsi.
- **AC-11.3** [A] In "Impostazioni della scuola" si cambiano nome della scuola, codice della scuola (4–12 lettere o numeri) e giorni di prestito (1–120).
- **AC-11.4** [A] Cambiato il codice, quello vecchio non funziona più per le nuove registrazioni.
- **AC-11.5** [A] Ogni utente può cambiare il proprio nome in "Il mio account".

## BR-12 Classi con animale
- **AC-12.1** [A] Una classe si crea scegliendo ordine (Infanzia/Primaria/Secondaria), classe (1ª–5ª primaria, 1ª–3ª medie, nessuna per l'infanzia), sezione e un animale.
- **AC-12.2** [A] Due classi attive non possono avere lo stesso animale (gli animali già usati sono spenti) né la stessa combinazione ordine+classe+sezione.
- **AC-12.3** [A] L'insegnante che crea una classe se la ritrova già tra le "Mie"; può segnare/togliere altre classi con "+ Mia" / "✔ Mia".
- **AC-12.4** [A] Il nome della classe è mostrato come "Primaria · Classe 4ª · Sezione A" (o "Infanzia · Sezione B").

## BR-13 Tessera anonima del bambino
- **AC-13.1** [A] Il bambino è identificato solo da "animale della classe + numero" (es. Volpe 13); non esiste alcun campo per nome, cognome, data di nascita o foto.
- **AC-13.2** [A] La tessera nasce al primo prestito ("➕ Nuovo bambino" nella scelta del bambino) o dalla pagina della classe, con il numero successivo libero della classe, senza doppioni anche con due insegnanti contemporanee.
- **AC-13.3** [A] Alla creazione appare il promemoria "Scrivi sul tuo elenco: Volpe 13 = nome del bambino".
- **AC-13.4** [A] La tessera mostra animale, "Animale + numero", nome della classe e un QR con un codice casuale non indovinabile (non contiene numero né classe).
- **AC-13.5** [M] "🖨️ Stampa le tessere" stampa le tessere della classe (anche "dal numero N in poi"), due per riga, a colori, ritagliabili.

## BR-14 Prestito
- **AC-14.1** [M] "Nuovo prestito": si inquadra il QR della tessera (oppure si sceglie classe e bambino dall'elenco), poi il codice a barre del libro.
- **AC-14.2** [A] Viene prestata la prima copia libera in buono stato; la scadenza è oggi + giorni di prestito delle impostazioni (21 di base); appare "✅ Prestito registrato: … Da riportare entro il …".
- **AC-14.3** [A] Se tutte le copie sono fuori appare "Tutte le copie di … risultano in prestito…"; se il libro non è catalogato, "Questo libro non è ancora in catalogo."
- **AC-14.4** [A] Una copia non può essere prestata a due bambini insieme, né se è segnata persa o rovinata.
- **AC-14.5** [A] Se si inquadra un libro al posto della tessera appare "Prima la tessera del bambino, poi il libro."
- **AC-14.6** [A] Sotto la tessera compare l'elenco "Libri di Volpe 13" con le scadenze, e si può fare la riconsegna da lì.

## BR-15 Riconsegna e prestiti in corso
- **AC-15.1** [M] "Riconsegna": si inquadra il codice del libro e, se c'è un solo prestito aperto, viene chiuso subito ("✅ Riconsegnato: …").
- **AC-15.2** [A] Se il libro è in prestito a più bambini, l'app chiede quale bambino lo sta riportando.
- **AC-15.3** [A] "Prestiti" elenca i prestiti aperti (delle proprie classi per l'insegnante, tutti per bibliotecario/amministratore) ordinati per scadenza, con totale e numero in ritardo.
- **AC-15.4** [A] I prestiti scaduti sono segnati "In ritardo di N giorni" in arancione; gli altri "Da riportare entro il …".
- **AC-15.5** [A] Inquadrando una tessera nella riconsegna si apre il bambino con i suoi libri.

## BR-16 Passaggio d'anno
- **AC-16.1** [A] Bibliotecario/amministratore, nella pagina della classe, con "Passa in Nª" fa avanzare la classe di un anno: animale, sezione e tessere restano uguali.
- **AC-16.2** [A] All'ultimo anno (5ª primaria, 3ª media) il pulsante diventa "Chiudi la classe": la classe non è più attiva e l'animale torna libero per una nuova classe.
- **AC-16.3** [A] Prima di avanzare o chiudere viene chiesta conferma.
- **AC-16.4** [A] Le classi dell'infanzia non hanno "passa d'anno" (non hanno numero di classe).

## BR-17 Privacy dei minori
- **AC-17.1** [A] Nel database non esiste nessuna colonna con dati personali dei bambini (nome, cognome, nascita, foto, email).
- **AC-17.2** [A] Il catalogo pubblico non espone tessere, prestiti, classi né utenti.
- **AC-17.3** [A] In "Altro" c'è il riquadro "🔒 Privacy dei bambini" che spiega di tenere l'elenco "codice = nome" solo su carta o nel registro.
- **AC-17.4** [M] Il database è nella regione UE (controllo nel pannello Supabase).
- **AC-17.5** [A] Il sito non carica risorse da Google Fonts né da altri servizi di tracciamento.

## BR-18 Facilità d'uso, telefono prima, stile
- **AC-18.1** [A] Su telefono (larghezza 360–430 px) nessuna pagina ha scorrimento orizzontale; la barra in basso ha Catalogo, Prestiti, Scansiona (pulsante grande al centro), Tessere, Altro.
- **AC-18.2** [A] Pulsanti e campi sono alti almeno 44–48 px; tutti i pulsanti con sola icona hanno un'etichetta per i lettori di schermo.
- **AC-18.3** [A] Su tablet e computer l'elenco del catalogo si dispone su più colonne.
- **AC-18.4** [A] Titoli in Fredoka e testo in Nunito, caricati dal sito stesso (cartella `sito/fonts`).
- **AC-18.5** [A] Tutti i messaggi all'utente sono in italiano semplice (niente codici di errore tecnici).
- **AC-18.6** [M] Prova d'uso con un'insegnante non esperta: cataloga un libro, crea una tessera e fa un prestito senza aiuto in meno di 3 minuti.
- **AC-18.7** [M] Funziona su Chrome Android e Safari iPhone (fotocamera inclusa) e su un computer con Chrome/Edge/Firefox.

## BR-19 Costi zero e continuità
- **AC-19.1** [M] Il sito è pubblicato su GitHub Pages e funziona con Supabase Free, Google Libri con chiave gratuita e Open Library, senza alcun pagamento.
- **AC-19.2** [M] Esiste una guida semplice per l'amministratore su come riattivare Supabase dopo la pausa per inattività.
- **AC-19.3** [A] Quando il database non risponde l'app mostra un messaggio comprensibile ("Non riesco a collegarmi: controlla la connessione.") invece di una pagina bianca.
