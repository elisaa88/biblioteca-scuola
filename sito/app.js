/* Biblioteca di scuola – l'app (un solo file, senza strumenti da installare) */
(function () {
  "use strict";

  /* ---------- impostazioni ---------- */
  var SUPABASE_URL = "https://dbmbudlxtdbmcjdjcsdz.supabase.co";
  var SUPABASE_KEY = "sb_publishable_fTwzwNibX5ZNw-FvrODIew_2n1dm5it"; // chiave pubblica: i dati li proteggono le regole del database
  var GOOGLE_ON = false;  // si accende quando l'accesso con Google è configurato su Supabase
  var QR_PREFIX = "BIBLIO:";
  var GOOGLE_BOOKS_KEY = "AIzaSyCRmdyVXgqo-Np5maKETegKAJ-c9pn-CAU"; // chiave di Google Libri (limitata a questo sito): senza, Google risponde poco perché la quota gratuita è condivisa
  function gUrl(q, n) { return "https://www.googleapis.com/books/v1/volumes?q=" + encodeURIComponent(q) + "&maxResults=" + n + "&country=IT" + (GOOGLE_BOOKS_KEY ? "&key=" + GOOGLE_BOOKS_KEY : ""); }
  function daOL(d) {
    var a = d.author_name || (d.authors || []).map(function (x) { return x.name; });
    var cov = d.cover_i ? "https://covers.openlibrary.org/b/id/" + d.cover_i + "-M.jpg" : (d.cover && (d.cover.medium || d.cover.small)) || "";
    return {
      titolo: d.title + (d.subtitle ? ": " + d.subtitle : ""),
      autori: (a || []).join(", "),
      editore: (d.publisher || d.publishers || []).map ? (d.publisher || d.publishers || []).slice(0, 1).map(function (x) { return x.name || x; }).join("") : "",
      anno: String(d.first_publish_year || d.publish_date || "").replace(/.*(\d{4}).*/, "$1"),
      copertina: String(cov).replace(/^http:/, "https:"),
      isbn: (d.isbn || []).filter(function (x) { return x.length === 13; })[0] || null
    };
  }

  var ANIMALI = [
    ["volpe", "🦊", "Volpe"], ["coniglio", "🐰", "Coniglio"], ["tartaruga", "🐢", "Tartaruga"], ["gufo", "🦉", "Gufo"],
    ["leone", "🦁", "Leone"], ["panda", "🐼", "Panda"], ["rana", "🐸", "Rana"], ["pinguino", "🐧", "Pinguino"],
    ["delfino", "🐬", "Delfino"], ["elefante", "🐘", "Elefante"], ["giraffa", "🦒", "Giraffa"], ["koala", "🐨", "Koala"],
    ["tigre", "🐯", "Tigre"], ["orso", "🐻", "Orso"], ["gatto", "🐱", "Gatto"], ["cane", "🐶", "Cane"],
    ["ape", "🐝", "Ape"], ["farfalla", "🦋", "Farfalla"], ["coccinella", "🐞", "Coccinella"], ["polpo", "🐙", "Polpo"],
    ["balena", "🐳", "Balena"], ["unicorno", "🦄", "Unicorno"], ["scoiattolo", "🐿️", "Scoiattolo"], ["riccio", "🦔", "Riccio"],
    ["cavallo", "🐴", "Cavallo"], ["zebra", "🦓", "Zebra"], ["scimmia", "🐵", "Scimmia"], ["lupo", "🐺", "Lupo"],
    ["ippopotamo", "🦛", "Ippopotamo"], ["pappagallo", "🦜", "Pappagallo"], ["fenicottero", "🦩", "Fenicottero"], ["lumaca", "🐌", "Lumaca"],
    ["pesce", "🐠", "Pesce"], ["aquila", "🦅", "Aquila"], ["cigno", "🦢", "Cigno"], ["papera", "🦆", "Papera"],
    ["pulcino", "🐥", "Pulcino"], ["maialino", "🐷", "Maialino"], ["mucca", "🐮", "Mucca"], ["drago", "🐉", "Drago"],
    ["dinosauro", "🦕", "Dinosauro"], ["granchio", "🦀", "Granchio"], ["squalo", "🦈", "Squalo"], ["canguro", "🦘", "Canguro"],
    ["lama", "🦙", "Lama"], ["procione", "🦝", "Procione"], ["castoro", "🦫", "Castoro"], ["topolino", "🐭", "Topolino"]
  ];
  var ANI = {}; ANIMALI.forEach(function (a) { ANI[a[0]] = { e: a[1], n: a[2] }; });
  var ORDINI = { infanzia: "Infanzia", primaria: "Primaria", secondaria: "Secondaria" };
  var MAX_ANNO = { infanzia: 0, primaria: 5, secondaria: 3 };
  var COLORI = [["#FFD6E7", "#FF9EC6"], ["#D9E8FF", "#8FB8FF"], ["#FFF1C9", "#FFC23D"], ["#D6F7EA", "#5FE0B5"], ["#E9E3FF", "#B9A6FF"], ["#FFE1D6", "#FF9E80"]];

  /* ---------- piccoli aiuti ---------- */
  var $app = document.getElementById("app"), $tab = document.getElementById("tab");
  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      var v = attrs[k];
      if (v == null || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else if (k === "onclick") el.addEventListener("click", unaVolta(el, v));
      else if (k.slice(0, 2) === "on") el.addEventListener(k.slice(2), v);
      else if (k === "style") el.setAttribute("style", v);
      else el.setAttribute(k, v === true ? "" : v);
    }
    for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  function unaVolta(el, fn) {
    return function (ev) {
      if (el.getAttribute("aria-busy") === "true") return;
      var r = fn.call(this, ev);
      if (r && typeof r.then === "function") {
        el.setAttribute("aria-busy", "true");
        var fine = function () { el.removeAttribute("aria-busy"); };
        r.then(fine, function (e) { fine(); toast(errMsg(e)); });
      }
    };
  }
  function add(el, c) {
    if (c == null || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { add(el, x); }); return; }
    el.appendChild(typeof c === "string" || typeof c === "number" ? document.createTextNode(String(c)) : c);
  }
  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }
  var toastTimer = null;
  function toast(msg) {
    var old = document.querySelector(".toast"); if (old) old.remove();
    var t = h("div", { class: "toast", role: "status" }, msg); document.body.appendChild(t);
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.remove(); }, 3800);
  }
  function errMsg(e) {
    var m = (e && (e.message || e.error_description)) || String(e || "");
    if (/Invalid login credentials/i.test(m)) return "Email o password sbagliate.";
    if (/Email not confirmed/i.test(m)) return "Prima conferma l'email: apri il messaggio che ti abbiamo mandato e tocca il link.";
    if (/User already registered/i.test(m)) return "Questa email è già registrata: prova a entrare, o usa \"Password dimenticata\".";
    if (/Password should be/i.test(m)) return "La password deve avere almeno 6 caratteri.";
    if (/rate limit|too many/i.test(m)) return "Troppi tentativi: aspetta qualche minuto e riprova.";
    if (/Failed to fetch|NetworkError|network/i.test(m)) return "Non riesco a collegarmi: controlla la connessione.";
    if (/classi_animale_unico/.test(m)) return "Questo animale è già di un'altra classe.";
    if (/classi_unica/.test(m)) return "Questa classe esiste già.";
    if (/Tutte le copie/.test(m)) return "Tutte le copie di questo libro risultano in prestito. Se l'hai in mano, prima fai la riconsegna.";
    if (/una_copia_un_prestito|già in prestito/.test(m)) return "Questa copia è appena stata prestata: riprova.";
    if (/JWT expired|session/i.test(m)) { ricontrolla(); return "La sessione è scaduta: entra di nuovo."; }
    if (/libri_isbn_key|duplicate key/.test(m)) return "Questo libro è già in catalogo.";
    if (/permission denied|row-level security|Non hai i permessi/i.test(m)) { ricontrolla(); return "Non hai i permessi per farlo."; }
    return m || "Qualcosa non è andato. Riprova.";
  }
  function animale(a) { return ANI[a] || { e: "🐾", n: a ? a.charAt(0).toUpperCase() + a.slice(1) : "?" }; }
  function nomeClasse(c) {
    if (!c) return "";
    if (c.ordine === "infanzia") return "Infanzia · Sezione " + c.sezione;
    return ORDINI[c.ordine] + " · Classe " + c.anno + "ª · Sezione " + c.sezione;
  }
  function breveClasse(c) { return c.ordine === "infanzia" ? "Inf. " + c.sezione : c.anno + c.sezione + (c.ordine === "secondaria" ? " media" : ""); }
  function codiceBimbo(b, c) { return animale(c && c.animale).n + " " + b.numero; }
  function chiHa(x) {
    // testo per chi ha un prestito: un bambino (animale + numero · classe) o un'insegnante
    if (x.per_adulto) return "👩‍🏫 " + (x.adulto_nome || "Insegnante");
    var c = classe(x.bambini && x.bambini.classe) || {};
    return animale(c.animale).e + " " + codiceBimbo(x.bambini || {}, c) + (c.ordine ? " · " + breveClasse(c) : "");
  }
  function colore(id) { var c = COLORI[Math.abs(Number(id) || 0) % COLORI.length]; return "background:linear-gradient(135deg," + c[0] + "," + c[1] + ")"; }
  var NOSTRE = SUPABASE_URL + "/storage/v1/object/public/copertine/";
  function copertina(b, cls, anteprima) {
    // copertina dal nostro archivio; nell'anteprima di catalogazione (solo staff) anche da Google/Open Library
    var box = h("div", { class: "cover" + (cls ? " " + cls : "") });
    var fonti = [];
    if (b.copertina && (b.copertina.indexOf(NOSTRE) === 0 || (anteprima && /^https:\/\//.test(b.copertina)))) fonti.push(b.copertina);
    if (anteprima && b.isbn) fonti.push("https://covers.openlibrary.org/b/isbn/" + b.isbn + "-M.jpg?default=false");
    function prova() {
      var u = fonti.shift();
      if (!u) { box.insertBefore(document.createTextNode("📕"), box.firstChild); return; }
      var img = h("img", { src: u, alt: "", loading: "lazy", referrerpolicy: "no-referrer" });
      img.addEventListener("load", function () { if (img.naturalWidth < 10) { img.remove(); prova(); } });
      img.addEventListener("error", function () { img.remove(); prova(); });
      box.appendChild(img);
    }
    prova();
    return box;
  }
  function data(d) { try { return new Date(d).toLocaleDateString("it-IT", { day: "numeric", month: "long" }); } catch (e) { return d; } }
  function giorni(d) {
    // giorni di calendario tra oggi e la scadenza (mezzanotte contro mezzanotte)
    var oggi = new Date(); oggi.setHours(0, 0, 0, 0);
    var p = String(d).slice(0, 10).split("-");
    return Math.round((new Date(+p[0], +p[1] - 1, +p[2]) - oggi) / 86400000);
  }
  function statoPrestito(p) {
    var g = giorni(p.scadenza);
    if (g < 0) return h("span", { class: "late" }, h("i", { class: "dot late" }), "In ritardo di " + (-g) + (g === -1 ? " giorno" : " giorni"));
    return h("span", { class: "ok" }, h("i", { class: "dot ok" }), "Da riportare entro il " + data(p.scadenza));
  }
  function beep() {
    try { if (navigator.vibrate) navigator.vibrate(60); } catch (e) {}
    try {
      var A = window.AudioContext || window.webkitAudioContext; if (!A) return;
      var ctx = beep.ctx || (beep.ctx = new A()), o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = 1046; g.gain.value = 0.08; o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.12);
    } catch (e) {}
  }

  /* ---------- ISBN ---------- */
  function fetchT(url, ms) {
    var ctl = window.AbortController ? new AbortController() : null;
    var t = ctl ? setTimeout(function () { ctl.abort(); }, ms || 7000) : null;
    return fetch(url, ctl ? { signal: ctl.signal } : {}).finally(function () { clearTimeout(t); });
  }
  function soloCifre(s) { return String(s || "").replace(/[^0-9Xx]/g, "").toUpperCase(); }
  function isbn13da10(i) {
    var b = "978" + i.slice(0, 9), s = 0;
    for (var k = 0; k < 12; k++) s += Number(b[k]) * (k % 2 ? 3 : 1);
    return b + ((10 - (s % 10)) % 10);
  }
  function isbnValido(code) {
    var c = soloCifre(code);
    if (c.length === 10) return /^[0-9]{9}[0-9X]$/.test(c) ? isbn13da10(c) : null;
    if (c.length === 13 && /^97[89]/.test(c)) {
      var s = 0; for (var k = 0; k < 12; k++) s += Number(c[k]) * (k % 2 ? 3 : 1);
      return (10 - (s % 10)) % 10 === Number(c[12]) ? c : null;
    }
    return null;
  }
  /* codice a barre di un libro senza ISBN (EAN-13 o UPC-A valido, es. libri di editori piccoli o con il codice del negozio):
     si può usare lo stesso come "codice del libro" in catalogo, così la volta dopo la scansione lo riconosce */
  function eanValido(code) {
    var c = soloCifre(code); if (c.length === 12) c = "0" + c;
    if (!/^[0-9]{13}$/.test(c)) return null;
    var s = 0; for (var k = 0; k < 12; k++) s += Number(c[k]) * (k % 2 ? 3 : 1);
    return (10 - (s % 10)) % 10 === Number(c[12]) ? c : null;
  }
  /* 977… = ISSN: codice di riviste e collane da edicola, uguale per tutti i numeri/volumi della collana */
  function issnDa(ean) {
    var d = ean.slice(3, 10), s = 0; for (var k = 0; k < 7; k++) s += Number(d[k]) * (8 - k);
    var c = (11 - (s % 11)) % 11; return d.slice(0, 4) + "-" + d.slice(4) + (c === 10 ? "X" : String(c));
  }
  function codiceLibro(code) { return isbnValido(code) || eanValido(code); }
  async function cercaIsbn(isbn) {
    // 1) Google Libri  2) Open Library (scheda)  3) Open Library (ricerca)
    try {
      var r = await fetchT(gUrl("isbn:" + isbn, 1));
      if (r.ok) {
        var j = await r.json(), v = j.items && j.items[0] && j.items[0].volumeInfo;
        if (v && v.title) return daGoogle(v);
      }
    } catch (e) {}
    try {
      var r2 = await fetchT("https://openlibrary.org/api/books?bibkeys=ISBN:" + isbn + "&format=json&jscmd=data");
      if (r2.ok) { var d = (await r2.json())["ISBN:" + isbn]; if (d && d.title) return daOL(d); }
    } catch (e) {}
    try {
      var r3 = await fetchT("https://openlibrary.org/search.json?isbn=" + isbn + "&limit=1&fields=title,subtitle,author_name,publisher,first_publish_year,cover_i,isbn");
      if (r3.ok) { var d3 = (await r3.json()).docs; if (d3 && d3[0] && d3[0].title) return daOL(d3[0]); }
    } catch (e) {}
    return null;
  }
  /* codice a barre che non è un ISBN: si prova lo stesso a cercarlo come testo libero negli archivi online */
  async function cercaCodice(codice) {
    try {
      var r = await fetchT(gUrl(codice, 1));
      if (r.ok) { var j = await r.json(), v = j.items && j.items[0] && j.items[0].volumeInfo; if (v && v.title) return daGoogle(v); }
    } catch (e) {}
    try {
      var r2 = await fetchT("https://openlibrary.org/search.json?q=" + codice + "&limit=1&fields=title,subtitle,author_name,publisher,first_publish_year,cover_i,isbn");
      if (r2.ok) { var d = (await r2.json()).docs; if (d && d[0] && d[0].title) return daOL(d[0]); }
    } catch (e) {}
    return null;
  }
  function daGoogle(v) {
    var img = v.imageLinks && (v.imageLinks.thumbnail || v.imageLinks.smallThumbnail) || "";
    return {
      titolo: v.title + (v.subtitle ? ": " + v.subtitle : ""),
      autori: (v.authors || []).join(", "),
      editore: v.publisher || "",
      anno: String(v.publishedDate || "").slice(0, 4),
      copertina: img ? img.replace(/^http:/, "https:").replace("&edge=curl", "") : "",
      isbn: ((v.industryIdentifiers || []).filter(function (x) { return x.type === "ISBN_13"; })[0] || {}).identifier || null
    };
  }
  async function cercaTitolo(q) {
    try {
      var r = await fetchT(gUrl(q, 8) + "&printType=books");
      if (r.ok) {
        var g = ((await r.json()).items || []).map(function (it) { return daGoogle(it.volumeInfo || {}); }).filter(function (x) { return x.titolo; });
        if (g.length) return g;
      }
    } catch (e) {}
    try {
      var r2 = await fetchT("https://openlibrary.org/search.json?q=" + encodeURIComponent(q) + "&limit=8&fields=title,subtitle,author_name,publisher,first_publish_year,cover_i,isbn");
      if (r2.ok) return ((await r2.json()).docs || []).map(daOL).filter(function (x) { return x.titolo; });
    } catch (e) {}
    return [];
  }

  /* ---------- foto della copertina ---------- */
  function scegliFoto() {
    stopScan(); // la fotocamera dello scanner va spenta prima di aprire quella per la foto
    return new Promise(function (ok) {
      var inp = h("input", { type: "file", accept: "image/*", capture: "environment", style: "display:none" });
      inp.addEventListener("change", function () { ok(inp.files && inp.files[0] || null); inp.remove(); });
      document.body.appendChild(inp); inp.click();
    });
  }
  function rimpicciolisci(file) {
    return new Promise(function (ok, ko) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var sc = Math.min(1, 450 / img.height, 300 / img.width);
        var cv = document.createElement("canvas");
        cv.width = Math.round(img.width * sc); cv.height = Math.round(img.height * sc);
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        cv.toBlob(function (b) { b ? ok(b) : ko(new Error("Foto non valida")); }, "image/jpeg", 0.8);
      };
      img.onerror = function () { ko(new Error("Non riesco a leggere la foto")); };
      img.src = url;
    });
  }
  async function caricaCopertina(libroId, file) {
    var blob = await rimpicciolisci(file);
    var path = libroId + "-" + Date.now() + ".jpg";
    var up = await sb.storage.from("copertine").upload(path, blob, { contentType: "image/jpeg" });
    if (up.error) throw up.error;
    var url = sb.storage.from("copertine").getPublicUrl(path).data.publicUrl;
    var prima = await sb.from("libri").select("copertina").eq("id", libroId).maybeSingle();
    var r = await sb.from("libri").update({ copertina: url }).eq("id", libroId);
    if (r.error) throw r.error;
    var vecchia = prima.data && prima.data.copertina;
    if (vecchia && vecchia.indexOf(NOSTRE) === 0) sb.storage.from("copertine").remove([vecchia.slice(NOSTRE.length)]).then(function () {}, function () {});
    catalogoCache = null;
    return url;
  }
  function copiaCopertina(id, url, isbn) {
    // il server copia la copertina trovata online nel nostro archivio (così i telefoni non la chiedono a Google)
    sb.functions.invoke("copia-copertina", { body: { libro_id: id, url: url && /^https:\/\//.test(url) && url.indexOf(NOSTRE) !== 0 ? url : null, isbn: isbn || null } })
      .then(function () { catalogoCache = null; }, function () {});
  }
  async function fotografaCopertina(b, box) {
    var f = await scegliFoto(); if (!f) return;
    try {
      toast("Carico la copertina…");
      var url = await caricaCopertina(b.id, f);
      b.copertina = url; catalogoCache = null; clear(box).appendChild(h("img", { src: url, alt: "" }));
      toast("Copertina salvata!");
    } catch (e) { toast(errMsg(e)); }
  }

  /* ---------- scanner (fotocamera) ---------- */
  var scanCtl = null;
  function stopScan() { if (scanCtl) { try { scanCtl.stop(); } catch (e) {} scanCtl = null; } }
  function scanner(hint, onCode) {
    var video = h("video", { muted: true, playsinline: true, "aria-label": "Inquadratura della fotocamera" });
    var msg = h("div", { class: "hint" }, hint);
    var box = h("div", { class: "cam" }, video, h("div", { class: "frame", "aria-hidden": "true" }, h("i"), h("i"), h("i"), h("i"), h("div", { class: "laser" })), msg);
    var last = "", lastAt = 0, paused = false;
    box.pause = function (p) { paused = p; };
    box.setHint = function (t) { msg.textContent = t; };
    (async function () {
      stopScan();
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { msg.textContent = "Questo dispositivo non permette di usare la fotocamera qui. Apri il sito con Chrome o Safari."; return; }
      try {
        var hints = new Map();
        hints.set(LIB.DecodeHintType.POSSIBLE_FORMATS, [LIB.BarcodeFormat.EAN_13, LIB.BarcodeFormat.EAN_8, LIB.BarcodeFormat.UPC_A, LIB.BarcodeFormat.QR_CODE]);
        hints.set(LIB.DecodeHintType.TRY_HARDER, true);
        var reader = new LIB.BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 120 });
        scanCtl = await reader.decodeFromConstraints({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } } }, video, function (res) {
          if (!res || paused) return;
          var t = res.getText(), now = Date.now();
          if (t === last && now - lastAt < 2500) return;
          last = t; lastAt = now; beep(); onCode(t);
        });
        if (!video.isConnected) stopScan();
      } catch (e) {
        msg.textContent = /NotAllowed|Permission/i.test(String(e && e.name || e)) ? "Serve il permesso per la fotocamera: consentilo dalle impostazioni del browser e riprova." : "Non riesco ad aprire la fotocamera.";
      }
    })();
    return box;
  }

  /* ---------- stato ---------- */
  var sb = LIB.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { flowType: "implicit", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  var S = { session: null, profilo: null, recupero: false, vista: "catalogo", classi: [], mie: [], filtroEta: "", cerca: "", opts: {} };
  function ruolo() { return S.profilo && S.profilo.attivo ? S.profilo.ruolo : null; }
  function staff() { return !!ruolo(); }
  function cataloga() { return ruolo() === "bibliotecario" || ruolo() === "amministratore"; }
  function admin() { return ruolo() === "amministratore"; }
  var NOMI_RUOLO = { insegnante: "Insegnante", bibliotecario: "Bibliotecaria/o", amministratore: "Amministratore" };

  async function caricaProfilo() {
    S.profilo = null;
    if (!S.session) return;
    var r = await sb.from("profili").select("*").eq("id", S.session.user.id).maybeSingle();
    if (r.error) throw r.error;
    S.profilo = r.data || null;
  }
  async function caricaClassi() {
    if (!staff()) { S.classi = []; S.mie = []; return; }
    var r = await sb.from("classi").select("*").eq("attiva", true).order("ordine").order("anno").order("sezione");
    if (r.error) throw r.error;
    S.classi = r.data || [];
    var m = await sb.from("mie_classi").select("classe").eq("insegnante", S.session.user.id);
    if (m.error) throw m.error;
    S.mie = (m.data || []).map(function (x) { return x.classe; });
  }
  function classe(id) { return S.classi.filter(function (c) { return c.id === id; })[0]; }
  function classiVisibili() { return cataloga() ? S.classi : S.classi.filter(function (c) { return S.mie.indexOf(c.id) >= 0; }); }

  /* ---------- intestazione e barra in basso ---------- */
  function top(saluto, titolo, icona, onIcon) {
    return h("header", { class: "top" },
      h("div", null, h("small", null, saluto), h("h1", null, titolo)),
      h("button", { class: "logo", type: "button", "aria-label": onIcon ? "Area insegnanti" : "Biblioteca", onclick: onIcon || function () { vai("catalogo"); } }, icona || "📚"));
  }
  var VISTE = [
    ["catalogo", "🏠", "Catalogo"], ["prestiti", "🔁", "Prestiti"], ["scansiona", "📷", "Scansiona"], ["tessere", "🎫", "Tessere"], ["altro", "⚙️", "Altro"]
  ];
  function disegnaTab() {
    clear($tab);
    if (!staff()) { $tab.hidden = true; return; }
    $tab.hidden = false;
    VISTE.forEach(function (v) {
      var b = h("button", { type: "button", class: v[0] === "scansiona" ? "main" : null, "aria-current": S.vista === v[0] ? "page" : null, "aria-label": v[2], onclick: function () { vai(v[0]); } },
        h("b", { "aria-hidden": "true" }, v[1]), v[0] === "scansiona" ? null : v[2]);
      $tab.appendChild(b);
    });
  }
  function vai(v, opts) {
    stopScan();
    S.vista = v; S.opts = opts || {};
    if (location.hash !== "#" + v) history.replaceState(null, "", "#" + v);
    disegna();
    window.scrollTo(0, 0);
  }
  function disegna() {
    disegnaTab();
    clear($app);
    if (S.erroreRete && S.session) return $app.appendChild(h("div", { class: "stack auth" }, top("Ops!", "Niente collegamento", "📡"),
      h("div", { class: "card stack" }, h("p", { class: "msg no" }, S.erroreRete),
        h("button", { class: "btn w", type: "button", onclick: async function () { var r = await sb.auth.getSession(); await aggiornaSessione(r.data && r.data.session); disegna(); } }, "Riprova"))));
    if (S.recupero) return $app.appendChild(vistaNuovaPassword());
    if (S.vista === "accesso") return $app.appendChild(vistaAccesso());
    if (S.session && S.profilo && !S.profilo.attivo) return $app.appendChild(vistaCodice());
    if (!staff() && S.vista !== "catalogo" && S.vista !== "libro") S.vista = "catalogo";
    var f = { catalogo: vistaCatalogo, libro: vistaLibro, scansiona: vistaScansiona, prestiti: vistaPrestiti, tessere: vistaTessere, altro: vistaAltro }[S.vista] || vistaCatalogo;
    $app.appendChild(f());
  }

  /* ---------- scheda di un libro ---------- */
  function vistaLibro() {
    if (!S.opts.id) { S.vista = "catalogo"; return vistaCatalogo(); }
    var w = h("div", { class: "stack" });
    w.appendChild(h("button", { class: "link", type: "button", style: "align-self:flex-start", onclick: function () { vai("catalogo"); } }, "← Torna al catalogo"));
    var corpo = h("div", { class: "stack" }, h("p", { class: "muted small" }, "Carico il libro…"));
    w.appendChild(corpo);
    var id = Number(S.opts.id);
    (async function () {
      var lista = catalogoCache || await leggiCatalogo();
      var b = lista.filter(function (x) { return x.id === id; })[0];
      if (!b) { lista = await leggiCatalogo(); b = lista.filter(function (x) { return x.id === id; })[0]; }
      clear(corpo);
      if (!b) return corpo.appendChild(h("p", { class: "msg no" }, "Questo libro non è più in catalogo."));
      disegnaScheda(b);
    })().catch(function (e) { clear(corpo); corpo.appendChild(h("p", { class: "msg no" }, errMsg(e))); });

    function disegnaScheda(b) {
      var cov = copertina(b, "big");
      var badge = b.disponibili > 0 ? h("span", { class: "badge ok" }, h("i", { class: "dot ok" }), b.disponibili === 1 ? "C'è (1 copia libera)" : "C'è (" + b.disponibili + " copie libere)")
        : h("span", { class: "badge no" }, h("i", { class: "dot no" }), b.copie ? "Tutte le copie sono in prestito" : "Non disponibile");
      corpo.appendChild(h("div", { class: "card scheda" }, cov, h("div", { class: "stack", style: "gap:6px;min-width:0" },
        h("h2", { style: "margin:0" }, b.titolo),
        b.autori ? h("p", { style: "margin:0;font-weight:700" }, b.autori) : null,
        h("p", { class: "small muted", style: "margin:0" }, [b.editore, b.anno, b.isbn ? "ISBN " + b.isbn : "Senza codice a barre"].filter(Boolean).join(" · ")),
        b.posizione ? h("p", { style: "margin:0;font-weight:700" }, "📍 " + b.posizione) : staff() ? h("p", { class: "small muted", style: "margin:0" }, "📍 Posizione non indicata") : null,
        badge)));
      if (!staff()) return;
      var copie = h("div", { class: "list" }, h("p", { class: "small muted" }, "Carico le copie…"));
      corpo.appendChild(h("h2", { class: "sec" }, "📚 Copie"));
      corpo.appendChild(copie);
      async function leggiCopie() {
        var r = await sb.rpc("copie_libro", { libro_id: b.id });
        if (r.error) throw r.error;
        clear(copie);
        if (!r.data.length) copie.appendChild(h("p", { class: "small muted" }, "Nessuna copia."));
        r.data.forEach(function (c) {
          var stato;
          if (c.stato !== "ok") stato = h("span", { class: "late" }, "⚠️ " + (c.stato === "persa" ? "Persa" : "Rovinata"));
          else if (!c.in_prestito) stato = h("span", { class: "ok" }, h("i", { class: "dot ok" }), "C'è");
          else if (c.adulto_nome) stato = h("span", null, "🔴 In prestito a 👩‍🏫 " + c.adulto_nome, h("br"), statoPrestito({ scadenza: c.scadenza }));
          else if (c.bambino_numero) {
            var cl = classe(c.classe) || {};
            stato = h("span", null, "🔴 In prestito a " + animale(cl.animale).e + " " + codiceBimbo({ numero: c.bambino_numero }, cl) + (cl.ordine ? " · " + breveClasse(cl) : ""),
              h("br"), statoPrestito({ scadenza: c.scadenza }));
          } else stato = h("span", null, "🔴 In prestito (a un'altra classe)");
          var azioni = h("div", { class: "row", style: "gap:6px" });
          if (cataloga()) {
            if (c.stato === "ok") azioni.appendChild(h("button", { class: "btn s", type: "button", onclick: async function () {
              if (!confirm("Segno la copia n. " + c.numero + " come persa?" + (c.in_prestito ? " Il prestito viene chiuso." : ""))) return;
              var q = await sb.rpc("segna_copia", { copia_id: c.copia, nuovo: "persa" }); if (q.error) throw q.error;
              aggiorna("Copia segnata come persa.");
            } }, "Persa"));
            else azioni.appendChild(h("button", { class: "btn s", type: "button", onclick: async function () {
              var q = await sb.rpc("segna_copia", { copia_id: c.copia, nuovo: "ok" }); if (q.error) throw q.error;
              aggiorna("Copia di nuovo disponibile.");
            } }, "Ritrovata"));
            if (!c.in_prestito) azioni.appendChild(h("button", { class: "btn s", type: "button", "aria-label": "Togli la copia n. " + c.numero, onclick: async function () {
              if (!confirm("Tolgo la copia n. " + c.numero + " dal catalogo?")) return;
              var q = await sb.rpc("togli_copia", { copia_id: c.copia }); if (q.error) throw q.error;
              aggiorna("Copia tolta.");
            } }, "🗑️"));
          }
          copie.appendChild(h("div", { class: "item" }, h("div", { class: "grow" }, h("b", null, "Copia n. " + c.numero), h("span", { class: "small" }, stato)), azioni));
        });
      }
      async function aggiorna(msg) { catalogoCache = null; toast(msg); var l = await leggiCatalogo(); var nb = l.filter(function (x) { return x.id === b.id; })[0]; clear(corpo); if (nb) disegnaScheda(nb); else vai("catalogo"); }
      leggiCopie().catch(function (e) { clear(copie); copie.appendChild(h("p", { class: "msg no" }, errMsg(e))); });
      if (!cataloga()) return;
      var posto = campoPosizione(b.posizione || "");
      corpo.appendChild(h("div", { class: "card stack" },
        h("div", { class: "f" }, "📍 Dove si trova?", posto.el),
        h("button", { class: "btn g w", type: "button", onclick: async function () {
          var q = await sb.from("libri").update({ posizione: posto.valore() }).eq("id", b.id); if (q.error) throw q.error;
          aggiorna("Posizione salvata.");
        } }, "Salva la posizione ✓")));
      corpo.appendChild(h("div", { class: "card stack" },
        h("button", { class: "btn w", type: "button", onclick: function () { fotografaCopertina(b, cov); } }, b.copertina ? "📸 Cambia la foto della copertina" : "📸 Aggiungi la foto della copertina"),
        h("button", { class: "btn s w", type: "button", onclick: async function () {
          var q = await sb.rpc("aggiungi_copia", { l: b.id }); if (q.error) throw q.error;
          aggiorna("Aggiunta la copia n. " + q.data.numero + ".");
        } }, "➕ Aggiungi una copia"),
        h("button", { class: "btn s w danger", type: "button", onclick: async function () {
          if (!confirm("Vuoi togliere \"" + b.titolo + "\" dal catalogo, con tutte le sue copie? Non si può annullare.")) return;
          var q = await sb.rpc("togli_libro", { libro_id: b.id }); if (q.error) throw q.error;
          if (q.data && q.data.indexOf(NOSTRE) === 0) sb.storage.from("copertine").remove([q.data.slice(NOSTRE.length)]).then(function () {}, function () {});
          catalogoCache = null; toast("Libro tolto dal catalogo."); vai("catalogo");
        } }, "🗑️ Togli il libro dal catalogo")));
    }
    return w;
  }

  /* ---------- catalogo (per tutti, anche senza account) ---------- */
  var catalogoCache = null;
  async function leggiCatalogo() {
    var tutti = [], da = 0, passo = 1000;
    for (;;) {
      var r = await sb.rpc("catalogo").order("titolo").range(da, da + passo - 1);
      if (r.error) throw r.error;
      tutti = tutti.concat(r.data || []);
      if (!r.data || r.data.length < passo) break;
      da += passo;
    }
    catalogoCache = tutti; return tutti;
  }
  /* menu a tendina delle posizioni già usate (es. "Armadio 3, ripiano 2"), così non si riscrive ogni volta;
     l'ultima voce "➕ Nuova posizione…" apre la casella per scriverne una nuova */
  function campoPosizione(valore) {
    var NUOVA = "__nuova__";
    var sel = h("select", { class: "i", "aria-label": "Posizione del libro" });
    var nuova = h("input", { class: "i", maxlength: "80", placeholder: "Es. Armadio 3, ripiano 2", "aria-label": "Nuova posizione", style: "display:none;margin-top:8px" });
    function riempi(lista, scelta) {
      var tutte = lista.slice(); if (valore && tutte.indexOf(valore) < 0) tutte.push(valore);
      tutte.sort(function (a, b) { return a.localeCompare(b, "it", { numeric: true, sensitivity: "base" }); });
      clear(sel).appendChild(h("option", { value: "" }, "— Non indicata —"));
      tutte.forEach(function (p) { sel.appendChild(h("option", { value: p }, p)); });
      sel.appendChild(h("option", { value: NUOVA }, "➕ Nuova posizione…"));
      sel.value = scelta;
    }
    sel.addEventListener("change", function () { var n = sel.value === NUOVA; nuova.style.display = n ? "" : "none"; if (n) nuova.focus(); });
    riempi([], valore || "");
    (catalogoCache ? Promise.resolve(catalogoCache) : leggiCatalogo()).then(function (l) {
      var set = {}; l.forEach(function (x) { var p = (x.posizione || "").trim(); if (p) set[p] = 1; });
      riempi(Object.keys(set), sel.value);   // mantiene quello che l'utente ha già scelto
    }).catch(function () {});
    return { el: h("div", null, sel, nuova), valore: function () { return sel.value === NUOVA ? nuova.value.trim() : sel.value; } };
  }
  function vistaCatalogo() {
    var wrap = h("div", { class: "stack" });
    wrap.appendChild(top(staff() ? "Ciao " + (S.profilo.nome || "") + "!" : "Ciao! Cosa leggiamo oggi?", "Catalogo", "📚",
      staff() ? null : function () { vai("accesso"); }));
    var input = h("input", { type: "search", placeholder: "Cerca un libro o un autore…", "aria-label": "Cerca un libro o un autore", value: S.cerca });
    wrap.appendChild(h("div", { class: "search" }, h("span", { "aria-hidden": "true" }, "🔍"), input));
    var chips = h("div", { class: "chips", role: "group", "aria-label": "Età" });
    [["", "Tutti"], ["infanzia", "🧸 Infanzia"], ["primaria", "✏️ Primaria"], ["secondaria", "🎒 Medie"], ["disp", "🟢 Disponibili"]].forEach(function (c) {
      chips.appendChild(h("button", { type: "button", class: "chip", "aria-pressed": S.filtroEta === c[0] ? "true" : "false", onclick: function () { S.filtroEta = c[0]; disegna(); } }, c[1]));
    });
    wrap.appendChild(chips);
    var info = h("p", { class: "muted small", role: "status" }, "Carico i libri…");
    var grid = h("div", { class: "grid" });
    wrap.appendChild(info); wrap.appendChild(grid);
    if (!staff()) wrap.appendChild(h("p", { class: "small muted", style: "text-align:center" }, "Sei un'insegnante? ", h("button", { class: "link", type: "button", onclick: function () { vai("accesso"); } }, "Entra nell'area insegnanti")));
    function mostra(list) {
      clear(grid);
      var q = S.cerca.trim().toLowerCase();
      var vis = list.filter(function (b) {
        if (S.filtroEta === "disp" && !b.disponibili) return false;
        if (S.filtroEta && S.filtroEta !== "disp" && b.eta !== S.filtroEta) return false;
        return !q || (b.titolo + " " + b.autori).toLowerCase().indexOf(q) >= 0;
      });
      info.textContent = list.length ? vis.length + (vis.length === 1 ? " libro" : " libri") : "Il catalogo è ancora vuoto.";
      vis.slice(0, 300).forEach(function (b) {
        var badge = b.disponibili > 0 ? h("span", { class: "badge ok" }, h("i", { class: "dot ok" }), "C'è") : h("span", { class: "badge no" }, h("i", { class: "dot no" }), b.copie ? "In prestito" : "Non disponibile");
        var cov = copertina(b);
        grid.appendChild(h("button", { class: "book", type: "button", "aria-label": "Apri " + b.titolo, onclick: function () { vai("libro", { id: b.id }); } },
          cov, h("div", { class: "info" }, h("h3", null, b.titolo),
          h("p", null, [b.autori, b.copie + (b.copie === 1 ? " copia" : " copie")].filter(Boolean).join(" · ")), badge),
          h("span", { class: "freccia", "aria-hidden": "true" }, "›")));
      });
      if (vis.length > 300) info.textContent += " (ne mostro 300: cerca per trovare gli altri)";
    }
    var attesa = null;
    input.addEventListener("input", function () { S.cerca = input.value; clearTimeout(attesa); attesa = setTimeout(function () { if (catalogoCache) mostra(catalogoCache); }, 200); });
    (catalogoCache ? Promise.resolve(catalogoCache) : leggiCatalogo()).then(mostra, function (e) { info.textContent = errMsg(e); });
    if (catalogoCache) leggiCatalogo().then(function (l) { if (S.vista === "catalogo") mostra(l); }, function () {});
    return wrap;
  }

  /* ---------- accesso / registrazione ---------- */
  function vistaAccesso() {
    var modo = S.opts.modo || "entra";
    var w = h("div", { class: "stack auth" });
    w.appendChild(top("Area insegnanti", modo === "registrati" ? "Registrati" : modo === "dimenticata" ? "Nuova password" : "Entra", "📚"));
    var card = h("div", { class: "card stack" });
    var msg = h("div", { role: "status" });
    if (GOOGLE_ON && modo !== "dimenticata") {
      card.appendChild(h("button", { class: "btn s w", type: "button", onclick: async function () {
        var r = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + location.pathname } });
        if (r.error) msg.replaceChildren(h("p", { class: "msg no" }, errMsg(r.error)));
      } }, "Entra con Google"));
      card.appendChild(h("div", { class: "or" }, "oppure con email"));
    }
    var nome = h("input", { class: "i", autocomplete: "name", maxlength: "60" });
    var email = h("input", { class: "i", type: "email", autocomplete: "email", required: true });
    var pass = h("input", { class: "i", type: "password", autocomplete: modo === "registrati" ? "new-password" : "current-password", minlength: "6" });
    var codice = h("input", { class: "i", autocomplete: "off", maxlength: "20", style: "text-transform:uppercase" });
    var form = h("form", { class: "stack" });
    if (modo === "registrati") form.appendChild(h("label", { class: "f" }, "Nome e cognome", nome));
    form.appendChild(h("label", { class: "f" }, "Email", email));
    if (modo !== "dimenticata") form.appendChild(h("label", { class: "f" }, "Password", pass));
    if (modo === "registrati") form.appendChild(h("label", { class: "f" }, "Codice della scuola", codice, h("span", { class: "small muted" }, "Te lo dà l'amministratore della biblioteca.")));
    var go = h("button", { class: "btn w", type: "submit" }, modo === "registrati" ? "Registrati" : modo === "dimenticata" ? "Mandami il link" : "Entra");
    form.appendChild(go); form.appendChild(msg);
    form.addEventListener("submit", async function (ev) {
      ev.preventDefault(); go.disabled = true; clear(msg);
      var back = location.origin + location.pathname, r;
      try {
        if (modo === "registrati") {
          r = await sb.auth.signUp({ email: email.value.trim(), password: pass.value, options: { emailRedirectTo: back, data: { nome: nome.value.trim(), codice_scuola: codice.value.trim().toUpperCase() } } });
          if (r.error) throw r.error;
          msg.appendChild(h("p", { class: "msg ok" }, "Quasi fatto! Ti abbiamo mandato un'email: apri il messaggio e tocca il link per confermare. (Guarda anche nello spam.)"));
        } else if (modo === "dimenticata") {
          r = await sb.auth.resetPasswordForEmail(email.value.trim(), { redirectTo: back });
          if (r.error) throw r.error;
          msg.appendChild(h("p", { class: "msg ok" }, "Se l'email è registrata, ti arriva un link per scegliere una nuova password."));
        } else {
          r = await sb.auth.signInWithPassword({ email: email.value.trim(), password: pass.value });
          if (r.error) throw r.error;
        }
      } catch (e) { msg.appendChild(h("p", { class: "msg no" }, errMsg(e))); }
      go.disabled = false;
    });
    card.appendChild(form);
    var links = h("div", { class: "row", style: "justify-content:space-between" });
    if (modo !== "entra") links.appendChild(h("button", { class: "link", type: "button", onclick: function () { vai("accesso", { modo: "entra" }); } }, "Ho già un account"));
    if (modo !== "registrati") links.appendChild(h("button", { class: "link", type: "button", onclick: function () { vai("accesso", { modo: "registrati" }); } }, "Registrati"));
    if (modo === "entra") links.appendChild(h("button", { class: "link", type: "button", onclick: function () { vai("accesso", { modo: "dimenticata" }); } }, "Password dimenticata"));
    card.appendChild(links);
    w.appendChild(card);
    w.appendChild(h("button", { class: "btn s", type: "button", onclick: function () { vai("catalogo"); } }, "← Torna al catalogo"));
    return w;
  }
  function vistaNuovaPassword() {
    var w = h("div", { class: "stack auth" }, top("Area insegnanti", "Nuova password", "🔑"));
    var pass = h("input", { class: "i", type: "password", autocomplete: "new-password", minlength: "6" });
    var msg = h("div", { role: "status" });
    var form = h("form", { class: "card stack" }, h("label", { class: "f" }, "Scegli la nuova password", pass), h("button", { class: "btn w", type: "submit" }, "Salva"), msg);
    form.addEventListener("submit", async function (ev) {
      ev.preventDefault(); clear(msg);
      var r = await sb.auth.updateUser({ password: pass.value });
      if (r.error) return msg.appendChild(h("p", { class: "msg no" }, errMsg(r.error)));
      S.recupero = false; toast("Password cambiata!"); vai("catalogo");
    });
    w.appendChild(form); return w;
  }
  function vistaCodice() {
    var w = h("div", { class: "stack auth" }, top("Benvenuta/o!", "Codice della scuola", "🏫"));
    var codice = h("input", { class: "i", autocomplete: "off", maxlength: "20", style: "text-transform:uppercase" });
    var msg = h("div", { role: "status" });
    var form = h("form", { class: "card stack" },
      h("p", null, "Per entrare nell'area insegnanti scrivi il codice della scuola. Te lo dà l'amministratore della biblioteca."),
      h("label", { class: "f" }, "Codice della scuola", codice), h("button", { class: "btn w", type: "submit" }, "Entra"), msg);
    form.addEventListener("submit", async function (ev) {
      ev.preventDefault(); clear(msg);
      var r = await sb.rpc("entra_con_codice", { codice: codice.value.trim().toUpperCase() });
      if (r.error || !r.data) return msg.appendChild(h("p", { class: "msg no" }, r.error ? errMsg(r.error) : "Codice sbagliato. Controlla e riprova."));
      await caricaProfilo(); await caricaClassi(); toast("Benvenuta/o nella biblioteca!"); vai("catalogo");
    });
    w.appendChild(form);
    w.appendChild(h("button", { class: "btn s", type: "button", onclick: esci }, "Esci"));
    return w;
  }
  async function esci() { stopScan(); await sb.auth.signOut(); S.profilo = null; S.session = null; vai("catalogo"); }

  /* ---------- scansiona: cataloga, prestito, restituzione ---------- */
  function vistaScansiona() {
    var modi = [];
    if (cataloga()) modi.push(["cataloga", "📚 Cataloga"]);
    modi.push(["presta", "🤝 Prestito"], ["rendi", "↩️ Riconsegna"]);
    var modo = S.opts.modo || (cataloga() ? "cataloga" : "presta");
    var w = h("div", { class: "stack" });
    w.appendChild(top(NOMI_RUOLO[ruolo()] + " · " + (S.profilo.nome || ""), "Scansiona", "📷"));
    var seg = h("div", { class: "seg", role: "group", "aria-label": "Cosa vuoi fare" });
    modi.forEach(function (m) { seg.appendChild(h("button", { type: "button", "aria-pressed": m[0] === modo ? "true" : "false", onclick: function () { vai("scansiona", { modo: m[0] }); } }, m[1])); });
    w.appendChild(seg);
    if (modo === "cataloga") w.appendChild(pannelloCataloga());
    else if (modo === "presta") w.appendChild(pannelloPresta());
    else w.appendChild(pannelloRendi());
    return w;
  }

  // --- catalogare ---
  var oggi = 0;
  var ultimaPosizione = ""; // riproposta al libro dopo: di solito si cataloga uno scaffale alla volta
  function pannelloCataloga() {
    var p = h("div", { class: "stack" });
    var res = h("div", { class: "stack", "aria-live": "polite" });
    var cam = scanner("Inquadra il codice a barre sul retro del libro", function (code) { trovato(code); });
    var cont = h("p", { class: "small muted", role: "status" }, "Oggi hai catalogato " + oggi + (oggi === 1 ? " libro" : " libri") + ".");
    p.appendChild(cam); p.appendChild(res);
    p.appendChild(h("div", { class: "row" },
      h("button", { class: "btn s", type: "button", onclick: function () { schedaManuale(); } }, "✍️ Libro senza codice"),
      h("button", { class: "btn s", type: "button", onclick: function () { var c = prompt("Scrivi il codice ISBN (le cifre sotto il codice a barre):"); if (c) trovato(c); } }, "⌨️ Scrivi il codice")));
    p.appendChild(cont);

    async function trovato(code, conQuestoCodice) {
      var isbn = isbnValido(code), ean = !isbn && eanValido(code);
      clear(res);
      if (code.indexOf(QR_PREFIX) === 0) { res.appendChild(h("p", { class: "msg no" }, "Questa è una tessera, non un libro.")); return; }
      if (!isbn && !ean) { res.appendChild(h("p", { class: "msg no" }, "Non sono riuscita a leggere bene il codice: avvicina il libro, metti il codice dritto e con più luce. Oppure usa i pulsanti qui sotto.")); return; }
      if (ean && /^977/.test(ean)) {
        // non lo si collega al libro: due volumi diversi della stessa collana avrebbero lo stesso codice
        cam.pause(true);
        res.appendChild(h("div", { class: "card stack" },
          h("p", { class: "msg info", style: "margin:0" }, "Questo codice (977…) è un ISSN: il codice di una rivista o di una collana venduta in edicola (ISSN " + issnDa(ean) + "). È uguale per tutti i volumi della collana, quindi non dice quale libro è, e gli archivi dei libri non lo conoscono."),
          h("p", { class: "small muted", style: "margin:0" }, "Cerca sul libro un altro codice che inizia con 978 o 979. Se non c'è, cercalo per titolo."),
          h("button", { class: "btn p w", type: "button", onclick: function () { schedaManuale(); } }, "✍️ Cercalo per titolo"),
          h("button", { class: "link", type: "button", onclick: function () { clear(res); cam.pause(false); } }, "🔁 Inquadra un altro codice")));
        return;
      }
      if (ean && !conQuestoCodice) {
        // un codice a barre vero, ma non un ISBN: può essere il libro (senza ISBN) o il codice del prezzo
        cam.pause(true);
        var gia0 = await sb.from("libri").select("id").eq("isbn", ean).maybeSingle();
        if (gia0.data) return trovato(code, true);   // già catalogato con questo codice: nuova copia
        res.appendChild(h("p", { class: "msg info" }, "Cerco il libro " + ean + "…"));
        var trov = await cercaCodice(ean);
        clear(res);
        if (trov) { trov.isbn = ean; return mostraScheda(Object.assign({ editore: "", anno: "", copertina: "" }, trov), false, 1, false); }
        res.appendChild(h("div", { class: "card stack" },
          h("p", { class: "msg info", style: "margin:0" }, "Ho letto il codice " + ean + ", ma non è un ISBN (quelli dei libri iniziano con 978 o 979). Può essere il codice del prezzo o di un libro che non ha ISBN."),
          h("p", { class: "small muted", style: "margin:0" }, "Se sul libro c'è un altro codice a barre che inizia con 978 o 979, inquadra quello."),
          h("button", { class: "btn p w", type: "button", onclick: function () { trovato(code, true); } }, "📕 Cataloga il libro con questo codice"),
          h("button", { class: "btn s w", type: "button", onclick: function () { schedaManuale(); } }, "✍️ Cercalo per titolo, senza codice"),
          h("button", { class: "link", type: "button", onclick: function () { clear(res); cam.pause(false); } }, "🔁 Inquadra un altro codice")));
        return;
      }
      if (!isbn) isbn = ean;
      cam.pause(true);
      res.appendChild(h("p", { class: "msg info" }, "Cerco il libro " + isbn + "…"));
      var gia = await sb.from("libri").select("id,titolo,autori,copertina,posizione").eq("isbn", isbn).maybeSingle();
      clear(res);
      if (gia.data) {
        var n = await sb.from("copie").select("id", { count: "exact", head: true }).eq("libro", gia.data.id);
        mostraScheda({ id: gia.data.id, titolo: gia.data.titolo, autori: gia.data.autori, copertina: gia.data.copertina, posizione: gia.data.posizione, isbn: isbn }, true, (n.count || 0) + 1);
        return;
      }
      var info = ean ? null : await cercaIsbn(isbn);   // gli archivi online conoscono solo gli ISBN
      mostraScheda(Object.assign({ isbn: isbn, titolo: "", autori: "", editore: "", anno: "", copertina: "" }, info || {}), false, 1, !info);
    }
    function mostraScheda(b, esiste, nCopia, nonTrovato) {
      clear(res);
      var titolo = h("input", { class: "i", value: b.titolo || "", maxlength: "300" });
      var autori = h("input", { class: "i", value: b.autori || "", maxlength: "200" });
      var eta = h("select", { class: "i" }, h("option", { value: "" }, "—"), h("option", { value: "infanzia" }, "Infanzia"), h("option", { value: "primaria" }, "Primaria"), h("option", { value: "secondaria" }, "Medie"));
      var posizione = campoPosizione(ultimaPosizione);
      var salva = h("button", { class: "btn g", type: "button" }, esiste ? "Aggiungi la copia n. " + nCopia : "Salva ✓");
      var annulla = h("button", { class: "btn s", type: "button", onclick: function () { clear(res); cam.pause(false); } }, "Annulla");
      var foto = null;
      var cov = copertina(b, null, true);
      cov.style.cursor = "pointer"; cov.setAttribute("role", "button"); cov.setAttribute("aria-label", "Aggiungi foto della copertina");
      var fotoBtn = h("button", { class: "btn " + (b.copertina ? "s" : "p") + " w", type: "button" }, b.copertina ? "📸 Cambia foto della copertina" : "📸 Aggiungi foto della copertina");
      async function prendiFoto() {
        var f = await scegliFoto(); if (!f) return;
        foto = f; fotoBtn.textContent = "✅ Foto pronta (tocca per rifarla)";
        clear(cov).appendChild(h("img", { src: URL.createObjectURL(f), alt: "" }));
      }
      fotoBtn.addEventListener("click", prendiFoto); cov.addEventListener("click", prendiFoto);
      var card = h("div", { class: "card stack" },
        h("div", { class: "found" }, cov, h("div", null,
          h("h3", null, b.titolo || "Libro non trovato negli archivi"),
          h("p", { class: "small muted" }, [b.autori, b.editore, b.anno].filter(Boolean).join(" · ") || "ISBN " + b.isbn),
          h("p", { class: "small " + (esiste ? "ok" : nonTrovato ? "late" : "ok") }, esiste ? "✔ È già in catalogo: diventa la copia n. " + nCopia : nonTrovato ? "Scrivi tu titolo e autore" : "✔ Trovato!"),
          esiste && b.posizione ? h("p", { class: "small" }, "📍 " + b.posizione) : null)),
        fotoBtn);
      if (!esiste) {
        card.appendChild(h("label", { class: "f" }, "Titolo", titolo));
        card.appendChild(h("label", { class: "f" }, "Autore", autori));
        card.appendChild(h("label", { class: "f" }, "Per quale età? (facoltativo)", eta));
        card.appendChild(h("div", { class: "f" }, "📍 Dove si trova? (facoltativo)", posizione.el));
      }
      card.appendChild(h("div", { class: "row" }, annulla, salva));
      res.appendChild(card);
      salva.addEventListener("click", async function () {
        salva.disabled = true;
        var esisteGia = esiste && !b.appenaCreato;
        try {
          var id = b.id;
          if (!esiste) {
            if (!titolo.value.trim()) { toast("Scrivi il titolo."); salva.disabled = false; return; }
            var ins = await sb.from("libri").insert({ isbn: b.isbn || null, titolo: titolo.value.trim(), autori: autori.value.trim(), editore: b.editore || "", anno: b.anno || "", copertina: "", eta: eta.value || null, posizione: posizione.valore() }).select("id").single();
            if (ins.error) throw ins.error;
            id = ins.data.id; b.id = id; ultimaPosizione = posizione.valore(); catalogoCache = null; esiste = true; b.appenaCreato = true; // se la rete cade dopo, riprovando si aggiunge solo la copia
          }
          var fotoNo = false;
          if (foto) { try { await caricaCopertina(id, foto); } catch (e) { fotoNo = true; } }
          else if (!esisteGia && (b.copertina || b.isbn)) copiaCopertina(id, b.copertina, b.isbn);
          var c = await sb.rpc("aggiungi_copia", { l: id });
          if (c.error) throw c.error;
          oggi++; cont.textContent = "Oggi hai catalogato " + oggi + (oggi === 1 ? " libro" : " libri") + ".";
          catalogoCache = null;
          var fatto = "✅ Salvato: " + (titolo.value || b.titolo) + " (copia n. " + c.data.numero + ")." + (fotoNo ? " Ma la copertina no: riprova la foto dal catalogo." : " Inquadra il prossimo!");
          if (!scanCtl) { vai("scansiona", { modo: "cataloga" }); toast(fatto); return; } // la fotocamera era stata spenta per la foto: riparte
          clear(res); res.appendChild(h("p", { class: "msg ok" }, fatto));
          cam.pause(false);
        } catch (e) { toast(errMsg(e)); salva.disabled = false; }
      });
    }
    function schedaManuale() {
      clear(res); cam.pause(true);
      var q = h("input", { class: "i", placeholder: "Titolo (e autore, se lo sai)" });
      var lista = h("div", { class: "list" });
      var form = h("form", { class: "card stack" }, h("p", { class: "small muted" }, "Scrivi il titolo: cerco il libro negli archivi online. Se non c'è, lo inserisci tu."),
        h("div", { class: "row" }, h("div", { style: "flex:1;min-width:180px" }, q), h("button", { class: "btn", type: "submit" }, "Cerca")), lista,
        h("button", { class: "link", type: "button", onclick: function () { mostraScheda({ isbn: null, titolo: q.value, autori: "" }, false, 1, true); } }, "Non lo trovo: lo scrivo io"));
      form.addEventListener("submit", async function (ev) {
        ev.preventDefault(); clear(lista); lista.appendChild(h("p", { class: "small muted" }, "Cerco…"));
        var r = await cercaTitolo(q.value); clear(lista);
        if (!r.length) lista.appendChild(h("p", { class: "small muted" }, "Nessun risultato."));
        r.forEach(function (b) {
          lista.appendChild(h("button", { class: "item", type: "button", style: "border:0;text-align:left", onclick: async function () {
            if (b.isbn && isbnValido(b.isbn)) return trovato(b.isbn);
            mostraScheda(Object.assign({ isbn: null }, b), false, 1);
          } }, copertina(b, "mini"), h("div", { class: "grow" }, h("b", null, b.titolo), h("span", { class: "small muted" }, [b.autori, b.editore, b.anno].filter(Boolean).join(" · ")))));
        });
      });
      res.appendChild(form);
    }
    return p;
  }

  // --- trovare un bambino (tessera o elenco) ---
  async function bimboDaCodice(t) {
    var cod = String(t || "").indexOf(QR_PREFIX) === 0 ? t.slice(QR_PREFIX.length) : null;
    if (!cod) return null;
    var r = await sb.from("bambini").select("*").eq("codice", cod).maybeSingle();
    if (r.error) throw r.error;
    return r.data || null;
  }
  function sceltaBimbo(onScelto) {
    var box = h("div", { class: "stack" });
    var vis = classiVisibili();
    if (!vis.length) {
      box.appendChild(h("p", { class: "msg info" }, cataloga() ? "Non ci sono ancora classi: creale in \"Tessere\"." : "Non hai ancora scelto le tue classi: vai in \"Tessere\"."));
      box.appendChild(h("button", { class: "btn", type: "button", onclick: function () { vai("tessere"); } }, "🎫 Vai a Tessere"));
      return box;
    }
    var sel = h("select", { class: "i", "aria-label": "Classe" }, h("option", { value: "" }, "Scegli la classe…"), vis.map(function (c) { return h("option", { value: c.id }, animale(c.animale).e + " " + nomeClasse(c)); }));
    var kids = h("div", { class: "kids" });
    box.appendChild(h("label", { class: "f" }, "Scegli la classe del bambino", sel)); box.appendChild(kids);
    sel.addEventListener("change", async function () {
      clear(kids); var c = classe(Number(sel.value)); if (!c) return;
      var r = await sb.from("bambini").select("*").eq("classe", c.id).order("numero");
      (r.data || []).forEach(function (b) {
        kids.appendChild(h("button", { class: "kid", type: "button", onclick: function () { onScelto(b); } }, h("span", { "aria-hidden": "true" }, animale(c.animale).e), codiceBimbo(b, c)));
      });
      kids.appendChild(h("button", { class: "kid", type: "button", style: "border:2px dashed var(--violet)", onclick: async function () {
        var n = await sb.rpc("nuovo_bambino", { c: c.id });
        if (n.error) return toast(errMsg(n.error));
        toast("Nuova tessera: " + codiceBimbo(n.data, c) + ". Scrivila sul tuo elenco!");
        onScelto(n.data, true);
      } }, h("span", { "aria-hidden": "true" }, "➕"), "Nuovo bambino"));
    });
    return box;
  }

  // --- prestito ---
  function pannelloPresta() {
    var p = h("div", { class: "stack" });
    var bimbo = S.opts.bimbo || null;
    var res = h("div", { class: "stack", "aria-live": "polite" });
    var adulto = !!S.opts.adulto;
    if (!bimbo && !adulto) {
      if (S.opts.fatto) p.appendChild(h("p", { class: "msg ok" }, S.opts.fatto));
      p.appendChild(h("p", { class: "sec" }, "1 · Chi prende il libro?"));
      // prima la scelta senza scansione (classe → bambino), poi "Lo prendo io"; la tessera solo se serve
      p.appendChild(sceltaBimbo(function (b, nuovo) { vai("scansiona", { modo: "presta", bimbo: b, nuovo: nuovo }); }));
      p.appendChild(h("button", { class: "btn s w", type: "button", onclick: function () { vai("scansiona", { modo: "presta", adulto: true }); } }, "📚 Lo prendo io (insegnante)"));
      var posto = h("div");
      var apri = h("button", { class: "link", type: "button", onclick: function () {
        apri.remove();
        posto.appendChild(scanner("Inquadra il QR della tessera", async function (t) {
          var b = await bimboDaCodice(t);
          if (!b) return toast(codiceLibro(t) ? "Prima la tessera del bambino, poi il libro." : "Tessera non trovata, o non è di una tua classe.");
          vai("scansiona", { modo: "presta", bimbo: b });
        }));
      } }, "🎫 Il bambino ha la tessera? Scansionala");
      p.appendChild(apri); p.appendChild(posto);
      return p;
    }
    var c = adulto ? {} : (classe(bimbo.classe) || {});
    if (adulto) p.appendChild(h("div", { class: "card" }, h("b", null, "👩‍🏫 Prestito a te: " + (S.profilo.nome || "Insegnante")), h("p", { class: "small muted", style: "margin:4px 0 0" }, "Il libro risulterà in prestito a nome tuo.")));
    else p.appendChild(tessera(bimbo, c));
    if (!adulto && S.opts.nuovo) p.appendChild(h("p", { class: "msg info" }, "✍️ Scrivi sul tuo elenco: " + codiceBimbo(bimbo, c) + " = nome del bambino. Puoi stampare la tessera da \"Tessere\"."));
    p.appendChild(h("p", { class: "sec" }, "2 · Scansiona il libro"));
    var cam = scanner("Inquadra il codice a barre del libro", async function (t) {
      var isbn = codiceLibro(t);
      if (!isbn) return toast("Questo non è il codice di un libro.");
      cam.pause(true); clear(res);
      try {
        var l = await sb.from("libri").select("id,titolo").eq("isbn", isbn).maybeSingle();
        if (l.error) throw l.error;
        if (!l.data) return await senzaCodice(isbn);
        await presta(l.data);
      } catch (e) { res.appendChild(h("p", { class: "msg no" }, errMsg(e))); }
      setTimeout(function () { cam.pause(false); }, 1200);
    });
    async function presta(libro) {
      var r = adulto ? await sb.rpc("presta_a_me", { libro_id: libro.id }) : await sb.rpc("presta_libro", { libro_id: libro.id, bambino_id: bimbo.id });
      if (r.error) throw r.error;
      catalogoCache = null;
      // prestito fatto: si torna all'inizio ("Chi prende il libro?") con la conferma in evidenza
      vai("scansiona", { modo: "presta", fatto: "✅ Prestito registrato: \"" + libro.titolo + "\" a " + (adulto ? "👩‍🏫 " + (S.profilo.nome || "te") : animale(c.animale).e + " " + codiceBimbo(bimbo, c)) + ". Da riportare entro il " + data(r.data.scadenza) + "." });
      toast("Prestito registrato!");
    }
    // libro catalogato senza codice a barre (es. cercato per titolo): lo si sceglie dall'elenco e gli si dà il codice
    async function senzaCodice(isbn) {
      // con isbn: libri catalogati senza codice, a cui si collega il codice letto; senza: tutti i libri, cercati per titolo
      var qy = sb.from("libri").select("id,titolo,autori,copertina").order("titolo").limit(1000);
      if (isbn) qy = qy.is("isbn", null);
      var r = await qy;
      if (r.error) throw r.error;
      var libri = r.data || [];
      if (!libri.length) { res.appendChild(h("p", { class: "msg no" }, "Questo libro non è ancora in catalogo: chiedi a una bibliotecaria di catalogarlo.")); setTimeout(function () { cam.pause(false); }, 1200); return; }
      var lista = h("div", { class: "list" });
      var filtro = h("input", { class: "i", placeholder: "Cerca il titolo…", type: "search" });
      function mostra() {
        clear(lista);
        var q = filtro.value.trim().toLowerCase();
        libri.filter(function (b) { return !q || (b.titolo + " " + b.autori).toLowerCase().indexOf(q) >= 0; }).slice(0, 30).forEach(function (b) {
          lista.appendChild(h("button", { class: "item", type: "button", style: "border:0;text-align:left;width:100%", onclick: async function () {
            if (isbn) { var c = await sb.rpc("collega_isbn", { libro_id: b.id, codice: isbn }); if (c.error) throw c.error; }
            await presta(b);
            setTimeout(function () { cam.pause(false); }, 1200);
          } }, copertina(b, "mini"), h("div", { class: "grow" }, h("b", null, b.titolo), h("span", { class: "small muted" }, b.autori || ""))));
        });
      }
      filtro.addEventListener("input", mostra);
      res.appendChild(h("div", { class: "card stack" },
        h("p", { class: "msg info", style: "margin:0" }, isbn ? "Non trovo questo codice. Il libro è stato catalogato senza codice a barre? Toccalo qui sotto: gli salvo il codice e faccio il prestito." : "Cerca il libro per titolo e toccalo: faccio il prestito."),
        filtro, lista,
        h("button", { class: "btn s", type: "button", onclick: function () { clear(res); cam.pause(false); } }, "Non è nessuno di questi")));
      mostra();
    }
    p.appendChild(cam);
    p.appendChild(h("button", { class: "btn s w", type: "button", onclick: async function () { cam.pause(true); clear(res); await senzaCodice(null); } }, "📕 Libro senza codice a barre? Cercalo per titolo"));
    p.appendChild(res);
    var suoi = h("div", { class: "list" });
    p.appendChild(h("p", { class: "sec" }, adulto ? "I tuoi libri" : "Libri di " + codiceBimbo(bimbo, c))); p.appendChild(suoi);
    p.appendChild(h("button", { class: "btn s", type: "button", onclick: function () { vai("scansiona", { modo: "presta" }); } }, adulto ? "✔ Fatto" : "✔ Fatto, prossimo bambino"));
    async function libriDi() {
      clear(suoi);
      var r = await sb.from("prestiti").select("id,scadenza,copia,copie(numero,libri(id,titolo,copertina))").eq(adulto ? "adulto" : "bambino", adulto ? S.session.user.id : bimbo.id).eq("per_adulto", adulto).is("restituito_il", null).order("prestato_il");
      if (!r.data || !r.data.length) return suoi.appendChild(h("p", { class: "small muted" }, "Nessun libro in prestito."));
      r.data.forEach(function (x) {
        var lib = x.copie && x.copie.libri || {};
        suoi.appendChild(h("div", { class: "item" }, copertina(lib, "mini"), h("div", { class: "grow" }, h("b", null, lib.titolo || "?"), statoPrestito(x)),
          h("button", { class: "btn s", type: "button", onclick: async function () { var q = await sb.rpc("restituisci", { copia_id: x.copia }); if (q.error) return toast(errMsg(q.error)); catalogoCache = null; toast("Riconsegnato!"); libriDi(); }, "aria-label": "Riconsegnato" }, "↩️")));
      });
    }
    libriDi();
    return p;
  }

  // --- riconsegna ---
  function pannelloRendi() {
    var p = h("div", { class: "stack" });
    var res = h("div", { class: "stack", "aria-live": "polite" });
    var cam = scanner("Inquadra il codice a barre del libro", async function (t) {
      clear(res);
      var b = await bimboDaCodice(t);
      if (b) return vai("scansiona", { modo: "presta", bimbo: b });
      var isbn = codiceLibro(t);
      if (!isbn) return toast("Codice non riconosciuto.");
      var l = await sb.from("libri").select("id,titolo,copertina").eq("isbn", isbn).maybeSingle();
      if (!l.data) return res.appendChild(h("p", { class: "msg no" }, "Questo libro non è in catalogo."));
      var r = await sb.from("prestiti").select("id,scadenza,copia,bambino,per_adulto,adulto_nome,copie!inner(numero,libro),bambini(numero,classe)").eq("copie.libro", l.data.id).is("restituito_il", null);
      var lista = r.data || [];
      if (!lista.length) return res.appendChild(h("p", { class: "msg info" }, "\"" + l.data.titolo + "\" non risulta in prestito (o non a una tua classe)."));
      async function rendi(x) {
        var q = await sb.rpc("restituisci", { copia_id: x.copia });
        if (q.error) return toast(errMsg(q.error));
        catalogoCache = null; clear(res); res.appendChild(h("p", { class: "msg ok" }, "✅ Riconsegnato: " + l.data.titolo + ". Inquadra il prossimo!")); elenco();
      }
      if (lista.length === 1) return rendi(lista[0]);
      res.appendChild(h("p", { class: "small muted" }, "Questo libro è in prestito a più persone: chi lo sta riportando?"));
      lista.forEach(function (x) {
        res.appendChild(h("button", { class: "item", type: "button", style: "border:0;text-align:left", onclick: function () { rendi(x); } },
          h("div", { class: "grow" }, h("b", null, chiHa(x)), statoPrestito(x))));
      });
    });
    p.appendChild(cam); p.appendChild(res);
    // oppure dall'elenco dei libri in prestito (utile per i libri senza codice a barre)
    var filtro = h("input", { class: "i", type: "search", placeholder: "Cerca il titolo o chi ce l'ha…", "aria-label": "Cerca tra i libri in prestito" });
    var lista = h("div", { class: "list" });
    var dati = [];
    p.appendChild(h("p", { class: "sec" }, "Oppure scegli dai libri in prestito"));
    p.appendChild(filtro); p.appendChild(lista);
    function mostra() {
      clear(lista);
      var q = filtro.value.trim().toLowerCase();
      var vis = dati.filter(function (x) { var lib = x.copie && x.copie.libri || {}; return !q || (lib.titolo + " " + chiHa(x)).toLowerCase().indexOf(q) >= 0; });
      if (!vis.length) lista.appendChild(h("p", { class: "small muted" }, dati.length ? "Nessun libro trovato." : "Nessun libro in prestito" + (cataloga() ? "." : " nelle tue classi.")));
      vis.slice(0, 50).forEach(function (x) {
        var lib = x.copie && x.copie.libri || {};
        lista.appendChild(h("div", { class: "item" }, copertina(lib, "mini"),
          h("div", { class: "grow" }, h("b", null, lib.titolo || "?"), h("span", { class: "small muted", style: "display:block" }, chiHa(x)), statoPrestito(x)),
          h("button", { class: "btn s ico", type: "button", title: "Riconsegna", "aria-label": "Riconsegna: " + (lib.titolo || ""), onclick: async function () {
            var q = await sb.rpc("restituisci", { copia_id: x.copia }); if (q.error) throw q.error;
            catalogoCache = null; clear(res); res.appendChild(h("p", { class: "msg ok" }, "✅ Riconsegnato: " + (lib.titolo || "libro") + "."));
            toast("Riconsegnato!"); window.scrollTo(0, 0); elenco();
          } }, "↩️")));
      });
    }
    async function elenco() {
      var r = await sb.from("prestiti").select("id,scadenza,copia,bambino,per_adulto,adulto_nome,bambini(numero,classe),copie(numero,libri(id,titolo,copertina))").is("restituito_il", null).order("scadenza");
      if (r.error) { clear(lista); return lista.appendChild(h("p", { class: "msg no" }, errMsg(r.error))); }
      dati = r.data || []; mostra();
    }
    var attesa = null;
    filtro.addEventListener("input", function () { clearTimeout(attesa); attesa = setTimeout(mostra, 200); });
    elenco();
    return p;
  }

  /* ---------- prestiti in corso ---------- */
  function vistaPrestiti() {
    var w = h("div", { class: "stack" });
    w.appendChild(top(NOMI_RUOLO[ruolo()] + " · " + (S.profilo.nome || ""), "Prestiti", "🔁"));
    w.appendChild(h("div", { class: "row" },
      h("button", { class: "btn", type: "button", onclick: function () { vai("scansiona", { modo: "presta" }); } }, "🤝 Nuovo prestito"),
      h("button", { class: "btn s", type: "button", onclick: function () { vai("scansiona", { modo: "rendi" }); } }, "↩️ Riconsegna")));
    var info = h("p", { class: "small muted", role: "status" }, "Carico…");
    var lista = h("div", { class: "list" });
    w.appendChild(info); w.appendChild(lista);
    (async function () {
      var r = await sb.from("prestiti").select("id,scadenza,copia,bambino,per_adulto,adulto_nome,bambini(numero,classe),copie(numero,libri(id,titolo,copertina))").is("restituito_il", null).order("scadenza");
      if (r.error) { info.textContent = errMsg(r.error); return; }
      var d = r.data || [], ritardo = d.filter(function (x) { return giorni(x.scadenza) < 0; }).length;
      info.textContent = d.length ? d.length + (d.length === 1 ? " libro" : " libri") + " in prestito" + (ritardo ? " · " + ritardo + " in ritardo" : "") : "Nessun libro in prestito" + (cataloga() ? "." : " nelle tue classi.");
      d.forEach(function (x) {
        var lib = x.copie && x.copie.libri || {};
        lista.appendChild(h("div", { class: "item" }, copertina(lib, "mini"),
          h("div", { class: "grow" }, h("b", null, lib.titolo || "?"), h("span", { class: "small muted", style: "display:block" }, chiHa(x)), statoPrestito(x)),
          h("button", { class: "btn s", type: "button", "aria-label": "Riconsegnato", onclick: async function (ev) {
            var q = await sb.rpc("restituisci", { copia_id: x.copia }); if (q.error) return toast(errMsg(q.error));
            catalogoCache = null; ev.target.closest(".item").remove(); toast("Riconsegnato!");
          } }, "↩️")));
      });
    })();
    return w;
  }

  /* ---------- tessere e classi ---------- */
  function tessera(b, c) {
    var cv = h("canvas", { width: "200", height: "200", "aria-hidden": "true" });
    LIB.QRCode.toCanvas(cv, QR_PREFIX + b.codice, { margin: 0, width: 200, color: { dark: "#1E1B3A" } }, function () {});
    var a = animale(c.animale);
    return h("div", { class: "tess" }, h("div", { class: "ani", "aria-hidden": "true" }, a.e), h("div", { class: "disp" }, a.n + " " + b.numero), h("small", null, nomeClasse(c)), cv);
  }
  function vistaTessere() {
    var w = h("div", { class: "stack" });
    w.appendChild(top(NOMI_RUOLO[ruolo()] + " · " + (S.profilo.nome || ""), "Tessere", "🎫"));
    if (S.opts.classe) { w.appendChild(dettaglioClasse(classe(S.opts.classe))); return w; }
    var vis = S.classi;
    w.appendChild(h("p", { class: "small muted" }, cataloga() ? "Tutte le classi della scuola. Tocca una classe per vedere i bambini e stampare le tessere." : "Spunta le tue classi: vedrai solo i bambini e i prestiti di quelle."));
    var lista = h("div", { class: "list" });
    if (!vis.length) lista.appendChild(h("p", { class: "msg info" }, "Non ci sono ancora classi. Creane una qui sotto."));
    vis.forEach(function (c) {
      var mia = S.mie.indexOf(c.id) >= 0;
      lista.appendChild(h("div", { class: "item" },
        h("span", { style: "font-size:2rem", "aria-hidden": "true" }, animale(c.animale).e),
        h("div", { class: "grow" }, h("b", null, animale(c.animale).n + " · " + breveClasse(c)), h("span", { class: "small muted" }, nomeClasse(c))),
        h("button", { class: "chip", type: "button", "aria-pressed": mia ? "true" : "false", onclick: async function () {
          var r = mia ? await sb.from("mie_classi").delete().eq("insegnante", S.session.user.id).eq("classe", c.id)
                      : await sb.from("mie_classi").insert({ insegnante: S.session.user.id, classe: c.id });
          if (r.error) return toast(errMsg(r.error));
          await caricaClassi(); disegna();
        } }, mia ? "✔ Mia" : "+ Mia"),
        (cataloga() || mia) ? h("button", { class: "btn s", type: "button", onclick: function () { vai("tessere", { classe: c.id }); } }, "Apri") : null));
    });
    w.appendChild(lista);
    w.appendChild(formClasse());
    return w;
  }
  function formClasse() {
    var usati = S.classi.map(function (c) { return c.animale; });
    var ordine = h("select", { class: "i" }, h("option", { value: "primaria" }, "Primaria"), h("option", { value: "infanzia" }, "Infanzia"), h("option", { value: "secondaria" }, "Secondaria (medie)"));
    var anno = h("select", { class: "i" });
    var sezione = h("input", { class: "i", maxlength: "20", placeholder: "A, B, Gialla…" });
    var scelto = null, grid = h("div", { class: "animals", role: "group", "aria-label": "Animale della classe" });
    function anni() {
      clear(anno); var m = MAX_ANNO[ordine.value];
      anno.disabled = !m; if (!m) anno.appendChild(h("option", { value: "" }, "—"));
      for (var i = 1; i <= m; i++) anno.appendChild(h("option", { value: i }, i + "ª"));
    }
    ordine.addEventListener("change", anni); anni();
    ANIMALI.forEach(function (a) {
      var b = h("button", { type: "button", "aria-pressed": "false", disabled: usati.indexOf(a[0]) >= 0, onclick: function () {
        scelto = a[0]; grid.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", "false"); }); b.setAttribute("aria-pressed", "true");
      } }, h("span", { "aria-hidden": "true" }, a[1]), a[2]);
      grid.appendChild(b);
    });
    var go = h("button", { class: "btn w", type: "submit" }, "Crea la classe");
    var f = h("form", { class: "card stack" }, h("h2", { class: "sec" }, "➕ Nuova classe"),
      h("div", { class: "two" }, h("label", { class: "f" }, "Scuola", ordine), h("label", { class: "f" }, "Classe", anno)),
      h("label", { class: "f" }, "Sezione", sezione), h("p", { class: "f", style: "margin:0;font-weight:800" }, "Animale della classe"), grid, go);
    f.addEventListener("submit", async function (ev) {
      ev.preventDefault();
      if (!sezione.value.trim()) return toast("Scrivi la sezione.");
      if (!scelto) return toast("Scegli l'animale della classe.");
      go.disabled = true;
      var r = await sb.from("classi").insert({ ordine: ordine.value, anno: MAX_ANNO[ordine.value] ? Number(anno.value) : null, sezione: sezione.value.trim().length === 1 ? sezione.value.trim().toUpperCase() : sezione.value.trim(), animale: scelto }).select("id").single();
      go.disabled = false;
      if (r.error) return toast(errMsg(r.error));
      if (!cataloga()) await sb.from("mie_classi").insert({ insegnante: S.session.user.id, classe: r.data.id });
      await caricaClassi(); toast("Classe creata!"); disegna();
    });
    return f;
  }
  function dettaglioClasse(c) {
    var w = h("div", { class: "stack" });
    if (!c) { w.appendChild(h("p", { class: "msg no" }, "Classe non trovata.")); return w; }
    w.appendChild(h("button", { class: "btn s", type: "button", onclick: function () { vai("tessere"); } }, "← Tutte le classi"));
    w.appendChild(h("div", { class: "card row" }, h("span", { style: "font-size:2.6rem", "aria-hidden": "true" }, animale(c.animale).e),
      h("div", { class: "grow" }, h("h2", null, animale(c.animale).n), h("p", { class: "muted", style: "margin:4px 0 0" }, nomeClasse(c)))));
    var kids = h("div", { class: "kids" }), info = h("p", { class: "small muted" }, "Carico…");
    var tutti = [];
    w.appendChild(h("div", { class: "row" },
      h("button", { class: "btn", type: "button", onclick: async function () {
        var n = await sb.rpc("nuovo_bambino", { c: c.id }); if (n.error) return toast(errMsg(n.error));
        toast("Nuova tessera: " + codiceBimbo(n.data, c)); carica();
      } }, "➕ Nuovo bambino"),
      h("button", { class: "btn s", type: "button", onclick: function () { stampa(tutti, c); } }, "🖨️ Stampa le tessere")));
    w.appendChild(info); w.appendChild(kids);
    if (cataloga() && MAX_ANNO[c.ordine]) {
      w.appendChild(h("div", { class: "card stack" }, h("h2", { class: "sec" }, "📅 Fine anno"),
        h("p", { class: "small muted", style: "margin:0" }, c.anno >= MAX_ANNO[c.ordine] ? "È l'ultimo anno: chiudendo la classe le tessere vengono archiviate e l'animale torna libero." : "La classe passa in " + (c.anno + 1) + "ª: animale, sezione e tessere restano uguali."),
        h("button", { class: "btn s", type: "button", onclick: async function () {
          var ultimo = c.anno >= MAX_ANNO[c.ordine];
          if (!confirm(ultimo ? "Chiudere la classe " + breveClasse(c) + "?" : "Far passare la classe " + breveClasse(c) + " in " + (c.anno + 1) + "ª?")) return;
          var r = await sb.from("classi").update(ultimo ? { attiva: false } : { anno: c.anno + 1 }).eq("id", c.id);
          if (r.error) return toast(errMsg(r.error));
          await caricaClassi(); toast("Fatto!"); vai("tessere");
        } }, c.anno >= MAX_ANNO[c.ordine] ? "Chiudi la classe" : "Passa in " + (c.anno + 1) + "ª")));
    }
    async function carica() {
      var r = await sb.from("bambini").select("*").eq("classe", c.id).order("numero");
      tutti = r.data || []; clear(kids);
      info.textContent = tutti.length ? tutti.length + " tessere. Il nome vero sta solo sul tuo elenco." : "Ancora nessuna tessera: nasce al primo prestito, oppure con \"Nuovo bambino\".";
      tutti.forEach(function (b) {
        kids.appendChild(h("button", { class: "kid", type: "button", onclick: function () { vai("scansiona", { modo: "presta", bimbo: b }); } }, h("span", { "aria-hidden": "true" }, animale(c.animale).e), codiceBimbo(b, c)));
      });
    }
    carica();
    return w;
  }
  function stampa(lista, c) {
    if (!lista.length) return toast("Non ci sono tessere da stampare.");
    var da = prompt("Stampo le tessere dal numero… (lascia 1 per tutte)", "1");
    if (da === null) return;
    var n = Math.max(1, Number(da) || 1);
    var pr = clear(document.getElementById("print"));
    lista.filter(function (b) { return b.numero >= n; }).forEach(function (b) { pr.appendChild(tessera(b, c)); });
    setTimeout(function () { window.print(); }, 300);
  }

  /* ---------- altro: account, utenti, impostazioni ---------- */
  function vistaAltro() {
    var w = h("div", { class: "stack" });
    w.appendChild(top(NOMI_RUOLO[ruolo()], "Altro", "⚙️"));
    var nome = h("input", { class: "i", value: S.profilo.nome || "", maxlength: "60" });
    var me = h("form", { class: "card stack" }, h("h2", { class: "sec" }, "👤 Il mio account"),
      h("p", { class: "small muted", style: "margin:0" }, S.profilo.email + " · " + NOMI_RUOLO[ruolo()]),
      h("label", { class: "f" }, "Nome", nome), h("div", { class: "row" }, h("button", { class: "btn s", type: "submit" }, "Salva il nome"), h("button", { class: "btn d", type: "button", onclick: esci }, "Esci")));
    me.addEventListener("submit", async function (ev) {
      ev.preventDefault();
      var r = await sb.from("profili").update({ nome: nome.value.trim() }).eq("id", S.session.user.id);
      if (r.error) return toast(errMsg(r.error));
      S.profilo.nome = nome.value.trim(); toast("Salvato!");
    });
    w.appendChild(me);
    if (admin()) { w.appendChild(pannelloImpostazioni()); w.appendChild(pannelloUtenti()); w.appendChild(pannelloPulizia()); }
    w.appendChild(h("div", { class: "card stack" }, h("h2", { class: "sec" }, "🔒 Privacy dei bambini"),
      h("p", { class: "small", style: "margin:0" }, "Nell'app i bambini non hanno nome: solo l'animale della classe e un numero. Tieni il tuo elenco \"codice = nome\" su carta o nel registro, mai qui.")));
    return w;
  }
  function pannelloImpostazioni() {
    var box = h("div", { class: "card stack" }, h("h2", { class: "sec" }, "🏫 Impostazioni della scuola"), h("p", { class: "small muted" }, "Carico…"));
    (async function () {
      var r = await sb.from("impostazioni").select("*").eq("id", 1).maybeSingle();
      if (r.error || !r.data) { box.lastChild.textContent = errMsg(r.error || "Impostazioni non trovate"); return; }
      box.lastChild.remove();
      var nomeS = h("input", { class: "i", value: r.data.nome_scuola, maxlength: "80" });
      var cod = h("input", { class: "i", value: r.data.codice_scuola, maxlength: "16", style: "text-transform:uppercase;font-weight:800;letter-spacing:.1em" });
      var gg = h("input", { class: "i", type: "number", min: "1", max: "120", value: r.data.giorni_prestito });
      var adm = h("textarea", { class: "i", rows: "3", placeholder: "es. dirigente@istituto.edu.it", style: "resize:vertical" });
      adm.value = (r.data.email_amministratori || []).join("\n");
      var f = h("form", { class: "stack" }, h("label", { class: "f" }, "Nome della scuola", nomeS),
        h("label", { class: "f" }, "Codice della scuola", cod, h("span", { class: "small muted" }, "Dallo solo alle insegnanti. Se lo cambi, quello vecchio non funziona più per le nuove registrazioni.")),
        h("label", { class: "f" }, "Giorni di prestito", gg),
        h("label", { class: "f" }, "Email degli amministratori designati", adm, h("span", { class: "small muted" }, "Una per riga. Chi si registra con una di queste email diventa subito amministratore. Chi è già registrato lo promuovi da \"Utenti\" qui sotto.")),
        h("button", { class: "btn", type: "submit" }, "Salva"));
      f.addEventListener("submit", async function (ev) {
        ev.preventDefault();
        var c = cod.value.trim().toUpperCase();
        if (!/^[A-Z0-9]{8,16}$/.test(c)) return toast("Per sicurezza il codice deve avere da 8 a 16 lettere o numeri.");
        var u = await sb.from("impostazioni").update({ nome_scuola: nomeS.value.trim() || "La nostra scuola", codice_scuola: c, giorni_prestito: Number(gg.value) || 21,
          email_amministratori: adm.value.split(/[\s,;]+/).map(function (x) { return x.trim().toLowerCase(); }).filter(function (x) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x); }) }).eq("id", 1);
        toast(u.error ? errMsg(u.error) : "Salvato!");
      });
      box.appendChild(f);
    })();
    return box;
  }
  function pannelloPulizia() {
    return h("div", { class: "card stack" }, h("h2", { class: "sec" }, "🧹 Pulizia di fine anno"),
      h("p", { class: "small muted", style: "margin:0" }, "Per la privacy cancella i prestiti già restituiti da più di 12 mesi e le tessere delle classi chiuse senza libri fuori. I libri restano."),
      h("button", { class: "btn w", type: "button", onclick: async function () {
        if (!confirm("Vuoi davvero fare la pulizia? Non si può annullare.")) return;
        var r = await sb.rpc("pulizia_privacy");
        if (r.error) throw r.error;
        var d = r.data || {};
        toast("Fatto: tolti " + (d.prestiti || 0) + " prestiti vecchi e " + (d.tessere || 0) + " tessere.");
      } }, "Fai la pulizia"));
  }
  function pannelloUtenti() {
    var box = h("div", { class: "card stack" }, h("h2", { class: "sec" }, "👥 Utenti"), h("p", { class: "small muted", style: "margin:0" }, "Scegli chi può catalogare (Bibliotecaria/o) e chi gestisce tutto (Amministratore). Le nuove insegnanti entrano da sole con il codice della scuola."));
    var lista = h("div", { class: "list" }); box.appendChild(lista);
    (async function () {
      var r = await sb.rpc("elenco_utenti");
      if (r.error) return lista.appendChild(h("p", { class: "msg no" }, errMsg(r.error)));
      (r.data || []).forEach(function (u) {
        var sel = h("select", { class: "i", style: "width:auto", "aria-label": "Ruolo di " + (u.nome || u.email) },
          ["insegnante", "bibliotecario", "amministratore"].map(function (x) { return h("option", { value: x, selected: u.ruolo === x }, NOMI_RUOLO[x]); }));
        var att = h("input", { type: "checkbox", checked: u.attivo, style: "width:22px;height:22px" });
        async function salva() {
          var q = await sb.rpc("imposta_utente", { utente: u.id, nuovo_ruolo: sel.value, nuovo_attivo: att.checked });
          if (q.error) { toast(errMsg(q.error)); sel.value = u.ruolo; att.checked = u.attivo; return; }
          u.ruolo = sel.value; u.attivo = att.checked; toast("Salvato!");
        }
        sel.addEventListener("change", salva); att.addEventListener("change", salva);
        lista.appendChild(h("div", { class: "item", style: "flex-wrap:wrap" }, h("div", { class: "grow" }, h("b", null, u.nome || "(senza nome)"), h("span", { class: "small muted" }, u.email)),
          sel, h("label", { class: "row small", style: "gap:6px;font-weight:800" }, att, "Attivo")));
      });
    })();
    return box;
  }

  /* ---------- avvio ---------- */
  async function aggiornaSessione(session) {
    S.session = session || null;
    try { await caricaProfilo(); await caricaClassi(); S.erroreRete = null; }
    catch (e) { S.erroreRete = errMsg(e); }
  }
  // dopo "permessi negati" o "sessione scaduta" ricarico chi sono (es. utente disattivato o ruolo cambiato)
  var ultimoControllo = 0;
  function ricontrolla() {
    if (Date.now() - ultimoControllo < 10000) return;
    ultimoControllo = Date.now();
    setTimeout(async function () { var r = await sb.auth.getSession(); await aggiornaSessione(r.data && r.data.session); disegna(); }, 1500);
  }
  sb.auth.onAuthStateChange(function (ev, session) {
    if (ev === "PASSWORD_RECOVERY") S.recupero = true;
    if (ev === "SIGNED_IN" && /type=signup/.test(location.hash)) setTimeout(function () { toast("Email confermata! Benvenuta/o."); }, 600);
    if (ev === "SIGNED_IN" || ev === "SIGNED_OUT" || ev === "PASSWORD_RECOVERY" || ev === "USER_UPDATED") {
      setTimeout(async function () {
        await aggiornaSessione(session);
        if (ev === "SIGNED_IN" && S.vista === "accesso") S.vista = "catalogo";
        disegna();
      }, 0);
    }
  });
  (async function avvio() {
    var errLink = /error_description=([^&]+)/.exec(location.hash + "&" + location.search);
    if (errLink) {
      var d = decodeURIComponent(errLink[1].replace(/\+/g, " "));
      setTimeout(function () { toast(/expired|invalid/i.test(d) ? "Il link dell'email è scaduto o già usato: chiedine uno nuovo." : "Il link dell'email non funziona: " + d); }, 600);
      history.replaceState(null, "", location.pathname);
    }
    var hv = (location.hash || "").replace("#", "");
    if (VISTE.some(function (v) { return v[0] === hv; })) S.vista = hv;
    var r = await sb.auth.getSession();
    await aggiornaSessione(r.data && r.data.session);
    disegna();
  })();
})();
