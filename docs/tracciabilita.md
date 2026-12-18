# Biblioteca di scuola – tracciabilità requisiti → prove

Versione 1.0 · 18/12/2026 · a cura di Giovanna (project manager)

Le prove automatiche (B01, B02, …) le sta scrivendo Elisa in `tester/`. Quando saranno pronte le collego qui e faccio la validazione.

Stati: **da collegare** (nessuna prova ancora) · **coperto** (prova collegata e passata) · **fallito** · **a mano: da fare** / **a mano: ok**.

| BR | AC | Tipo | Cosa si verifica | Prova | Stato |
|---|---|---|---|---|---|
| BR-01 | AC-01.1 | Automatica | Senza entrare, aprendo il sito si vede il catalogo con titolo,… | da collegare | da collegare |
| BR-01 | AC-01.2 | Automatica | La ricerca per titolo o autore filtra l'elenco mentre si scrive. | da collegare | da collegare |
| BR-01 | AC-01.3 | Automatica | I filtri "Infanzia", "Primaria", "Medie", "Disponibili" mostrano… | da collegare | da collegare |
| BR-01 | AC-01.4 | Automatica | Chi non è entrato non riceve dal database prestiti, tessere,… | da collegare | da collegare |
| BR-01 | AC-01.5 | Automatica | Il numero di copie disponibili cala di 1 dopo un prestito e torna… | da collegare | da collegare |
| BR-01 | AC-01.6 | Automatica | Con più di 1000 libri il catalogo li carica tutti (a blocchi) e la… | da collegare | da collegare |
| BR-02 | AC-02.1 | Automatica | Nel catalogo a elenco ogni libro ha una copertina piccola… | da collegare | da collegare |
| BR-02 | AC-02.2 | Automatica | Ordine delle fonti: foto/copertina salvata → copertina di Open… | da collegare | da collegare |
| BR-02 | AC-02.3 | Automatica | Se un'immagine non si carica (errore o immagine vuota) si passa da… | da collegare | da collegare |
| BR-02 | AC-02.4 | A mano | Su un telefono reale le copertine sono leggibili e l'elenco scorre… | verifica a mano | a mano: da fare |
| BR-03 | AC-03.1 | A mano | Il bibliotecario apre "Scansiona → Cataloga", inquadra il codice a… | verifica a mano | a mano: da fare |
| BR-03 | AC-03.2 | Automatica | Codici ISBN-10 e ISBN-13 (978/979) validi sono accettati;… | da collegare | da collegare |
| BR-03 | AC-03.3 | Automatica | Se si inquadra una tessera (QR) appare "Questa è una tessera, non… | da collegare | da collegare |
| BR-03 | AC-03.4 | Automatica | Titolo, autore, editore, anno e copertina vengono presi da Google… | da collegare | da collegare |
| BR-03 | AC-03.5 | Automatica | Se nessun archivio trova il libro appare "Scrivi tu titolo e… | da collegare | da collegare |
| BR-03 | AC-03.6 | Automatica | Senza titolo il libro non si salva (messaggio "Scrivi il titolo."). | da collegare | da collegare |
| BR-03 | AC-03.7 | Automatica | Dopo il salvataggio appare "✅ Salvato: … (copia n. X). Inquadra il… | da collegare | da collegare |
| BR-03 | AC-03.8 | A mano | "⌨️ Scrivi il codice" permette di inserire l'ISBN a mano quando la… | verifica a mano | a mano: da fare |
| BR-03 | AC-03.9 | Automatica | La chiave di Google Libri è inviata nelle richieste; la… | da collegare | da collegare |
| BR-04 | AC-04.1 | Automatica | Scansionando un ISBN già in catalogo appare "✔ È già in catalogo:… | da collegare | da collegare |
| BR-04 | AC-04.2 | Automatica | Le copie dello stesso libro sono numerate 1, 2, 3… senza buchi né… | da collegare | da collegare |
| BR-04 | AC-04.3 | Automatica | Il database rifiuta due libri con lo stesso ISBN. | da collegare | da collegare |
| BR-05 | AC-05.1 | Automatica | "✍️ Libro senza codice" apre la ricerca per titolo (e autore):… | da collegare | da collegare |
| BR-05 | AC-05.2 | Automatica | Toccando un risultato con ISBN valido si segue lo stesso percorso… | da collegare | da collegare |
| BR-05 | AC-05.3 | Automatica | Toccando un risultato senza ISBN si apre la scheda precompilata e… | da collegare | da collegare |
| BR-05 | AC-05.4 | Automatica | "Non lo trovo: lo scrivo io" apre la scheda vuota (con il titolo… | da collegare | da collegare |
| BR-05 | AC-05.5 | Automatica | Nella scheda si può scegliere l'età (Infanzia/Primaria/Medie),… | da collegare | da collegare |
| BR-06 | AC-06.1 | Automatica | Nella schermata di catalogazione, se il libro non ha copertina,… | da collegare | da collegare |
| BR-06 | AC-06.2 | A mano | Toccando il pulsante (o la copertina) si apre direttamente la… | verifica a mano | a mano: da fare |
| BR-06 | AC-06.3 | Automatica | Al salvataggio la foto viene rimpicciolita (massimo circa 300×450,… | da collegare | da collegare |
| BR-06 | AC-06.4 | Automatica | Se il caricamento della foto fallisce, il libro e la copia vengono… | da collegare | da collegare |
| BR-06 | AC-06.5 | Automatica | Nel catalogo, il bibliotecario/amministratore può toccare una… | da collegare | da collegare |
| BR-06 | AC-06.6 | Automatica | Solo bibliotecari e amministratori possono caricare file nello… | da collegare | da collegare |
| BR-07 | AC-07.1 | Automatica | Due bibliotecari che lavorano sullo stesso database vedono i libri… | da collegare | da collegare |
| BR-07 | AC-07.2 | Automatica | Se due persone salvano lo stesso ISBN nuovo quasi insieme, il… | da collegare | da collegare |
| BR-07 | AC-07.3 | Automatica | Per ogni libro resta salvato chi l'ha catalogato e quando. | da collegare | da collegare |
| BR-08 | AC-08.1 | Automatica | La registrazione chiede nome e cognome, email, password (almeno 6… | da collegare | da collegare |
| BR-08 | AC-08.2 | A mano | Dopo la registrazione arriva automaticamente un'email con il link… | verifica a mano | a mano: da fare |
| BR-08 | AC-08.3 | Automatica | Con il codice della scuola giusto l'account è attivo subito come… | da collegare | da collegare |
| BR-08 | AC-08.4 | Automatica | Con il codice sbagliato o vuoto l'account resta non attivo:… | da collegare | da collegare |
| BR-08 | AC-08.5 | Automatica | Il primissimo utente registrato diventa amministratore attivo. | da collegare | da collegare |
| BR-08 | AC-08.6 | Automatica | Messaggi di errore in italiano semplice: email/password sbagliate,… | da collegare | da collegare |
| BR-08 | AC-08.7 | A mano | "Password dimenticata" manda un link via email; aprendolo si… | verifica a mano | a mano: da fare |
| BR-08 | AC-08.8 | Automatica | "Esci" chiude la sessione e riporta al catalogo pubblico. | da collegare | da collegare |
| BR-09 | AC-09.1 | Automatica | Finché l'accesso Google non è configurato, il pulsante "Entra con… | da collegare | da collegare |
| BR-09 | AC-09.2 | A mano | Quando sarà acceso, chi entra con Google e non ha ancora inserito… | verifica a mano | a mano: da fare |
| BR-10 | AC-10.1 | Automatica | Visitatore (senza account): solo catalogo; nessuna barra in basso. | da collegare | da collegare |
| BR-10 | AC-10.2 | Automatica | Insegnante: Prestiti, Scansiona (Prestito, Riconsegna), Tessere,… | da collegare | da collegare |
| BR-10 | AC-10.3 | Automatica | Insegnante: vede tessere e prestiti solo delle classi segnate come… | da collegare | da collegare |
| BR-10 | AC-10.4 | Automatica | Bibliotecario: tutto quello dell'insegnante, più catalogare e… | da collegare | da collegare |
| BR-10 | AC-10.5 | Automatica | Amministratore: tutto quello del bibliotecario, più gestione… | da collegare | da collegare |
| BR-10 | AC-10.6 | Automatica | Un utente non attivo non ha alcun permesso (come un visitatore). | da collegare | da collegare |
| BR-10 | AC-10.7 | Automatica | Nessuno può cambiarsi da solo ruolo o stato "attivo" scrivendo… | da collegare | da collegare |
| BR-11 | AC-11.1 | Automatica | In "Altro → Utenti" l'amministratore vede tutti gli utenti (nome,… | da collegare | da collegare |
| BR-11 | AC-11.2 | Automatica | L'amministratore non può togliere a se stesso il ruolo di… | da collegare | da collegare |
| BR-11 | AC-11.3 | Automatica | In "Impostazioni della scuola" si cambiano nome della scuola,… | da collegare | da collegare |
| BR-11 | AC-11.4 | Automatica | Cambiato il codice, quello vecchio non funziona più per le nuove… | da collegare | da collegare |
| BR-11 | AC-11.5 | Automatica | Ogni utente può cambiare il proprio nome in "Il mio account". | da collegare | da collegare |
| BR-12 | AC-12.1 | Automatica | Una classe si crea scegliendo ordine… | da collegare | da collegare |
| BR-12 | AC-12.2 | Automatica | Due classi attive non possono avere lo stesso animale (gli animali… | da collegare | da collegare |
| BR-12 | AC-12.3 | Automatica | L'insegnante che crea una classe se la ritrova già tra le "Mie";… | da collegare | da collegare |
| BR-12 | AC-12.4 | Automatica | Il nome della classe è mostrato come "Primaria · Classe 4ª ·… | da collegare | da collegare |
| BR-13 | AC-13.1 | Automatica | Il bambino è identificato solo da "animale della classe + numero"… | da collegare | da collegare |
| BR-13 | AC-13.2 | Automatica | La tessera nasce al primo prestito ("➕ Nuovo bambino" nella scelta… | da collegare | da collegare |
| BR-13 | AC-13.3 | Automatica | Alla creazione appare il promemoria "Scrivi sul tuo elenco: Volpe… | da collegare | da collegare |
| BR-13 | AC-13.4 | Automatica | La tessera mostra animale, "Animale + numero", nome della classe e… | da collegare | da collegare |
| BR-13 | AC-13.5 | A mano | "🖨️ Stampa le tessere" stampa le tessere della classe (anche "dal… | verifica a mano | a mano: da fare |
| BR-14 | AC-14.1 | A mano | "Nuovo prestito": si inquadra il QR della tessera (oppure si… | verifica a mano | a mano: da fare |
| BR-14 | AC-14.2 | Automatica | Viene prestata la prima copia libera in buono stato; la scadenza è… | da collegare | da collegare |
| BR-14 | AC-14.3 | Automatica | Se tutte le copie sono fuori appare "Tutte le copie di … risultano… | da collegare | da collegare |
| BR-14 | AC-14.4 | Automatica | Una copia non può essere prestata a due bambini insieme, né se è… | da collegare | da collegare |
| BR-14 | AC-14.5 | Automatica | Se si inquadra un libro al posto della tessera appare "Prima la… | da collegare | da collegare |
| BR-14 | AC-14.6 | Automatica | Sotto la tessera compare l'elenco "Libri di Volpe 13" con le… | da collegare | da collegare |
| BR-15 | AC-15.1 | A mano | "Riconsegna": si inquadra il codice del libro e, se c'è un solo… | verifica a mano | a mano: da fare |
| BR-15 | AC-15.2 | Automatica | Se il libro è in prestito a più bambini, l'app chiede quale… | da collegare | da collegare |
| BR-15 | AC-15.3 | Automatica | "Prestiti" elenca i prestiti aperti (delle proprie classi per… | da collegare | da collegare |
| BR-15 | AC-15.4 | Automatica | I prestiti scaduti sono segnati "In ritardo di N giorni" in… | da collegare | da collegare |
| BR-15 | AC-15.5 | Automatica | Inquadrando una tessera nella riconsegna si apre il bambino con i… | da collegare | da collegare |
| BR-16 | AC-16.1 | Automatica | Bibliotecario/amministratore, nella pagina della classe, con… | da collegare | da collegare |
| BR-16 | AC-16.2 | Automatica | All'ultimo anno (5ª primaria, 3ª media) il pulsante diventa… | da collegare | da collegare |
| BR-16 | AC-16.3 | Automatica | Prima di avanzare o chiudere viene chiesta conferma. | da collegare | da collegare |
| BR-16 | AC-16.4 | Automatica | Le classi dell'infanzia non hanno "passa d'anno" (non hanno numero… | da collegare | da collegare |
| BR-17 | AC-17.1 | Automatica | Nel database non esiste nessuna colonna con dati personali dei… | da collegare | da collegare |
| BR-17 | AC-17.2 | Automatica | Il catalogo pubblico non espone tessere, prestiti, classi né utenti. | da collegare | da collegare |
| BR-17 | AC-17.3 | Automatica | In "Altro" c'è il riquadro "🔒 Privacy dei bambini" che spiega di… | da collegare | da collegare |
| BR-17 | AC-17.4 | A mano | Il database è nella regione UE (controllo nel pannello Supabase). | verifica a mano | a mano: da fare |
| BR-17 | AC-17.5 | Automatica | Il sito non carica risorse da Google Fonts né da altri servizi di… | da collegare | da collegare |
| BR-18 | AC-18.1 | Automatica | Su telefono (larghezza 360–430 px) nessuna pagina ha scorrimento… | da collegare | da collegare |
| BR-18 | AC-18.2 | Automatica | Pulsanti e campi sono alti almeno 44–48 px; tutti i pulsanti con… | da collegare | da collegare |
| BR-18 | AC-18.3 | Automatica | Su tablet e computer l'elenco del catalogo si dispone su più colonne. | da collegare | da collegare |
| BR-18 | AC-18.4 | Automatica | Titoli in Fredoka e testo in Nunito, caricati dal sito stesso… | da collegare | da collegare |
| BR-18 | AC-18.5 | Automatica | Tutti i messaggi all'utente sono in italiano semplice (niente… | da collegare | da collegare |
| BR-18 | AC-18.6 | A mano | Prova d'uso con un'insegnante non esperta: cataloga un libro, crea… | verifica a mano | a mano: da fare |
| BR-18 | AC-18.7 | A mano | Funziona su Chrome Android e Safari iPhone (fotocamera inclusa) e… | verifica a mano | a mano: da fare |
| BR-19 | AC-19.1 | A mano | Il sito è pubblicato su GitHub Pages e funziona con Supabase Free,… | verifica a mano | a mano: da fare |
| BR-19 | AC-19.2 | A mano | Esiste una guida semplice per l'amministratore su come riattivare… | verifica a mano | a mano: da fare |
| BR-19 | AC-19.3 | Automatica | Quando il database non risponde l'app mostra un messaggio… | da collegare | da collegare |

## Riepilogo

- Requisiti: 19 (BR-01 … BR-19)
- Criteri di accettazione: 97 (82 automatici, 15 a mano)
- Coperti da prova: 0 · Da collegare: 82 · A mano da fare: 15
