# Prove BDD in Java (IntelliJ IDEA)

Questa cartella contiene la **stessa batteria ↩️ Riconsegna** del progetto JavaScript (`tester/features/riconsegna.feature`),
ma con le step definition scritte in **Java**: è la struttura che trovi nella maggior parte dei progetti aziendali di test automation.

| Strumento | A cosa serve |
|---|---|
| **Maven** (`pom.xml`) | scarica le librerie e fa girare le prove (`mvn test`) |
| **Cucumber-JVM** | legge i file `.feature` (Gherkin) e li collega ai metodi Java |
| **JUnit 5 / Platform** | il "motore" che esegue la suite (`RunCucumberTest`) |
| **PicoContainer** | passa lo stesso `Mondo` (lo stato dello scenario) a tutte le classi di passi |
| **Playwright per Java** | apre Chromium e usa l'app come una persona |
| **Gson** | legge i dati del database finto (JSON) |

## La mappa dei file

```
tester-java/
├── pom.xml                                   ← librerie e versioni
└── src/test/
    ├── resources/
    │   ├── features/riconsegna.feature       ← gli scenari Gherkin (Given / When / Then)
    │   └── junit-platform.properties         ← dove sono i passi (glue) e quali report creare
    └── java/it/bibliotecascuola/prove/
        ├── RunCucumberTest.java              ← il runner: ▶️ qui per far girare tutto
        ├── steps/
        │   ├── ComuniSteps.java              ← frasi comuni: "l'utente … è entrato", "vede …"
        │   └── RiconsegnaSteps.java          ← frasi della riconsegna: "scansiona il codice a barre di …"
        └── support/
            ├── Ambiente.java                 ← avvia il sito in locale, il database finto e Chromium
            ├── Mondo.java                    ← lo stato di UNO scenario (ruolo, dati, pagina aperta)
            ├── Hooks.java                    ← @Before / @After: cosa succede prima e dopo ogni scenario
            ├── Azioni.java                   ← piccoli aiuti: tocca una scheda, scansiona, controlla un avviso
            └── DatiScuola.java               ← i dati di prova della scuola (libri, classi, prestiti)
```

Le prove usano il sito vero (cartella `../sito`) con un **database finto** (`../tester/fake-vendor.js`):
non toccano mai i dati veri su Supabase.

## Prima volta: aprire il progetto in IntelliJ

1. Installa **IntelliJ IDEA Community** (gratis) da jetbrains.com. Contiene già Maven e può scaricare Java.
2. Clona il repository (`git clone https://github.com/elisaa88/biblioteca-scuola.git`)
   oppure in IntelliJ: **File → New → Project from Version Control** e incolla l'indirizzo.
3. Apri la cartella **`tester-java`** (File → Open → scegli `tester-java`): IntelliJ riconosce il `pom.xml`
   e scarica le librerie da solo (barra in basso a destra).
4. Se chiede il JDK: **File → Project Structure → SDK → Download JDK → versione 21**.
5. Installa i plugin **Cucumber for Java** e **Gherkin** (Settings → Plugins → Marketplace).
   Così nel `.feature` le frasi diventano cliccabili: **Ctrl+clic** (⌘+clic sul Mac) su una frase porta al metodo Java.
6. Scarica il browser di Playwright, una volta sola. Nel terminale di IntelliJ (in basso), dentro `tester-java`:
   ```
   mvn exec:java -e -Dexec.classpathScope=test -Dexec.mainClass=com.microsoft.playwright.CLI -Dexec.args="install chromium"
   ```

## Far girare le prove

- **Tutto**: tasto verde ▶️ accanto a `RunCucumberTest`, oppure nel terminale `mvn test`.
- **Uno scenario**: apri `riconsegna.feature` e premi ▶️ accanto allo `Scenario`.
  (Se IntelliJ chiede la "Glue", scrivi `it.bibliotecascuola.prove`.)
- **Per tag**: `mvn test -Dcucumber.filter.tags="@B47"` · più tag: `"@B47 or @B100"` · le prove fumo: `"@fumo"`.
- **Vedere il browser**: aggiungi `-Dvedi=true` (finestra visibile e passi rallentati):
  ```
  mvn test -Dcucumber.filter.tags="@B47" -Dvedi=true
  ```

## Leggere i risultati

- Nel pannello **Run** di IntelliJ: verde ✔ / rosso ✘ per ogni passo, con il messaggio dell'errore.
- **Report HTML**: `target/cucumber-report.html` (tasto destro → Open in → Browser).
- **Report JSON**: `target/cucumber.json` (quello che di solito leggono gli strumenti di CI e le dashboard).

## Esercizi per imparare

1. **Leggi uno scenario** (B47) e segui con Ctrl+clic ogni frase fino al metodo Java. Cosa fa `scan()` in `Azioni`?
2. **Fallo fallire apposta**: nella tabella `Examples` di B100 cambia `| matilde | 2 |` in `| matilde | 5 |`
   e fai girare `@B100`. Leggi il messaggio d'errore, poi rimetti 2.
3. **Aggiungi una riga** alla tabella `Examples`: `| gruffalò | 1 |`. Non serve scrivere Java: il passo esiste già.
4. **Confronta le due versioni**: apri `RiconsegnaSteps.java` e `../tester/steps/riconsegna.steps.js`.
   Le frasi Gherkin sono identiche: cambia solo il linguaggio del codice dietro.
