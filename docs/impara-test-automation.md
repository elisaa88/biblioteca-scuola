# Impara la test automation con la Biblioteca di scuola

Questo progetto è anche una palestra per imparare il mestiere del **test automation engineer**.
Gli strumenti sono quelli che si usano nelle aziende:

- **Playwright**, per guidare il browser;
- **Cucumber + Gherkin**, per il BDD;
- **Node.js**, per i comandi e gli script;
- **GitHub Actions**, per la CI;
- una **dashboard**, per i risultati.

Segui i passi in ordine. Ogni lezione finisce con un esercizio da fare con le tue mani.

---

## 0. Preparare il computer (una volta sola)

1. Installa **Node.js 22** (LTS) da nodejs.org.
2. Installa **Git** da git-scm.com.
3. Installa **Visual Studio Code** da code.visualstudio.com. È l'IDE più usato per JavaScript, ed è gratis.
4. In VS Code apri il pannello **Source Control** (oppure premi `Ctrl+Shift+P` e cerca "Git: Clone") e clona:
   `https://github.com/elisaa88/biblioteca-scuola.git`
5. Apri la cartella. In basso a destra VS Code propone l'estensione **Cucumber**: installala.
   Colora il Gherkin, e con **Ctrl+clic** su una frase di uno scenario ti porta al codice che la esegue.
6. Apri il terminale di VS Code (menu Terminal → New Terminal) e scrivi:
   ```
   npm ci
   npx playwright install chromium
   ```

**Senza installare niente**, solo per leggere: apri il repository su GitHub e premi il tasto **.** (punto).
Si apre VS Code dentro il browser, con tutti i file.

---

## 1. La mappa del progetto

```
sito/                     l'app (quello che testiamo)
  app.js                  tutto il codice dell'app, diviso in sezioni
tester/
  features/*.feature      📗 gli scenari BDD in Gherkin (Riconsegna, Prestiti)
  steps/                  ⚙️ le step definition: il codice dietro ogni frase
    mondo.js              il "World" (memoria dello scenario) e gli hook Before/After
    dati.js               aiuti per leggere i dati della scuola di prova
    comuni.steps.js       frasi usate da tutte le batterie ("vede …", "apre la pagina …")
    prestiti.steps.js     frasi della batteria Prestiti
    riconsegna.steps.js   frasi della batteria Riconsegna
  run-tests.js            le prove "classiche" (non ancora in Gherkin) + gli strumenti comuni
  fake-vendor.js          il database Supabase FINTO usato nelle prove
  batterie.json           a quale batteria appartiene ogni prova
  impatto.js              analisi d'impatto: sceglie le batterie da far girare
  esegui-bdd.js           lancia Cucumber e unisce i risultati per la dashboard
  dashboard.js            costruisce la dashboard
cucumber.js               configurazione di Cucumber
package.json              dipendenze (Playwright, Cucumber) e comandi npm
.github/workflows/sito.yml  la pipeline di CI su GitHub
docs/requisiti.md         i requisiti BR e i criteri AC (Giovanna)
docs/tracciabilita.md     quale prova copre quale AC
```

**Esercizio 1:** apri `tester/features/prestiti.feature` e trova lo scenario `@B105`.

---

## 2. Anatomia di uno scenario BDD (seguiamo B47 dall'inizio alla fine)

**a) Lo scenario** (`tester/features/riconsegna.feature`)
```gherkin
@B47 @fumo @AC-15.1
Scenario: Un libro con un solo prestito aperto si riconsegna subito
  Given l'utente "bibliotecario" è entrato nell'app
  And "Pinocchio" è in prestito solo a "Volpe 1 · 4A"
  And ha aperto la riconsegna
  When scansiona il codice a barre di "Pinocchio"
  Then vede "✅ Riconsegnato: Pinocchio. Inquadra il prossimo!"
  And il prestito di "Pinocchio" a "Volpe 1 · 4A" risulta chiuso
```
- **Tag**: `@B47` è il numero della prova, `@AC-15.1` il criterio di Giovanna, `@fumo` vuol dire che gira sempre.
- **Given** prepara la situazione, **When** è l'UNICA azione, **Then** controlla il risultato.
- Le parti tra virgolette sono **parametri**: la stessa frase funziona con libri e bambini diversi.

**b) La step definition** (`tester/steps/riconsegna.steps.js`)
```js
When("scansiona il codice a barre di {string}", scansionaLibro);
```
`{string}` cattura "Pinocchio" e lo passa alla funzione. Questa trova il codice ISBN del libro e "inquadra" il codice con lo scanner finto.

**c) Playwright** fa le cose nel browser. Le operazioni sono sempre le stesse:
- trovare un elemento: `page.locator(".seg button", { hasText: "Riconsegna" })`;
- cliccarlo: `.click()`;
- aspettare un testo: `getByText(...).waitFor()`.

Usa sempre **locator** e **attese**, mai pause fisse "a occhio".

**d) L'asserzione**: `T.assert(condizione, "messaggio")`. Se la condizione è falsa, lo scenario fallisce con quel messaggio.
Scrivi messaggi che dicano **cosa hai visto**, non solo "errore".

**e) Il World** (`tester/steps/mondo.js`) è la memoria di uno scenario: chi è entrato, i dati in più, la pagina aperta.
Ogni scenario parte pulito: è l'**isolamento**, nessuna prova dipende da un'altra.

**f) Gli hook**:
- `BeforeAll` accende il sito e il browser;
- `After` chiude le pagine e fa fallire lo scenario se il browser ha scritto errori in console.

**Esercizio 2:** in VS Code fai Ctrl+clic su "risulta chiuso" nello scenario B47 e leggi la funzione `statoPrestito`.
Perché riprova per 3 secondi invece di controllare una volta sola?

---

## 3. Farle girare e guardarle

| Cosa | Comando |
|---|---|
| Tutti gli scenari BDD | `npm run test:bdd` |
| Solo alcuni scenari | `node tester/esegui-bdd.js B47,B105` |
| Con il **browser visibile** e rallentato | `node tester/esegui-bdd.js B47 --vedi` |
| Per tag, direttamente con Cucumber | `npx cucumber-js --tags "@fumo"` |
| Le prove classiche | `npm run test:e2e` (una sola: `node tester/run-tests.js B01`) |
| Tutto | `npm test` |
| Quali batterie toccherebbe l'ultima modifica | `node tester/impatto.js HEAD~1 HEAD` |

**Esercizio 3:** lancia `node tester/esegui-bdd.js B105 --vedi` e guarda il prestito che si fa da solo.

---

## 4. Il database finto e i dati di prova

Le prove non toccano il database vero. `tester/fake-vendor.js` imita Supabase in memoria, e
`seedBase()` in `run-tests.js` crea la "scuola di prova":

- 5 libri;
- Volpe 1 e Volpe 2 della 4A (classe di Ilaria, l'insegnante);
- Gufo 1 della 2B;
- 4 prestiti aperti, uno in ritardo.

Un Given può aggiungere dati **prima** che l'app si apra, per esempio `"Pinocchio" è in prestito all'adulto "Bruno Biblio"`.
Così la prova parte già dalla situazione che serve: è il principio **Arrange → Act → Assert**.

**Esercizio 4:** trova in `seedBase()` perché "Il Gruffalò" risulta in ritardo di 5 giorni.

---

## 5. Scrivere una prova nuova (il tuo primo scenario)

1. Riusa le frasi che esistono già. In VS Code, scrivendo uno step, l'estensione Cucumber te le suggerisce.
2. Esempio: aggiungi una riga alla tabella **Examples** dello scenario `@B100` (ricerca nella riconsegna):
   ```
   | gruffalò  | 1     |
   ```
3. Lancia `node tester/esegui-bdd.js B100 --vedi`.
4. **Fallo fallire apposta**: metti `2` al posto di `1` e controlla che il messaggio di errore sia chiaro.
   Una prova che non sa fallire non serve.

**Esercizio 5:** scrivi uno scenario nuovo nella Riconsegna usando solo frasi esistenti:
"un insegnante che riconsegna Matilde di Volpe 1 dall'elenco senza scanner".
Dagli il numero libero successivo e aggiungilo in `tester/batterie.json`.

---

## 6. Scrivere una step definition nuova

Se una frase non esiste, Cucumber la segna come **undefined** e ti propone lo "snippet" da copiare.
Regole:

- la frase descrive **cosa fa l'utente**, non come è fatto il codice ("tocca il pulsante", non "clicca il div");
- le frasi di preparazione vanno al passato ("ha aperto la riconsegna"), così si leggono bene dopo un Given;
- una frase che serve a più batterie va in `comuni.steps.js`.

---

## 7. La CI: cosa succede quando si salva una modifica su GitHub

Apri `.github/workflows/sito.yml`:

1. installa Node 22, le dipendenze (`npm ci`) e Chromium;
2. **analisi d'impatto** (`impatto.js`): guarda le righe cambiate e sceglie le batterie, più le prove fumo;
3. fa girare le prove classiche e quelle BDD;
4. costruisce la **dashboard** e la pubblica, con lo storico degli ultimi 7 giorni;
5. il **semaforo** diventa rosso se una prova fallisce;
6. ogni notte gira tutto, il giro completo.

**Esercizio 6:** su GitHub apri la scheda **Actions**, entra nell'ultima esecuzione e trova la riga "Batterie: …".

---

## 8. Glossario per i colloqui

- **BDD**: si scrivono i comportamenti in linguaggio naturale, condiviso tra business, sviluppo e test.
- **Gherkin**: la lingua degli scenari (Feature, Scenario, Given/When/Then, Background, Scenario Outline, Examples, Data Table, Tag).
- **Step definition / glue code**: il codice collegato a ogni frase.
- **World**: lo stato di uno scenario. **Hook**: codice prima o dopo gli scenari.
- **E2E (end-to-end)**: prova l'app come un utente, nel browser. **Headless**: browser senza finestra.
- **Locator**: il modo di trovare un elemento nella pagina. **Asserzione**: il controllo che fa passare o fallire la prova.
- **Mock / fake**: un servizio finto al posto di quello vero (qui: Supabase e Google Libri).
- **Smoke test** (prova fumo): poche prove essenziali che girano sempre.
- **Regression suite**: tutte le prove, per assicurarsi che una modifica non abbia rotto altro.
- **Test impact analysis**: far girare solo le prove toccate da una modifica.
- **Traceability matrix**: la tabella requisito → prova (`docs/tracciabilita.md`).
- **Flaky test**: una prova che a volte passa e a volte no. Si evita con le attese giuste, non con le pause.
- **CI/CD**: integrazione continua, cioè le prove a ogni modifica, e rilascio continuo, cioè la pubblicazione automatica.
