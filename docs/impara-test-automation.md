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
  triage.js               🔎 triage dei fallimenti: bug, prova da aggiornare, instabile o ambiente (lezione 8)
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
4. il **triage** dice per ogni prova fallita se è un bug, una prova da aggiornare, instabile o ambiente (vedi la lezione 8);
5. intanto, in parallelo, il job `prove-java` fa girare la versione Java (`mvn test`);
6. costruisce la **dashboard**, con lo storico degli ultimi 7 giorni, e la pubblica insieme al sito;
7. il **semaforo** diventa rosso se una prova fallisce (il sito è pubblicato lo stesso);
8. ogni notte gira tutto, il giro completo.

**Esercizio 6:** su GitHub apri la scheda **Actions**, entra nell'ultima esecuzione e trova la riga "Batterie: …".

---

## 8. Triage AI dei fallimenti

Quando una prova fallisce, la prima domanda è sempre: **di chi è la colpa?** Il triage risponde da solo,
dopo ogni giro, con una di quattro categorie:

| Categoria | Cosa vuol dire | Cosa fai tu |
|---|---|---|
| 🐞 **Bug probabile dell'app** | l'app si comporta diversamente da quello che chiede il requisito | lo segnali a chi sviluppa (oppure, se il cambio era voluto, aggiorni la prova) |
| 🔧 **Prova rotta / da aggiornare** | sbaglia la prova: un'attesa scritta male, un passo senza step definition, un testo vecchio | correggi la prova |
| 🎲 **Prova instabile (flaky)** | la stessa prova, con lo stesso codice, una volta fallisce e una volta passa | cerchi le attese fragili e le sistemi |
| 🌩️ **Ambiente / infrastruttura** | non c'entra l'app: il browser non parte, manca una libreria, la rete cade | rilanci il giro e, se si ripete, controlli l'installazione |

**Come funziona** (`tester/triage.js`, gira in CI subito dopo le prove, anche quando falliscono):

1. **Raccoglie gli indizi** di ogni prova fallita: scenario e tag (@B47, @AC-15.1), il passo che fallisce,
   il messaggio d'errore, le righe dello stack, e quali file sono cambiati con la modifica (`sito/` = app, `tester/` = prove).
2. **Ripete una volta** le prove fallite. Se alla ripetizione passano, sono **instabili**.
   Attenzione: l'esito ufficiale resta il primo, cioè *fallita*. La ripetizione serve solo a capire.
3. **Applica regole fisse**, sempre uguali e spiegabili. Le principali:
   - errore di rete, porta, browser che non parte, libreria mancante → 🌩️ ambiente (R1);
   - fallita, poi passata alla ripetizione → 🎲 instabile (R2);
   - passo Gherkin senza step definition, o errore di programmazione nel codice delle prove → 🔧 prova rotta (R3, R4);
   - la modifica alle prove ha scritto un testo atteso che nell'app non esiste → 🔧 prova rotta (R5);
   - la modifica all'app ha cambiato proprio il testo che la prova controlla → 🐞 bug probabile (R6);
   - attesa scaduta dopo una modifica alle sole prove → 🔧 prova rotta (R7);
   - valore diverso, o elemento che non compare più, dopo una modifica alla sola app → 🐞 bug probabile (R8, R9);
   - nessun indizio dai file cambiati → si decide dal tipo di errore, con confidenza **bassa** (R12, R13).
4. **Chiede un parere all'AI**, se può: un modello gratuito di **GitHub Models** (di solito `openai/gpt-4.1-mini`;
   si cambia con la variabile `TRIAGE_MODELLO` nelle impostazioni del repository, Settings → Secrets and variables → Actions → Variables).
   Al modello va solo un riassunto breve delle prove fallite, al massimo 3 per giro: testo delle prove e degli errori,
   senza email, indirizzi o codici. Il parere dell'AI conta solo quando la regola non è sicura (confidenza media o bassa).

**Perché l'AI sta *dopo* la prova e non *dentro*.** Una prova deve dare sempre lo stesso risultato con lo stesso codice
(si dice *deterministica*): è questo che la rende affidabile. Un modello AI può rispondere in modo diverso ogni volta,
quindi non decide mai se una prova passa o fallisce. Legge i risultati già scritti e dà un consiglio.
Non può far diventare verde una prova rossa, non tocca il codice: **propone, decidi tu**.

**Come leggerlo nella dashboard.** In alto c'è la sezione **🔎 Triage dei fallimenti**. Per ogni prova fallita trovi:
la categoria con l'icona, il **perché** (gli indizi usati), **cosa fare**, e chi l'ha deciso:
📏 *regola R…* oppure 🤖 *AI (nome del modello)*, con la confidenza (alta, media, bassa).
In "Dettagli" ci sono l'errore completo e l'altro parere, se c'è. Nella tabella delle prove, accanto a ogni prova fallita,
un'etichetta 🔎 porta al suo triage. Se tutto è verde la sezione dice "Nessun fallimento da analizzare".
Lo stesso riassunto c'è su GitHub, nella pagina dell'esecuzione (Job Summary).

**I limiti, da sapere.**
- È un **consiglio**, non una sentenza: regole e AI possono sbagliare. Prima di aprire un bug guarda sempre l'errore.
- L'AI gratuita ha **limiti di uso** (poche richieste al minuto e al giorno). Se non risponde entro 30 secondi,
  se ha finito le richieste o manca il permesso, il triage usa solo le regole e lo scrive.
- Una prova instabile si riconosce solo se, alla ripetizione, passa. Se fallisce di nuovo per caso, sembrerà un bug o una prova rotta.
- La versione Java (`tester-java`) per ora non ha il triage: ha la sua sezione a parte nella dashboard.

**In locale:** dopo le prove lancia `node tester/triage.js` (con `--senza-ripetere` per fare prima).
Il risultato va in `tester/triage.json`. In locale l'AI è spenta: si accende solo con `TRIAGE_AI=1` e un `GITHUB_TOKEN`.

**Esercizio 7:** in `tester/features/riconsegna.feature` cambia il testo atteso di B47 (per esempio "prossimo" → "successivo"),
lancia `node tester/esegui-bdd.js` e poi `node tester/triage.js`. Che categoria esce? Quale regola? Poi rimetti a posto con
`git checkout tester/features/riconsegna.feature`.

---

## 9. Glossario per i colloqui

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
- **Failure triage**: smistare le prove fallite per causa (bug, prova da aggiornare, instabile, ambiente). **Rerun**: ripetere una prova fallita per riconoscere le instabili.
- **CI/CD**: integrazione continua, cioè le prove a ogni modifica, e rilascio continuo, cioè la pubblicazione automatica.
