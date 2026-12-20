package it.bibliotecascuola.prove.steps;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.microsoft.playwright.Locator;
import com.microsoft.playwright.Page;
import com.microsoft.playwright.PlaywrightException;
import com.microsoft.playwright.options.AriaRole;
import io.cucumber.java.en.Given;
import io.cucumber.java.en.Then;
import io.cucumber.java.en.When;
import it.bibliotecascuola.prove.support.Mondo;

import java.util.ArrayList;
import java.util.List;

import static it.bibliotecascuola.prove.support.Azioni.*;
import static it.bibliotecascuola.prove.support.DatiScuola.*;

/** Passi della batteria ↩️ Riconsegna (features/riconsegna.feature). */
public class RiconsegnaSteps {
    private static final String ELENCO = ".list .item";
    private final Mondo mondo;

    public RiconsegnaSteps(Mondo mondo) { this.mondo = mondo; }

    private void primaDiAprire() { if (mondo.appAperta()) throw new IllegalStateException("Questo passo va prima di aprire l'app"); }
    private static String lista(List<String> a) { return a.isEmpty() ? "nessuno" : String.join(", ", a); }

    /* ---------- Given: i dati di partenza ---------- */

    @Given("{string} è in prestito solo a {string}")
    public void inPrestitoSoloA(String titolo, String chi) {
        List<String> a = chi(prestiti(mondo.dati(), titolo, true));
        verifica(a.size() == 1 && a.get(0).equals(chi), "«" + titolo + "» è in prestito a: " + lista(a));
    }

    @Given("{string} è in prestito a {string}")
    public void inPrestitoA(String titolo, String chi) {
        List<String> a = chi(prestiti(mondo.dati(), titolo, true));
        verifica(a.contains(chi), "«" + titolo + "» è in prestito a: " + lista(a));
    }

    @Given("{string} non è in prestito a nessuno")
    public void nonInPrestito(String titolo) {
        List<String> a = chi(prestiti(mondo.dati(), titolo, true));
        verifica(a.isEmpty(), "«" + titolo + "» è in prestito a: " + lista(a));
    }

    @Given("ci sono {int} prestiti aperti")
    public void ciSonoPrestitiAperti(int n) {
        int aperti = 0;
        for (JsonElement e : mondo.dati().getAsJsonArray("prestiti")) if (e.getAsJsonObject().get("restituito_il").isJsonNull()) aperti++;
        verifica(aperti == n, "Prestiti aperti: " + aperti);
    }

    @Given("la classe {string} non è una sua classe")
    public void nonESuaClasse(String classe) {
        JsonObject d = mondo.dati();
        List<String> mie = new ArrayList<>();
        for (JsonElement e : d.getAsJsonArray("mie_classi")) {
            JsonObject m = e.getAsJsonObject();
            if (!m.get("insegnante").getAsString().equals(mondo.uid())) continue;
            for (JsonElement c : d.getAsJsonArray("classi"))
                if (c.getAsJsonObject().get("id").getAsInt() == m.get("classe").getAsInt()) mie.add(nomeClasse(c.getAsJsonObject()));
        }
        verifica(!mie.contains(classe), "La " + classe + " è tra le sue classi: " + lista(mie));
    }

    @Given("{string} è in prestito all'adulto {string}")
    public void inPrestitoAllAdulto(String titolo, String nome) {
        primaDiAprire();
        mondo.semi.add(s -> prestitoNeiSemi(s, titolo, null, nome));
    }

    @Given("{string} è stato prestato a {string}")
    public void statoPrestatoA(String titolo, String nome) {
        primaDiAprire();
        mondo.semi.add(s -> prestitoNeiSemi(s, titolo, nome, null));
    }

    /* ---------- When: le azioni (e i Given al passato che le riusano) ---------- */

    @When("apre la riconsegna")
    public void apreLaRiconsegna() {
        Page p = mondo.p();
        Locator bottone = p.locator(".seg button", new Page.LocatorOptions().setHasText("Riconsegna"));
        if (bottone.count() == 0) { tab(p, "Scansiona"); bottone.waitFor(); }
        Object g = p.evaluate("() => window.__scanGen || 0");
        bottone.click();
        p.waitForFunction("g => (window.__scanGen || 0) > g && !!window.__scanCb", g, new Page.WaitForFunctionOptions().setTimeout(5000));
    }

    @Given("ha aperto la riconsegna")
    public void haApertoLaRiconsegna() { apreLaRiconsegna(); }

    @When("scansiona il codice a barre di {string}")
    public void scansionaLibro(String titolo) {
        JsonElement isbn = libro(mondo.dati(), titolo).get("isbn");
        verifica(isbn != null && !isbn.isJsonNull(), "«" + titolo + "» non ha il codice a barre");
        scan(mondo.p(), isbn.getAsString());
    }

    @Given("ha scansionato il codice a barre di {string}")
    public void haScansionatoLibro(String titolo) {
        scansionaLibro(titolo);
        try { mondo.p().locator("button.item").first().waitFor(new Locator.WaitForOptions().setTimeout(5000)); }
        catch (PlaywrightException e) { /* non sempre compare una scelta */ }
    }

    @When("inquadra la tessera di {string}")
    public void inquadraLaTessera(String nome) {
        String codice = bambino(mondo.dati(), nome).get("codice").getAsString();
        apriTessera(mondo.p());
        scan(mondo.p(), "BIBLIO:" + codice);
    }

    @When("sceglie {string}")
    public void sceglie(String testo) { mondo.p().locator("button.item", new Page.LocatorOptions().setHasText(testo)).click(); }

    @When("presta {string} a {string} con la tessera")
    public void prestaConLaTessera(String titolo, String nome) {
        JsonObject d = mondo.dati();
        Page p = mondo.p();
        tab(p, "Scansiona");
        apriTessera(p);
        p.waitForFunction("() => !!window.__scanCb");
        Object g = p.evaluate("() => window.__scanGen");
        p.evaluate("c => window.__scan(c)", "BIBLIO:" + bambino(d, nome).get("codice").getAsString());
        p.waitForFunction("g => window.__scanGen > g && !!window.__scanCb", g);   // aspetta lo scanner per il libro
        scan(p, libro(d, titolo).get("isbn").getAsString());
        vedo(p, "✅ Prestito registrato");
    }

    @When("apre i libri di {string} dalla pagina Tessere")
    public void apreILibriDi(String nome) {
        String[] parti = nome.split(" · ");
        String bimbo = parti[0], animale = bimbo.replaceAll(" \\d+$", "");
        Page p = mondo.p();
        tab(p, "Tessere");
        p.locator(".item", new Page.LocatorOptions().setHasText(animale + " · " + parti[1]))
                .getByRole(AriaRole.BUTTON, new Locator.GetByRoleOptions().setName("Apri")).click();
        p.locator(".kids .kid", new Page.LocatorOptions().setHasText(bimbo)).click();
    }

    @Given("ha aperto i libri di {string} dalla pagina Tessere")
    public void haApertoILibriDi(String nome) { apreILibriDi(nome); }

    @When("tocca la riconsegna di {string}")
    public void toccaLaRiconsegnaDi(String titolo) {
        Locator r = mondo.p().locator(ELENCO, new Page.LocatorOptions().setHasText(titolo));
        r.waitFor();
        r.locator("button").click();
    }

    @When("tocca {string} sulla riga di {string}")
    public void toccaSullaRiga(String bottone, String titolo) {
        mondo.p().locator(ELENCO, new Page.LocatorOptions().setHasText(titolo))
                .getByRole(AriaRole.BUTTON, new Locator.GetByRoleOptions().setName(bottone)).click();
    }

    @When("cerca {string} tra i libri in prestito")
    public void cerca(String testo) { mondo.p().getByLabel("Cerca tra i libri in prestito").fill(testo); }

    /* ---------- Then: i controlli ---------- */

    /** riprova per 3 secondi: il database finto si aggiorna subito dopo lo schermo */
    private void statoPrestito(String titolo, String chi, boolean aperto) {
        long fine = System.currentTimeMillis() + 3000;
        while (true) {
            List<Prestito> a = prestiti(mondo.dati(), titolo, false).stream().filter(x -> x.chi().equals(chi)).toList();
            verifica(!a.isEmpty(), "Nessun prestito di «" + titolo + "» a " + chi);
            if (a.stream().allMatch(x -> x.aperto() == aperto)) return;
            if (System.currentTimeMillis() > fine)
                throw new AssertionError("Il prestito di «" + titolo + "» a " + chi + (aperto ? " è stato chiuso" : " non è stato chiuso"));
            mondo.p().waitForTimeout(150);
        }
    }

    @Then("il prestito di {string} a {string} risulta chiuso")
    public void prestitoChiuso(String titolo, String chi) { statoPrestito(titolo, chi, false); }

    @Then("il prestito di {string} a {string} risulta ancora aperto")
    public void prestitoAperto(String titolo, String chi) { statoPrestito(titolo, chi, true); }

    @Then("può scegliere solo tra {string} e {string}")
    public void puoScegliere(String a, String b) {
        Page p = mondo.p();
        p.locator("button.item").first().waitFor();
        List<String> sc = p.locator("button.item").allTextContents();
        verifica(sc.size() == 2 && sc.stream().anyMatch(x -> x.contains(a)) && sc.stream().anyMatch(x -> x.contains(b)), "Scelte: " + sc);
    }

    @Then("nell'elenco c'è {string}")
    public void nellElencoCe(String testo) {
        mondo.p().locator(ELENCO, new Page.LocatorOptions().setHasText(testo)).first().waitFor(new Locator.WaitForOptions().setTimeout(5000));
    }

    @Then("nel catalogo {string} risulta {string}")
    public void nelCatalogoRisulta(String titolo, String stato) {
        Page p = mondo.p();
        tab(p, "Catalogo");
        libriVisibili(p);
        p.locator(".book", new Page.LocatorOptions().setHasText(titolo)).locator(".badge", new Locator.LocatorOptions().setHasText(stato))
                .waitFor(new Locator.WaitForOptions().setTimeout(5000));
    }

    @Then("l'elenco dei prestiti ha {int} riga/righe")
    public void elencoHaRighe(int n) {
        Page p = mondo.p();
        try { p.waitForFunction("n => document.querySelectorAll('.list .item').length === n", n, new Page.WaitForFunctionOptions().setTimeout(3000)); }
        catch (PlaywrightException e) { throw new AssertionError("Righe nell'elenco: " + p.locator(ELENCO).count() + " invece di " + n); }
    }

    @Then("l'elenco dei prestiti mostra in ordine {string} e {string}")
    public void mostraInOrdine(String a, String b) {
        Page p = mondo.p();
        p.locator(ELENCO).first().waitFor();
        List<String> t = p.locator(ELENCO + " b").allTextContents();
        verifica(t.equals(List.of(a, b)), "L'elenco mostra: " + t);
    }

    @Then("l'elenco dei prestiti mostra solo {string} e {string}")
    public void mostraSolo(String a, String b) {
        Page p = mondo.p();
        try { p.waitForFunction("() => document.querySelectorAll('.list .item').length === 2", null, new Page.WaitForFunctionOptions().setTimeout(3000)); }
        catch (PlaywrightException e) { /* il controllo sotto dirà cosa c'è */ }
        List<String> t = new ArrayList<>(p.locator(ELENCO + " b").allTextContents());
        t.sort(null);
        List<String> attesi = new ArrayList<>(List.of(a, b));
        attesi.sort(null);
        verifica(t.equals(attesi), "L'elenco mostra: " + t);
    }

    @Then("la riga di {string} con {string} mostra {string}")
    public void rigaConMostra(String titolo, String chi, String testo) {
        Locator r = mondo.p().locator(ELENCO, new Page.LocatorOptions().setHasText(titolo)).filter(new Locator.FilterOptions().setHasText(chi)).first();
        r.waitFor(new Locator.WaitForOptions().setTimeout(5000));
        String t = r.textContent();
        verifica(t.contains(testo), "La riga dice: " + t);
    }
}
