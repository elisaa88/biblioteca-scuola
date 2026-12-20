package it.bibliotecascuola.prove.support;

import com.microsoft.playwright.Page;
import io.cucumber.java.After;
import io.cucumber.java.AfterAll;
import io.cucumber.java.Before;
import io.cucumber.java.BeforeAll;
import io.cucumber.java.Scenario;

import java.io.IOException;

/** Gli hook: codice che Cucumber esegue prima e dopo le prove. */
public class Hooks {
    private final Mondo mondo;
    private int erroriPrima, esternePrima;

    public Hooks(Mondo mondo) { this.mondo = mondo; }

    /** una volta sola, prima di tutti gli scenari: sito di prova e browser */
    @BeforeAll
    public static void accendi() throws IOException { Ambiente.avvia(); }

    @AfterAll
    public static void spegni() { Ambiente.ferma(); }

    /** prima di ogni scenario: ricorda il numero di prova (@B47) per i messaggi di errore */
    @Before
    public void prima(Scenario scenario) {
        mondo.idProva = scenario.getSourceTagNames().stream().filter(t -> t.matches("@B\\d+")).findFirst().orElse("@?").substring(1);
        erroriPrima = Ambiente.ERRORI_CONSOLE.size();
        esternePrima = Ambiente.RICHIESTE_ESTERNE.size();
    }

    /** dopo ogni scenario: chiude le pagine; lo scenario fallisce se il browser ha scritto errori o chiamato siti non previsti */
    @After
    public void dopo(Scenario scenario) {
        for (Page p : mondo.pagine) p.context().close();
        var errori = Ambiente.ERRORI_CONSOLE.subList(erroriPrima, Ambiente.ERRORI_CONSOLE.size());
        var esterne = Ambiente.RICHIESTE_ESTERNE.subList(esternePrima, Ambiente.RICHIESTE_ESTERNE.size());
        if (!errori.isEmpty()) throw new AssertionError("Errori nella console del browser: " + errori);
        if (!esterne.isEmpty()) throw new AssertionError("Richieste a siti non previsti: " + esterne);
    }
}
