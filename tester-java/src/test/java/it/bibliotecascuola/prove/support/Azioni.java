package it.bibliotecascuola.prove.support;

import com.microsoft.playwright.Page;
import com.microsoft.playwright.PlaywrightException;
import com.microsoft.playwright.options.WaitForSelectorState;
import com.microsoft.playwright.Locator;

/** Azioni e attese comuni sull'app (le stesse di tester/run-tests.js). Mai pause "a occhio": sempre attese. */
public final class Azioni {
    private Azioni() { }

    /** aspetta che un testo sia visibile (al massimo 5 secondi) */
    public static void vedo(Page p, String testo) {
        p.getByText(testo).first().waitFor(new Locator.WaitForOptions().setState(WaitForSelectorState.VISIBLE).setTimeout(5000));
    }

    /** aspetta un avviso (toast) NUOVO che contiene il testo, anche se poi è già stato sostituito da un altro */
    public static void avviso(Mondo m, String testo) {
        int prima = m.avvisiVisti.getOrDefault(testo, 0);
        try {
            m.p().waitForFunction("a => window.__toastVisti.filter(t => t.includes(a[0])).length > a[1]", new Object[]{testo, prima},
                    new Page.WaitForFunctionOptions().setTimeout(5000));
        } catch (PlaywrightException e) {
            throw new AssertionError("Avviso non apparso: «" + testo + "». Avvisi visti: " + m.p().evaluate("() => window.__toastVisti.slice(-4)"));
        }
        m.avvisiVisti.put(testo, prima + 1);
    }

    /** "inquadra" un codice con lo scanner finto (aspetta che lo scanner sia acceso) */
    public static void scan(Page p, String codice) {
        p.waitForFunction("() => !!window.__scanCb", null, new Page.WaitForFunctionOptions().setTimeout(5000));
        p.evaluate("c => window.__scan(c)", codice);
    }

    /** nel prestito tocca "Il bambino ha la tessera?"; nella riconsegna lo scanner è già acceso */
    public static void apriTessera(Page p) {
        String link = "🎫 Il bambino ha la tessera? Scansionala";
        p.waitForFunction("t => !!window.__scanCb || [...document.querySelectorAll('button.link')].some(b => b.textContent.includes(t))",
                "ha la tessera", new Page.WaitForFunctionOptions().setTimeout(5000));
        var bottone = p.getByRole(com.microsoft.playwright.options.AriaRole.BUTTON, new Page.GetByRoleOptions().setName(link));
        if (bottone.count() > 0) bottone.click();
    }

    /** tocca un pulsante della barra in basso (Catalogo, Prestiti, Scansiona, Tessere, Altro) */
    public static void tab(Page p, String nome) { p.locator("#tab button[aria-label='" + nome + "']").click(); }

    /** aspetta che il catalogo abbia caricato i libri */
    public static void libriVisibili(Page p) {
        p.locator(".grid .book").first().waitFor(new Locator.WaitForOptions().setTimeout(5000));
    }

    /** il controllo che fa passare o fallire una prova, con un messaggio che dice cosa si è visto */
    public static void verifica(boolean condizione, String messaggio) { if (!condizione) throw new AssertionError(messaggio); }
}
