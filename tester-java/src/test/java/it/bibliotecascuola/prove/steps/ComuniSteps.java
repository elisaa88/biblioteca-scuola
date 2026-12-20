package it.bibliotecascuola.prove.steps;

import com.microsoft.playwright.Page;
import com.microsoft.playwright.options.AriaRole;
import io.cucumber.java.en.Given;
import io.cucumber.java.en.Then;
import io.cucumber.java.en.When;
import it.bibliotecascuola.prove.support.Mondo;

import static it.bibliotecascuola.prove.support.Azioni.*;

/** Passi comuni a tutte le batterie: entrare, navigare, vedere testi e avvisi. */
public class ComuniSteps {
    private final Mondo mondo;

    /** PicoContainer passa qui il Mondo dello scenario (lo stesso che ricevono le altre classi di passi) */
    public ComuniSteps(Mondo mondo) { this.mondo = mondo; }

    @Given("l'utente {string} è entrato nell'app")
    public void entrato(String ruolo) { mondo.entra(ruolo); }

    @When("apre la pagina {string}")
    public void apreLaPagina(String nome) { tab(mondo.p(), nome); }

    @Given("ha aperto la pagina {string}")
    public void haApertoLaPagina(String nome) { apreLaPagina(nome); }

    @When("tocca il pulsante {string}")
    public void toccaIlPulsante(String nome) { mondo.p().getByRole(AriaRole.BUTTON, new Page.GetByRoleOptions().setName(nome)).click(); }

    @Given("ha toccato il pulsante {string}")
    public void haToccatoIlPulsante(String nome) { toccaIlPulsante(nome); }

    @Then("vede {string}")
    public void vede(String testo) { vedo(mondo.p(), testo); }

    @Then("non vede {string}")
    public void nonVede(String testo) {
        mondo.p().waitForTimeout(200);
        int n = mondo.p().getByText(testo).count();
        verifica(n == 0, "«" + testo + "» compare " + n + " volte, ma non dovrebbe esserci");
    }

    @Then("compare l'avviso {string}")
    public void compareLAvviso(String testo) { avviso(mondo, testo); }

    @Then("il riepilogo dice {string}")
    public void ilRiepilogoDice(String testo) {
        Page p = mondo.p();
        p.waitForFunction("() => { const s = document.querySelector('p[role=status]'); return s && !/Carico/.test(s.textContent); }");
        String t = p.locator("p[role=status]").first().textContent().trim();
        verifica(t.equals(testo), "Il riepilogo dice «" + t + "» invece di «" + testo + "»");
    }
}
