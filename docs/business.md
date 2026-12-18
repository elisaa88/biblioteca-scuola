# Biblioteca di scuola – documento di business

Versione 1.0 · 18/12/2026 · a cura di Giovanna (project manager)

## 1. Obiettivo
Dare all'istituto (infanzia, primaria, secondaria di primo grado) una biblioteca digitale semplice e gratuita:
catalogare i libri senza scrivere, prestarli ai bambini in pochi secondi e far vedere a tutti quali libri ci sono,
**senza mai salvare dati personali dei bambini**.

## 2. Utenti
| Chi | Quanti (circa) | Cosa fa |
|---|---|---|
| Amministratore | 1–2 | Designato dalla scuola: chi si registra con un'email scritta tra gli "amministratori designati" nelle impostazioni. Gestisce utenti, ruoli, codice della scuola, giorni di prestito. Può anche catalogare. |
| Bibliotecario/a | pochi | Cataloga i libri (scansione, ricerca, foto della copertina), vede tutte le classi. |
| Insegnante | decine | Fa prestiti e riconsegne per le sue classi, crea le tessere dei suoi bambini. |
| Bambini e famiglie | fino a ~2000 bambini | Nessun account: guardano solo il catalogo. Hanno una tessera anonima "animale + numero" con QR. |

Volumi: fino a ~2000 bambini, 1000+ libri (più copie dello stesso titolo).

## 3. Problema risolto
- Oggi catalogare a mano mille libri richiede settimane: con il telefono basta inquadrare il codice a barre.
- Non si sa chi ha quale libro né quando deve riportarlo.
- Più insegnanti devono lavorare insieme senza fogli Excel che si contraddicono.
- Non si possono usare nomi e cognomi dei minori in un servizio online (privacy).

## 4. Valore
- **Velocità**: scansione ISBN → titolo, autore e copertina compilati da soli; stesso ISBN = copia in più.
- **Collaborazione**: un solo database condiviso, aggiornato in tempo reale.
- **Privacy per progetto**: ogni classe ha un animale, il bambino è "Volpe 13"; il nome vero resta solo
  sull'elenco cartaceo dell'insegnante.
- **Facilità**: pensata prima per il telefono, grafica giovanile, nessuna installazione (si apre dal browser).
- **Catalogo per i bambini**: con copertine reali piccole, filtri per età e "disponibile".

## 5. Costi
Tutto **gratuito** con i piani free:

| Servizio | Uso | Limite gratuito da tenere d'occhio |
|---|---|---|
| GitHub Pages | ospita il sito (`sito/`) | sito pubblico; 1 GB, 100 GB/mese di traffico: ampiamente sufficienti |
| Supabase Free (UE) | database, accesso, email di conferma, storage copertine | il progetto **va in pausa dopo 7 giorni senza uso** (si riattiva a mano dal pannello); 500 MB di database, 1 GB di storage; poche email di conferma l'ora con il servizio email incluso |
| Google Libri (chiave limitata al sito) | titolo/autore/copertina dall'ISBN | circa **1000 ricerche al giorno** |
| Open Library | riserva quando Google non trova | gratuito, a volte lento |
| Caratteri Fredoka/Nunito | salvati nel sito | nessun costo, niente Google Fonts |

Stima storage copertine: foto ridotte a circa 300×450, ~30–50 KB l'una → 1000 copertine ≈ 50 MB.

## 6. Rischi
| Rischio | Effetto | Come lo riduciamo |
|---|---|---|
| Pausa di Supabase (vacanze estive/natalizie) | l'app non funziona finché qualcuno non la riattiva | istruzioni semplici per l'amministratore; uso settimanale anche minimo; valutare un "risveglio" automatico |
| Limite ~1000 ricerche/giorno di Google Libri | in una giornata di catalogazione intensa le ricerche si fermano | riserva Open Library; inserimento a mano; ricerca locale prima (libro già in catalogo) |
| Limite email di conferma di Supabase | tante insegnanti registrate lo stesso giorno non ricevono l'email | registrazioni scaglionate; in futuro un servizio email dedicato |
| Codice della scuola diffuso fuori | estranei entrano come insegnanti | l'amministratore può cambiarlo e disattivare utenti |
| Insegnante che si segna una classe non sua | vede prestiti e tessere (anonime) di altre classi | dati comunque anonimi; vedi domanda 9 |
| Nome vero scritto per errore nell'app | dato personale di un minore online | nessun campo "nome" per i bambini; avviso privacy nell'app |
| Copertine di Google/Open Library non disponibili | segnaposto al posto della copertina | foto della copertina dal telefono |
| Perdita del database | catalogo e prestiti persi | il piano Free non ha backup scaricabili automatici: export periodico (da decidere) |
| Fotocamera non disponibile (app di terzi, permessi) | niente scansione | "Scrivi il codice" e ricerca per titolo |

## 7. Cosa resta fuori per ora
- Accesso con Google (previsto, già predisposto ma spento).
- Promemoria automatici per i prestiti scaduti (email/avvisi).
- Prenotazioni dei libri da parte dei bambini.
- Limite al numero di libri per bambino (vedi domande).
- Gestione dei libri persi o rovinati dall'app (il database lo prevede, l'app non ha ancora il pulsante).
- Modifica e cancellazione di un libro già catalogato dall'app.
- Statistiche (libri più letti, classi più attive) ed esportazione in Excel/CSV.
- App da installare negli store (si usa dal browser; si può aggiungere alla schermata Home).
- Funzionamento senza internet.

## 8. Domande e decisioni per l'utente
1. **Durata del prestito**: va bene 21 giorni? Uguale per infanzia, primaria e medie?
2. **Libri per bambino**: quanti libri al massimo può avere insieme un bambino (1? 2? nessun limite)? Oggi non c'è limite.
3. **Libri persi o rovinati**: chi li segna, si toglie la copia dal prestito, si chiede di ricomprarlo? Serve un pulsante "Perso/Rovinato".
4. **Ritardi**: basta l'elenco "in ritardo" in Prestiti, o servono promemoria (es. foglio da stampare per classe)?
5. **Chiusura della classe a fine ciclo con libri ancora fuori**: bloccare la chiusura finché non tornano tutti, o chiudere comunque?
6. **Correggere o cancellare un libro** già catalogato (titolo sbagliato, età, doppione senza ISBN): serve subito?
7. **Chi crea classi e tessere**: va bene che anche le insegnanti creino classi, o solo bibliotecari/amministratore?
8. **Rinnovo del prestito**: si può prolungare un prestito senza riportare il libro?
9. **"Mie classi"**: oggi un'insegnante può segnarsi da sola qualsiasi classe. Va bene, o deve assegnarle l'amministratore?
10. **Backup**: chi scarica una copia del catalogo e ogni quanto (es. una volta al mese)?
11. **Pausa di Supabase d'estate**: chi la riattiva a settembre?
