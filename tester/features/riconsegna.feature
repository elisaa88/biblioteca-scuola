# Batteria ↩️ Riconsegna, scritta in Gherkin (Given / When / Then).
# Ogni scenario ha:
#   - il suo numero di prova (@B47…), lo stesso della dashboard;
#   - i criteri di accettazione che verifica (@AC-15.1…), come nei requisiti di Giovanna;
#   - @fumo se è una prova "fumo", che gira sempre.
# I dati di partenza sono quelli della scuola di prova (tester/run-tests.js, seedBase):
#   Volpe 1 e Volpe 2 sono della 4A (classe dell'insegnante), Gufo 1 è della 2B (non sua).

@riconsegna
Feature: Riconsegna dei libri
  Come insegnante o bibliotecario
  voglio registrare quando un libro torna in biblioteca
  così il catalogo mostra sempre quali libri ci sono

  @B47 @fumo @AC-15.1
  Scenario: Un libro con un solo prestito aperto si riconsegna subito
    Given l'utente "bibliotecario" è entrato nell'app
    And "Pinocchio" è in prestito solo a "Volpe 1 · 4A"
    When apre la riconsegna
    And scansiona il codice a barre di "Pinocchio"
    Then vede "✅ Riconsegnato: Pinocchio. Inquadra il prossimo!"
    And il prestito di "Pinocchio" a "Volpe 1 · 4A" risulta chiuso

  @B48 @AC-15.2
  Scenario: Un libro in prestito a più bambini chiede chi lo sta riportando
    Given l'utente "bibliotecario" è entrato nell'app
    And "Matilde" è in prestito a "Volpe 1 · 4A"
    And "Matilde" è in prestito a "Gufo 1 · 2B"
    When apre la riconsegna
    And scansiona il codice a barre di "Matilde"
    Then vede "chi lo sta riportando?"
    And può scegliere solo tra "Volpe 1 · 4A" e "Gufo 1 · 2B"
    When sceglie "Gufo 1"
    Then vede "✅ Riconsegnato: Matilde"
    And il prestito di "Matilde" a "Gufo 1 · 2B" risulta chiuso
    And il prestito di "Matilde" a "Volpe 1 · 4A" risulta ancora aperto

  @B49 @AC-10.3
  Scenario: L'insegnante non vede i prestiti delle classi che non sono sue
    Given l'utente "insegnante" è entrato nell'app
    And "Il Gruffalò" è in prestito solo a "Gufo 1 · 2B"
    And la classe "2B" non è una sua classe
    When apre la riconsegna
    And scansiona il codice a barre di "Il Gruffalò"
    Then vede '"Il Gruffalò" non risulta in prestito (o non a una tua classe).'

  @B50 @AC-15.5
  Scenario: Inquadrando la tessera si aprono i libri del bambino
    Given l'utente "insegnante" è entrato nell'app
    And "Matilde" è in prestito a "Volpe 1 · 4A"
    When apre la riconsegna
    And inquadra la tessera di "Volpe 1 · 4A"
    Then vede "Libri di Volpe 1"
    And nell'elenco c'è "Matilde"

  @B46 @AC-01.5 @AC-14.6
  Scenario: Il catalogo si aggiorna dopo il prestito e dopo la riconsegna
    Given l'utente "insegnante" è entrato nell'app
    And "Diario di una schiappa" non è in prestito a nessuno
    When presta "Diario di una schiappa" a "Volpe 2 · 4A" con la tessera
    Then nel catalogo "Diario di una schiappa" risulta "In prestito"
    When apre i libri di "Volpe 2 · 4A" dalla pagina Tessere
    And tocca la riconsegna di "Diario di una schiappa"
    Then compare l'avviso "Riconsegnato!"
    And vede "Nessun libro in prestito."
    And nel catalogo "Diario di una schiappa" risulta "C'è"

  @B53 @AC-15.3 @AC-10.3
  Scenario: Nei prestiti in corso l'insegnante vede solo le sue classi e riconsegna dalla lista
    Given l'utente "insegnante" è entrato nell'app
    When apre la pagina "Prestiti"
    Then il riepilogo dice "2 libri in prestito"
    And l'elenco dei prestiti mostra in ordine "Matilde" e "Pinocchio"
    When tocca "Riconsegnato" sulla riga di "Pinocchio"
    Then compare l'avviso "Riconsegnato!"
    And l'elenco dei prestiti ha 1 riga

  @B89 @AC-10.3 @AC-15.3
  Scenario: I prestiti degli adulti li vede solo chi ha preso il libro o chi cataloga
    Given "Pinocchio" è in prestito all'adulto "Bruno Biblio"
    And l'utente "insegnante" è entrato nell'app
    When apre la pagina "Prestiti"
    Then il riepilogo dice "2 libri in prestito"
    And non vede "Bruno Biblio"
    When apre la riconsegna
    Then l'elenco dei prestiti ha 2 righe
    And non vede "Bruno Biblio"
    When l'utente "bibliotecario" entra nell'app
    And apre la pagina "Prestiti"
    Then vede "5 libri in prestito"
    And la riga di "Pinocchio" con "Bruno Biblio" mostra "👩‍🏫 Bruno Biblio"

  @B91 @AC-15.1 @AC-15.3 @AC-18.2
  Scenario: Riconsegna senza scansione, scegliendo dall'elenco con la ricerca
    Given l'utente "bibliotecario" è entrato nell'app
    And ci sono 4 prestiti aperti
    When apre la riconsegna
    Then vede "Inquadra il codice a barre del libro"
    And vede "Oppure scegli dai libri in prestito"
    And l'elenco dei prestiti ha 4 righe
    When cerca "gufo" tra i libri in prestito
    Then l'elenco dei prestiti mostra solo "Il Gruffalò" e "Matilde"
    When cerca "pinocchio" tra i libri in prestito
    Then l'elenco dei prestiti ha 1 riga
    When svuota la ricerca
    Then l'elenco dei prestiti ha 4 righe
    When tocca il pulsante "Riconsegna: Il Gruffalò"
    Then vede "✅ Riconsegnato: Il Gruffalò."
    And l'elenco dei prestiti ha 3 righe
    And il prestito di "Il Gruffalò" a "Gufo 1 · 2B" risulta chiuso
