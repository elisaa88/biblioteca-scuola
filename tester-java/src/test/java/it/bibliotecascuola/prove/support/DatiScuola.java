package it.bibliotecascuola.prove.support;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;

import java.util.ArrayList;
import java.util.List;

/**
 * I dati della "scuola di prova" (gli stessi di seedBase() in tester/run-tests.js) e gli aiuti per leggerli.
 * Volpe 1 e Volpe 2 sono della 4A (classe dell'insegnante Ilaria), Gufo 1 è della 2B (non sua).
 */
public final class DatiScuola {
    private DatiScuola() { }

    /* ---------- codici ISBN ---------- */
    public static String isbn13(String primi12) {
        int s = 0;
        for (int k = 0; k < 12; k++) s += (primi12.charAt(k) - '0') * (k % 2 == 1 ? 3 : 1);
        return primi12 + ((10 - s % 10) % 10);
    }
    static final String ISBN_PINOCCHIO = isbn13("978880000001");
    static final String ISBN_GRUFFALO = isbn13("978880000002");
    static final String ISBN_DIARIO = isbn13("978880000003");
    static final String ISBN_MATILDA = isbn13("978880000004");

    /* ---------- dati di partenza ---------- */
    public static JsonObject seedBase() {
        JsonObject s = new JsonObject();
        s.add("impostazioni", arr(obj("id", 1, "nome_scuola", "IC Arcobaleno", "codice_scuola", "ARCOBALENO26", "giorni_prestito", 21,
                "email_amministratori", arr("admin@scuola.it"))));
        s.add("profili", arr(
                profilo("admin", "Anna Admin", "amministratore", true, 1), profilo("bib", "Bruno Biblio", "bibliotecario", true, 2),
                profilo("ins", "Ilaria Insegnante", "insegnante", true, 3), profilo("new", "Nadia Nuova", "insegnante", false, 4)));
        JsonObject accounts = new JsonObject();
        for (String id : List.of("admin", "bib", "ins", "new"))
            accounts.add(id + "@scuola.it", obj("password", "segreta1", "uid", "u-" + id, "confirmed", true));
        accounts.add("nonconf@scuola.it", obj("password", "segreta1", "uid", "u-nc", "confirmed", false));
        s.add("accounts", accounts);
        s.add("classi", arr(
                obj("id", 1, "ordine", "primaria", "anno", 4, "sezione", "A", "animale", "volpe", "attiva", true),
                obj("id", 2, "ordine", "primaria", "anno", 2, "sezione", "B", "animale", "gufo", "attiva", true),
                obj("id", 3, "ordine", "primaria", "anno", 5, "sezione", "C", "animale", "leone", "attiva", true),
                obj("id", 4, "ordine", "infanzia", "anno", null, "sezione", "Gialla", "animale", "rana", "attiva", true)));
        s.add("mie_classi", arr(obj("insegnante", "u-ins", "classe", 1)));
        s.add("bambini", arr(
                obj("id", 11, "classe", 1, "numero", 1, "codice", "q7f3k9x2m1aa"), obj("id", 12, "classe", 1, "numero", 2, "codice", "z8d2p4w6n3bb"),
                obj("id", 13, "classe", 2, "numero", 1, "codice", "h5j7l9r2t4cc")));
        s.add("libri", arr(
                libro(1, ISBN_PINOCCHIO, "Pinocchio", "Carlo Collodi", "Giunti", "2002", "", "primaria"),
                libro(2, ISBN_GRUFFALO, "Il Gruffalò", "Julia Donaldson", "EL", "1999", "", "infanzia"),
                libro(3, ISBN_DIARIO, "Diario di una schiappa", "Jeff Kinney", "Il Castoro", "2008", Ambiente.NOSTRE + "3-1700000000000.jpg", "secondaria"),
                libro(4, ISBN_MATILDA, "Matilde", "Roald Dahl", "Salani", "1988", "", "primaria"),
                libro(5, null, "Atlante dei sogni", "Autori vari", "", "", "", null)));
        s.add("copie", arr(
                copia(21, 1, 1, "ok"), copia(22, 1, 2, "ok"), copia(23, 2, 1, "ok"), copia(24, 3, 1, "ok"), copia(28, 3, 2, "persa"),
                copia(25, 4, 1, "ok"), copia(26, 4, 2, "ok")));
        s.add("prestiti", arr(
                prestito(31, 21, 11, "u-ins", "2026-12-01T09:00:00Z", Ambiente.giorno(10)),
                prestito(32, 23, 13, "u-bib", "2026-11-20T09:00:00Z", Ambiente.giorno(-5)),
                prestito(33, 25, 11, "u-ins", "2026-12-10T09:00:00Z", Ambiente.giorno(3)),
                prestito(34, 26, 13, "u-bib", "2026-12-11T09:00:00Z", Ambiente.giorno(7))));
        return s;
    }

    /* ---------- nomi come li scrivono gli scenari ---------- */
    /** "4A" (primaria e secondaria) oppure "Gialla" (infanzia) */
    public static String nomeClasse(JsonObject c) {
        return "infanzia".equals(c.get("ordine").getAsString()) ? c.get("sezione").getAsString()
                : c.get("anno").getAsInt() + c.get("sezione").getAsString();
    }
    /** "Volpe 1 · 4A" */
    public static String nomeBambino(JsonObject d, JsonObject b) {
        JsonObject c = trova(d.getAsJsonArray("classi"), "id", b.get("classe").getAsInt());
        String animale = c.get("animale").getAsString();
        return Character.toUpperCase(animale.charAt(0)) + animale.substring(1) + " " + b.get("numero").getAsInt() + " · " + nomeClasse(c);
    }
    public static JsonObject libro(JsonObject d, String titolo) {
        for (JsonElement e : d.getAsJsonArray("libri"))
            if (titolo.equals(e.getAsJsonObject().get("titolo").getAsString())) return e.getAsJsonObject();
        throw new AssertionError("Nel catalogo di prova non c'è «" + titolo + "»");
    }
    public static JsonObject bambino(JsonObject d, String nome) {
        for (JsonElement e : d.getAsJsonArray("bambini"))
            if (nome.equals(nomeBambino(d, e.getAsJsonObject()))) return e.getAsJsonObject();
        throw new AssertionError("Nella scuola di prova non c'è il bambino «" + nome + "»");
    }

    /** un prestito con il nome di chi ha il libro: "Volpe 1 · 4A" oppure "👩‍🏫 Bruno Biblio" */
    public record Prestito(JsonObject riga, String chi) {
        public boolean aperto() { return riga.get("restituito_il") == null || riga.get("restituito_il").isJsonNull(); }
    }
    public static List<Prestito> prestiti(JsonObject d, String titolo, boolean soloAperti) {
        int idLibro = libro(d, titolo).get("id").getAsInt();
        List<Integer> copie = new ArrayList<>();
        for (JsonElement c : d.getAsJsonArray("copie"))
            if (c.getAsJsonObject().get("libro").getAsInt() == idLibro) copie.add(c.getAsJsonObject().get("id").getAsInt());
        List<Prestito> out = new ArrayList<>();
        for (JsonElement e : d.getAsJsonArray("prestiti")) {
            JsonObject p = e.getAsJsonObject();
            if (!copie.contains(p.get("copia").getAsInt())) continue;
            JsonElement b = p.get("bambino");
            String chi = b != null && !b.isJsonNull() ? nomeBambino(d, trova(d.getAsJsonArray("bambini"), "id", b.getAsInt()))
                    : "👩‍🏫 " + p.get("adulto_nome").getAsString();
            Prestito x = new Prestito(p, chi);
            if (!soloAperti || x.aperto()) out.add(x);
        }
        return out;
    }
    public static List<String> chi(List<Prestito> l) { return l.stream().map(Prestito::chi).toList(); }

    /** aggiunge ai dati di partenza un prestito (prima copia libera del libro) a un bambino o a un adulto */
    public static void prestitoNeiSemi(JsonObject s, String titolo, String bambino, String adulto) {
        int idLibro = libro(s, titolo).get("id").getAsInt();
        List<Integer> occupate = new ArrayList<>();
        for (JsonElement e : s.getAsJsonArray("prestiti")) if (new Prestito(e.getAsJsonObject(), "").aperto()) occupate.add(e.getAsJsonObject().get("copia").getAsInt());
        JsonObject copia = null;
        for (JsonElement e : s.getAsJsonArray("copie")) {
            JsonObject c = e.getAsJsonObject();
            if (c.get("libro").getAsInt() == idLibro && "ok".equals(c.get("stato").getAsString()) && !occupate.contains(c.get("id").getAsInt())) { copia = c; break; }
        }
        if (copia == null) throw new AssertionError("Nessuna copia libera di «" + titolo + "»");
        JsonObject p = obj("id", 900 + s.getAsJsonArray("prestiti").size(), "copia", copia.get("id").getAsInt(),
                "prestato_il", "2026-12-15T09:00:00Z", "scadenza", Ambiente.giorno(14), "restituito_il", null);
        if (adulto != null) {
            JsonObject a = trova(s.getAsJsonArray("profili"), "nome", adulto);
            p.add("bambino", null); p.addProperty("per_adulto", true); p.add("adulto", a.get("id"));
            p.addProperty("adulto_nome", adulto); p.add("insegnante", a.get("id"));
        } else {
            p.add("bambino", bambino(s, bambino).get("id")); p.addProperty("insegnante", "u-ins");
        }
        s.getAsJsonArray("prestiti").add(p);
    }

    /* ---------- piccoli aiuti per costruire il JSON ---------- */
    static JsonObject trova(JsonArray a, String campo, Object valore) {
        for (JsonElement e : a) {
            JsonElement v = e.getAsJsonObject().get(campo);
            if (v != null && !v.isJsonNull() && (valore instanceof Integer i ? v.getAsInt() == i : v.getAsString().equals(valore))) return e.getAsJsonObject();
        }
        throw new AssertionError("Non trovo " + campo + " = " + valore);
    }
    static JsonObject obj(Object... kv) {
        JsonObject o = new JsonObject();
        for (int i = 0; i < kv.length; i += 2) {
            String k = (String) kv[i];
            Object v = kv[i + 1];
            if (v == null) o.add(k, null);
            else if (v instanceof JsonElement j) o.add(k, j);
            else if (v instanceof Number n) o.addProperty(k, n);
            else if (v instanceof Boolean b) o.addProperty(k, b);
            else o.addProperty(k, v.toString());
        }
        return o;
    }
    static JsonArray arr(Object... voci) {
        JsonArray a = new JsonArray();
        for (Object v : voci) { if (v instanceof JsonElement j) a.add(j); else a.add(v.toString()); }
        return a;
    }
    private static JsonObject profilo(String id, String nome, String ruolo, boolean attivo, int n) {
        return obj("id", "u-" + id, "email", id + "@scuola.it", "nome", nome, "ruolo", ruolo, "attivo", attivo, "creato_il", "2026-09-0" + n + "T08:00:00Z");
    }
    private static JsonObject libro(int id, String isbn, String titolo, String autori, String editore, String anno, String copertina, String eta) {
        return obj("id", id, "isbn", isbn, "titolo", titolo, "autori", autori, "editore", editore, "anno", anno, "copertina", copertina, "eta", eta);
    }
    private static JsonObject copia(int id, int libro, int numero, String stato) { return obj("id", id, "libro", libro, "numero", numero, "stato", stato); }
    private static JsonObject prestito(int id, int copia, int bambino, String ins, String il, String scad) {
        return obj("id", id, "copia", copia, "bambino", bambino, "insegnante", ins, "prestato_il", il, "scadenza", scad, "restituito_il", null);
    }
}
