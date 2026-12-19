# Batteria 🤝 Prestiti, scritta in Gherkin (Given / When / Then).
# Regole di scrittura (come per la Riconsegna):
#   - un solo When per scenario; la preparazione va nei Given al passato, i controlli nei Then;
#   - tag: numero di prova (@B39…), criteri di accettazione (@AC-14.1…), @fumo se gira sempre;
#   - "[oggi + 21 giorni]" nei testi attesi diventa la data come la scrive l'app (es. "9 gennaio").
# Dati della scuola di prova: Volpe 1 e Volpe 2 (4A, classe dell'insegnante Ilaria), Gufo 1 (2B, non sua).
# Il prestito dura 21 giorni (impostazioni della scuola).

@prestiti
Feature: Prestito dei libri
  Come insegnante
  voglio registrare chi prende un libro, scansionando il meno possibile
  così so sempre chi ha i libri della biblioteca e quando li deve riportare

  # --- Passo 1: chi prende il libro ---

  @B32 @AC-10.2
  Scenario: L'insegnante non può catalogare e parte dal prestito
    Given l'utente "insegnante" è entrato nell'app
    When apre la pagina "Scansiona"
    Then le modalità sono "🤝 Prestito" e "↩️ Riconsegna"
    And vede "1 · Chi prende il libro?"

  @B90 @AC-14.1 @AC-18.5
  Scenario: Il passo 1 propone prima la classe, poi "Lo prendo io", poi la tessera
    Given l'utente "insegnante" è entrato nell'app
    When apre la pagina "Scansiona"
    Then dall'alto in basso si vedono, in quest'ordine:
      | Classe                                  |
      | 📚 Lo prendo io (insegnante)             |
      | 🎫 Il bambino ha la tessera? Scansionala |
    And la fotocamera è spenta

  @B103 @AC-14.1
  Scenario: La fotocamera per la tessera si accende solo toccando il link
    Given l'utente "insegnante" è entrato nell'app
    And ha aperto la pagina "Scansiona"
    When tocca il pulsante "🎫 Il bambino ha la tessera? Scansionala"
    Then la fotocamera è accesa
    And non vede "🎫 Il bambino ha la tessera? Scansionala"

  @B39 @AC-10.3
  Scenario: Nel nuovo prestito l'insegnante sceglie solo tra le sue classi
    Given l'utente "insegnante" è entrato nell'app
    And ha aperto la pagina "Prestiti"
    When tocca il pulsante "🤝 Nuovo prestito"
    Then nell'elenco delle classi c'è solo "Primaria · Classe 4ª · Sezione A"

  @B104 @AC-14.1 @AC-14.6
  Scenario: Scegliendo il bambino dall'elenco della classe si vedono i suoi libri
    Given l'utente "insegnante" è entrato nell'app
    And ha aperto la pagina "Scansiona"
    When sceglie il bambino "Volpe 2 · 4A"
    Then vede "2 · Scansiona il libro"
    And la tessera mostra "Volpe 2"
    And vede "Nessun libro in prestito."

  @B40 @AC-13.2 @AC-13.3
  Scenario: Un bambino nuovo riceve il numero dopo l'ultimo, con il promemoria per l'elenco
    Given l'utente "insegnante" è entrato nell'app
    And ha aperto la pagina "Scansiona"
    And ha scelto la classe "4A"
    When tocca il bambino "Nuovo bambino"
    Then vede "✍️ Scrivi sul tuo elenco: Volpe 3 = nome del bambino."
    And la tessera mostra "Volpe 3"

  @B41 @AC-14.1
  Scenario: Inquadrando la tessera si apre il bambino con i suoi libri
    Given l'utente "insegnante" è entrato nell'app
    And ha aperto la pagina "Scansiona"
    When inquadra la tessera di "Volpe 1 · 4A"
    Then la tessera mostra "Volpe 1"
    And vede "Libri di Volpe 1"
    And nell'elenco c'è "Pinocchio"

  @B42 @AC-10.3
  Scenario: La tessera di una classe che non è sua viene rifiutata
    Given l'utente "insegnante" è entrato nell'app
    And ha aperto la pagina "Scansiona"
    When inquadra la tessera di "Gufo 1 · 2B"
    Then compare l'avviso "Tessera non trovata, o non è di una tua classe."

  # --- Passo 2: il libro ---

  @B105 @fumo @AC-14.1 @AC-14.2
  Scenario: Il prestito si registra con la scadenza e si torna al passo 1
    Given l'utente "insegnante" è entrato nell'app
    And ha aperto la pagina "Scansiona"
    And ha scelto il bambino "Volpe 2 · 4A"
    When scansiona il codice a barre di "Diario di una schiappa"
    Then vede '✅ Prestito registrato: "Diario di una schiappa" a 🦊 Volpe 2. Da riportare entro il [oggi + 21 giorni].'
    And compare l'avviso "Prestito registrato!"
    And vede "1 · Chi prende il libro?"
    And il libro "Diario di una schiappa" risulta in prestito a "Volpe 2 · 4A" con scadenza tra 21 giorni

  @B106 @AC-14.6
  Scenario: Nei libri del bambino si vede entro quando riportarli
    Given "Diario di una schiappa" è stato prestato a "Volpe 2 · 4A"
    And l'utente "insegnante" è entrato nell'app
    And ha aperto la pagina "Scansiona"
    When sceglie il bambino "Volpe 2 · 4A"
    Then la riga di "Diario di una schiappa" mostra "Da riportare entro il [oggi + 14 giorni]"

  @B107 @AC-14.2
  Scenario: Con la tessera il database presta la prima copia libera
    Given l'utente "insegnante" è entrato nell'app
    And ha aperto la pagina "Scansiona"
    And ha inquadrato la tessera di "Volpe 1 · 4A"
    When scansiona il codice a barre di "Pinocchio"
    Then vede '✅ Prestito registrato: "Pinocchio" a 🦊 Volpe 1.'
    And "Volpe 1 · 4A" ha in prestito 2 copie di "Pinocchio"
    And l'app ha usato la funzione "presta_libro" del database

  @B43 @AC-14.5
  Scenario: Il libro prima della tessera viene rifiutato
    Given l'utente "insegnante" è entrato nell'app
    And ha aperto la pagina "Scansiona"
    And ha acceso la fotocamera per la tessera
    When scansiona il codice a barre di "Diario di una schiappa"
    Then compare l'avviso "Prima la tessera del bambino, poi il libro."

  @B108 @AC-14.3
  Scenario: Un libro non catalogato fa chiamare la bibliotecaria
    Given tutti i libri del catalogo hanno il codice a barre
    And l'utente "insegnante" è entrato nell'app
    And ha aperto la pagina "Scansiona"
    And ha inquadrato la tessera di "Volpe 1 · 4A"
    When scansiona un codice a barre che non è in catalogo
    Then vede "Questo libro non è ancora in catalogo: chiedi a una bibliotecaria di catalogarlo."
    And non vede "Non trovo questo codice"

  @B109 @AC-14.5
  Scenario: Un codice che non è di un libro viene rifiutato
    Given l'utente "insegnante" è entrato nell'app
    And ha aperto la pagina "Scansiona"
    And ha inquadrato la tessera di "Volpe 1 · 4A"
    When scansiona il codice "12345"
    Then compare l'avviso "Questo non è il codice di un libro."

  @B44 @AC-14.4
  Scenario: Se tutte le copie sono fuori il prestito non si fa
    Given l'utente "bibliotecario" è entrato nell'app
    And "Il Gruffalò" è in prestito solo a "Gufo 1 · 2B"
    And ha aperto la pagina "Scansiona"
    And ha scelto la modalità "Prestito"
    And ha inquadrato la tessera di "Volpe 1 · 4A"
    When scansiona il codice a barre di "Il Gruffalò"
    Then vede "Tutte le copie di questo libro risultano in prestito."

  @B110 @AC-14.3 @AC-14.4
  Scenario: Una copia persa non viene mai prestata
    Given "Diario di una schiappa" è stato prestato a "Volpe 2 · 4A"
    And l'utente "bibliotecario" è entrato nell'app
    And la copia 2 di "Diario di una schiappa" è segnata come persa
    And ha aperto la pagina "Scansiona"
    And ha scelto la modalità "Prestito"
    And ha inquadrato la tessera di "Volpe 1 · 4A"
    When scansiona il codice a barre di "Diario di una schiappa"
    Then vede "Tutte le copie di questo libro risultano in prestito."
    And la copia 2 di "Diario di una schiappa" non è in prestito

  @B45 @AC-14.4 @AC-18.5
  Scenario: L'insegnante capisce che l'unica copia è in prestito a un'altra classe
    Given l'utente "insegnante" è entrato nell'app
    And "Il Gruffalò" è in prestito solo a "Gufo 1 · 2B"
    And ha aperto la pagina "Scansiona"
    And ha inquadrato la tessera di "Volpe 1 · 4A"
    When scansiona il codice a barre di "Il Gruffalò"
    Then vede "Tutte le copie di questo libro risultano in prestito."

  @B62 @AC-18.5
  Scenario Outline: Gli errori del database si spiegano in parole semplici ("<errore>")
    Given il database risponde al prestito con l'errore '<errore>'
    And l'utente "insegnante" è entrato nell'app
    And ha aperto la pagina "Scansiona"
    And ha inquadrato la tessera di "Volpe 1 · 4A"
    When scansiona il codice a barre di "Diario di una schiappa"
    Then vede "<messaggio>"

    Examples:
      | errore                                                                 | messaggio                                      |
      | duplicate key value violates unique constraint "una_copia_un_prestito" | Questa copia è appena stata prestata: riprova. |
      | JWT expired                                                            | La sessione è scaduta: entra di nuovo.         |

  # --- Libri senza codice a barre ---

  @B85 @AC-14.7
  Scenario: Un libro senza codice si cerca per titolo in tutto il catalogo
    Given l'utente "insegnante" è entrato nell'app
    And ha aperto la pagina "Scansiona"
    And ha scelto il bambino "Volpe 2 · 4A"
    When tocca il pulsante "📕 Libro senza codice a barre? Cercalo per titolo"
    Then vede "Cerca il libro per titolo e toccalo: faccio il prestito."
    And l'elenco dei libri da scegliere ha 5 righe

  @B111 @AC-14.7
  Scenario: "Non è nessuno di questi" chiude l'elenco e riaccende la fotocamera
    Given l'utente "insegnante" è entrato nell'app
    And ha aperto la pagina "Scansiona"
    And ha scelto il bambino "Volpe 2 · 4A"
    And ha toccato il pulsante "📕 Libro senza codice a barre? Cercalo per titolo"
    When tocca il pulsante "Non è nessuno di questi"
    Then l'elenco dei libri da scegliere ha 0 righe
    And la fotocamera è accesa

  @B112 @AC-14.7
  Scenario: Toccando un libro cercato per titolo si fa il prestito, senza collegare codici
    Given l'utente "insegnante" è entrato nell'app
    And ha aperto la pagina "Scansiona"
    And ha scelto il bambino "Volpe 2 · 4A"
    And ha toccato il pulsante "📕 Libro senza codice a barre? Cercalo per titolo"
    And ha cercato "schiappa" tra i libri da scegliere
    When tocca il libro "Diario di una schiappa" nell'elenco
    Then vede '✅ Prestito registrato: "Diario di una schiappa" a 🦊 Volpe 2'
    And compare l'avviso "Prestito registrato!"
    And il libro "Diario di una schiappa" risulta in prestito a "Volpe 2 · 4A" con scadenza tra 21 giorni
    And l'app non ha usato la funzione "collega_isbn" del database

  @B86 @AC-14.8
  Scenario: Con un codice sconosciuto l'app propone solo i libri senza codice
    Given "Atlante dei sogni" non ha il codice a barre e ha 2 copie
    And l'utente "insegnante" è entrato nell'app
    And ha aperto la pagina "Scansiona"
    And ha scelto il bambino "Volpe 2 · 4A"
    When scansiona un codice a barre che non è in catalogo
    Then vede "Non trovo questo codice. Il libro è stato catalogato senza codice a barre?"
    And l'elenco dei libri da scegliere mostra solo "Atlante dei sogni"

  @B113 @AC-14.8
  Scenario: Scegliendo il libro senza codice, il codice gli viene collegato e si fa il prestito
    Given "Atlante dei sogni" non ha il codice a barre e ha 2 copie
    And l'utente "insegnante" è entrato nell'app
    And ha aperto la pagina "Scansiona"
    And ha scelto il bambino "Volpe 2 · 4A"
    And ha scansionato un codice a barre che non è in catalogo
    When tocca il libro "Atlante dei sogni" nell'elenco
    Then vede '✅ Prestito registrato: "Atlante dei sogni" a 🦊 Volpe 2'
    And "Atlante dei sogni" ora ha quel codice a barre

  @B114 @AC-14.8
  Scenario: Dopo averlo collegato, il codice viene riconosciuto subito
    Given "Atlante dei sogni" non ha il codice a barre e ha 2 copie
    And l'utente "insegnante" è entrato nell'app
    And ha prestato "Atlante dei sogni" a "Volpe 2 · 4A" collegando un codice a barre nuovo
    And ha inquadrato la tessera di "Volpe 1 · 4A"
    When scansiona di nuovo quel codice a barre
    Then vede '✅ Prestito registrato: "Atlante dei sogni" a 🦊 Volpe 1'
    And l'app ha usato la funzione "collega_isbn" del database 1 volta

  @B87 @AC-14.9
  Scenario: Se intanto il codice è stato dato a un altro libro, non si collega
    Given "Atlante dei sogni" non ha il codice a barre e ha 2 copie
    And l'utente "insegnante" è entrato nell'app
    And ha aperto la pagina "Scansiona"
    And ha scelto il bambino "Volpe 2 · 4A"
    And ha scansionato un codice a barre che non è in catalogo
    And intanto quel codice a barre è stato dato a un altro libro
    When tocca il libro "Atlante dei sogni" nell'elenco
    Then compare l'avviso "Questo libro è già in catalogo."
    And nessuna copia di "Atlante dei sogni" è in prestito

  @B115 @AC-14.9
  Scenario: Se intanto il libro ha ricevuto un altro codice, non si collega
    Given "Atlante dei sogni" non ha il codice a barre e ha 2 copie
    And l'utente "insegnante" è entrato nell'app
    And ha aperto la pagina "Scansiona"
    And ha scelto il bambino "Volpe 2 · 4A"
    And ha scansionato un codice a barre che non è in catalogo
    And intanto "Atlante dei sogni" ha ricevuto un altro codice a barre
    When tocca il libro "Atlante dei sogni" nell'elenco
    Then compare l'avviso "Questo libro ha già un codice."
    And nessuna copia di "Atlante dei sogni" è in prestito

  # --- "Lo prendo io": prestiti agli insegnanti ---

  @B88 @AC-14.1
  Scenario: "Lo prendo io" apre il prestito a nome dell'insegnante
    Given l'utente "insegnante" è entrato nell'app
    And ha aperto la pagina "Scansiona"
    When tocca il pulsante "📚 Lo prendo io (insegnante)"
    Then vede "👩‍🏫 Prestito a te: Ilaria Insegnante"
    And vede "I tuoi libri"
    And vede "Nessun libro in prestito."
    And la fotocamera è accesa

  @B116 @AC-14.1 @AC-14.2
  Scenario: Il libro preso dall'insegnante risulta a suo nome, con la scadenza
    Given l'utente "insegnante" è entrato nell'app
    And ha aperto la pagina "Scansiona"
    And ha toccato il pulsante "📚 Lo prendo io (insegnante)"
    When scansiona il codice a barre di "Diario di una schiappa"
    Then vede '✅ Prestito registrato: "Diario di una schiappa" a 👩‍🏫 Ilaria Insegnante. Da riportare entro il [oggi + 21 giorni].'
    And compare l'avviso "Prestito registrato!"
    And vede "1 · Chi prende il libro?"
    And il libro "Diario di una schiappa" risulta in prestito a "👩‍🏫 Ilaria Insegnante" con scadenza tra 21 giorni
    And l'app ha usato la funzione "presta_a_me" del database

  @B117 @AC-15.3
  Scenario: Il libro dell'insegnante si vede nei prestiti in corso
    Given "Diario di una schiappa" è in prestito all'adulto "Ilaria Insegnante"
    And l'utente "insegnante" è entrato nell'app
    When apre la pagina "Prestiti"
    Then vede "3 libri in prestito"
    And la riga di "Diario di una schiappa" mostra "👩‍🏫 Ilaria Insegnante"

  @B118 @AC-14.1
  Scenario: Il libro dell'insegnante si vede in "I tuoi libri"
    Given "Diario di una schiappa" è in prestito all'adulto "Ilaria Insegnante"
    And l'utente "insegnante" è entrato nell'app
    And ha aperto la pagina "Scansiona"
    When tocca il pulsante "📚 Lo prendo io (insegnante)"
    Then nell'elenco c'è "Diario di una schiappa"

  @B119 @AC-15.3
  Scenario: Nella scheda del libro si vede quale insegnante ce l'ha
    Given "Diario di una schiappa" è in prestito all'adulto "Ilaria Insegnante"
    And l'utente "insegnante" è entrato nell'app
    When apre la scheda di "Diario di una schiappa"
    Then la copia 1 mostra "In prestito a 👩‍🏫 Ilaria Insegnante"

  @B120 @AC-15.1
  Scenario: Il libro dell'insegnante si riconsegna con lo scanner
    Given "Diario di una schiappa" è in prestito all'adulto "Ilaria Insegnante"
    And l'utente "insegnante" è entrato nell'app
    And ha aperto la riconsegna
    When scansiona il codice a barre di "Diario di una schiappa"
    Then vede "✅ Riconsegnato: Diario di una schiappa."
    And il prestito di "Diario di una schiappa" a "👩‍🏫 Ilaria Insegnante" risulta chiuso

  # --- Prestiti in corso ---

  @B51 @AC-15.3 @AC-15.4
  Scenario: Chi cataloga vede tutti i prestiti, dal più urgente, con i ritardi in evidenza
    Given l'utente "bibliotecario" è entrato nell'app
    When apre la pagina "Prestiti"
    Then vede "4 libri in prestito · 1 in ritardo"
    And l'elenco dei prestiti mostra, in quest'ordine:
      | Il Gruffalò |
      | Matilde     |
      | Matilde     |
      | Pinocchio   |
    And la riga 1 è segnata in ritardo
    And la riga 1 mostra "Gufo 1 · 2B"
    And la riga 1 mostra "In ritardo di 5 giorni"

  @B52 @AC-15.4
  Scenario: Un prestito scaduto ieri risulta in ritardo di 1 giorno
    Given il prestito di "Matilde" a "Volpe 1 · 4A" è scaduto ieri
    And l'utente "bibliotecario" è entrato nell'app
    When apre la pagina "Prestiti"
    Then la riga di "Matilde" con "Volpe 1" mostra "In ritardo di 1 giorno"
    And vede "2 in ritardo"

  @B54 @AC-18.5
  Scenario: Con un solo libro la frase è al singolare
    Given l'unico prestito aperto è "Pinocchio" a "Volpe 1 · 4A"
    And l'utente "insegnante" è entrato nell'app
    When apre la pagina "Prestiti"
    Then il riepilogo dice "1 libro in prestito"
