/* Vendor FINTO per le prove: sostituisce vendor.js (Supabase, scanner, QR).
   Legge window.__CFG (preparato dalla prova): { user: 'admin'|'bib'|'ins'|'new'|null, recovery: bool, seed: {...} } */
(function () {
  "use strict";
  var CFG = window.__CFG || {};
  var seed = JSON.parse(JSON.stringify(CFG.seed || {}));
  var db = {
    impostazioni: seed.impostazioni || [], profili: seed.profili || [], classi: seed.classi || [], mie_classi: seed.mie_classi || [],
    bambini: seed.bambini || [], libri: seed.libri || [], copie: seed.copie || [], prestiti: seed.prestiti || []
  };
  db.prestiti.forEach(function (x) { if (x.per_adulto == null) x.per_adulto = false; if (x.adulto === undefined) x.adulto = null; if (x.adulto_nome === undefined) x.adulto_nome = null; });
  var accounts = seed.accounts || {};
  var nextId = 1000;
  var NOSTRE = "https://dbmbudlxtdbmcjdjcsdz.supabase.co/storage/v1/object/public/copertine/";
  function copOk(c) { return c == null || c === "" || String(c).indexOf(NOSTRE) === 0; }
  window.__functions = []; window.__removed = [];
  window.__db = db; window.__uploads = []; window.__qr = []; window.__calls = []; window.__auth = { resets: [], signups: [] };

  function wait(v) { return new Promise(function (ok) { setTimeout(function () { ok(v); }, 5); }); }
  function err(m) { return { data: null, error: { message: m }, count: null }; }
  function today() { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function addDays(s, n) { var p = s.split("-").map(Number); var d = new Date(p[0], p[1] - 1, p[2] + n); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }

  /* ---------- sessione ---------- */
  var session = null;
  function mkSession(uid) { var p = db.profili.filter(function (x) { return x.id === uid; })[0]; return { access_token: "tok-" + uid, user: { id: uid, email: p ? p.email : "" } }; }
  if (CFG.user) session = mkSession("u-" + CFG.user);
  function uid() { return session ? session.user.id : null; }
  function prof() { return db.profili.filter(function (x) { return x.id === uid(); })[0]; }
  function mioRuolo() { var p = prof(); return p && p.attivo ? p.ruolo : null; }
  function staff() { return !!mioRuolo(); }
  function catal() { return mioRuolo() === "bibliotecario" || mioRuolo() === "amministratore"; }
  function admin() { return mioRuolo() === "amministratore"; }
  function miaClasse(c) { return catal() || db.mie_classi.some(function (m) { return m.insegnante === uid() && String(m.classe) === String(c); }); }
  function byId(t, id) { return db[t].filter(function (r) { return String(r.id) === String(id); })[0]; }

  /* ---------- regole di lettura (RLS) ---------- */
  var READ = {
    impostazioni: function () { return admin(); },
    profili: function (r) { return r.id === uid() || admin(); },
    classi: function () { return staff(); },
    mie_classi: function (r) { return r.insegnante === uid() || catal(); },
    bambini: function (r) { return staff() && miaClasse(r.classe); },
    libri: function () { return staff(); },
    copie: function () { return staff(); },
    prestiti: function (r) {
      if (!staff()) return false;
      if (r.per_adulto) return r.adulto === uid() || catal();
      var b = byId("bambini", r.bambino); return !!b && miaClasse(b.classe);
    }
  };
  function visible(t) { if (!session) return []; return db[t].filter(function (r) { return READ[t](r); }); }
  var REL = { prestiti: { copie: "copia", bambini: "bambino" }, copie: { libri: "libro" } };

  /* ---------- lettore di "select" con relazioni ---------- */
  function parseCols(s) {
    var out = [], depth = 0, cur = "";
    for (var i = 0; i < s.length; i++) {
      var ch = s[i];
      if (ch === "(") depth++;
      if (ch === ")") depth--;
      if (ch === "," && depth === 0) { out.push(cur.trim()); cur = ""; } else cur += ch;
    }
    if (cur.trim()) out.push(cur.trim());
    return out.map(function (x) {
      var m = /^([a-z_]+)(!inner)?\((.*)\)$/.exec(x);
      if (m) return { embed: m[1], inner: !!m[2], cols: parseCols(m[3]) };
      return { col: x };
    });
  }
  function project(t, row, cols) {
    var o = {};
    cols.forEach(function (c) {
      if (c.col === "*") Object.assign(o, row);
      else if (c.col) o[c.col] = row[c.col];
      else {
        var fk = REL[t] && REL[t][c.embed];
        if (!fk) throw new Error("relazione sconosciuta " + t + "->" + c.embed);
        var target = visible(c.embed).filter(function (r) { return String(r.id) === String(row[fk]); })[0];
        o[c.embed] = target ? project(c.embed, target, c.cols) : null;
      }
    });
    return o;
  }
  function same(a, b) { if (a == null || b == null) return a == b; return String(a) === String(b); }
  function getPath(o, path) { return path.split(".").reduce(function (x, k) { return x == null ? undefined : x[k]; }, o); }

  /* ---------- costruttore di richieste ---------- */
  function Q(t, kind) { this.t = t; this.kind = kind; this.filters = []; this.orders = []; this.rng = null; this.cols = "*"; this.opts = {}; this.mode = null; this.returning = false; }
  Q.prototype.select = function (cols, opts) {
    if (this.kind === "insert" || this.kind === "update") { this.returning = true; this.cols = cols || "*"; return this; }
    this.cols = cols || "*"; this.opts = opts || {}; return this;
  };
  Q.prototype.eq = function (c, v) { this.filters.push({ c: c, f: function (x) { return same(x, v); } }); return this; };
  Q.prototype.is = function (c, v) { this.filters.push({ c: c, f: function (x) { return x === v || (v === null && x === undefined); } }); return this; };
  Q.prototype.in = function (c, arr) { this.filters.push({ c: c, f: function (x) { return arr.some(function (a) { return same(a, x); }); } }); return this; };
  Q.prototype.order = function (c, o) { this.orders.push({ c: c, asc: !(o && o.ascending === false) }); return this; };
  Q.prototype.range = function (a, b) { this.rng = [a, b]; return this; };
  Q.prototype.limit = function (n) { this.rng = [0, n - 1]; return this; };
  Q.prototype.maybeSingle = function () { this.mode = "maybe"; return this; };
  Q.prototype.single = function () { this.mode = "single"; return this; };
  Q.prototype.then = function (ok, ko) { var self = this; return wait().then(function () { try { return self.exec(); } catch (e) { return err(e.message); } }).then(ok, ko); };
  Q.prototype.topFilter = function (rows) {
    var fs = this.filters.filter(function (f) { return f.c.indexOf(".") < 0; });
    return rows.filter(function (r) { return fs.every(function (f) { return f.f(r[f.c]); }); });
  };
  Q.prototype.finish = function (rows) {
    var self = this;
    if (this.orders.length) rows = rows.slice().sort(function (a, b) {
      for (var i = 0; i < self.orders.length; i++) {
        var o = self.orders[i], x = a[o.c], y = b[o.c];
        if (x == y) continue;
        if (x == null) return 1; if (y == null) return -1;
        var r = (typeof x === "number" && typeof y === "number") ? x - y : String(x).localeCompare(String(y), "it");
        return o.asc ? r : -r;
      }
      return 0;
    });
    var count = rows.length;
    if (this.rng) rows = rows.slice(this.rng[0], this.rng[1] + 1);
    if (this.opts.head) return { data: null, error: null, count: count };
    if (this.mode === "single") return rows.length === 1 ? { data: rows[0], error: null } : err("JSON object requested, multiple (or no) rows returned");
    if (this.mode === "maybe") return rows.length > 1 ? err("multiple rows") : { data: rows[0] || null, error: null };
    return { data: rows, error: null, count: this.opts.count ? count : null };
  };
  Q.prototype.exec = function () {
    window.__calls.push({ t: this.t, kind: this.kind });
    if (CFG.fail && CFG.fail[this.t]) return err(CFG.fail[this.t]);
    if (this.kind === "rpc") return this.rpcFn(this);
    if (this.kind === "select") {
      var self = this, cols = parseCols(this.cols);
      var rows = this.topFilter(visible(this.t)).map(function (r) { return project(self.t, r, cols); });
      // filtri sulle relazioni (es. copie.libro con copie!inner)
      this.filters.filter(function (f) { return f.c.indexOf(".") >= 0; }).forEach(function (f) {
        var emb = f.c.split(".")[0], spec = cols.filter(function (c) { return c.embed === emb; })[0];
        rows = rows.filter(function (r) { var ok = r[emb] != null && f.f(getPath(r, f.c)); if (!ok && spec && !spec.inner) { r[emb] = null; return true; } return ok; });
      });
      cols.filter(function (c) { return c.embed && c.inner; }).forEach(function (c) { rows = rows.filter(function (r) { return r[c.embed] != null; }); });
      return this.finish(rows);
    }
    if (this.kind === "insert") return this.doInsert();
    if (this.kind === "update") return this.doUpdate();
    if (this.kind === "delete") return this.doDelete();
    return err("operazione sconosciuta");
  };
  var INSERT = {
    classi: function (r) {
      if (!staff()) return "new row violates row-level security policy for table \"classi\"";
      if (["infanzia", "primaria", "secondaria"].indexOf(r.ordine) < 0) return "violates check constraint classi_ordine_check";
      if (!r.sezione || !String(r.sezione).trim()) return "violates check constraint classi_sezione_check";
      var att = db.classi.filter(function (c) { return c.attiva; });
      if (att.some(function (c) { return c.animale === r.animale; })) return "duplicate key value violates unique constraint \"classi_animale_unico\"";
      if (att.some(function (c) { return c.ordine === r.ordine && (c.anno || 0) == (r.anno || 0) && String(c.sezione).toUpperCase() === String(r.sezione).toUpperCase(); })) return "duplicate key value violates unique constraint \"classi_unica\"";
      r.attiva = true; r.anno = r.anno == null ? null : r.anno;
    },
    mie_classi: function (r) {
      if (!(r.insegnante === uid() && staff())) return "new row violates row-level security policy for table \"mie_classi\"";
      if (db.mie_classi.some(function (m) { return m.insegnante === r.insegnante && same(m.classe, r.classe); })) return "duplicate key value violates unique constraint \"mie_classi_pkey\"";
      return null;
    },
    libri: function (r) {
      if (!catal()) return "new row violates row-level security policy for table \"libri\"";
      if (r.isbn != null && !/^[0-9]{9}[0-9X]$|^[0-9]{13}$/.test(r.isbn)) return "violates check constraint libri_isbn_check";
      if (r.isbn != null && db.libri.some(function (l) { return l.isbn === r.isbn; })) return "duplicate key value violates unique constraint \"libri_isbn_key\"";
      if (!r.titolo || !String(r.titolo).trim()) return "violates check constraint libri_titolo_check";
      if ("creato_da" in r) return "permission denied for table libri";
      if (!copOk(r.copertina)) return "new row for relation \"libri\" violates check constraint \"libri_copertina_nostra\"";
      r.creato_da = uid();
      if (r.eta != null && ["infanzia", "primaria", "secondaria"].indexOf(r.eta) < 0) return "violates check constraint libri_eta_check";
      ["autori", "editore", "anno", "copertina", "posizione"].forEach(function (k) { if (r[k] == null) r[k] = ""; });
    }
  };
  var NOID = { mie_classi: 1 };
  Q.prototype.doInsert = function () {
    var t = this.t, list = Array.isArray(this.payload) ? this.payload : [this.payload], made = [];
    if (!INSERT[t]) return err("permission denied for table " + t);
    for (var i = 0; i < list.length; i++) {
      var r = Object.assign({}, list[i]);
      var e = INSERT[t](r); if (e) return err(e);
      if (!NOID[t]) r.id = ++nextId;
      r.creato_il = r.creata_il = new Date().toISOString();
      db[t].push(r); made.push(r);
    }
    if (!this.returning) return { data: null, error: null };
    var cols = parseCols(this.cols);
    return this.finish(made.map(function (r) { return project(t, r, cols); }));
  };
  var UPDATE = {
    impostazioni: { ok: function () { return admin(); }, cols: ["nome_scuola", "codice_scuola", "giorni_prestito", "email_amministratori"] },
    profili: { ok: function (r) { return r.id === uid(); }, cols: ["nome"] },
    classi: { ok: function (r) { return catal() || miaClasse(r.id); }, cols: ["anno", "sezione", "attiva"] },
    libri: { ok: function () { return catal(); }, cols: ["isbn", "titolo", "autori", "editore", "anno", "copertina", "eta", "posizione"] },
    copie: { ok: function () { return catal(); }, cols: ["stato"] }
  };
  Q.prototype.doUpdate = function () {
    var u = UPDATE[this.t], p = this.payload;
    if (!u) return err("permission denied for table " + this.t);
    for (var k in p) if (u.cols.indexOf(k) < 0) return err("permission denied for table " + this.t);
    if (this.t === "libri" && "copertina" in p && !copOk(p.copertina)) return err("new row for relation \"libri\" violates check constraint \"libri_copertina_nostra\"");
    if (this.t === "impostazioni" && p.giorni_prestito != null && (p.giorni_prestito < 1 || p.giorni_prestito > 120)) return err("violates check constraint");
    var rows = this.topFilter(visible(this.t)).filter(function (r) { return u.ok(r); });
    rows.forEach(function (r) { Object.assign(r, p); });
    return { data: null, error: null, count: rows.length };
  };
  Q.prototype.doDelete = function () {
    var t = this.t, okFn = { mie_classi: function (r) { return r.insegnante === uid() || admin(); }, libri: catal, copie: catal }[t];
    if (!okFn) return err("permission denied for table " + t);
    var rows = this.topFilter(visible(t)).filter(function (r) { return okFn(r); });
    db[t] = db[t].filter(function (r) { return rows.indexOf(r) < 0; }); window.__db[t] = db[t];
    return { data: null, error: null };
  };

  /* ---------- funzioni del database (rpc) ---------- */
  var RPC = {
    catalogo: function (q) {
      var rows = db.libri.map(function (l) {
        var cp = db.copie.filter(function (c) { return same(c.libro, l.id) && c.stato === "ok"; });
        var disp = cp.filter(function (c) { return !db.prestiti.some(function (p) { return same(p.copia, c.id) && p.restituito_il == null; }); });
        return { id: l.id, isbn: l.isbn, titolo: l.titolo, autori: l.autori, editore: l.editore, anno: l.anno, copertina: l.copertina, eta: l.eta, posizione: l.posizione || "", creato_il: l.creato_il, copie: cp.length, disponibili: disp.length };
      });
      return q.finish(rows);
    },
    entra_con_codice: function (q, a) {
      if (!uid()) return { data: false, error: null };
      if (String(a.codice || "").trim().toUpperCase() !== db.impostazioni[0].codice_scuola) return { data: false, error: null };
      prof().attivo = true; return { data: true, error: null };
    },
    imposta_utente: function (q, a) {
      if (!admin()) return err("Solo un amministratore può farlo");
      if (a.utente === uid() && (a.nuovo_ruolo !== "amministratore" || !a.nuovo_attivo)) return err("Non puoi togliere i poteri a te stessa");
      var p = byId("profili", a.utente); if (p) { p.ruolo = a.nuovo_ruolo; p.attivo = a.nuovo_attivo; }
      return { data: null, error: null };
    },
    pulizia_privacy: function () {
      if (!admin()) return err("Solo un amministratore può farlo");
      var lim = Date.now() - 365 * 86400000, np = 0, nb = 0;
      db.prestiti = db.prestiti.filter(function (p) { var v = p.restituito_il && new Date(p.restituito_il).getTime() < lim; if (v) np++; return !v; });
      db.bambini = db.bambini.filter(function (b) {
        var c = byId("classi", b.classe), v = c && !c.attiva && !db.prestiti.some(function (p) { return same(p.bambino, b.id) && p.restituito_il == null; });
        if (v) nb++; return !v;
      });
      window.__db.prestiti = db.prestiti; window.__db.bambini = db.bambini;
      return { data: { prestiti: np, tessere: nb }, error: null };
    },
    elenco_utenti: function () { return { data: admin() ? db.profili.slice() : [], error: null }; },
    nuovo_bambino: function (q, a) {
      if (!staff()) return err("Non hai i permessi");
      var c = byId("classi", a.c); if (!c || !c.attiva) return err("Classe non trovata");
      var max = db.bambini.filter(function (b) { return same(b.classe, a.c); }).reduce(function (m, b) { return Math.max(m, b.numero); }, 0);
      var b = { id: ++nextId, classe: c.id, numero: max + 1, codice: "k" + Math.random().toString(16).slice(2, 13), creato_il: new Date().toISOString() };
      db.bambini.push(b); return { data: Object.assign({}, b), error: null };
    },
    aggiungi_copia: function (q, a) {
      if (!catal()) return err("Non hai i permessi");
      if (!byId("libri", a.l)) return err("insert or update on table \"copie\" violates foreign key constraint");
      var max = db.copie.filter(function (c) { return same(c.libro, a.l); }).reduce(function (m, c) { return Math.max(m, c.numero); }, 0);
      var c = { id: ++nextId, libro: Number(a.l), numero: max + 1, stato: "ok" }; db.copie.push(c);
      return { data: Object.assign({}, c), error: null };
    },
    presta: function (q, a) {
      if (!staff()) return err("Non hai i permessi");
      var b = byId("bambini", a.bambino_id); if (!b) return err("Tessera non trovata");
      if (!miaClasse(b.classe)) return err("Questa tessera non è di una tua classe");
      var c = byId("copie", a.copia_id); if (!c || c.stato !== "ok") return err("Questa copia non si può prestare");
      if (db.prestiti.some(function (p) { return same(p.copia, a.copia_id) && p.restituito_il == null; })) return err("Questa copia è già in prestito");
      var p = { id: ++nextId, copia: c.id, bambino: b.id, per_adulto: false, adulto: null, adulto_nome: null, insegnante: uid(), prestato_il: new Date().toISOString(), scadenza: addDays(today(), db.impostazioni[0].giorni_prestito), restituito_il: null };
      db.prestiti.push(p); return { data: Object.assign({}, p), error: null };
    },
    presta_libro: function (q, a) {
      if (!staff()) return err("Non hai i permessi");
      var b = byId("bambini", a.bambino_id); if (!b) return err("Tessera non trovata");
      if (!miaClasse(b.classe)) return err("Questa tessera non è di una tua classe");
      var cp = db.copie.filter(function (c) { return same(c.libro, a.libro_id) && c.stato === "ok" && !db.prestiti.some(function (p) { return same(p.copia, c.id) && p.restituito_il == null; }); })
        .sort(function (x, y) { return x.numero - y.numero; })[0];
      if (!cp) return err("Tutte le copie di questo libro sono in prestito");
      return RPC.presta(q, { copia_id: cp.id, bambino_id: a.bambino_id });
    },
    presta_a_me: function (q, a) {
      if (!staff()) return err("Non hai i permessi");
      var cp = db.copie.filter(function (c) { return same(c.libro, a.libro_id) && c.stato === "ok" && !db.prestiti.some(function (p) { return same(p.copia, c.id) && p.restituito_il == null; }); })
        .sort(function (x, y) { return x.numero - y.numero; })[0];
      if (!cp) return err("Tutte le copie di questo libro sono in prestito");
      var nome = String(prof().nome || "").trim() || "Insegnante";
      var p = { id: ++nextId, copia: cp.id, bambino: null, per_adulto: true, adulto: uid(), adulto_nome: nome, insegnante: uid(), prestato_il: new Date().toISOString(), scadenza: addDays(today(), db.impostazioni[0].giorni_prestito), restituito_il: null };
      db.prestiti.push(p); return { data: Object.assign({}, p), error: null };
    },
    copie_libro: function (q, a) {
      if (!session) return err("permission denied for function copie_libro");
      if (!staff()) return { data: [], error: null };
      var rows = db.copie.filter(function (c) { return same(c.libro, a.libro_id); }).sort(function (x, y) { return x.numero - y.numero; }).map(function (c) {
        var p = db.prestiti.filter(function (x) { return same(x.copia, c.id) && x.restituito_il == null; })[0];
        var b = p && !p.per_adulto ? byId("bambini", p.bambino) : null, vede = b && miaClasse(b.classe);
        return { copia: c.id, numero: c.numero, stato: c.stato, in_prestito: !!p, scadenza: p ? p.scadenza : null,
          bambino_numero: vede ? b.numero : null, classe: vede ? b.classe : null, adulto_nome: p && p.per_adulto ? (p.adulto_nome || "Insegnante") : null };
      });
      return { data: rows, error: null };
    },
    segna_copia: function (q, a) {
      if (!catal()) return err("Non hai i permessi");
      if (["ok", "persa", "rovinata"].indexOf(a.nuovo) < 0) return err("Stato non valido");
      if (a.nuovo !== "ok") db.prestiti.forEach(function (p) { if (same(p.copia, a.copia_id) && p.restituito_il == null) p.restituito_il = new Date().toISOString(); });
      var c = byId("copie", a.copia_id); if (c) c.stato = a.nuovo;
      return { data: null, error: null };
    },
    togli_copia: function (q, a) {
      if (!catal()) return err("Non hai i permessi");
      if (db.prestiti.some(function (p) { return same(p.copia, a.copia_id) && p.restituito_il == null; })) return err("Questa copia è in prestito: prima registra la riconsegna.");
      db.copie = db.copie.filter(function (c) { return !same(c.id, a.copia_id); }); window.__db.copie = db.copie;
      return { data: null, error: null };
    },
    togli_libro: function (q, a) {
      if (!catal()) return err("Non hai i permessi");
      var ids = db.copie.filter(function (c) { return same(c.libro, a.libro_id); }).map(function (c) { return c.id; });
      if (db.prestiti.some(function (p) { return ids.indexOf(p.copia) >= 0 && p.restituito_il == null; })) return err("Una copia di questo libro è in prestito: prima registra la riconsegna.");
      var l = byId("libri", a.libro_id); if (!l) return { data: "", error: null };
      db.libri = db.libri.filter(function (x) { return x !== l; }); window.__db.libri = db.libri;
      // on delete cascade: copie e loro prestiti chiusi
      db.prestiti = db.prestiti.filter(function (p) { return ids.indexOf(p.copia) < 0; }); window.__db.prestiti = db.prestiti;
      db.copie = db.copie.filter(function (c) { return ids.indexOf(c.id) < 0; }); window.__db.copie = db.copie;
      return { data: l.copertina || "", error: null };
    },
    collega_isbn: function (q, a) {
      if (!staff()) return err("Non hai i permessi");
      if (!/^[0-9]{13}$/.test(String(a.codice || ""))) return err("Codice non valido");
      if (db.libri.some(function (l) { return l.isbn === a.codice; })) return err("Questo libro è già in catalogo.");
      var l = byId("libri", a.libro_id); if (!l || l.isbn != null) return err("Questo libro ha già un codice.");
      l.isbn = a.codice; return { data: null, error: null };
    },
    restituisci: function (q, a) {
      if (!staff()) return err("Non hai i permessi");
      var found = false;
      db.prestiti.forEach(function (p) { if (same(p.copia, a.copia_id) && p.restituito_il == null) { p.restituito_il = new Date().toISOString(); found = true; } });
      return { data: found, error: null };
    }
  };

  /* ---------- autenticazione ---------- */
  var listeners = [];
  function emit(ev) { var s = session; listeners.forEach(function (cb) { setTimeout(function () { cb(ev, s); }, 0); }); }
  var auth = {
    getSession: function () { return wait({ data: { session: session }, error: null }); },
    onAuthStateChange: function (cb) {
      listeners.push(cb);
      setTimeout(function () { cb("INITIAL_SESSION", session); if (CFG.recovery) cb("PASSWORD_RECOVERY", session); }, 0);
      return { data: { subscription: { unsubscribe: function () {} } } };
    },
    signInWithPassword: function (o) {
      var a = accounts[String(o.email || "").toLowerCase()];
      if (!a || a.password !== o.password) return wait({ data: { user: null, session: null }, error: { message: "Invalid login credentials" } });
      if (!a.confirmed) return wait({ data: { user: null, session: null }, error: { message: "Email not confirmed" } });
      session = mkSession(a.uid); emit("SIGNED_IN");
      return wait({ data: { user: session.user, session: session }, error: null });
    },
    signUp: function (o) {
      var email = String(o.email || "").toLowerCase();
      window.__auth.signups.push(o);
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return wait({ data: {}, error: { message: "Unable to validate email address: invalid format" } });
      if (accounts[email]) return wait({ data: {}, error: { message: "User already registered" } });
      if (String(o.password || "").length < 6) return wait({ data: {}, error: { message: "Password should be at least 6 characters." } });
      var id = "u-" + (++nextId), meta = (o.options && o.options.data) || {};
      accounts[email] = { password: o.password, uid: id, confirmed: false };
      var designato = (db.impostazioni[0].email_amministratori || []).some(function (x) { return String(x).toLowerCase() === email; });
      db.profili.push({ id: id, email: email, nome: String(meta.nome || "").slice(0, 60), ruolo: designato ? "amministratore" : "insegnante", attivo: designato || String(meta.codice_scuola || "").toUpperCase() === db.impostazioni[0].codice_scuola, creato_il: new Date().toISOString() });
      return wait({ data: { user: { id: id, email: email }, session: null }, error: null });
    },
    signOut: function () { session = null; emit("SIGNED_OUT"); return wait({ error: null }); },
    resetPasswordForEmail: function (email, o) { window.__auth.resets.push({ email: email, o: o }); return wait({ data: {}, error: null }); },
    updateUser: function (o) {
      if (!session) return wait({ data: {}, error: { message: "Auth session missing!" } });
      if (o.password != null && String(o.password).length < 6) return wait({ data: {}, error: { message: "Password should be at least 6 characters." } });
      window.__auth.newPassword = o.password; emit("USER_UPDATED");
      return wait({ data: { user: session.user }, error: null });
    },
    signInWithOAuth: function () { return wait({ data: {}, error: { message: "not in tests" } }); }
  };

  /* ---------- storage ---------- */
  var storage = {
    from: function (bucket) {
      return {
        upload: function (path, blob, opts) {
          if (CFG.failUpload) return wait({ data: null, error: { message: CFG.failUpload } });
          if (!catal()) return wait({ data: null, error: { message: "new row violates row-level security policy" } });
          (window.__uploadBlobs = window.__uploadBlobs || []).push(blob);
          window.__uploads.push({ bucket: bucket, path: path, size: blob && blob.size, type: (opts && opts.contentType) || (blob && blob.type) });
          return wait({ data: { path: path }, error: null });
        },
        getPublicUrl: function (path) { return { data: { publicUrl: "https://dbmbudlxtdbmcjdjcsdz.supabase.co/storage/v1/object/public/" + bucket + "/" + path } }; },
        remove: function (paths) {
          if (!catal()) return wait({ data: null, error: { message: "new row violates row-level security policy" } });
          paths.forEach(function (x) { window.__removed.push(x); }); return wait({ data: [], error: null });
        }
      };
    }
  };

  function createClient() {
    return {
      auth: auth, storage: storage,
      functions: { invoke: function (name, o) { window.__functions.push({ name: name, body: o && o.body }); return wait({ data: { url: null }, error: null }); } },
      from: function (t) {
        if (!db[t]) throw new Error("tabella sconosciuta " + t);
        return {
          select: function (c, o) { return new Q(t, "select").select(c, o); },
          insert: function (p) { var q = new Q(t, "insert"); q.payload = p; return q; },
          update: function (p) { var q = new Q(t, "update"); q.payload = p; return q; },
          delete: function () { return new Q(t, "delete"); }
        };
      },
      rpc: function (name, args) {
        var q = new Q(name, "rpc");
        q.rpcFn = function (qq) { if (!RPC[name]) return err("function " + name + " does not exist"); return RPC[name](qq, args || {}); };
        return q;
      }
    };
  }

  /* ---------- scanner finto ---------- */
  window.__scanCb = null; window.__scanGen = 0;
  function BrowserMultiFormatReader(hints, opts) { this.hints = hints; this.opts = opts; }
  BrowserMultiFormatReader.prototype.decodeFromConstraints = function (c, video, cb) {
    window.__scanCb = cb; window.__scanGen++;
    return Promise.resolve({ stop: function () { if (window.__scanCb === cb) window.__scanCb = null; } });
  };
  window.__scan = function (text) {
    if (!window.__scanCb) throw new Error("scanner non attivo");
    window.__scanCb({ getText: function () { return text; } });
  };

  /* ---------- QR finto ---------- */
  var QRCode = {
    toCanvas: function (cv, text, opts, cb) {
      try { cv.setAttribute("data-qr", text); var g = cv.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, 20, 20); } catch (e) {}
      window.__qr.push(text); if (cb) cb(null);
    }
  };

  window.LIB = {
    createClient: createClient, BrowserMultiFormatReader: BrowserMultiFormatReader,
    DecodeHintType: { POSSIBLE_FORMATS: 2, TRY_HARDER: 3 },
    BarcodeFormat: { EAN_13: 7, EAN_8: 6, UPC_A: 14, QR_CODE: 11 },
    QRCode: QRCode
  };
})();
