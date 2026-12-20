package it.bibliotecascuola.prove.support;

import com.google.gson.JsonObject;
import com.microsoft.playwright.Page;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;

/**
 * Il "Mondo" di uno scenario: chi è entrato, i dati in più, le pagine aperte.
 * PicoContainer ne crea uno NUOVO per ogni scenario e lo passa (iniezione nel costruttore)
 * a tutte le classi di passi: così ComuniSteps e RiconsegnaSteps condividono lo stesso stato.
 */
public class Mondo {
    /** nomi dei ruoli nelle frasi → account della scuola di prova */
    private static final Map<String, String> RUOLI = Map.of("amministratore", "admin", "bibliotecario", "bib", "insegnante", "ins");

    public String idProva = "?";
    public final List<Consumer<JsonObject>> semi = new ArrayList<>();
    public Map<String, String> fail;
    final List<Page> pagine = new ArrayList<>();
    /** quante volte è già comparso un avviso (per aspettare quello NUOVO) */
    final Map<String, Integer> avvisiVisti = new HashMap<>();
    private String ruolo;
    private Page pagina;

    public void entra(String r) {
        if (!RUOLI.containsKey(r)) throw new IllegalArgumentException("Ruolo sconosciuto: " + r + " (validi: " + RUOLI.keySet() + ")");
        ruolo = r;
        pagina = null;
    }
    public String uid() { return "u-" + RUOLI.get(ruolo); }
    public boolean appAperta() { return pagina != null; }

    /** apre l'app solo quando serve davvero: così i Given che aggiungono dati possono venire prima */
    public Page p() {
        if (pagina == null) {
            if (ruolo == null) throw new IllegalStateException("Manca il passo: l'utente \"…\" è entrato nell'app");
            pagina = Ambiente.apri(RUOLI.get(ruolo), semi, fail, idProva);
            pagine.add(pagina);
        }
        return pagina;
    }

    /** tutte le tabelle che servono, lette dal database finto */
    public JsonObject dati() {
        JsonObject d = new JsonObject();
        for (String t : List.of("libri", "copie", "prestiti", "bambini", "classi", "mie_classi", "profili")) d.add(t, Ambiente.tabella(p(), t));
        return d;
    }
}
