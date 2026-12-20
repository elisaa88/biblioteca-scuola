package it.bibliotecascuola.prove.support;

import com.google.gson.Gson;
import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import com.microsoft.playwright.Browser;
import com.microsoft.playwright.BrowserContext;
import com.microsoft.playwright.BrowserType;
import com.microsoft.playwright.Page;
import com.microsoft.playwright.Playwright;
import com.microsoft.playwright.options.LoadState;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;

/**
 * L'ambiente di prova, uguale a quello delle prove JavaScript (tester/run-tests.js):
 * - un piccolo server locale che serve il sito (cartella sito/);
 * - vendor.js sostituito da tester/fake-vendor.js: un Supabase FINTO in memoria, scanner e QR finti;
 * - la "scuola di prova" (seedBase) con libri, bambini e prestiti;
 * - l'orologio fermo alle 10 di oggi, così le date sono sempre prevedibili.
 * Si accende una volta sola per tutte le prove (hook @BeforeAll in Hooks).
 */
public final class Ambiente {
    private Ambiente() { }

    /** serializeNulls: i valori null (es. isbn: null) devono arrivare al database finto come null, non sparire */
    static final Gson GSON = new com.google.gson.GsonBuilder().serializeNulls().create();
    public static final List<String> ERRORI_CONSOLE = Collections.synchronizedList(new ArrayList<>());
    public static final List<String> RICHIESTE_ESTERNE = Collections.synchronizedList(new ArrayList<>());
    static final String NOSTRE = "https://dbmbudlxtdbmcjdjcsdz.supabase.co/storage/v1/object/public/copertine/";
    static final ZoneId ROMA = ZoneId.of("Europe/Rome");
    /** le prove "vivono" alle 10 di oggi (orario di scuola) */
    static final LocalDateTime ADESSO = LocalDate.now(ROMA).atTime(10, 0);

    private static HttpServer server;
    private static Playwright playwright;
    private static Browser browser;
    private static String base;
    private static String fakeVendor;
    /** immagine PNG 1x1, usata come copertina finta */
    private static final byte[] PNG = Base64.getDecoder().decode(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC");

    /* ---------- accensione e spegnimento ---------- */

    public static void avvia() throws IOException {
        Path radice = trovaRadice();
        Path sito = radice.resolve("sito");
        fakeVendor = Files.readString(radice.resolve("tester/fake-vendor.js"));
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", scambio -> {
            String p = scambio.getRequestURI().getPath();
            if (p.equals("/")) p = "/index.html";
            Path f = sito.resolve(p.substring(1)).normalize();
            byte[] corpo;
            int stato = 200;
            String tipo = "application/octet-stream";
            if (p.endsWith("/vendor.js")) { corpo = fakeVendor.getBytes(StandardCharsets.UTF_8); tipo = "text/javascript"; }
            else if (!f.startsWith(sito) || !Files.isRegularFile(f)) { corpo = "no".getBytes(); stato = 404; }
            else {
                corpo = Files.readAllBytes(f);
                if (p.endsWith(".html")) tipo = "text/html; charset=utf-8";
                else if (p.endsWith(".js")) tipo = "text/javascript; charset=utf-8";
                else if (p.endsWith(".woff2")) tipo = "font/woff2";
            }
            scambio.getResponseHeaders().add("content-type", tipo);
            scambio.sendResponseHeaders(stato, corpo.length);
            try (OutputStream o = scambio.getResponseBody()) { o.write(corpo); }
        });
        server.start();
        base = "http://127.0.0.1:" + server.getAddress().getPort();

        playwright = Playwright.create();
        // --vedi: mvn test -Dvedi=true  → browser con la finestra e azioni rallentate
        boolean vedi = Boolean.getBoolean("vedi");
        BrowserType.LaunchOptions opzioni = new BrowserType.LaunchOptions().setHeadless(!vedi).setSlowMo(vedi ? 400 : 0);
        String chromium = System.getenv("CHROMIUM_PATH");   // facoltativo: un Chromium già installato
        if (chromium != null && !chromium.isBlank()) opzioni.setExecutablePath(Path.of(chromium));
        browser = playwright.chromium().launch(opzioni);
    }

    public static void ferma() {
        if (browser != null) browser.close();
        if (playwright != null) playwright.close();
        if (server != null) server.stop(0);
    }

    /** cerca la cartella principale del repository (quella che contiene sito/ e tester/) */
    private static Path trovaRadice() {
        Path p = Path.of("").toAbsolutePath();
        while (p != null && !Files.exists(p.resolve("sito/index.html"))) p = p.getParent();
        if (p == null) throw new IllegalStateException("Non trovo la cartella sito/: lancia le prove da dentro il repository");
        return p;
    }

    /* ---------- aprire l'app come un certo utente ---------- */

    /**
     * Apre l'app in un browser "pulito" (telefono 390x844, italiano, ora di Roma).
     * @param utente  account della scuola di prova: "admin", "bib" o "ins"
     * @param semi    modifiche ai dati di partenza, fatte prima di aprire l'app
     * @param fail    errori finti del database, per funzione (es. presta_libro → "JWT expired"), o null
     */
    public static Page apri(String utente, List<Consumer<JsonObject>> semi, Map<String, String> fail, String idProva) {
        JsonObject seed = DatiScuola.seedBase();
        semi.forEach(s -> s.accept(seed));
        JsonObject cfg = new JsonObject();
        cfg.addProperty("user", utente);
        cfg.addProperty("recovery", false);
        cfg.add("seed", seed);
        cfg.add("fail", fail == null ? null : GSON.toJsonTree(fail));
        cfg.add("failUpload", null);

        BrowserContext ctx = browser.newContext(new Browser.NewContextOptions()
                .setViewportSize(390, 844).setLocale("it-IT").setTimezoneId("Europe/Rome"));
        ctx.addInitScript("window.__CFG = " + GSON.toJson(cfg) + ";"
                + "window.__printed = 0; window.print = function () { window.__printed++; };"
                + "window.__toastVisti = [];"
                + "document.addEventListener('DOMContentLoaded', function () {"
                + "  new MutationObserver(function (m) { m.forEach(function (x) { x.addedNodes.forEach(function (n) {"
                + "    if (n.classList && n.classList.contains('toast')) window.__toastVisti.push(n.textContent); }); }); })"
                + "  .observe(document.body, { childList: true }); });");
        // tutto quello che non è il nostro sito: copertine finte, il resto viene bloccato e segnalato
        ctx.route("**/*", route -> {
            String u = route.request().url();
            String host = URI.create(u).getHost();
            if ("127.0.0.1".equals(host)) { route.resume(); return; }
            if (u.startsWith(NOSTRE.substring(0, NOSTRE.indexOf("/storage/") + 9)) || "books.google.com".equals(host)) {
                route.fulfill(new com.microsoft.playwright.Route.FulfillOptions().setStatus(200).setContentType("image/png").setBodyBytes(PNG));
                return;
            }
            RICHIESTE_ESTERNE.add(idProva + ": " + u);
            route.abort();
        });
        Page page = ctx.newPage();
        page.clock().setFixedTime(ADESSO.atZone(ROMA).toInstant().toEpochMilli());
        page.onDialog(d -> d.accept());
        page.onConsoleMessage(m -> { if ("error".equals(m.type())) ERRORI_CONSOLE.add(idProva + ": " + m.text()); });
        page.onPageError(e -> ERRORI_CONSOLE.add(idProva + ": ERRORE JS: " + e));
        page.navigate(base + "/");
        page.waitForLoadState(LoadState.DOMCONTENTLOADED);
        page.waitForFunction("() => document.getElementById('app').children.length > 0");
        return page;
    }

    /** una tabella del database finto, tutta (senza i filtri di sicurezza) */
    public static JsonArray tabella(Page page, String nome) {
        String json = (String) page.evaluate("t => JSON.stringify(window.__db[t])", nome);
        return GSON.fromJson(json, JsonArray.class);
    }

    /** data ISO di oggi + n giorni (es. "2026-12-30"), come giorno() delle prove JavaScript */
    public static String giorno(int n) { return ADESSO.toLocalDate().plusDays(n).toString(); }
}
