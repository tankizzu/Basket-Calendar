(function () {
  var A = window.Android || null; // ponte nativo (assente nell'anteprima da browser)
  var REPO = "tankizzu/Basket-Calendar";
  var DATA_URL = "https://raw.githubusercontent.com/" + REPO + "/main/app/src/main/assets/www/data.js";
  var RELEASE_URL = "https://api.github.com/repos/" + REPO + "/releases/latest";
  var BASE, TM, MIE;
  var CFG = window.APP_CONFIG || { club: null, nome: "Calendari Basket", apk: "CalendariBasket" };
  // Nuova grafica (v2): attiva con APP_CONFIG.design = 2 oppure, per provarla, localStorage "design" = "2".
  var V2 = CFG.design === 2 || (function () { try { return localStorage.getItem("design") === "2"; } catch (e) { return false; } })();
  if (V2) document.body.classList.add("v2");
  var REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Versione di un solo club: tiene solo le sue squadre e toglie i dati personali (ruoli, tabellini).
  // Versione con squadre scelte (CFG.squadre, anche di club diversi): stesse regole, tutte tra «Le mie».
  function perClub(b) {
    var scelte = CFG.squadre || null;
    if (!CFG.club && !scelte) return b;
    var keep = {};
    var squadre = b.squadre.filter(function (t) { return scelte ? scelte.indexOf(t.id) >= 0 : t.club === CFG.club; }).map(function (t) {
      keep[t.id] = true;
      var c = JSON.parse(JSON.stringify(t));
      c.mia = !!scelte; delete c.ruolo; delete c.nota; delete c.spentiDiDefault;
      return c;
    });
    var out = {};
    Object.keys(b).forEach(function (k) { out[k] = b[k]; });
    out.squadre = squadre;
    out.partite = b.partite.filter(function (g) { return keep[g.team]; }).map(function (g) {
      var c = JSON.parse(JSON.stringify(g)); if (!CFG.tabellini) delete c.tabellino; return c;
    });
    out.allenamenti = (b.allenamenti || []).filter(function (r) { return keep[r.team]; });
    return out;
  }
  function setBase(b) {
    BASE = perClub(b);
    TM = Logic.teamMap(BASE);
    if (typeof edits !== "undefined" && edits) cleanLocalCopies();
    computeMie();
    // senza allenamenti nei dati: nascondo filtri, pause e conflitti che li riguardano
    document.body.classList.toggle("no-train", !(BASE.allenamenti || []).length);
  }
  // «Le mie»: quelle scelte in Impostazioni, altrimenti quelle indicate nei dati.
  function computeMie() {
    var ids = BASE.squadre.map(function (t) { return t.id; });
    var scelte = typeof settings !== "undefined" && settings && Array.isArray(settings.mie) ? settings.mie.filter(function (id) { return ids.indexOf(id) >= 0; }) : null;
    MIE = scelte && scelte.length ? scelte : CFG.club ? ids :
      BASE.squadre.filter(function (t) { return t.mia; }).map(function (t) { return t.id; });
  }
  // Dati: quelli scaricati più di recente, se più nuovi di quelli inclusi nell'app.
  (function () {
    var bundled = window.BASKET_DATA, cached = null;
    try { cached = JSON.parse((A ? A.getStore("remoteData") : localStorage.getItem("remoteData")) || "null"); } catch (e) {}
    setBase(cached && (cached.rev || 0) > (bundled.rev || 0) ? cached : bundled);
  })();
  var MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];

  var settings = Logic.mergeSettings(BASE, loadJSON("settings"));
  computeMie();
  var edits = loadJSON("edits") || {};
  ["mod", "ris", "foto", "tab", "pres", "live", "inc", "borsa", "nota"].forEach(function (k) { edits[k] = edits[k] || {}; });
  ["add", "del"].forEach(function (k) { edits[k] = edits[k] || []; });
  // Copie locali di risultato e tabellino che i dati ufficiali hanno già (o hanno più complete):
  // le tolgo, così un aggiornamento ufficiale (es. un giocatore aggiunto) si vede anche su questo telefono.
  function sameRow(a, b) { return +a.n === +b.n && (a.p === null ? null : +a.p) === (b.p === null || b.p === undefined ? null : +b.p) && (+a.f || 0) === (+b.f || 0); }
  function tabCoveredBy(local, off) {
    return !!(off && off.length && local.every(function (r) { return off.some(function (o) { return sameRow(r, o); }); }));
  }
  function cleanLocalCopies() {
    if (!BASE) return false;
    var changed = false, byId = {};
    BASE.partite.forEach(function (g) { byId[g.id] = g; });
    Object.keys(edits.tab).forEach(function (id) {
      var g = byId[id];
      if (g && tabCoveredBy(edits.tab[id] || [], g.tabellino)) { delete edits.tab[id]; changed = true; }
    });
    Object.keys(edits.ris).forEach(function (id) {
      var g = byId[id], r = edits.ris[id];
      if (g && g.risultato && r && +r.casa === +g.risultato.casa && +r.ospite === +g.risultato.ospite &&
          (!r.parziali || !r.parziali.length || JSON.stringify(r.parziali) === JSON.stringify(g.risultato.parziali || []))) { delete edits.ris[id]; changed = true; }
    });
    if (changed) storeJSON("edits", edits);
    return changed;
  }
  cleanLocalCopies();
  var DATA;
  var now0 = new Date();
  var ui = {
    view: "partite", scope: "mie", teams: {}, showPast: false, showTrain: true, incPast: false,
    month: { y: now0.getFullYear(), m: now0.getMonth() }, selDay: null, editId: null
  };

  // ---------- Archiviazione ----------
  function loadJSON(key) {
    try {
      var raw = A ? (key === "settings" ? A.getSettings() : A.getStore(key)) : localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }
  function storeJSON(key, obj) {
    var raw = JSON.stringify(obj);
    try {
      if (!A) localStorage.setItem(key, raw);
      else if (key === "settings") A.saveSettings(raw);
      else A.setStore(key, raw);
    } catch (e) {}
  }

  function rebuild() {
    DATA = Logic.applyEdits(BASE, edits, settings.sedeCasa, { pause: (BASE.pause || []).concat(settings.pause), ritrovo: settings.ritrovo });
    pushWidget();
  }

  // Dati per il widget nella schermata Home: prossimi impegni delle tue squadre.
  function pushWidget() {
    if (!A || !A.setWidget) return;
    var now = Date.now();
    var items = DATA.partite.filter(function (g) {
      return MIE.indexOf(g.team) >= 0 && Logic.isActive(g) && Logic.toDate(g.data, g.ora).getTime() > now - 3600000;
    }).slice(0, 12).map(function (g) {
      var t = TM[g.team];
      return {
        at: Logic.toDate(g.data, g.ora).getTime(), giorno: Logic.dayLabel(g.data).replace(/ \d{4}$/, ""), ora: g.ora,
        titolo: Logic.isTraining(g) ? Logic.matchTitle(g) : Logic.teamLabel(t) + " · " + Logic.matchTitle(g),
        club: t.club, sotto: (g.ritrovo ? "Ritrovo " + g.ritrovo + " · " : "") + (g.sede || "")
      };
    });
    try { A.setWidget(JSON.stringify(items)); } catch (e) {}
  }

  function saveSettings() { storeJSON("settings", settings); rebuild(); reschedule(); }

  function saveEdits() {
    storeJSON("edits", edits);
    rebuild();
    renderAll();
    reschedule();
    sync(true);
  }

  function reschedule() {
    if (!A) return;
    var rem = Logic.buildReminders(DATA, settings, new Date());
    try { A.scheduleReminders(JSON.stringify(rem)); } catch (e) {}
    renderNotifStatus(rem.length);
  }

  function logo(club) {
    return '<img class="tlogo" alt="" src="img/' + (club === "LIONS" ? "lions" : "bulldogs") + '.png">';
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function $(id) { return document.getElementById(id); }

  function openUrl(url) {
    if (A && A.openUrl) A.openUrl(url); else window.open(url, "_blank");
  }

  // ---------- Impostazioni a sezioni richiudibili (chiuse all'apertura) ----------
  // ---------- Impostazioni: dentro ogni pagina, un pulsante per sezione che apre una finestra ----------
  (function settingsSheets() {
    var n = 0;
    Array.prototype.slice.call(document.querySelectorAll("#view-impostazioni .set-page h2")).forEach(function (h) {
      var id = "set-sh-" + (++n);
      var sheet = document.createElement("div");
      sheet.className = "sheet set-sheet"; sheet.id = id;
      var title = document.createElement("h2");
      title.textContent = h.textContent;
      sheet.appendChild(title);
      var body = document.createElement("div");
      body.className = "set-sheet-body";
      sheet.appendChild(body);
      var parent = h.parentNode, node = h.nextSibling;
      // sposta il contenuto della sezione (fino al titolo successivo) nella finestra
      while (node && !(node.nodeType === 1 && (node.tagName === "H2" || node.querySelector && node.querySelector("h2")))) {
        var next = node.nextSibling; body.appendChild(node); node = next;
      }
      var close = document.createElement("button");
      close.className = "btn ghost set-sheet-close"; close.id = id + "-close"; close.textContent = "Fatto";
      sheet.appendChild(close);
      document.body.appendChild(sheet);
      var btn = document.createElement("button");
      btn.className = "set-item sub"; btn.type = "button";
      btn.innerHTML = '<span class="tx"><b></b></span><span class="chev"></span>';
      btn.querySelector("b").textContent = h.textContent;
      if (h.id) { btn.querySelector("b").id = h.id; h.removeAttribute("id"); } // titoli che cambiano testo restano aggiornabili
      parent.replaceChild(btn, h);
      btn.addEventListener("click", function () {
        FX.vibrate(6); sheet.scrollTop = 0;
        sheet.classList.add("open"); $("sheet-bg").classList.add("open");
      });
      close.addEventListener("click", function () {
        sheet.classList.remove("open"); $("sheet-bg").classList.remove("open"); renderSetSummaries();
      });
    });
    $("sheet-bg").addEventListener("click", function () {
      document.querySelectorAll(".set-sheet.open").forEach(function (x) { x.classList.remove("open"); });
    });
  })();

  // ---------- Impostazioni: menu e pagine ----------
  function openSetPage(id) {
    $("set-home").hidden = !!id;
    document.querySelectorAll("#view-impostazioni .set-page").forEach(function (p) { p.hidden = p.dataset.page !== id; });
    ui.setPage = id || null;
    if (!id) renderSetSummaries();
    window.scrollTo(0, 0);
  }
  document.querySelectorAll("#set-home [data-open]").forEach(function (b) {
    b.addEventListener("click", function () { FX.vibrate(6); openSetPage(b.dataset.open); });
  });
  document.querySelectorAll("#view-impostazioni [data-back]").forEach(function (b) {
    b.addEventListener("click", function () { openSetPage(null); });
  });
  // Tasto Indietro di Android: chiude la finestra aperta o torna al menu delle Impostazioni.
  window.appBack = function () {
    var open = document.querySelector(".sheet.open, .live.open");
    if (open) {
      var close = open.querySelector('[id$="-close"], [id$="-cancel"], #ed-cancel');
      if (close) close.click(); else { open.classList.remove("open"); $("sheet-bg").classList.remove("open"); }
      return true;
    }
    if (ui.view === "impostazioni" && ui.setPage) { openSetPage(null); return true; }
    if (ui.view !== "partite") { goView("partite"); return true; }
    return false;
  };


  // ---------- Grafica v2: piccoli aiuti di movimento ----------
  // Indicatore della barra in basso che scivola sotto la sezione attiva.
  function moveTabInd() {
    if (!V2) return;
    var bar = document.querySelector(".tabs"), on = bar && bar.querySelector("button.on");
    if (!on) return;
    var ind = bar.querySelector(".tab-ind");
    if (!ind) { ind = document.createElement("span"); ind.className = "tab-ind"; ind.setAttribute("aria-hidden", "true"); bar.appendChild(ind); }
    ind.style.width = on.offsetWidth + "px";
    ind.style.transform = "translateX(" + on.offsetLeft + "px)";
  }
  window.addEventListener("resize", moveTabInd);
  // Numeri che salgono da 0 al valore (statistiche). Solo numeri semplici ("12", "43,5").
  function countUp(root) {
    if (!V2 || REDUCED) return;
    root.querySelectorAll("[data-count]").forEach(function (el) {
      var txt = el.textContent, m = /^(\d+)(?:,(\d))?$/.exec(txt.trim());
      if (!m) return;
      var end = parseFloat(txt.replace(",", ".")), dec = m[2] ? 1 : 0, t0 = null, dur = 650;
      function step(t) {
        if (!t0) t0 = t;
        var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        el.textContent = (end * e).toFixed(dec).replace(".", ",");
        if (k < 1) requestAnimationFrame(step); else el.textContent = txt;
      }
      requestAnimationFrame(step);
    });
  }
  // Altezza della testata, per le intestazioni dei giorni che restano in cima.
  function setTopH() { var t = document.querySelector(".top"); if (t) document.documentElement.style.setProperty("--toph", t.offsetHeight + "px"); }
  if (V2) { window.addEventListener("resize", setTopH); setTimeout(function () { setTopH(); moveTabInd(); }, 0);
    // all'apertura la cascata parte mentre la schermata d'avvio sparisce (non sotto di essa)
    if (document.getElementById("splash")) document.addEventListener("splashout", function () { cascata(ui.view); }, { once: true });
    else setTimeout(function () { cascata(ui.view); }, 0);
  }

  // ---------- Stile "Scena" (grafica v2): schermata principale ----------
  // Argomenti = squadre del club (al massimo 4). Colori provvisori, da decidere con l'utente.
  // Colori delle squadre (decisi dall'utente il 18/12/2026): LIONS sfumature di verde, Bulldogs blu e giallo come il logo.
  // Toni abbastanza chiari da leggere bene il testo scuro sopra. Ogni voce: [pieno, medio, chiaro].
  var TINTE = {
    "bd-u15": ["#5C7CFF", "#7691FF", "#97ACFF"], "bd-aqu": ["#F2C500", "#F5D133", "#F8DE66"],
    "bd-eso": ["#8FA8FF", "#A5B9FF", "#BCCBFF"], "bd-all": ["#FFD84D", "#FFE07A", "#FFE9A6"],
    "li-sen": ["#3DD68C", "#6BE0A6", "#9AEAC1"], "li-u9": ["#9BDB6A", "#B0E38A", "#C6EBAB"],
    "li-u12": ["#2FC6A0", "#5ED2B5", "#8DDFCA"], "li-u10": ["#6FD36F", "#8EDC8E", "#AEE6AE"],
    "li-u14": ["#B8E35A", "#C8E97F", "#D8F0A5"], "li-u17": ["#4CBF7F", "#72CC99", "#98D9B4"],
    "li-soc": ["#8EDDB8", "#A6E4C7", "#BEEBD6"]
  };
  var TINTE_CLUB = { Bulldogs: [TINTE["bd-u15"], TINTE["bd-aqu"], TINTE["bd-eso"], TINTE["bd-all"]],
    LIONS: [TINTE["li-sen"], TINTE["li-u9"], TINTE["li-u12"], TINTE["li-u10"], TINTE["li-u14"], TINTE["li-u17"], TINTE["li-soc"]] };
  // squadre aggiunte in futuro: prendono un tono del proprio club
  function tinteDi(id) {
    if (TINTE[id]) return TINTE[id];
    var t = TM[id] || {}, L = TINTE_CLUB[t.club] || TINTE_CLUB.Bulldogs, n = 0;
    for (var k = 0; k < id.length; k++) n += id.charCodeAt(k);
    return L[n % L.length];
  }
  var sc = { arg: null, sel: null, scena: null, games: [], built: false };
  // Forma dello sfondo: un pallone da basket che cresce con il valore e respira piano.
  function formaPalla(x, w, h, t, L, C, a) {
    var R = Math.min(w, h) * (.28 + .42 * L), cx = w * .74, cy = h * .58 + Math.sin(t * 1.3) * 4 - a * 10;
    x.fillStyle = C[1]; x.beginPath(); x.arc(cx, cy, R * 1.28 * (1 + .012 * Math.sin(t * 1.1)), 0, 7); x.fill();
    x.fillStyle = C[2]; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fill();
    x.save(); x.beginPath(); x.arc(cx, cy, R, 0, 7); x.clip();
    x.strokeStyle = C[1]; x.lineWidth = Math.max(4, R * .06); x.lineCap = "round";
    x.beginPath(); x.moveTo(cx - R, cy); x.lineTo(cx + R, cy); x.stroke();
    x.beginPath(); x.moveTo(cx, cy - R); x.lineTo(cx, cy + R); x.stroke();
    x.beginPath(); x.arc(cx - R * 1.32, cy, R * 1.02, -1, 1); x.stroke();
    x.beginPath(); x.arc(cx + R * 1.32, cy, R * 1.02, Math.PI - 1, Math.PI + 1); x.stroke();
    x.restore();
  }
  // Voci del menu in alto (richiesta dell'utente 21/12/2026): "Tutte", poi le società, poi TUTTE le categorie
  // della versione (non solo "Le mie"). Chiavi: "all", "club:<nome>", oppure l'id della squadra.
  function scTeams() {
    var ids = [], clubs = [];
    DATA.partite.forEach(function (g) {
      if (Logic.isTraining(g) || ids.indexOf(g.team) >= 0) return;
      ids.push(g.team);
      if (clubs.indexOf(TM[g.team].club) < 0) clubs.push(TM[g.team].club);
    });
    var ord = BASE.squadre.map(function (t) { return t.id; });
    ids.sort(function (a, b) {
      return TM[a].club !== TM[b].club ? (TM[a].club < TM[b].club ? -1 : 1) :
        (TM[b].mia ? 1 : 0) - (TM[a].mia ? 1 : 0) || ord.indexOf(a) - ord.indexOf(b);
    });
    clubs.sort();
    return ["all"].concat(clubs.length > 1 ? clubs.map(function (c) { return "club:" + c; }) : [], ids);
  }
  function scLabel(k) { return k === "all" ? "Tutte" : k.indexOf("club:") === 0 ? k.slice(5) : shortTeam(TM[k]); }
  // La partita appartiene alla voce scelta? Allenamenti ed eventi seguono la loro società.
  function scMatch(g, k) {
    k = k || sc.arg;
    if (!k || k === "all") return true;
    var t = TM[g.team]; if (!t) return false;
    if (k.indexOf("club:") === 0) return t.club === k.slice(5);
    return g.team === k || (Logic.isTraining(g) && TM[k] && t.club === TM[k].club);
  }
  // Nella grafica Scena la pagina Partite si apre con la scena: il filtro scende sotto di essa.
  var filtHome = null;
  function scPlaceFilters(view) {
    if (!V2) return;
    var f = $("filters");
    if (!filtHome) filtHome = { p: f.parentNode, n: f.nextSibling };
    document.body.classList.toggle("sc-home", view === "partite");
    document.body.classList.toggle("sc-pieno", view === "partite" || view === "stats");
    if (view === "partite") $("view-partite").insertBefore(f, $("pmode"));
    else filtHome.p.insertBefore(f, filtHome.n);
  }
  // Comparsa a cascata: aprendo l'app o una schermata, gli elementi visibili entrano uno dopo l'altro dal basso.
  var CASCATA = {
    partite: ".fissa,#hero .quando,#hero .cifra,#hero .scarto,#hero .sc-sez .frase,#hero .sc-az .az,#filters,#pmode,#pane-elenco .search-row,#list .day-h,#list .game",
    calendario: ".top,#view-calendario .month-nav,#cal-grid>*,#view-calendario .legend,#view-calendario .hint,#view-calendario>.row",
    incroci: ".top,#view-incroci>*:not(.solo-personale):not(.solo-train),#view-incroci .solo-personale>*,#view-incroci .solo-train>*,#view-incroci .card",
    stats: "#stats-team,#stats .capo>p,#stats .capo .cifra,#stats .capo .scarto,#stats>.sc-sez>*,#stats>p,#view-stats>.row",
    impostazioni: ".top,#set-home .set-item,.set-page:not([hidden])>*"
  };
  function cascata(view) {
    if (!V2 || !document.body.animate || (window.Kit && window.Kit.fermo.matches)) return;
    var sel = CASCATA[view]; if (!sel) return;
    // le colonne della scena ricrescono dal basso insieme alla cascata
    var col = view === "partite" ? $("sc-c") : view === "stats" ? $("st-c") : null;
    if (col) { col.classList.remove("nasce"); void col.offsetWidth; col.classList.add("nasce"); }
    var H = window.innerHeight, k = 0, max = view === "calendario" ? 60 : 18;
    document.querySelectorAll(sel).forEach(function (el) {
      if (k >= max || !el.offsetParent && el !== document.querySelector(".fissa")) return;
      var r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > H || !r.height) return;
      // la griglia del mese arriva a onde in diagonale, il resto in fila
      var d = view === "calendario" && el.parentNode.id === "cal-grid" ? 120 + (Math.floor(k / 7) + k % 7) * 22 : k * 45;
      el.animate([{ opacity: 0, transform: "translateY(18px)" }, { opacity: 1, transform: "none" }],
        { duration: 520, delay: d, easing: "cubic-bezier(.22,1,.36,1)", fill: "backwards" });
      k++;
    });
  }
  function scArg() { return V2 ? sc.arg : null; }
  var TINTE_GRUPPO = { all: ["#A7AEBA", "#B7BDC7", "#C9CED6"], "club:LIONS": TINTE["li-sen"], "club:Bulldogs": TINTE["bd-u15"] };
  function scTinte(id) {
    if (id === "all") { // una sola società nella versione: "Tutte" prende il suo colore
      var cl = []; DATA.partite.forEach(function (g) { var c = TM[g.team] && TM[g.team].club; if (c && cl.indexOf(c) < 0) cl.push(c); });
      if (cl.length === 1 && TINTE_GRUPPO["club:" + cl[0]]) return TINTE_GRUPPO["club:" + cl[0]];
    }
    return TINTE_GRUPPO[id] || (TM[id] ? tinteDi(id) : TINTE_GRUPPO.all);
  }
  function shortTeam(t) { return t.nome.replace(/^Under\s*/i, "U"); }
  function scBuild() {
    var host = $("hero");
    var fissa = document.createElement("div"); fissa.className = "fissa";
    fissa.innerHTML = '<div class="scelta" role="group" aria-label="Squadra"><i></i></div>';
    host.parentNode.insertBefore(fissa, host);
    host.innerHTML = '<div class="eroe"><canvas aria-hidden="true"></canvas><div class="quando"><span id="sc-q"></span></div>' +
      '<div class="cifra num"><span id="sc-n">0</span><span id="sc-u"></span></div><div class="scarto" id="sc-s"></div>' +
      '<div class="colonne" id="sc-c" role="group" aria-label="Partite della stagione"></div></div>' +
      '<section class="sc-sez" data-s="prossima"><p class="frase" id="sc-f"></p><div class="sc-az" id="sc-az"></div></section>';
    sc.built = true;
    var A = {};
    BASE.squadre.forEach(function (t) { A[t.id] = { forma: "palla", tinte: tinteDi(t.id) }; });
    scTeams().forEach(function (k) { if (!A[k]) A[k] = { forma: "palla", tinte: scTinte(k) }; });
    if (window.Kit) { window.Kit.FORME.palla = formaPalla; sc.scena = new window.Kit.Scena(host.querySelector("canvas"), A, BASE.squadre[0].id); }
    // dito sulle colonne: cambia partita, con un piccolo tocco del telefono a ogni passo
    var col = $("sc-c"), drag = false;
    function pick(e) {
      var r = col.getBoundingClientRect(), n = sc.games.length; if (!n) return;
      var i = Math.max(0, Math.min(n - 1, Math.floor((e.clientX - r.left) / r.width * n)));
      if (sc.games[i].id !== sc.sel) { sc.sel = sc.games[i].id; scShow(); FX.vibrate(6); }
    }
    col.addEventListener("pointerdown", function (e) { drag = true; pick(e); });
    col.addEventListener("pointermove", function (e) { if (drag) pick(e); });
    window.addEventListener("pointerup", function () { drag = false; });
    fissa.querySelector(".scelta").addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b || b.dataset.k === sc.arg) return;
      FX.vibrate(6);
      var keep = window.Kit && window.Kit.ricorda();
      var prev = sc.arg; sc.arg = b.dataset.k; sc.sel = null;
      try { localStorage.setItem("scArg", sc.arg); } catch (er) {}
      var r = b.getBoundingClientRect(), cr = host.querySelector(".eroe").getBoundingClientRect();
      scRender([r.left + r.width / 2 - cr.left, r.top + r.height / 2 - cr.top], scTeams().indexOf(sc.arg) > scTeams().indexOf(prev) ? 1 : -1);
      renderList();
      if (keep) window.Kit.torna(keep);
    });
    if (window.Kit) window.Kit.scorri(host.querySelector(".eroe"), function () { return host.querySelectorAll(".quando,.cifra,.scarto"); }, function (d) {
      var T = scTeams(), i = T.indexOf(sc.arg) + d; return T[i];
    }, function (k) { var b = fissa.querySelector('[data-k="' + k + '"]'); if (b) b.click(); });
    scPlaceFilters(ui.view);
  }
  function renderScena() {
    if (!sc.built) scBuild();
    var T = scTeams();
    var fs = document.querySelector(".fissa");
    if (!T.length) { $("hero").hidden = true; fs.hidden = true; return; }
    $("hero").hidden = false; fs.hidden = T.length < 2;
    if (!sc.arg) { try { sc.arg = localStorage.getItem("scArg"); } catch (er) {} }
    if (T.indexOf(sc.arg) < 0) { sc.arg = T[0]; sc.sel = null; }
    scRender(null, 0);
  }
  function scRender(da, verso) {
    var T = scTeams(), host = $("hero"), sel = document.querySelector(".fissa .scelta");
    sel.innerHTML = "<i></i>" + T.map(function (id, i) {
      return '<button data-k="' + id + '" aria-pressed="' + (id === sc.arg) + '">' + esc(scLabel(id)) + "</button>";
    }).join("");
    var ix = T.indexOf(sc.arg);
    sel.style.setProperty("--n", T.length); sel.style.setProperty("--i", ix);
    // più di 4 squadre: fila che scorre di lato, la pillola scura segue la squadra scelta
    sel.classList.toggle("tante", T.length > 4);
    if (T.length > 4) { var on = sel.querySelector('[aria-pressed="true"]'); if (on) { on.classList.add("on"); slidePill(sel); } }
    host.style.setProperty("--k", scTinte(sc.arg)[0]);
    document.body.style.setProperty("--k", scTinte(sc.arg)[0]);
    if (sc.scena) sc.scena.cambia(sc.arg, da || undefined);
    var now = new Date();
    sc.games = DATA.partite.filter(function (g) { return scMatch(g) && !Logic.isTraining(g) && !g.rinvioDi; });
    // con "Tutte" o una società le partite sono tante: colonne per le ultime 12 giocate e le prossime 8
    if (!TM[sc.arg] && sc.games.length > 20) {
      var fut = sc.games.filter(function (g) { return Logic.toDate(g.data, g.ora) > now; }), pas = sc.games.filter(function (g) { return Logic.toDate(g.data, g.ora) <= now; });
      sc.games = pas.slice(-12).concat(fut.slice(0, 8));
    }
    if (!sc.sel || !findGame(sc.sel) || !sc.games.some(function (g) { return g.id === sc.sel; })) {
      var nx = sc.games.filter(function (g) { return Logic.isActive(g) && Logic.toDate(g.data, g.ora) > now; })[0];
      sc.sel = (nx || sc.games[sc.games.length - 1] || {}).id;
    }
    var max = 1;
    sc.games.forEach(function (g) { var t = TM[g.team]; if (Logic.esito(g, t)) max = Math.max(max, ourPts(g, t)); });
    var c = $("sc-c");
    c.classList.toggle("molte", sc.games.length > 10);
    c.innerHTML = sc.games.map(function (g, i) {
      var t = TM[g.team], e = Logic.esito(g, t), h = e ? Math.max(.06, ourPts(g, t) / max) : g.stato === "annullata" ? .04 : .1;
      return '<button style="--h:' + h.toFixed(3) + ';--n:' + i + '" class="' + (e ? "giocata " + e : g.stato === "annullata" ? "annullata" : "futura") + '" data-id="' + g.id + '" aria-pressed="' + (g.id === sc.sel) + '" aria-label="' + esc(Logic.dayLabel(g.data) + ", " + Logic.matchTitle(g)) + '"><i></i><span>' + Number(g.data.slice(8)) + "</span></button>";
    }).join("");
    c.classList.remove("nasce"); void c.offsetWidth; c.classList.add("nasce");
    scShow();
    if (verso && window.Kit) window.Kit.entra(host.querySelectorAll(".quando,.cifra,.scarto,.sc-sez"), verso);
  }
  function ourPts(g, t) { return g.squadraCasa === t.club ? g.risultato.casa : g.risultato.ospite; }
  function oppName(g, t) { return g.squadraCasa === t.club ? g.squadraOspite : g.squadraCasa; }
  function scShow() {
    var g = findGame(sc.sel), now = new Date();
    document.querySelectorAll("#sc-c button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.id === sc.sel)); });
    if (!g) return;
    var t = TM[g.team], e = Logic.esito(g, t), num, unit, quando, scarto, frase, L;
    // con "Tutte" o una società si dice anche di quale squadra è la partita
    var chi = TM[sc.arg] ? "" : shortTeam(t) + (sc.arg === "all" ? " " + t.club : "") + " ";
    var opp = oppName(g, t), dl = cap1(Logic.dayLabel(g.data));
    var ms = Logic.toDate(g.data, g.ora) - now;
    if (e) {
      num = ourPts(g, t); unit = "punti"; L = num / Math.max(1, ourMax());
      quando = dl; scarto = chi + (chi ? (e === "vinta" ? "vinta" : e === "persa" ? "persa" : "pari") : (e === "vinta" ? "Vinta" : e === "persa" ? "Persa" : "Pari")) + " contro " + opp + ", " + ourPts(g, t) + " a " + (ourPts(g, t) === g.risultato.casa ? g.risultato.ospite : g.risultato.casa);
      frase = (e === "vinta" ? "Vittoria" : e === "persa" ? "Sconfitta" : "Pareggio") + " " + (g.casa ? "in casa" : "in trasferta") + " contro " + opp + ".";
    } else if (g.stato === "annullata") {
      num = "0"; unit = "annullata"; L = .05; quando = dl; scarto = chi + (chi ? "contro " : "Contro ") + opp; frase = "Partita annullata contro " + opp + ".";
    } else if (ms > 0) {
      var d = Math.floor(ms / 86400000), hh = Math.floor(ms / 3600000), mm = Math.floor((ms % 3600000) / 60000);
      if (d >= 1) { num = d; unit = d === 1 ? "giorno" : "giorni"; } else { if (hh >= 1) { num = hh; unit = (hh === 1 ? "ora" : "ore") + (mm ? " e " + mm + " min" : ""); } else { num = mm; unit = "minuti"; } }
      L = 1 - Math.min(d, 14) / 14;
      quando = cap1(countdown(g, now).indexOf("Tra") === 0 ? Logic.dayLabel(g.data) + " alle " + g.ora : countdown(g, now));
      scarto = chi + (chi ? "contro " : "Contro ") + opp + ", " + (g.casa ? "in casa" : "in trasferta");
      frase = (g.casa ? "In casa" : "In trasferta") + " contro " + opp + (g.sede ? ", " + g.sede.split(" - ")[0] : "") + "." + (g.ritrovo ? " Ritrovo alle " + g.ritrovo + "." : "");
    } else {
      num = "0"; unit = "senza risultato"; L = .05; quando = dl; scarto = chi + (chi ? "contro " : "Contro ") + opp; frase = "Il risultato non è ancora stato inserito.";
    }
    $("sc-q").textContent = quando;
    var n = $("sc-n");
    if (typeof num === "number" && window.Kit) window.Kit.conta(n, num); else { n.textContent = num; n.dataset.v = 0; }
    $("sc-u").textContent = unit;
    host_cifra_len(String(num).length);
    $("sc-s").textContent = scarto;
    $("sc-f").textContent = frase;
    $("sc-az").innerHTML = '<button class="az" data-sc="share">Condividi la partita</button>' +
      (g.sede ? '<button class="az sec" data-sc="map">Apri la mappa</button>' : "") +
      '<button class="az sec" data-sc="open">Vedi la scheda</button>';
    if (sc.scena) sc.scena.livello(L);
  }
  function host_cifra_len(n) { var c = document.querySelector(".cifra"); if (c) c.classList.toggle("lunga", n > 2); }
  function ourMax() { var m = 1; sc.games.forEach(function (g) { var t = TM[g.team]; if (Logic.esito(g, t)) m = Math.max(m, ourPts(g, t)); }); return m; }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-sc]"); if (!b) return;
    var g = findGame(sc.sel); if (!g) return;
    if (b.dataset.sc === "share") openShareChoice(g.id);
    if (b.dataset.sc === "map") openUrl(g.mappa || Logic.mapsUrl(g.sede));
    if (b.dataset.sc === "open") {
      if (!ui.showPast && Logic.isPast(g, new Date())) { $("show-past").checked = true; ui.showPast = true; saveFiltri(); renderList(); renderFiltSum(); }
      var card = document.querySelector('#list .game[data-id="' + g.id + '"]');
      if (card) { card.classList.add("open"); card.scrollIntoView({ behavior: window.Kit && window.Kit.fermo.matches ? "auto" : "smooth", block: "center" }); }
    }
  });
  // Pulsantiera: si stringe scorrendo in giù, si riapre tornando su
  if (V2) {
    var lastY = 0;
    window.addEventListener("scroll", function () {
      var y = Math.max(0, window.scrollY), tabs = document.querySelector(".tabs");
      var f = document.querySelector(".fissa"); if (f) f.classList.toggle("su", y > 4);
      if (!tabs) return;
      if (y < 40 || lastY - y > 9) document.body.classList.remove("ridotta"); else if (y - lastY > 5) document.body.classList.add("ridotta");
      lastY = y;
    }, { passive: true });
  }

  // ---------- Navigazione ----------
  var VIEWS = ["partite", "calendario", "incroci", "stats", "impostazioni"];
  function goView(view) {
    if (view === ui.view) return;
    var dir = VIEWS.indexOf(view) > VIEWS.indexOf(ui.view) ? "from-right" : "from-left";
    ui.view = view;
    if (view === "impostazioni") openSetPage(null);
    document.querySelectorAll(".tabs button").forEach(function (x) { x.classList.toggle("on", x.dataset.view === view); });
    moveTabInd();
    document.querySelectorAll(".view").forEach(function (v) {
      var on = v.id === "view-" + view;
      v.classList.remove("from-right", "from-left");
      v.classList.toggle("active", on);
      if (on) v.classList.add(dir);
    });
    $("filters").classList.toggle("hidden", ["partite", "calendario"].indexOf(view) < 0);
    scPlaceFilters(view);
    if (V2) requestAnimationFrame(function () { cascata(view); });
    $("btn-add").classList.toggle("hide", ["partite", "calendario"].indexOf(view) < 0);
    if (view === "stats") renderStats();
    window.scrollTo(0, 0);
  }
  document.querySelectorAll(".tabs button").forEach(function (b) {
    b.addEventListener("click", function () { goView(b.dataset.view); });
  });
  // Scorri a destra/sinistra per cambiare scheda (nel calendario cambia mese).
  FX.swipe(document.querySelector("main"), function () {
    var i = VIEWS.indexOf(ui.view); if (i < VIEWS.length - 1) goView(VIEWS[i + 1]);
  }, function () {
    var i = VIEWS.indexOf(ui.view); if (i > 0) goView(VIEWS[i - 1]);
  }, "#cal-grid,#filters,.icon-pick,.search,#stats-team,.fissa,.eroe,.capo,.colonne,.sc-az");

  // ---------- Filtri ----------
  function scopeTeams() {
    if (ui.scope === "mie") return MIE.slice();
    return BASE.squadre.filter(function (t) {
      return ui.scope === "tutte" || t.club === ui.scope;
    }).map(function (t) { return t.id; });
  }

  // Filtri ricordati tra un'apertura e l'altra: squadre nascoste per ogni vista, vista scelta, spunte.
  var filtri = loadJSON("filtri") || {};
  filtri.nascoste = filtri.nascoste || {};
  function saveFiltri() {
    filtri.scope = ui.scope; filtri.showPast = ui.showPast; filtri.showTrain = ui.showTrain;
    storeJSON("filtri", filtri);
  }

  function renderChips() {
    var ids = scopeTeams();
    var off = filtri.nascoste[ui.scope] || [];
    ui.teams = {};
    ids.forEach(function (id) { ui.teams[id] = off.indexOf(id) < 0; });
    $("team-chips").innerHTML = ids.map(function (id) {
      var t = TM[id];
      return '<button class="chip ' + (ui.teams[id] ? "on " : "") + t.club + '" data-team="' + id + '">' + logo(t.club) + esc(Logic.teamLabel(t)) + "</button>";
    }).join("");
    document.querySelectorAll("#team-chips .chip").forEach(function (c) {
      c.addEventListener("click", function () {
        var id = c.dataset.team;
        ui.teams[id] = !ui.teams[id];
        c.classList.toggle("on", ui.teams[id]);
        filtri.nascoste[ui.scope] = scopeTeams().filter(function (x) { return !ui.teams[x]; });
        saveFiltri();
        renderFiltered(); renderFiltSum();
      });
    });
    renderFiltSum();
  }

  document.querySelectorAll("#scope button").forEach(function (b) {
    b.addEventListener("click", function () {
      ui.scope = b.dataset.scope;
      document.querySelectorAll("#scope button").forEach(function (x) { x.classList.toggle("on", x === b); });
      applyClubTheme();
      saveFiltri();
      renderChips(); renderFiltered();
    });
  });

  function applyClubTheme() {
    var club = ui.scope === "Bulldogs" || ui.scope === "LIONS" ? ui.scope : "";
    if (club) {
      document.body.dataset.club = club;
      $("club-logo").src = "img/" + (club === "LIONS" ? "lions" : "bulldogs") + ".png";
    } else delete document.body.dataset.club;
  }

  function filtered() {
    return DATA.partite.filter(function (g) { return ui.teams[g.team]; });
  }
  // Partite rinviate: restano anche alla data di prima, segnate "Rinviata" con la nuova data accanto.
  function withRinvii(list) {
    var out = list.slice();
    list.forEach(function (g) {
      if (!g.prima || g.prima.data === g.data || Logic.isTraining(g)) return;
      var r = JSON.parse(JSON.stringify(g));
      r.id = g.id + "~r"; r.rinvioDi = g.id; r.data = g.prima.data; r.ora = g.prima.ora;
      r.stato = "rinviata"; r.risultato = null; r.foto = []; r.inCorso = false; r.prima = null;
      out.push(r);
    });
    return out.sort(function (a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : a.ora < b.ora ? -1 : a.ora > b.ora ? 1 : 0; });
  }

  // ---------- Scheda partita ----------
  function badges(g) {
    var b = [];
    if (Logic.isEvent(g)) b.push('<span class="badge evento">' + esc(g.etichetta || "Evento") + "</span>");
    else if (Logic.isTraining(g)) b.push('<span class="badge">Allenamento</span>');
    else b.push(g.casa ? '<span class="badge casa">Casa</span>' : '<span class="badge">Trasferta</span>');
    if (g.stato === "annullata") b.push('<span class="badge annullata">Annullata</span>');
    if (g.rinvioDi) b.push('<span class="badge annullata">Rinviata</span>');
    if (g.stato === "recupero") b.push('<span class="badge recupero">Recupero</span>');
    var es = Logic.esito(g, TM[g.team]);
    if (es) b.push('<span class="badge esito ' + es + '">' + { vinta: "Vinta", persa: "Persa", pari: "Pari" }[es] + "</span>");
    if (g.foto && g.foto.length) b.push('<span class="badge">Referto 📷</span>');
    if (g.inCorso) b.push('<span class="badge livebadge">● In corso</span>');
    if (g.amichevole) b.push('<span class="badge amichevole">Amichevole</span>');
    if (g.presenti) b.push('<span class="badge casa">' + g.presenti.length + " presenti</span>");
    if (g.aggiunta) b.push('<span class="badge mod">Aggiunta da te</span>');
    else if (g.modificata !== undefined) b.push('<span class="badge mod">Modificata da te</span>');
    if (g.daConfermare) b.push('<span class="badge utente">Da confermare</span>');
    return '<div class="badges">' + b.join("") + "</div>";
  }

  function gameCard(g, now, showDate) {
    var t = TM[g.team];
    if (g.rinvioDi) return rinvioCard(g, now);
    var past = Logic.isPast(g, now);
    var det = [];
    if (g.giornata) det.push("Giornata/gara: " + esc(g.giornata));
    det.push("Fonte: " + esc(g.fonte));
    if (g.note) det.push(esc(g.note));
    if (g.noteUtente) det.push("Nota tua: " + esc(g.noteUtente));
    if (g.sedeDaImpostazioni) det.push("Sede presa dalla palestra di casa impostata.");
    if (g.notaAll && (g.notaAll.fatto || g.notaAll.come)) {
      if (g.notaAll.fatto) det.push("Fatto: " + esc(g.notaAll.fatto));
      if (g.notaAll.come) det.push("Com'è andata: " + esc(g.notaAll.come));
    }
    if (g.autoAnnullata) det.push(esc(g.autoAnnullata) + ". Puoi ripristinarlo con «Ripristina gara».");
    if (g.risultato && Logic.esito(g, t)) {
      if (g.risultato.parziali && g.risultato.parziali.length) det.push("Parziali: " + esc(Logic.parzialiText(g.risultato)));
      det.push("Risultato: " + esc(g.risultato.fonte || "inserito da te"));
    }
    if (t.ufficiale && !Logic.isTraining(g)) det.push('<a href="#" class="uff-link" data-url="' + esc(t.ufficiale.url) + '">Controlla sul calendario ufficiale (' + esc(t.ufficiale.nome) + ") ↗</a>");
    var prec = Logic.precedenti(DATA, g).map(function (x) {
      var e = Logic.esito(x, t);
      return "<div><span>" + esc(Logic.shortDate(x.data)) + (x.casa ? " in casa" : " fuori") + (x.amichevole ? " · amich." : "") + '</span><span class="' + (e === "vinta" ? "ok" : e === "persa" ? "ko" : "") + '">' +
        (x.squadraCasa === t.club ? x.risultato.casa + "–" + x.risultato.ospite : x.risultato.ospite + "–" + x.risultato.casa) + " " + { vinta: "V", persa: "P", pari: "=" }[e] + "</span></div>";
    }).join("");
    var photos = (g.foto || []).map(function (n) {
      return '<img class="thumb" loading="lazy" data-photo="' + esc(n) + '" src="' + esc(photoSrc(n)) + '" alt="Referto">';
    }).join("");
    var st = g.storico && g.storico.length
      ? "<div>Storico:<ul>" + g.storico.map(function (s) { return "<li>" + esc(s.testo) + "</li>"; }).join("") + "</ul></div>"
      : "";
    // azioni nell'ordine: Modifica, Condividi, Risultato e referto (o Presenze), Annulla; poi Mappa e Riepilogo
    var tr = Logic.isTraining(g);
    var act = '<div class="actions">' +
      '<button class="btn ghost" data-act="edit" data-id="' + g.id + '">Modifica</button>' +
      '<button class="btn ghost" data-act="share" data-id="' + g.id + '">Condividi</button>' +
      (!tr ? '<button class="btn ghost" data-act="result" data-id="' + g.id + '">Risultato e referto</button>' : "") +
      (tr && !Logic.isEvent(g) && g.stato !== "annullata" ? '<button class="btn ghost" data-act="pres" data-id="' + g.id + '">Presenze e note</button>' : "") +
      '<button class="btn ghost" data-act="toggle" data-id="' + g.id + '">' + (g.stato === "annullata" ? (tr ? "Ripristina" : "Ripristina gara") : (tr ? "Segna annullato" : "Segna annullata")) + "</button>" +
      (tr || g.stato === "annullata" ? "" : '<button class="btn ghost live-btn" data-act="live" data-id="' + g.id + '">' + (g.inCorso ? "● Riprendi dal vivo" : "Dal vivo") + "</button>") +
      (!tr && g.stato !== "annullata" && g.data === todayIso() ? '<button class="btn ghost follow-btn" data-act="follow" data-id="' + g.id + '">📡 Segui in diretta</button>' : "") +
      (g.sede ? '<button class="btn ghost" data-act="map" data-id="' + g.id + '">Mappa</button>' : "") +
      (Logic.esito(g, t) ? '<button class="btn ghost" data-act="recap" data-id="' + g.id + '">Riepilogo</button>' : "") +
      "</div>";
    return '<div class="card game ' + t.club + (Logic.isTraining(g) ? " training" : "") + " " + (g.stato === "annullata" ? "annullata " : "") + (past ? "past" : "") + '" data-id="' + g.id + '">' +
      '<div class="time">' + esc(g.ora) + (showDate ? '<div class="meta">' + esc(Logic.shortDate(g.data)) + "</div>" : "") + "</div>" +
      "<div>" +
      '<div class="team">' + logo(t.club) + esc(Logic.teamLabel(t)) + "</div>" +
      '<div class="match">' + esc(Logic.matchTitle(g)) + "</div>" +
      (Logic.esito(g, t) && !V2 ? '<div class="score">' + g.risultato.casa + " – " + g.risultato.ospite + "</div>" : "") +
      '<div class="meta sede">' + (g.sede ? esc(g.sede) : Logic.isEvent(g) ? "Luogo non indicato" : "Sede non indicata") + "</div>" +
      (g.ritrovo && g.stato !== "annullata" ? '<div class="rit">🕐 Ritrovo ' + esc(g.ritrovo) + (g.luogoRitrovo ? " · " + esc(g.luogoRitrovo) : "") + "</div>" : "") +
      (g.prima && !Logic.isTraining(g) ? '<div class="rinvio">🔁 ' + (g.prima.data !== g.data ? "Rinviata: era " + esc(Logic.dayLabel(g.prima.data)) + " ore " + esc(g.prima.ora) : "Orario cambiato: era alle " + esc(g.prima.ora)) + "</div>" : "") +
      badges(g) +
      '<div class="details"><div class="in"><div>' + det.map(function (d) { return "<div>" + d + "</div>"; }).join("") + "</div>" + st +
      (prec ? '<div class="prec"><b>Precedenti contro questa squadra</b>' + prec + "</div>" : "") +
      (photos ? '<div class="thumbs">' + photos + "</div>" : "") + act + "</div></div>" +
      "</div>" + (V2 && Logic.esito(g, t) ? resPill(g, t) : "") + "</div>";
  }
  function resPill(g, t) {
    var e = Logic.esito(g, t);
    return '<div class="rp ' + e + '"><b>' + g.risultato.casa + "–" + g.risultato.ospite + "</b><small>" + { vinta: "V", persa: "P", pari: "=" }[e] + "</small></div>";
  }

  // Scheda alla data di prima di una partita rinviata.
  function rinvioCard(g, now) {
    var t = TM[g.team], real = findGame(g.rinvioDi);
    return '<div class="card game rinviata ' + t.club + (Logic.isPast(g, now) ? " past" : "") + '" data-id="' + g.id + '">' +
      '<div class="time">' + esc(g.ora) + "</div><div>" +
      '<div class="team">' + logo(t.club) + esc(Logic.teamLabel(t)) + "</div>" +
      '<div class="match">' + esc(Logic.matchTitle(g)) + "</div>" +
      '<div class="rinvio">➡️ Nuova data: <b>' + esc(Logic.dayLabel(real.data)) + " · " + esc(real.ora) + "</b></div>" +
      badges(g) +
      '<div class="details"><div class="in"><div><div>Partita rinviata. Fonte: ' + esc(real.fonte) + "</div>" + (real.note ? "<div>" + esc(real.note) + "</div>" : "") + "</div>" +
      '<div class="actions"><button class="btn ghost" data-act="goto" data-id="' + real.id + '">Vai alla nuova data</button>' +
      '<button class="btn ghost" data-act="avviso" data-id="' + real.id + '">Avviso per genitori</button></div>' +
      "</div></div></div></div>";
  }

  function goToGame(id) {
    var g = findGame(id); if (!g) return;
    ui.selDay = g.data;
    var p = g.data.split("-").map(Number); ui.month = { y: p[0], m: p[1] - 1 };
    var card = document.querySelector('#list .game[data-id="' + id + '"]');
    if (card && document.querySelector("#list").offsetParent !== null) {
      card.classList.add("open"); card.scrollIntoView({ behavior: "smooth", block: "center" });
    } else { renderCalendar(); openDaySheet(); }
  }

  function bindCards(root) {
    root.querySelectorAll(".game").forEach(function (c) {
      c.addEventListener("click", function () { c.classList.toggle("open"); });
    });
    root.querySelectorAll("img[data-photo]").forEach(function (im) {
      im.addEventListener("click", function (e) { e.stopPropagation(); showPhoto(im.dataset.photo); });
    });
    root.querySelectorAll("[data-act]").forEach(function (b) {
      b.addEventListener("click", function (e) {
        e.stopPropagation();
        var g = findGame(b.dataset.id);
        if (!g) return;
        if (b.dataset.act === "goto") { closeDaySheet(); goToGame(g.id); return; }
        if (b.dataset.act === "avviso") { openAvviso(g.id); return; }
        if (b.dataset.act === "more") { b.closest(".details").classList.toggle("show-extra"); FX.vibrate(6); return; }
        if (b.dataset.act === "map") openUrl(g.mappa || Logic.mapsUrl(g.sede));
        if (b.dataset.act === "edit") openEditor(g.id);
        if (b.dataset.act === "result") openResult(g.id);
        if (b.dataset.act === "img") openImage(g.id);
        if (b.dataset.act === "live") openLive(g.id);
        if (b.dataset.act === "follow") openFollow(g.id);
        if (b.dataset.act === "recap") openRecap(g.id);
        if (b.dataset.act === "pres") openPres(g.id);
        if (b.dataset.act === "inc") openInc(g.id);
        if (b.dataset.act === "borsa") openBorsa(g.id);
        if (b.dataset.act === "share") openShareChoice(g.id);
        if (b.dataset.act === "toggle") {
          var before = snap(g);
          setMod(g.id, { stato: g.stato === "annullata" ? baseStato(g.id) : "annullata" });
          FX.vibrate(g.stato === "annullata" ? 12 : 30);
          saveEdits();
          var nowG = findGame(g.id);
          if (nowG && nowG.stato === "annullata" && !Logic.isTraining(nowG)) openAvviso(g.id, function () { proposeChange(before, snap(findGame(g.id)), "mod"); });
          else proposeChange(before, snap(nowG), "mod");
        }
      });
    });
  }

  function findGame(id) {
    for (var i = 0; i < DATA.partite.length; i++) if (DATA.partite[i].id === id) return DATA.partite[i];
    return null;
  }
  function baseGame(id) {
    var all = BASE.partite.concat(edits.add);
    for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
    return null;
  }
  function baseStato(id) {
    var b = baseGame(id);
    return b && b.stato !== "annullata" ? b.stato : "programmata";
  }

  // ---------- Partite ----------
  function dayGroups(games) {
    var out = [], idx = {};
    games.forEach(function (g) {
      if (!(g.data in idx)) { idx[g.data] = out.length; out.push({ data: g.data, partite: [] }); }
      out[idx[g.data]].partite.push(g);
    });
    return out;
  }

  function dayFlag(partite) {
    var active = partite.filter(function (g) { return Logic.isActive(g) && !Logic.isTraining(g) && !g.rinvioDi; });
    if (ui.scope === "mie") return active.length > 1 ? active.length : 0;
    var clubs = {};
    active.forEach(function (g) { clubs[TM[g.team].club] = (clubs[TM[g.team].club] || 0) + 1; });
    return Object.keys(clubs).some(function (c) { return clubs[c] > 1; }) ? active.length : 0;
  }

  function countdown(g, now) {
    var d0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var days = Math.round((Logic.toDate(g.data) - d0) / 86400000);
    if (days === 0) return "Oggi alle " + g.ora;
    if (days === 1) return "Domani alle " + g.ora;
    return "Tra " + days + " giorni";
  }

  // Iniziali dell'avversario per il "logo" nella locandina (niente loghi di altre società).
  function initials(name) {
    var skip = /^(basket|pallacanestro|under|u\d+|asd|a\.s\.d\.|ssd|bk|bc|the|di|de|del|della|\d+)$/i;
    var w = String(name).replace(/\(.*?\)/g, "").split(/[\s\-–.]+/).filter(function (x) { return x && !skip.test(x); });
    if (!w.length) w = String(name).split(/\s+/);
    return (w[0].charAt(0) + (w[1] ? w[1].charAt(0) : (w[0].charAt(1) || ""))).toUpperCase();
  }
  var heroLast = { id: null, vals: {} };
  function heroV2(next, now) {
    var t = TM[next.team], our = t.club, ms = Logic.toDate(next.data, next.ora) - now;
    var d = Math.floor(ms / 86400000), h = Math.floor((ms % 86400000) / 3600000), m = Math.floor((ms % 3600000) / 60000);
    var segs = d > 0 ? [["d", d, d === 1 ? "giorno" : "giorni"], ["h", h, "ore"], ["m", m, "min"]] : [["h", h, "ore"], ["m", m, "min"]];
    var enter = heroLast.id !== next.id;
    var cd = segs.map(function (x) {
      var changed = !enter && heroLast.vals[x[0]] !== undefined && heroLast.vals[x[0]] !== x[1];
      heroLast.vals[x[0]] = x[1];
      return '<span class="cd-seg"><span class="cd-n' + (changed ? " roll" : "") + '">' + (x[0] === "d" ? x[1] : ("0" + x[1]).slice(-2)) + "</span><small>" + x[2] + "</small></span>";
    }).join("");
    heroLast.id = next.id;
    var side = function (name, mine) {
      return '<div class="hv-side' + (mine ? " mine" : "") + '">' +
        (mine ? '<img class="hv-logo" alt="" src="img/' + (our === "LIONS" ? "lions" : "bulldogs") + '.png">' : '<span class="hv-logo hv-av">' + esc(initials(name)) + "</span>") +
        '<b class="hv-name">' + esc(name) + "</b></div>";
    };
    var oursHome = next.squadraCasa === our;
    return '<div class="hero hv2 ' + our + (enter ? " enter" : "") + '">' +
      '<div class="hv-k"><span>Prossima partita</span><span class="hv-team">' + esc(Logic.teamLabel(t)) + "</span></div>" +
      '<div class="hv-vs">' + side(next.squadraCasa, oursHome) + '<span class="hv-x">VS</span>' + side(next.squadraOspite, !oursHome) + "</div>" +
      '<div class="hv-cd">' + (d < 1 ? '<span class="live"></span>' : "") + cd + "</div>" +
      '<div class="hv-where">' + esc(cap1(countdown(next, now).indexOf("Tra") === 0 ? Logic.dayLabel(next.data) : countdown(next, now))) + (countdown(next, now).indexOf("Tra") === 0 ? " · " + esc(next.ora) : "") + (next.sede ? "<br>" + esc(next.sede) : "") + "</div>" +
      '<span class="pill">' + (next.casa ? "In casa" : "In trasferta") + (next.ritrovo ? " · ritrovo " + esc(next.ritrovo) : "") + "</span>" +
      progress(next, now) + "</div>";
  }
  function cap1(x) { return x.charAt(0).toUpperCase() + x.slice(1); }

  function renderHero() {
    var now = new Date();
    var next = filtered().filter(function (g) {
      return Logic.isActive(g) && !Logic.isTraining(g) && Logic.toDate(g.data, g.ora) > now;
    })[0];
    if (V2) { renderScena(); return; }
    if (!next) { $("hero").innerHTML = ""; heroLast.id = null; return; }
    if (V2) return;
    var t = TM[next.team];
    $("hero").innerHTML = '<div class="hero ' + t.club + '"><img class="logo" alt="" src="img/' + (t.club === "LIONS" ? "lions" : "bulldogs") + '.png"><div class="k">Prossima partita · ' + esc(Logic.teamLabel(t)) + "</div>" +
      '<div class="when">' + liveCountdown(next, now) + "</div>" +
      '<div class="what">' + esc(Logic.matchTitle(next)) + "</div>" +
      '<div class="where">' + esc(Logic.dayLabel(next.data)) + " · " + esc(next.ora) + (next.sede ? " · " + esc(next.sede) : "") + "</div>" +
      '<span class="pill">' + (next.casa ? "In casa" : "In trasferta") + (next.ritrovo ? " · ritrovo " + esc(next.ritrovo) : "") + "</span>" +
      progress(next, now) +
      "</div>";
  }

  // Sotto le 24 ore: conto alla rovescia in ore e minuti.
  function liveCountdown(g, now) {
    var ms = Logic.toDate(g.data, g.ora) - now;
    if (ms > 24 * 3600000) return esc(countdown(g, now));
    var h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000);
    return '<span class="live-wrap"><span class="live"></span>Mancano ' + (h ? h + " h " : "") + m + " min</span>";
  }

  // Barra che si riempie nelle 24 ore prima del ritrovo (o della gara).
  function progress(g, now) {
    var target = Logic.toDate(g.data, g.ritrovo || g.ora).getTime();
    var left = target - now.getTime();
    if (left > 24 * 3600000) return "";
    var pct = left <= 0 ? 100 : 100 - left / (24 * 3600000) * 100;
    var lbl = left <= 0 ? (g.ritrovo ? "È ora del ritrovo" : "Si gioca!") :
      (g.ritrovo ? "Al ritrovo delle " + g.ritrovo : "All'inizio");
    return '<div class="prog"><i style="width:' + pct.toFixed(1) + '%"></i></div><div class="prog-l">' + esc(lbl) + "</div>";
  }
  setInterval(function () { if (ui.view === "partite" && !document.hidden) renderHero(); }, 30000);

  function renderList() {
    renderHero();
    var now = new Date();
    var q = (ui.q || "").trim().toLowerCase();
    var games = withRinvii(V2 ? DATA.partite.filter(function (g) { return scMatch(g); }) : filtered()).filter(function (g) {
      if (q) {
        var hay = [Logic.matchTitle(g), g.sede, Logic.teamLabel(TM[g.team]), g.noteUtente, g.note, Logic.dayLabel(g.data)].join(" ").toLowerCase();
        return hay.indexOf(q) >= 0; // con la ricerca mostro anche le partite passate
      }
      return (ui.showPast || !Logic.isPast(g, now)) && (ui.showTrain || !Logic.isTraining(g) || Logic.isEvent(g));
    });
    var el = $("list");
    var groups = dayGroups(games);
    if (!groups.length) { el.innerHTML = '<p class="empty">Nessuna partita per i filtri scelti.</p>'; return; }
    if (V2) {
      var today = todayIso(), tom = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      var tomIso = tom.getFullYear() + "-" + ("0" + (tom.getMonth() + 1)).slice(-2) + "-" + ("0" + tom.getDate()).slice(-2);
      var gl = dayGroups(games);
      el.innerHTML = gl.length ? gl.map(function (d) {
        var f = dayFlag(d.partite);
        var lbl = d.data === today ? "Oggi, " : d.data === tomIso ? "Domani, " : "";
        return '<div class="day"><h3 class="day-h">' + lbl + esc(Logic.dayLabel(d.data)) + (f ? ' <span class="flag">' + f + " gare</span>" : "") + "</h3>" +
          d.partite.map(function (g) { return gameCard(g, now); }).join("") + "</div>";
      }).join("") : '<p class="empty">Nessun impegno per questa squadra con i filtri scelti.</p>';
      bindCards(el);
      return;
    }
    el.innerHTML = groups.map(function (d, i) {
      var f = dayFlag(d.partite);
      return '<div class="day stag" style="--i:' + Math.min(i, 12) + '"><div class="day-h">' + esc(Logic.dayLabel(d.data)) +
        (f ? ' <span class="flag">' + f + " gare</span>" : "") + "</div>" +
        d.partite.map(function (g) { return gameCard(g, now); }).join("") + "</div>";
    }).join("");
    bindCards(el);
  }
  $("show-past").addEventListener("change", function (e) { ui.showPast = e.target.checked; saveFiltri(); renderList(); renderFiltSum(); });
  $("show-train").addEventListener("change", function (e) { ui.showTrain = e.target.checked; saveFiltri(); renderList(); renderCalendar(); renderFiltSum(); });

  // Filtri chiusi in una lista a comparsa: in vista resta solo il riassunto.
  function renderFiltSum() {
    var ids = scopeTeams(), on = ids.filter(function (id) { return ui.teams[id]; });
    var scopeName = { mie: "Le mie", Bulldogs: "Bulldogs", LIONS: "LIONS", tutte: "Tutte" }[ui.scope] || "";
    var parts = [scopeName + " · " + (on.length === ids.length ? "tutte le " + ids.length + " squadre" : on.length + " di " + ids.length + " squadre")];
    if (!ui.showTrain && (BASE.allenamenti || []).length) parts.push("senza allenamenti");
    if (ui.showPast) parts.push("con passate");
    $("filt-sum").textContent = parts.join(" · ");
  }
  function setFiltOpen(open) {
    $("filt-panel").hidden = !open;
    $("filt-toggle").setAttribute("aria-expanded", open ? "true" : "false");
    $("filters").classList.toggle("open", open);
  }
  $("filt-toggle").addEventListener("click", function () { setFiltOpen($("filt-panel").hidden); FX.vibrate(8); });
  document.addEventListener("click", function (e) {
    if (!$("filt-panel").hidden && !e.target.closest("#filters")) setFiltOpen(false);
  });

  // ---------- Calendario mensile ----------
  function renderCalendar() {
    document.querySelectorAll('.cal-legend .solo-bd').forEach(function (e) { e.hidden = CFG.club === "LIONS"; });
    document.querySelectorAll('.cal-legend .solo-li').forEach(function (e) { e.hidden = CFG.club === "Bulldogs"; });
    var y = ui.month.y, m = ui.month.m;
    $("m-title").textContent = MESI[m] + " " + y;
    var byDay = {};
    withRinvii(filtered()).forEach(function (g) { (byDay[g.data] = byDay[g.data] || []).push(g); });
    var t = new Date();
    var today = t.getFullYear() + "-" + Logic.pad(t.getMonth() + 1) + "-" + Logic.pad(t.getDate());
    var html = ["lun", "mar", "mer", "gio", "ven", "sab", "dom"].map(function (w) { return '<div class="wd">' + w + "</div>"; }).join("");
    Logic.monthGrid(y, m).forEach(function (week) {
      week.forEach(function (d) {
        var gs = byDay[d.iso] || [];
        var f = gs.length ? dayFlag(gs) : 0;
        // un puntino con il logo per ogni partita; gli allenamenti restano puntini piccoli
        var games = gs.filter(function (g) { return !Logic.isTraining(g); });
        var shown = games.slice(0, games.length > 3 ? 2 : 3);
        var dots = '<span class="lgs">' + shown.map(function (g) {
          var club = TM[g.team].club;
          return '<span class="lg ' + club + (g.stato === "annullata" || g.rinvioDi ? " x" : "") + '">' +
            '<img alt="" src="img/' + (club === "LIONS" ? "lions" : "bulldogs") + '.png"></span>';
        }).join("") + (games.length > 3 ? '<span class="lg more">+' + (games.length - 2) + "</span>" : "") + "</span>";
        var trn = gs.filter(function (g) { return Logic.isTraining(g) && !Logic.isEvent(g) && Logic.isActive(g); }).length;
        var evn = gs.filter(function (g) { return Logic.isEvent(g) && Logic.isActive(g); }).length;
        if (trn || evn) dots += '<span class="tdots">' + new Array(Math.min(evn, 2) + 1).join('<span class="dot ev"></span>') + new Array(Math.min(trn, 3) + 1).join('<span class="dot all"></span>') + "</span>";
        var cls = "c" + (d.fuori ? " out" : "") + (d.iso === today ? " today" : "") +
          (d.iso === ui.selDay ? " sel" : "") + (f ? " multi" : "");
        var aria = d.giorno + " " + MESI[+d.iso.slice(5, 7) - 1] + (games.length ? ", " + games.length + (games.length === 1 ? " partita" : " partite") : "") + (trn ? ", " + trn + (trn === 1 ? " allenamento" : " allenamenti") : "") + (evn ? ", " + evn + (evn === 1 ? " evento" : " eventi") : "");
        html += '<button class="' + cls + '" aria-label="' + esc(aria) + '" data-day="' + d.iso + '"><span class="n">' + d.giorno + '</span><span class="dots">' + dots + "</span></button>";
      });
    });
    $("cal-grid").innerHTML = html;
    var cg = $("cal-grid");
    cg.classList.remove("anim", "from-right", "from-left"); void cg.offsetWidth;
    cg.classList.add(ui.calDir || "anim"); ui.calDir = null;
    document.querySelectorAll("#cal-grid .c").forEach(function (b) {
      b.addEventListener("click", function () {
        ui.selDay = b.dataset.day;
        var p = ui.selDay.split("-").map(Number);
        if (p[1] - 1 !== ui.month.m) { ui.month = { y: p[0], m: p[1] - 1 }; }
        renderCalendar();
        openDaySheet();
      });
    });
    if ($("day-sheet").classList.contains("open")) renderDaySheet(byDay);
  }

  // Finestra a comparsa con le attività del giorno toccato.
  function renderDaySheet(byDay) {
    if (!byDay) { byDay = {}; withRinvii(filtered()).forEach(function (g) { (byDay[g.data] = byDay[g.data] || []).push(g); }); }
    var gs = (byDay[ui.selDay] || []).slice().sort(function (a, b) { return a.ora < b.ora ? -1 : 1; });
    $("day-title").textContent = Logic.dayLabel(ui.selDay);
    var n = gs.filter(function (g) { return !Logic.isTraining(g); }).length, ev = gs.filter(Logic.isEvent).length, tr = gs.length - n - ev;
    $("day-sub").textContent = gs.length ? [n ? n + (n === 1 ? " partita" : " partite") : "", tr ? tr + (tr === 1 ? " allenamento" : " allenamenti") : "", ev ? ev + (ev === 1 ? " evento" : " eventi") : ""].filter(Boolean).join(" · ") : "";
    var el = $("day-list");
    el.innerHTML = gs.length ? gs.map(function (g) { return gameCard(g, new Date()); }).join("") :
      '<p class="empty">Nessun impegno in questo giorno.</p>';
    bindCards(el);
  }
  function openDaySheet() {
    renderDaySheet();
    $("day-sheet").scrollTop = 0;
    $("day-sheet").classList.add("open"); $("sheet-bg").classList.add("open");
  }
  function closeDaySheet() { $("day-sheet").classList.remove("open"); $("sheet-bg").classList.remove("open"); }
  $("day-close").addEventListener("click", closeDaySheet);
  $("day-add").addEventListener("click", function () {
    closeDaySheet(); openEditor(null);
    if (ui.selDay) $("ed-data").value = ui.selDay;
  });
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest(".uff-link");
    if (a) { e.preventDefault(); e.stopPropagation(); openUrl(a.dataset.url); }
  }, true);
  // Le azioni che aprono un'altra finestra chiudono prima questa (niente finestre una sopra l'altra).
  $("day-list").addEventListener("click", function (e) {
    var b = e.target.closest("[data-act]");
    if (b && ["map", "toggle"].indexOf(b.dataset.act) < 0) $("day-sheet").classList.remove("open");
  }, true);

  function shiftMonth(k) {
    var d = new Date(ui.month.y, ui.month.m + k, 1); ui.month = { y: d.getFullYear(), m: d.getMonth() };
    ui.calDir = k > 0 ? "from-right" : "from-left";
    renderCalendar();
  }
  $("m-prev").addEventListener("click", function () { shiftMonth(-1); });
  $("m-next").addEventListener("click", function () { shiftMonth(1); });
  FX.swipe($("cal-grid"), function () { shiftMonth(1); }, function () { shiftMonth(-1); });

  // ---------- Incroci ----------
  function incBlock(list) {
    if (!list.length) return '<p class="empty">Nessuna data.</p>';
    return list.map(function (d) {
      // giorno con gare di entrambe le società: lo segnalo subito
      var clubs = {};
      d.partite.forEach(function (g) { clubs[TM[g.team].club] = 1; });
      var misto = clubs.Bulldogs && clubs.LIONS;
      return '<div class="card inc' + (misto ? " misto" : "") + '"><div class="d">' + esc(Logic.dayLabel(d.data)) +
        (misto ? '<span class="inc-both"><i class="Bulldogs"></i><i class="LIONS"></i>Bulldogs + LIONS</span>' : "") + "</div>" +
        d.partite.map(function (g) {
          var t = TM[g.team];
          return '<div class="l club-' + t.club + '"><b>' + esc(g.ora) + '</b> <span class="tn">' + esc(Logic.teamLabel(t)) + "</span>: " +
            esc(Logic.matchTitle(g)) + " · " + (g.casa ? "casa" : "trasferta") +
            (g.daConfermare ? " · da confermare" : "") + "</div>";
        }).join("") + "</div>";
    }).join("");
  }

  function renderIncroci() {
    var o = { includePast: ui.incPast };
    $("inc-mie").innerHTML = incBlock(Logic.overlaps(DATA, function (g) { return MIE.indexOf(g.team) >= 0; }, o));
    $("inc-bulldogs").innerHTML = incBlock(Logic.overlaps(DATA, function (g) { return TM[g.team].club === "Bulldogs"; }, o));
    $("inc-lions").innerHTML = incBlock(Logic.overlaps(DATA, function (g) { return TM[g.team].club === "LIONS"; }, o));
    var tc = Logic.trainingConflicts(DATA, function (g, t) { return MIE.indexOf(g.team) >= 0 || TM[g.team].club === TM[t.team].club; }, o);
    $("inc-all").innerHTML = tc.length ? tc.map(function (c) {
      var t = c.allenamento;
      var tc0 = TM[t.team].club, misto = c.partite.some(function (g) { return TM[g.team].club !== tc0; });
      return '<div class="card inc' + (misto ? " misto" : "") + '"><div class="d">' + esc(Logic.dayLabel(c.data)) +
        (misto ? '<span class="inc-both"><i class="Bulldogs"></i><i class="LIONS"></i>Bulldogs + LIONS</span>' : "") + "</div>" +
        '<div class="l club-' + tc0 + '"><b>' + esc(t.ora) + '</b> <span class="tn">' + esc(Logic.matchTitle(t)) + "</span>" + (t.sede ? " · " + esc(t.sede) : "") + "</div>" +
        c.partite.map(function (g) {
          return '<div class="l club-' + TM[g.team].club + '"><b>' + esc(g.ora) + '</b> <span class="tn">' + esc(Logic.teamLabel(TM[g.team])) + "</span>: " + esc(Logic.matchTitle(g)) +
            " · " + (g.casa ? "casa" : "trasferta") + (g.sede ? " · " + esc(g.sede) : "") + "</div>";
        }).join("") + "</div>";
    }).join("") : '<p class="empty">Nessun conflitto.</p>';
    var v = Logic.checkU15Weekend(DATA);
    $("vincolo").innerHTML = v.length ? v.map(function (r) {
      var g = r.partita;
      return '<div class="card inc"><div class="d">' + esc(Logic.dayLabel(g.data)) + " · " + esc(g.ora) + "</div>" +
        '<div class="l">' + esc(Logic.matchTitle(g)) + "</div>" +
        '<div class="l ' + (r.ok ? "ok" : "ko") + '">' +
        (r.ok ? "Rispettato: Aquilotti alle " + esc(r.aquilotti.ora) : "Non rispettato: nessuna gara Aquilotti") + "</div></div>";
    }).join("") : '<p class="empty">Nessuna gara U15 in casa nel weekend.</p>';
  }
  $("inc-past").addEventListener("change", function (e) { ui.incPast = e.target.checked; renderIncroci(); });

  // ---------- Luoghi ----------
  function renderLuoghi() {
    var now = new Date();
    var places = {}, order = [], missing = [];
    filtered().filter(Logic.isActive).forEach(function (g) {
      if (!g.sede) { if (!Logic.isPast(g, now)) missing.push(g); return; }
      if (!places[g.sede]) { places[g.sede] = { sede: g.sede, gare: [], link: "" }; order.push(g.sede); }
      if (g.mappa) places[g.sede].link = g.mappa;
      places[g.sede].gare.push(g);
    });
    order.sort(function (a, b) { return a.toLowerCase() < b.toLowerCase() ? -1 : 1; });
    $("luoghi").innerHTML = order.length ? order.map(function (s) {
      var p = places[s];
      var teams = {};
      p.gare.forEach(function (g) { teams[Logic.teamLabel(TM[g.team])] = 1; });
      var next = p.gare.filter(function (g) { return !Logic.isPast(g, now); })[0];
      return '<div class="card place"><div class="n">' + esc(s) + "</div>" +
        '<div class="m">' + esc(Object.keys(teams).join(", ")) + " · " + p.gare.length + (p.gare.length === 1 ? " impegno" : " impegni") + "</div>" +
        '<div class="m">' + (next ? "Prossima: " + esc(Logic.dayLabel(next.data)) + " ore " + esc(next.ora) + " · " + esc(Logic.matchTitle(next)) : "Nessuna gara futura") + "</div>" +
        '<div class="actions"><button class="btn ghost" data-map="' + esc(p.link || Logic.mapsUrl(s)) + '">Mappa</button></div></div>';
    }).join("") : '<p class="empty">Nessuna sede per i filtri scelti.</p>';
    document.querySelectorAll("#luoghi [data-map]").forEach(function (b) {
      b.addEventListener("click", function () { openUrl(b.dataset.map); });
    });
    var el = $("senza-sede");
    el.innerHTML = missing.length ? missing.map(function (g) { return gameCard(g, now, true); }).join("") : '<p class="empty">Nessuna.</p>';
    bindCards(el);
  }

  // ---------- Editor gara ----------
  function setMod(id, fields) {
    var b = baseGame(id);
    if (b && b.aggiunta) {
      // gara aggiunta da te: aggiorno direttamente l'originale
      var club = TM[b.team].club;
      var avv = fields.avversario !== undefined ? fields.avversario : (b.casa ? b.squadraOspite : b.squadraCasa);
      if (fields.data) b.data = fields.data;
      if (fields.ora) b.ora = fields.ora;
      if (fields.casa !== undefined) b.casa = fields.casa;
      if (fields.sede !== undefined) b.sede = fields.sede;
      if (fields.stato) b.stato = fields.stato;
      if (fields.note !== undefined) b.noteUtente = fields.note;
      if (fields.amichevole !== undefined) b.amichevole = fields.amichevole;
      if (fields.daConfermare !== undefined) b.daConfermare = fields.daConfermare;
      if (fields.ritrovo !== undefined) b.ritrovoUtente = fields.ritrovo;
      if (fields.luogoRitrovo !== undefined) b.luogoRitrovoUtente = fields.luogoRitrovo;
      b.squadraCasa = b.casa ? club : avv;
      b.squadraOspite = b.casa ? avv : club;
      return;
    }
    var m = edits.mod[id] || {};
    Object.keys(fields).forEach(function (k) { m[k] = fields[k]; });
    m.quando = new Date().toISOString();
    edits.mod[id] = m;
  }

  var delArmed = false;
  function openEditor(id) {
    ui.editId = id;
    delArmed = false;
    $("ed-delete").textContent = "Elimina gara";
    $("ed-err").textContent = "";
    var isNew = !id;
    $("ed-title").textContent = isNew ? "Nuova gara" : "Modifica gara";
    $("ed-team-wrap").style.display = isNew ? "" : "none";
    $("ed-reset").style.display = !isNew && edits.mod[id] ? "" : "none";
    $("ed-delete").style.display = isNew ? "none" : "";
    $("ed-team").innerHTML = BASE.squadre.map(function (t) {
      return '<option value="' + t.id + '">' + esc(Logic.teamLabel(t)) + "</option>";
    }).join("");
    if (isNew) {
      var first = scopeTeams().filter(function (x) { return ui.teams[x]; })[0] || MIE[0];
      $("ed-team").value = first;
      $("ed-data").value = ui.selDay || "";
      $("ed-ora").value = "";
      $("ed-fine").value = "";
      setTrainingMode(false);
      $("ed-casa").value = "1";
      $("ed-avv").value = "";
      $("ed-sede").value = "";
      $("ed-stato").value = "programmata";
      $("ed-tipo").value = "campionato";
      $("ed-note").value = "";
      $("ed-rit").value = "";
      ritDefault = false;
      $("ed-rit-hint").textContent = "Lascia vuoto per usare il ritrovo delle Impostazioni.";
      $("ed-conf").checked = false;
      $("ed-lrit").value = "";
      $("ed-pass").value = "";
    } else {
      var g = findGame(id);
      $("ed-data").value = g.data;
      $("ed-ora").value = g.ora;
      $("ed-fine").value = g.oraFine || "";
      setTrainingMode(Logic.isTraining(g));
      $("ed-casa").value = g.casa ? "1" : "0";
      $("ed-avv").value = g.casa ? g.squadraOspite : g.squadraCasa;
      $("ed-sede").value = g.sedeDaImpostazioni ? "" : (g.sede || "");
      $("ed-stato").value = g.stato;
      $("ed-tipo").value = g.amichevole ? "amichevole" : "campionato";
      $("ed-note").value = g.noteUtente || "";
      // il ritrovo parte da quello in uso (Impostazioni o già personalizzato) e si cambia qui per la singola gara
      $("ed-rit").value = g.ritrovo || "";
      $("ed-lrit").value = g.luogoRitrovo || "";
      ritDefault = false;
      $("ed-rit-hint").textContent = g.ritrovoUtente ? "Ritrovo personalizzato per questa gara." : "Ritrovo preso dalle Impostazioni: cambialo per questa sola gara.";
      $("ed-conf").checked = !!g.daConfermare;
      $("ed-pass").value = g.passaggi || "";
      $("ed-rit").placeholder = g.ritrovo || "";
    }
    $("sheet").classList.add("open");
    $("sheet-bg").classList.add("open");
  }

  var ritDefault = false;
  $("ed-rit-def").addEventListener("click", function () {
    ritDefault = true; $("ed-rit").value = ""; $("ed-lrit").value = "";
    $("ed-rit-hint").textContent = "Al salvataggio torna il ritrovo delle Impostazioni.";
  });

  function setTrainingMode(on) {
    $("ed-conf-wrap").style.display = on ? "none" : "";
    $("ed-rit-wrap").style.display = on ? "none" : "";
    $("ed-pass-wrap").style.display = on ? "none" : "";
    $("ed-tipo-wrap").style.display = on ? "none" : "";
    $("ed-fine-wrap").style.display = on ? "" : "none";
    $("ed-casa-wrap").style.display = on ? "none" : "";
    $("ed-avv-wrap").style.display = on ? "none" : "";
    if (on) $("ed-title").textContent = "Modifica allenamento";
  }

  function closeEditor() {
    $("sheet").classList.remove("open");
    $("sheet-bg").classList.remove("open");
    ui.editId = null;
  }

  $("btn-add").addEventListener("click", function () { openEditor(null); });
  $("ed-cancel").addEventListener("click", closeEditor);
  $("sheet-bg").addEventListener("click", function () { closeEditor(); closeShare(); closeResult(); closeImage(); closeRecap(); closePres(); closeInc(); closeBorsa(); closeProp(); closeShareChoice(); closeDaySheet(); if ($("avv-sheet").classList.contains("open")) closeAvviso(); });

  $("ed-save").addEventListener("click", function () {
    var cur = ui.editId ? findGame(ui.editId) : null, before = snap(cur), newId = null;
    var tr = cur && Logic.isTraining(cur);
    var f = {
      data: $("ed-data").value, ora: $("ed-ora").value, oraFine: $("ed-fine").value, casa: $("ed-casa").value === "1",
      avversario: $("ed-avv").value.trim(), sede: $("ed-sede").value.trim(),
      stato: $("ed-stato").value, note: $("ed-note").value.trim(), amichevole: $("ed-tipo").value === "amichevole"
    };
    if (tr) {
      if (!f.data || !f.ora || !f.oraFine) { $("ed-err").textContent = "Servono data, ora di inizio e di fine."; return; }
    } else if (!f.data || !f.ora || !f.avversario) { $("ed-err").textContent = "Servono data, ora e avversario."; return; }
    if (!ui.editId) {
      var team = $("ed-team").value;
      f.ritrovo = $("ed-rit").value; f.luogoRitrovo = $("ed-lrit").value.trim(); f.daConfermare = $("ed-conf").checked;
      var ng = Logic.newGame(team, TM[team].club, f);
      edits.add.push(ng); newId = ng.id;
    } else {
      var g = findGame(ui.editId);
      var ch = {};
      if (f.data !== g.data || f.ora !== g.ora) { ch.data = f.data; ch.ora = f.ora; }
      if (tr) {
        if (f.oraFine !== g.oraFine) ch.oraFine = f.oraFine;
      } else {
        if (f.casa !== g.casa) ch.casa = f.casa;
        var avvOld = g.casa ? g.squadraOspite : g.squadraCasa;
        if (f.avversario !== avvOld || ch.casa !== undefined) ch.avversario = f.avversario;
      }
      var sedeOld = g.sedeDaImpostazioni ? "" : (g.sede || "");
      if (f.sede !== sedeOld) ch.sede = f.sede;
      if (f.stato !== g.stato) ch.stato = f.stato;
      if (!tr && f.amichevole !== !!g.amichevole) ch.amichevole = f.amichevole;
      if (f.note !== (g.noteUtente || "")) ch.note = f.note;
      var rit = $("ed-rit").value, lrit = $("ed-lrit").value.trim();
      if (!tr && ritDefault) { if (g.ritrovoUtente) ch.ritrovo = ""; if (g.luogoRitrovoUtente) ch.luogoRitrovo = ""; }
      else {
        if (!tr && rit !== (g.ritrovo || "")) ch.ritrovo = rit;
        if (!tr && lrit !== (g.luogoRitrovo || "")) ch.luogoRitrovo = lrit;
      }
      if (!tr && $("ed-conf").checked !== !!g.daConfermare) ch.daConfermare = $("ed-conf").checked;
      var pas = $("ed-pass").value.trim();
      if (!tr && pas !== (g.passaggi || "")) ch.passaggi = pas;
      if (Object.keys(ch).length) setMod(ui.editId, ch);
    }
    var editedId = ui.editId;
    closeEditor();
    saveEdits();
    if (newId) proposeChange(null, snap(findGame(newId)), "new");
    else proposeChange(before, snap(findGame(editedId)), "mod");
  });

  $("ed-reset").addEventListener("click", function () {
    delete edits.mod[ui.editId];
    closeEditor();
    saveEdits();
  });

  $("ed-delete").addEventListener("click", function () {
    if (!delArmed) { delArmed = true; $("ed-delete").textContent = "Tocca ancora per eliminare"; return; }
    var id = ui.editId, before = snap(findGame(id));
    var added = edits.add.some(function (g) { return g.id === id; });
    if (added) edits.add = edits.add.filter(function (g) { return g.id !== id; });
    else if (edits.del.indexOf(id) < 0) edits.del.push(id);
    delete edits.mod[id];
    closeEditor();
    saveEdits();
    if (!added) proposeChange(before, null, "del");
  });

  // ---------- Condividi: messaggio o grafica ----------
  var choiceId = null;
  function openShareChoice(id) {
    var g = findGame(id);
    var avv = !Logic.isTraining(g) && avvisoFor(g);
    if (Logic.isTraining(g) || (g.stato === "annullata" && !avv)) { shareOut(Logic.shareText(g, TM[g.team])); return; }
    choiceId = id;
    $("shc-avv").hidden = !avv;
    $("shc-img").hidden = g.stato === "annullata";
    $("shc-camp").hidden = !!g.amichevole;
    $("shc-camp-s").textContent = (TM[g.team].campionato || "Campionato") + ": " + (Logic.esito(g, TM[g.team]) ? "gara, data, risultato e parziali" : "gara e data");
    $("shc-title").textContent = Logic.teamLabel(TM[g.team]) + " · " + Logic.matchTitle(g);
    $("shc-sheet").classList.add("open"); $("sheet-bg").classList.add("open");
  }
  function closeShareChoice() { $("shc-sheet").classList.remove("open"); $("sheet-bg").classList.remove("open"); }
  $("shc-msg").addEventListener("click", function () { var g = findGame(choiceId); closeShareChoice(); shareOut(Logic.shareText(g, TM[g.team])); });
  $("shc-img").addEventListener("click", function () { closeShareChoice(); openImage(choiceId); });
  $("shc-camp").addEventListener("click", function () { var g = findGame(choiceId); closeShareChoice(); shareOut(Logic.campionatoText(g, TM[g.team])); });
  $("shc-avv").addEventListener("click", function () { closeShareChoice(); openAvviso(choiceId); });

  // ---------- Avviso per genitori e giocatori (partita annullata o spostata) ----------
  function avvisoFor(g) {
    var rec = g.collegata ? findGame(g.collegata) : null;
    if (rec && rec.stato !== "recupero" && rec.data <= g.data) rec = null;   // la collegata è la gara originale, non il recupero
    return Logic.avvisoText(g, TM[g.team], rec);
  }
  var avvAfter = null;
  function openAvviso(id, after) {
    var g = findGame(id), txt = g && avvisoFor(g);
    if (!txt) { if (after) after(); return; }
    avvAfter = after || null;
    $("avv-text").value = txt;
    $("avv-msg").textContent = "";
    $("avv-sheet").classList.add("open"); $("sheet-bg").classList.add("open");
  }
  function closeAvviso() {
    $("avv-sheet").classList.remove("open"); $("sheet-bg").classList.remove("open");
    var f = avvAfter; avvAfter = null; if (f) f();
  }
  $("avv-close").addEventListener("click", closeAvviso);
  $("avv-copy").addEventListener("click", function () {
    var t = $("avv-text").value;
    if (A && A.copy) A.copy(t);
    else if (navigator.clipboard) navigator.clipboard.writeText(t).catch(function () {});
    else { $("avv-text").select(); try { document.execCommand("copy"); } catch (e) {} }
    $("avv-msg").textContent = "Copiato: ora incollalo nel gruppo.";
    FX.vibrate(12);
  });
  $("avv-wa").addEventListener("click", function () {
    var url = "https://wa.me/?text=" + encodeURIComponent($("avv-text").value);
    FX.vibrate(12);
    if (A && A.openUrl) A.openUrl(url); else window.open(url, "_blank");
  });
  $("shc-close").addEventListener("click", closeShareChoice);

  // ---------- Proposta di modifica allo staff via WhatsApp (versioni per i collaboratori) ----------
  function snap(g) {
    if (!g) return null;
    return { team: g.team, titolo: Logic.matchTitle(g), data: g.data, ora: g.ora, sede: g.sede || "", stato: g.stato, amichevole: !!g.amichevole, training: Logic.isTraining(g) };
  }
  function descr(x) {
    return Logic.dayLabel(x.data) + " ore " + x.ora + (x.sede ? " · " + x.sede : "");
  }
  // Testo del messaggio; null se non è cambiato niente che riguardi tutti (es. solo ritrovo o note).
  function proposalText(before, after, kind) {
    var x = after || before, head = "📣 *Proposta di modifica* – " + Logic.teamLabel(TM[x.team]) + "\n" + x.titolo + "\n";
    if (kind === "new") return "📣 *Nuovo impegno* – " + Logic.teamLabel(TM[x.team]) + "\n" + x.titolo + (x.amichevole ? " (amichevole)" : "") + "\n📅 " + descr(x);
    if (kind === "del") return head + "❌ Da togliere dal calendario (era " + descr(before) + ")";
    if (!before || !after) return null;
    if (after.stato === "annullata" && before.stato !== "annullata") return head + "❌ *Annullata* (era " + descr(before) + ")";
    if (before.stato === "annullata" && after.stato !== "annullata") return head + "✅ *Si gioca di nuovo*: " + descr(after);
    var diff = before.data !== after.data || before.ora !== after.ora || before.sede !== after.sede || before.titolo !== after.titolo || before.amichevole !== after.amichevole;
    if (!diff) return null;
    return head + "Prima: " + descr(before) + "\n➡️ *Ora: " + descr(after) + "*" + (before.amichevole !== after.amichevole ? "\n(" + (after.amichevole ? "amichevole" : "di campionato") + ")" : "");
  }
  function proposeChange(before, after, kind) {
    if (!CFG.club) return; // nella tua versione non serve: i cambi li fai tu
    var txt = proposalText(before, after, kind);
    if (!txt) return;
    $("prop-text").value = txt + "\n\nSe è confermato, aggiornalo per tutti nell'app 🙏";
    $("prop-sheet").classList.add("open"); $("sheet-bg").classList.add("open");
  }
  function closeProp() { $("prop-sheet").classList.remove("open"); $("sheet-bg").classList.remove("open"); }
  $("prop-close").addEventListener("click", closeProp);
  $("prop-send").addEventListener("click", function () {
    var url = "https://wa.me/?text=" + encodeURIComponent($("prop-text").value);
    FX.vibrate(12);
    if (A && A.openUrl) A.openUrl(url); else window.open(url, "_blank");
    closeProp();
  });

  // ---------- Risultato e referto ----------
  function photoSrc(name) { return A && A.photoUrl ? A.photoUrl(name) : ""; }

  function showPhoto(name) {
    $("viewer-img").src = photoSrc(name);
    $("viewer").classList.add("open");
  }
  $("viewer").addEventListener("click", function () { $("viewer").classList.remove("open"); });

  var resId = null;
  var tabDraft = [];

  function renderTab() {
    $("rs-tab").innerHTML = tabDraft.length ? '<div class="tr th"><span>N° maglia</span><span>Punti</span><span>Falli</span><span></span></div>' +
      tabDraft.map(function (r, i) {
        return '<div class="tr"><input type="number" inputmode="numeric" data-ti="' + i + '" data-k="n" value="' + esc(r.n) + '">' +
          '<input type="number" inputmode="numeric" data-ti="' + i + '" data-k="p" value="' + esc(r.p) + '">' +
          '<input type="number" inputmode="numeric" min="0" max="5" data-ti="' + i + '" data-k="f" value="' + esc(r.f) + '">' +
          '<button class="btn ghost small" data-trm="' + i + '" aria-label="Togli">×</button></div>';
      }).join("") : '<p class="empty">Nessun giocatore. Tocca «+ Giocatore».</p>';
    $("rs-tab").querySelectorAll("input").forEach(function (inp) {
      inp.addEventListener("input", function () {
        tabDraft[+inp.dataset.ti][inp.dataset.k] = inp.value === "" ? "" : +inp.value;
        tabSum();
      });
    });
    $("rs-tab").querySelectorAll("[data-trm]").forEach(function (b) {
      b.addEventListener("click", function () { tabDraft.splice(+b.dataset.trm, 1); renderTab(); });
    });
    tabSum();
  }

  // Controllo: somma dei punti del tabellino contro il punteggio della tua squadra.
  function tabSum() {
    var tot = 0, falli = 0;
    tabDraft.forEach(function (r) { tot += +r.p || 0; falli += +r.f || 0; });
    var g = resId ? findGame(resId) : null, msg = "";
    if (tabDraft.length) {
      msg = "Totale tabellino: " + tot + " punti, " + falli + " falli." + (tabDraft.some(function (r) { return r.p === ""; }) ? " (Punti vuoti = non indicati.)" : "");
      var c = $("rs-casa").value, o = $("rs-osp").value;
      if (g && c !== "" && o !== "") {
        var mine = g.squadraCasa === TM[g.team].club ? +c : +o;
        if (mine !== tot && !tabDraft.some(function (r) { return r.p === ""; })) msg += " Attenzione: la squadra ne ha fatti " + mine + ".";
      }
    }
    $("rs-tab-sum").textContent = msg;
  }

  $("rs-tab-add").addEventListener("click", function () {
    tabDraft.push({ n: "", p: "", f: "" });
    renderTab();
    var ins = $("rs-tab").querySelectorAll('input[data-k="n"]');
    if (ins.length) ins[ins.length - 1].focus();
  });
  function openResult(id) {
    resId = id;
    var g = findGame(id);
    $("rs-title").textContent = Logic.matchTitle(g);
    $("rs-casa-l").textContent = g.squadraCasa;
    $("rs-osp-l").textContent = g.squadraOspite;
    var r = g.risultato || {};
    $("rs-casa").value = r.casa != null ? r.casa : "";
    $("rs-osp").value = r.ospite != null ? r.ospite : "";
    $("rs-parz").value = r.parziali ? Logic.parzialiText(r) : "";
    $("rs-err").textContent = "";
    tabDraft = JSON.parse(JSON.stringify(edits.tab[id] || findGame(id).tabellino || [])).map(function (r) {
      return { n: r.n, p: r.p === null || r.p === undefined ? "" : r.p, f: r.f };
    });
    renderTab();
    renderResultPhotos();
    $("result-sheet").classList.add("open");
    $("sheet-bg").classList.add("open");
  }
  function closeResult() {
    showWa(false); waPhoto = null; waFile = null;
    $("result-sheet").classList.remove("open");
    $("sheet-bg").classList.remove("open");
    resId = null;
  }
  function renderResultPhotos() {
    var list = edits.foto[resId] || [];
    $("rs-photos").innerHTML = list.length ? list.map(function (n) {
      return '<div class="ph"><img data-photo="' + esc(n) + '" src="' + esc(photoSrc(n)) + '" alt="Referto">' +
        (REF ? '<button class="btn ghost" data-wa="' + esc(n) + '">WhatsApp</button>' : '<button class="btn ghost" data-sh="' + esc(n) + '">Condividi</button>') +
        '<button class="btn ghost" data-del="' + esc(n) + '">Togli</button></div>';
    }).join("") : '<p class="empty">Nessuna foto.</p>';
    $("rs-photos").querySelectorAll("img").forEach(function (im) {
      im.addEventListener("click", function () { showPhoto(im.dataset.photo); });
    });
    $("rs-photos").querySelectorAll("[data-sh]").forEach(function (b) {
      b.addEventListener("click", function () { if (A && A.sharePhoto) { FX.vibrate(10); A.sharePhoto(b.dataset.sh); } });
    });
    $("rs-photos").querySelectorAll("[data-wa]").forEach(function (b) {
      b.addEventListener("click", function () { waPhoto = b.dataset.wa; waFile = null; $("rs-wa-btn").click(); });
    });
    $("rs-photos").querySelectorAll("[data-del]").forEach(function (b) {
      b.addEventListener("click", function () {
        var n = b.dataset.del;
        if (!b.dataset.armed) { // la foto viene cancellata dal telefono: chiedo conferma
          b.dataset.armed = "1"; b.textContent = "Elimina foto?"; b.classList.add("danger");
          setTimeout(function () { if (b.isConnected) { delete b.dataset.armed; b.textContent = "Togli"; b.classList.remove("danger"); } }, 4000);
          return;
        }
        edits.foto[resId] = (edits.foto[resId] || []).filter(function (x) { return x !== n; });
        if (A && A.deletePhoto) A.deletePhoto(n);
        storeJSON("edits", edits);
        rebuild(); renderAll(); renderResultPhotos();
      });
    });
  }
  // ---------- Invio del referto su WhatsApp (versioni per i collaboratori) ----------
  var REF = CFG.referti || null, waPhoto = null, waFile = null;
  function waText(g) {
    return "📋 Referto " + Logic.teamLabel(TM[g.team]) + " · " + Logic.matchTitle(g) + " · " + Logic.dayLabel(g.data) +
      "\nPuoi inserire risultato e tabellino nell'app?";
  }
  function showWa(on) {
    $("rs-wa").hidden = !(on && REF);
    if (on && REF) $("rs-wa-btn").textContent = REF.wa && REF.nome ? "Invia a " + REF.nome + " su WhatsApp" : "Invia su WhatsApp";
  }
  $("rs-wa-btn").addEventListener("click", function () {
    var g = findGame(resId), text = waText(g), num = String(REF.wa || "").replace(/\D/g, "");
    FX.vibrate(12);
    if (A && A.sendPhotoWhatsApp && waPhoto) { A.sendPhotoWhatsApp(waPhoto, num, text); return; }
    if (waFile && navigator.canShare && navigator.canShare({ files: [waFile] })) {
      navigator.share({ files: [waFile], text: text }).catch(function () { });
      return;
    }
    // Ultima possibilità: chat aperta con il testo, la foto va allegata a mano.
    window.open("https://wa.me/" + (num ? num : "") + "?text=" + encodeURIComponent(text), "_blank");
    $("rs-wa-txt").textContent = "Si apre WhatsApp con il messaggio: allega la foto del referto con la graffetta 📎.";
  });
  $("rs-add-photo").addEventListener("click", function () {
    if (!A || !A.pickPhoto) {
      if (!REF) { $("rs-err").textContent = "Le foto del referto si aggiungono solo dall'app Android."; return; }
      var inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/*";
      inp.onchange = function () {
        waFile = inp.files[0] || null; waPhoto = null;
        if (waFile) { $("rs-photos").innerHTML = '<p class="status">📷 ' + esc(waFile.name) + " pronta da inviare.</p>"; showWa(true); }
      };
      inp.click();
      return;
    }
    A.pickPhoto(resId);
  });
  // Richiamata da Android dopo aver salvato la foto scelta.
  window.onPhotoPicked = function (gameId, name) {
    if (!name) return;
    edits.foto[gameId] = (edits.foto[gameId] || []).concat([name]);
    storeJSON("edits", edits);
    rebuild(); renderAll();
    if (resId === gameId) renderResultPhotos();
    if (resId === gameId) { waPhoto = name; waFile = null; showWa(true); }
  };
  $("rs-save").addEventListener("click", function () {
    var c = $("rs-casa").value.trim(), o = $("rs-osp").value.trim();
    if ((c === "") !== (o === "")) { $("rs-err").textContent = "Inserisci entrambi i punteggi."; return; }
    var bad = tabDraft.some(function (r) { return r.n === "" && (r.p !== "" || r.f !== ""); });
    if (bad) { $("rs-err").textContent = "Ogni riga del tabellino deve avere il numero di maglia."; return; }
    var nums = tabDraft.filter(function (r) { return r.n !== ""; }).map(function (r) { return String(r.n); });
    if (nums.length !== new Set(nums).size) { $("rs-err").textContent = "Un numero di maglia è ripetuto nel tabellino."; return; }
    var tab = tabDraft.filter(function (r) { return r.n !== ""; }).map(function (r) { return { n: +r.n, p: r.p === "" ? null : +r.p, f: +r.f || 0 }; });
    var offG = BASE.partite.filter(function (g) { return g.id === resId; })[0];
    var offTab = offG && offG.tabellino;
    // uguale ai dati ufficiali: niente copia locale, così i prossimi aggiornamenti arrivano
    if (tab.length && !(offTab && offTab.length === tab.length && tabCoveredBy(tab, offTab))) edits.tab[resId] = tab; else delete edits.tab[resId];
    var parz = Logic.parseParziali($("rs-parz").value);
    var fixed = Logic.fixResult({ casa: c, ospite: o, parziali: parz, fonte: "Inserito da te" });
    if (!fixed) delete edits.ris[resId];
    else edits.ris[resId] = fixed;
    cleanLocalCopies();
    var gid = resId;
    closeResult();
    saveEdits();
    FX.vibrate(18);
    var gg = findGame(gid);
    if (gg && Logic.esito(gg, TM[gg.team]) === "vinta") FX.confetti(TM[gg.team].club);
  });
  $("rs-clear").addEventListener("click", function () { delete edits.ris[resId]; closeResult(); saveEdits(); });
  $("rs-close").addEventListener("click", closeResult);

  // ---------- Partita dal vivo ----------
  var liveId = null, liveAct = null;

  function roster(teamId) {
    var set = {};
    DATA.partite.forEach(function (g) {
      if (g.team === teamId && g.tabellino) g.tabellino.forEach(function (r) { set[r.n] = 1; });
    });
    Object.keys(edits.live).forEach(function (id) {
      var gm = findGame(id);
      if (gm && gm.team === teamId) (edits.live[id].ev || []).forEach(function (e) { if (e.n !== undefined) set[e.n] = 1; });
      if (gm && gm.team === teamId) (edits.live[id].extra || []).forEach(function (n) { set[n] = 1; });
    });
    return Object.keys(set).map(Number).sort(function (a, b) { return a - b; });
  }

  function openLive(id) {
    liveId = id; liveAct = null;
    var g = findGame(id), t = TM[g.team];
    if (!edits.live[id] || edits.live[id].chiusa) edits.live[id] = { q: 1, ev: [], extra: [], on: [], min: {}, qt: {}, run: null };
    storeJSON("edits", edits);
    $("lv-title").textContent = Logic.teamLabel(t) + " · " + Logic.dayLabel(g.data);
    $("lv-noi-n").textContent = t.club;
    $("lv-loro-n").textContent = g.casa ? g.squadraOspite : g.squadraCasa;
    document.querySelector(".lv-score").className = "lv-score " + t.club;
    $("live").classList.add("open");
    renderLive();
    renderDir();
    startClock();
  }

  var clockTimer = null;
  function startClock() {
    clearInterval(clockTimer);
    clockTimer = setInterval(function () { if ($("live").classList.contains("open")) renderClock(); else clearInterval(clockTimer); }, 1000);
  }
  function mmss(ms) { var s = Math.floor(ms / 1000); return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2); }
  function renderClock() {
    var L = edits.live[liveId]; if (!L) return;
    var now = Date.now(), on = L.on || [];
    $("lv-time").textContent = (L.q < 5 ? L.q + "° " : "S ") + mmss(Logic.liveMs(L, "q", now));
    $("lv-run").textContent = L.run ? "⏸ Ferma tempo" : "▶ Avvia tempo";
    $("lv-run").classList.toggle("ghost", !!L.run);
    $("lv-oncourt").textContent = on.length ? "In campo: " + on.slice().sort(function (a, b) { return a - b; }).map(function (n) { return "#" + n; }).join(" ") : "Tocca «Cambio» e poi i numeri in campo";
    document.querySelectorAll("#lv-grid button[data-n]").forEach(function (b) {
      var m = b.querySelector("small.min");
      if (m) m.textContent = Math.floor(Logic.liveMs(L, +b.dataset.n, now) / 60000) + "' in campo";
    });
  }

  function liveSave() {
    storeJSON("edits", edits);
    if (edits.live[liveId] && edits.live[liveId].dir) sendDiretta(liveId, false);
    var g = findGame(liveId), t = TM[g.team], st = Logic.liveState(edits.live[liveId]);
    if (A && A.liveNotify) {
      try { A.liveNotify(t.club + " " + st.noi + " – " + st.loro + " " + (g.casa ? g.squadraOspite : g.squadraCasa), (st.q > 4 ? "Supplementare" : st.q + "° quarto") + " · " + Logic.teamLabel(t)); } catch (e) {}
    }
  }

  function renderLive(bump) {
    var L = edits.live[liveId], st = Logic.liveState(L);
    $("lv-noi").textContent = st.noi; $("lv-loro").textContent = st.loro;
    if (bump) { var el = $(bump); el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); }
    $("lv-qs").innerHTML = [1, 2, 3, 4, 5].map(function (q) {
      return '<button data-q="' + q + '"' + (q === L.q ? ' class="on"' : "") + ">" + (q < 5 ? q + "°" : "S") + "</button>";
    }).join("");
    $("lv-qs").querySelectorAll("button").forEach(function (b) {
      b.addEventListener("click", function () {
        if (+b.dataset.q === L.q) return;
        Logic.liveTick(L, Date.now()); L.run = null; L.q = +b.dataset.q; liveSave(); renderLive();
      });
    });
    var tf = st.falliSquadra[L.q] || 0;
    $("lv-tf").textContent = "Falli di squadra nel quarto: " + tf + (tf >= 4 ? " · dal prossimo tiri liberi" : "");
    $("lv-tf").classList.toggle("bonus", tf >= 4);
    document.querySelectorAll("#lv-actions button").forEach(function (b) { b.classList.toggle("on", b.dataset.a === liveAct); });
    $("lv-grid").classList.toggle("armed", !!liveAct);
    $("lv-hint").textContent = liveAct === "c" ? "Cambio: tocca chi entra e chi esce." : liveAct ? "Ora tocca il numero di maglia." : "Scegli l'azione, poi il numero di maglia.";
    var g = findGame(liveId);
    var nums = roster(g.team), on = L.on || [], now = Date.now();
    // chi ha meno minuti tra quelli in panchina (solo quando il tempo è già partito)
    var usaMin = L.min && Object.keys(L.min).length;
    var panchina = nums.filter(function (n) { return on.indexOf(n) < 0; });
    var benchMs = panchina.map(function (n) { return Logic.liveMs(L, n, now); });
    var minBench = usaMin && benchMs.length && Math.max.apply(null, benchMs) - Math.min.apply(null, benchMs) >= 60000 ? Math.min.apply(null, benchMs) : -1;
    $("lv-grid").innerHTML = nums.map(function (n) {
      var x = st.giocatori[n] || { p: 0, f: 0 };
      var cls = (x.f >= 5 ? "f5" : x.f >= 4 ? "f4" : "") + (on.indexOf(n) >= 0 ? " oncourt" : "") +
        (minBench >= 0 && on.indexOf(n) < 0 && Logic.liveMs(L, n, now) === minBench ? " low" : "");
      return '<button data-n="' + n + '" class="' + cls + '"><b>' + n + "</b><small>" + x.p + " pt · " + x.f + ' f</small><small class="min"></small></button>';
    }).join("") || '<p class="empty" style="grid-column:1/-1">Aggiungi i numeri di maglia qui sotto.</p>';
    $("lv-grid").querySelectorAll("button").forEach(function (b) {
      b.addEventListener("click", function () {
        if (!liveAct) { $("lv-hint").textContent = "Prima scegli l'azione: +1, +2, +3, Fallo o Cambio."; FX.vibrate(40); return; }
        var n = +b.dataset.n;
        if (liveAct === "c") {
          Logic.liveTick(L, Date.now());
          L.on = L.on || [];
          var i = L.on.indexOf(n);
          if (i >= 0) L.on.splice(i, 1);
          else if (L.on.length >= 5) { $("lv-hint").textContent = "In campo ci sono già 5 giocatori: togli prima chi esce."; FX.vibrate(40); return; }
          else L.on.push(n);
          FX.vibrate(10); liveSave(); renderLive();
          $("lv-hint").textContent = L.on.length === 5 ? "Quintetto in campo. Tocca «Cambio» per chiudere." : "Cambio: tocca chi entra e chi esce (" + L.on.length + " in campo).";
          return;
        }
        if (liveAct === "f") L.ev.push({ t: "f", n: n, q: L.q });
        else L.ev.push({ t: "p", n: n, v: +liveAct.slice(1), q: L.q });
        var after = Logic.liveState(L).giocatori[n];
        FX.vibrate(liveAct === "f" ? 25 : 12);
        var wasPts = liveAct !== "f";
        liveAct = null;
        liveSave();
        renderLive(wasPts ? "lv-noi" : null);
        if (after && after.f === 4) $("lv-hint").textContent = "Attenzione: il n. " + n + " ha 4 falli.";
        if (after && after.f >= 5) $("lv-hint").textContent = "Il n. " + n + " è uscito per 5 falli.";
      });
    });
    var log = L.ev.slice(-5).reverse().map(function (e) {
      var q = (e.q < 5 ? e.q + "°" : "S");
      if (e.t === "p") return "<div>" + q + " · #" + e.n + " +" + e.v + "</div>";
      if (e.t === "f") return "<div>" + q + " · #" + e.n + " fallo</div>";
      return "<div>" + q + " · avversari +" + e.v + "</div>";
    });
    $("lv-log").innerHTML = log.join("") || '<div>Nessuna azione registrata.</div>';
    renderClock();
  }
  $("lv-run").addEventListener("click", function () {
    var L = edits.live[liveId], now = Date.now();
    if (L.run) { Logic.liveTick(L, now); L.run = null; }
    else {
      if (!(L.on || []).length) { $("lv-hint").textContent = "Prima segna chi è in campo: «Cambio» e poi i numeri."; FX.vibrate(40); return; }
      if (!L.start5 && L.q === 1) L.start5 = L.on.slice();
      L.run = now;
    }
    FX.vibrate(15); liveSave(); renderClock();
  });

  document.querySelectorAll("#lv-actions button").forEach(function (b) {
    b.addEventListener("click", function () { liveAct = liveAct === b.dataset.a ? null : b.dataset.a; FX.vibrate(8); renderLive(); });
  });
  document.querySelectorAll(".lv-opp button").forEach(function (b) {
    b.addEventListener("click", function () {
      var L = edits.live[liveId]; L.ev.push({ t: "o", v: +b.dataset.o, q: L.q });
      FX.vibrate(12); liveSave(); renderLive("lv-loro");
    });
  });
  $("lv-undo").addEventListener("click", function () {
    var L = edits.live[liveId]; if (!L.ev.length) return;
    L.ev.pop(); FX.vibrate(20); liveSave(); renderLive();
  });
  $("lv-addnum").addEventListener("click", function () {
    var v = $("lv-newnum").value; if (v === "") return;
    var L = edits.live[liveId]; L.extra = L.extra || [];
    if (L.extra.indexOf(+v) < 0) L.extra.push(+v);
    $("lv-newnum").value = ""; liveSave(); renderLive();
  });
  $("lv-close").addEventListener("click", function () {
    $("live").classList.remove("open");
    rebuild(); renderAll();
  });
  var endArmed = false;
  $("lv-end").addEventListener("click", function () {
    if (!endArmed) { endArmed = true; $("lv-end").textContent = "Tocca ancora per chiudere e salvare"; setTimeout(function () { endArmed = false; $("lv-end").textContent = "Termina partita"; }, 4000); return; }
    endArmed = false; $("lv-end").textContent = "Termina partita";
    var g = findGame(liveId), t = TM[g.team];
    Logic.liveTick(edits.live[liveId], Date.now()); edits.live[liveId].run = null;
    var Lx = edits.live[liveId];
    if (Lx.dir) sendDiretta(liveId, true);
    if (!(Lx.ev || []).length && !(Lx.min && Object.keys(Lx.min).length)) {
      delete edits.live[liveId];
      if (A && A.liveClear) { try { A.liveClear(); } catch (e) {} }
      $("live").classList.remove("open");
      saveEdits();
      return;
    }
    var r = Logic.liveResult(edits.live[liveId], g, t);
    if ((Lx.ev || []).length) edits.ris[liveId] = r.ris;
    if (r.tab.length) edits.tab[liveId] = r.tab;
    edits.live[liveId].chiusa = true;
    if (A && A.liveClear) { try { A.liveClear(); } catch (e) {} }
    $("live").classList.remove("open");
    var id = liveId;
    saveEdits();
    FX.vibrate(30);
    var gg = findGame(id);
    if (Logic.esito(gg, TM[gg.team]) === "vinta") FX.confetti(TM[gg.team].club);
    openRecap(id);
  });

  // ---------- Diretta (invio) ----------
  function todayIso() {
    var d = new Date();
    return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  }
  function hhmm(ms) { var d = new Date(ms); return ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); }
  // Fotografia della partita da inviare: solo numeri di maglia, punti, falli e minuti.
  function liveSnapshot(id, end) {
    var L = edits.live[id], g = findGame(id), t = TM[g.team], st = Logic.liveState(L), now = Date.now();
    var set = {};
    Object.keys(st.giocatori).concat(Object.keys(L.min || {}), L.on || [], L.extra || []).forEach(function (n) { set[n] = 1; });
    var pl = {};
    Object.keys(set).forEach(function (n) {
      var x = st.giocatori[n] || { p: 0, f: 0 };
      pl[n] = [x.p, x.f, Math.round(Logic.liveMs(L, +n, now) / 1000)];
    });
    return {
      v: 1, me: Diretta.me, ts: now, end: !!end,
      club: t.club, sq: Logic.teamLabel(t), avv: g.casa ? g.squadraOspite : g.squadraCasa, data: g.data,
      q: L.q, tempi: t.tempi || 0, noi: st.noi, loro: st.loro, quarti: st.quarti, tf: st.falliSquadra[L.q] || 0,
      run: !!L.run && !end, qs: Math.round(Logic.liveMs(L, "q", now) / 1000), on: (L.on || []).slice(), pl: pl,
      ev: L.ev.slice(-6).reverse().map(function (e) { return [e.t, e.n === undefined ? null : e.n, e.v || 0, e.q]; })
    };
  }
  var dirStatus = {};
  function sendDiretta(id, end) {
    if (!window.Diretta) return;
    Diretta.publish(id, liveSnapshot(id, end), function (s, data) {
      dirStatus[id] = { s: s, t: Date.now(), end: data.end };
      if (id === liveId) renderDir();
    });
  }
  function renderDir() {
    var L = edits.live[liveId]; if (!L) return;
    var on = !!L.dir, ds = dirStatus[liveId];
    $("lv-dir").textContent = on ? "📡 In diretta · Ferma" : "📡 Trasmetti in diretta";
    $("lv-dir").classList.toggle("on", on);
    $("lv-dir-link").hidden = !on;
    var txt = "", err = false;
    if (on) {
      if (!ds) txt = "Collegamento…";
      else if (ds.s === "ok") txt = "Inviato alle " + hhmm(ds.t);
      else { err = true; txt = ds.s === "limite" ? "Troppi invii: riprovo tra poco" : "Nessuna connessione: riprovo tra poco"; }
    }
    $("lv-dir-st").textContent = txt;
    $("lv-dir-st").classList.toggle("err", err);
  }
  function followUrl(id) {
    var g = findGame(id), club = g ? TM[g.team].club : CFG.club || "";
    return "https://tankizzu.github.io/Basket-Calendar/" + String(club).toLowerCase() + "/#segui=" + encodeURIComponent(id);
  }
  var dirArmed = false;
  $("lv-dir").addEventListener("click", function () {
    var L = edits.live[liveId], id = liveId;
    if (!window.Diretta) return;
    if (L.dir) { L.dir = false; storeJSON("edits", edits); renderDir(); FX.vibrate(15); return; }
    function start() { L.dir = true; storeJSON("edits", edits); sendDiretta(id, false); renderDir(); FX.vibrate(15); }
    if (dirArmed) { dirArmed = false; start(); return; }
    $("lv-dir-st").textContent = "Controllo…";
    // Se un altro telefono sta già trasmettendo questa partita, avvisa prima di sovrapporsi.
    Diretta.latest(id).then(function (d) {
      if (d && d.me !== Diretta.me && !d.end && Date.now() - d.ts < 15 * 60000) {
        dirArmed = true;
        $("lv-dir-st").textContent = "Un altro telefono sta già trasmettendo questa partita. Tocca ancora per trasmettere lo stesso.";
        $("lv-dir-st").classList.add("err");
        setTimeout(function () { if (dirArmed) { dirArmed = false; renderDir(); } }, 6000);
      } else start();
    }).catch(function () { start(); });
  });
  $("lv-dir-link").addEventListener("click", function () {
    var g = findGame(liveId), t = TM[g.team];
    shareOut("📡 Segui in diretta " + Logic.teamLabel(t) + " – " + (g.casa ? g.squadraOspite : g.squadraCasa) + ":\n" + followUrl(liveId));
  });

  // ---------- Diretta (chi segue) ----------
  var fw = { id: null, stop: null, d: null, rx: 0, timer: null };
  function openFollow(id) {
    closeFollowConn();
    fw.id = id; fw.d = null;
    var g = findGame(id), t = g && TM[g.team];
    $("fw-title").textContent = g ? Logic.teamLabel(t) + " · " + Logic.dayLabel(g.data) : "Diretta";
    $("fw-noi-n").textContent = t ? t.club : "";
    $("fw-loro-n").textContent = g ? (g.casa ? g.squadraOspite : g.squadraCasa) : "";
    $("fw-score").className = "lv-score " + (t ? t.club : "");
    $("fw-noi").textContent = "–"; $("fw-loro").textContent = "–";
    ["fw-q", "fw-tf", "fw-parz", "fw-on", "fw-tab", "fw-log"].forEach(function (k) { $(k).innerHTML = ""; });
    $("fw-msg").textContent = "Collegamento alla diretta…";
    $("fw-st").textContent = ""; $("fw-st").className = "fw-st";
    $("follow").classList.add("open");
    if (!window.Diretta || !window.EventSource) { $("fw-msg").textContent = "Questo telefono non riesce a seguire la diretta."; return; }
    fw.stop = Diretta.follow(id, function (d) {
      if (fw.d && d.ts < fw.d.ts) return;      // un aggiornamento più vecchio arrivato in ritardo
      fw.d = d; fw.rx = Date.now(); renderFollow();
    }, function (s) {
      $("fw-st").textContent = s === "ok" ? (fw.d && fw.d.end ? "" : "● Live") : "Riconnessione…";
      $("fw-st").classList.toggle("on", s === "ok");
      if (s === "ok" && !fw.d) $("fw-msg").textContent = "In attesa: la diretta parte quando chi segna la partita tocca «Trasmetti in diretta» nel Dal vivo.";
    });
    fw.timer = setInterval(function () { if ($("follow").classList.contains("open")) renderFollowClock(); }, 1000);
  }
  function closeFollowConn() {
    if (fw.stop) { fw.stop(); fw.stop = null; }
    clearInterval(fw.timer); fw.timer = null;
  }
  function perLabel(q, tempi) { return q < 5 || tempi ? q + (tempi ? "° tempo" : "° quarto") : "Supplementare"; }
  function fwElapsed(d) { return d.run ? Math.max(0, Date.now() - d.ts) / 1000 : 0; }
  function renderFollowClock() {
    var d = fw.d; if (!d) return;
    var s = Math.floor(d.qs + fwElapsed(d));
    $("fw-q").innerHTML = esc(perLabel(d.q, d.tempi)) + '<div style="font-size:14px;font-weight:700;opacity:.85">' + (d.end ? "Finale" : Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2) + (d.run ? "" : " · tempo fermo")) + "</div>";
    document.querySelectorAll("#fw-tab td.min").forEach(function (c) {
      var n = c.dataset.n, x = d.pl[n]; if (!x) return;
      var sec = x[2] + (d.on.indexOf(+n) >= 0 ? fwElapsed(d) : 0);
      c.textContent = Math.floor(sec / 60) + "'";
    });
  }
  function renderFollow() {
    var d = fw.d; if (!d) return;
    $("fw-noi-n").textContent = d.club; $("fw-loro-n").textContent = d.avv;
    $("fw-score").className = "lv-score " + d.club;
    if (!findGame(fw.id)) $("fw-title").textContent = d.sq + " · " + Logic.dayLabel(d.data);
    var noiEl = $("fw-noi"), loroEl = $("fw-loro");
    [[noiEl, d.noi], [loroEl, d.loro]].forEach(function (p) {
      if (p[0].textContent !== String(p[1])) { p[0].textContent = p[1]; p[0].classList.remove("bump"); void p[0].offsetWidth; p[0].classList.add("bump"); }
    });
    $("fw-tf").textContent = d.end ? "" : "Falli di squadra nel periodo: " + d.tf;
    $("fw-msg").textContent = d.end ? "Partita terminata." : "Aggiornato alle " + hhmm(d.ts) + ".";
    if (d.end) { $("fw-st").textContent = "Finita"; $("fw-st").classList.remove("on"); }
    $("fw-parz").innerHTML = (d.quarti || []).map(function (p, i) {
      return "<span><b>" + (i < 4 || d.tempi ? i + 1 + "°" : "S") + "</b>" + p[0] + "–" + p[1] + "</span>";
    }).join("");
    $("fw-on").textContent = d.on.length && !d.end ? "In campo: " + d.on.slice().sort(function (a, b) { return a - b; }).map(function (n) { return "#" + n; }).join(" ") : "";
    var nums = Object.keys(d.pl).map(Number).sort(function (a, b) { return d.pl[b][0] - d.pl[a][0] || a - b; });
    var hasMin = nums.some(function (n) { return d.pl[n][2] > 0; });
    $("fw-tab").innerHTML = nums.length ? "<table><tr><th>N°</th><th>Punti</th><th>Falli</th>" + (hasMin ? "<th>Min</th>" : "") + "</tr>" +
      nums.map(function (n) {
        var x = d.pl[n];
        return '<tr class="' + (d.on.indexOf(n) >= 0 && !d.end ? "oncourt" : "") + (x[1] >= 5 ? " f5" : "") + '"><td>#' + n + "</td><td>" + x[0] + "</td><td>" + x[1] + "</td>" +
          (hasMin ? '<td class="min" data-n="' + n + '"></td>' : "") + "</tr>";
      }).join("") + "</table>" : "";
    $("fw-log").innerHTML = (d.ev || []).map(function (e) {
      var q = e[3] < 5 ? e[3] + "°" : "S";
      if (e[0] === "p") return "<div>" + q + " · #" + e[1] + " +" + e[2] + "</div>";
      if (e[0] === "f") return "<div>" + q + " · #" + e[1] + " fallo</div>";
      return "<div>" + q + " · avversari +" + e[2] + "</div>";
    }).join("");
    renderFollowClock();
  }
  $("fw-close").addEventListener("click", function () {
    closeFollowConn();
    $("follow").classList.remove("open");
    if (/^#segui=/.test(location.hash)) { try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {} }
  });
  function followFromHash() {
    var m = /^#segui=(.+)$/.exec(location.hash || "");
    if (m) openFollow(decodeURIComponent(m[1]));
  }
  window.addEventListener("hashchange", followFromHash);
  setTimeout(followFromHash, 0);

  // ---------- Riepilogo ----------
  var recapId = null;
  function openRecap(id) {
    recapId = id;
    var g = findGame(id);
    $("recap-text").value = Logic.recap(g, TM[g.team]);
    $("recap-photo").style.display = g.foto && g.foto.length && A && A.sharePhoto ? "" : "none";
    $("recap-sheet").classList.add("open"); $("sheet-bg").classList.add("open");
  }
  function closeRecap() { $("recap-sheet").classList.remove("open"); $("sheet-bg").classList.remove("open"); }
  $("recap-close").addEventListener("click", closeRecap);
  $("recap-share").addEventListener("click", function () { shareOut($("recap-text").value); });
  $("recap-img").addEventListener("click", function () { closeRecap(); openImage(recapId); });
  $("recap-photo").addEventListener("click", function () {
    var g = findGame(recapId);
    if (g.foto && g.foto.length && A && A.sharePhoto) A.sharePhoto(g.foto[g.foto.length - 1]);
  });

  // ---------- Presenze agli allenamenti ----------
  var presId = null, presDraft = [];
  function presRoster(g) {
    // numeri delle squadre dello stesso club + presenze già segnate
    var set = {};
    BASE.squadre.forEach(function (t) { if (t.club === TM[g.team].club) roster(t.id).forEach(function (n) { set[n] = 1; }); });
    DATA.partite.forEach(function (x) { if (x.team === g.team && x.presenti) x.presenti.forEach(function (n) { set[n] = 1; }); });
    presDraft.forEach(function (n) { set[n] = 1; });
    return Object.keys(set).map(Number).sort(function (a, b) { return a - b; });
  }
  function renderPres() {
    var g = findGame(presId);
    $("pres-grid").innerHTML = presRoster(g).map(function (n) {
      return '<button data-n="' + n + '"' + (presDraft.indexOf(n) >= 0 ? ' class="on"' : "") + "><b>" + n + "</b><small>" + (presDraft.indexOf(n) >= 0 ? "presente" : "—") + "</small></button>";
    }).join("") || '<p class="empty" style="grid-column:1/-1">Aggiungi i numeri di maglia qui sotto.</p>';
    $("pres-grid").querySelectorAll("button").forEach(function (b) {
      b.addEventListener("click", function () {
        var n = +b.dataset.n, i = presDraft.indexOf(n);
        if (i >= 0) presDraft.splice(i, 1); else presDraft.push(n);
        FX.vibrate(8); renderPres();
      });
    });
    $("pres-count").textContent = presDraft.length + " presenti";
  }
  function openPres(id) {
    presId = id;
    var g = findGame(id);
    presDraft = (edits.pres[id] || []).slice();
    var nt = edits.nota[id] || {};
    $("nota-fatto").value = nt.fatto || ""; $("nota-come").value = nt.come || "";
    $("pres-title").textContent = Logic.matchTitle(g) + " · " + Logic.dayLabel(g.data);
    renderPres();
    $("pres-sheet").classList.add("open"); $("sheet-bg").classList.add("open");
  }
  function closePres() { $("pres-sheet").classList.remove("open"); $("sheet-bg").classList.remove("open"); }
  $("pres-close").addEventListener("click", closePres);
  $("pres-addnum").addEventListener("click", function () {
    var v = $("pres-newnum").value; if (v === "") return;
    if (presDraft.indexOf(+v) < 0) presDraft.push(+v);
    $("pres-newnum").value = ""; renderPres();
  });
  $("pres-save").addEventListener("click", function () {
    if (presDraft.length) edits.pres[presId] = presDraft.slice().sort(function (a, b) { return a - b; }); else delete edits.pres[presId];
    var fatto = $("nota-fatto").value.trim(), come = $("nota-come").value.trim();
    if (fatto || come) edits.nota[presId] = { fatto: fatto, come: come }; else delete edits.nota[presId];
    closePres(); saveEdits(); FX.vibrate(15);
  });

  // ---------- Incarichi per le gare in casa ----------
  var incId = null;
  function openInc(id) {
    incId = id;
    var g = findGame(id), x = edits.inc[id] || {};
    $("inc-title").textContent = Logic.teamLabel(TM[g.team]) + " · " + Logic.matchTitle(g) + " · " + Logic.dayLabel(g.data);
    ["seg", "crono", "a24", "porta"].forEach(function (k) { $("inc-" + k).value = x[k] || ""; });
    $("inc-sheet").classList.add("open"); $("sheet-bg").classList.add("open");
  }
  function closeInc() { $("inc-sheet").classList.remove("open"); $("sheet-bg").classList.remove("open"); }
  $("inc-close").addEventListener("click", closeInc);
  $("inc-save").addEventListener("click", function () {
    var x = {}, any = false;
    ["seg", "crono", "a24", "porta"].forEach(function (k) { var v = $("inc-" + k).value.trim(); if (v) { x[k] = v; any = true; } });
    if (any) edits.inc[incId] = x; else delete edits.inc[incId];
    closeInc(); saveEdits(); FX.vibrate(15);
  });

  // ---------- Borsa pre-gara ----------
  var borsaId = null;
  function renderBorsa() {
    var done = edits.borsa[borsaId] || [];
    $("borsa-list").innerHTML = settings.borsa.map(function (it, i) {
      var on = done.indexOf(it) >= 0;
      return '<label class="' + (on ? "done" : "") + '"><input type="checkbox" data-i="' + i + '"' + (on ? " checked" : "") + "> " + esc(it) + "</label>";
    }).join("");
    var n = settings.borsa.filter(function (it) { return done.indexOf(it) >= 0; }).length;
    $("borsa-count").textContent = n === settings.borsa.length ? "✅ Tutto pronto" : n + " su " + settings.borsa.length;
    $("borsa-list").querySelectorAll("input").forEach(function (c) {
      c.addEventListener("change", function () {
        var it = settings.borsa[+c.dataset.i], arr = edits.borsa[borsaId] = (edits.borsa[borsaId] || []).filter(function (x) { return x !== it; });
        if (c.checked) arr.push(it);
        if (!arr.length) delete edits.borsa[borsaId];
        storeJSON("edits", edits); FX.vibrate(8); renderBorsa();
      });
    });
  }
  function openBorsa(id) {
    borsaId = id;
    var g = findGame(id);
    $("borsa-title").textContent = Logic.teamLabel(TM[g.team]) + " · " + Logic.matchTitle(g) + " · " + Logic.dayLabel(g.data);
    renderBorsa();
    $("borsa-sheet").classList.add("open"); $("sheet-bg").classList.add("open");
  }
  function closeBorsa() {
    var was = $("borsa-sheet").classList.contains("open");
    $("borsa-sheet").classList.remove("open"); $("sheet-bg").classList.remove("open");
    if (was) { rebuild(); renderAll(); }
  }
  $("borsa-close").addEventListener("click", closeBorsa);
  $("borsa-reset").addEventListener("click", function () { delete edits.borsa[borsaId]; storeJSON("edits", edits); renderBorsa(); });

  // ---------- Backup ----------
  function backupJson() {
    return JSON.stringify({ app: CFG.nome, versione: 1, creato: new Date().toISOString(), edits: edits, settings: settings });
  }
  function restoreBackup(raw) {
    var b;
    try { b = JSON.parse(raw); } catch (e) { b = null; }
    if (!b || !b.edits || typeof b.edits !== "object") { $("bk-msg").textContent = "Il file scelto non è un backup di questa app."; return; }
    edits = b.edits;
    ["mod", "ris", "foto", "tab", "pres", "live", "inc", "borsa", "nota"].forEach(function (k) { edits[k] = edits[k] || {}; });
    ["add", "del"].forEach(function (k) { edits[k] = edits[k] || []; });
    if (b.settings) {
      var cal = settings.calendarId; // il calendario Google dipende dal telefono: tengo quello attuale
      settings = Logic.mergeSettings(BASE, b.settings); settings.calendarId = cal;
      storeJSON("settings", settings);
    }
    saveEdits();
    renderSettingsAll();
    $("bk-msg").textContent = "✅ Backup del " + (b.creato ? Logic.fmtDM(b.creato.slice(0, 10)) : "?") + " ripristinato.";
  }
  window.onBackupDone = function (kind, ok, res) {
    if (kind === "export") $("bk-msg").textContent = ok ? "✅ Backup salvato." : "Backup non salvato.";
    else if (!ok) $("bk-msg").textContent = res === null ? "Nessun file scelto, oppure il file non si legge." : "Ripristino non riuscito.";
    else restoreBackup(res);
  };
  var restoreArmed = false;
  $("bk-export").addEventListener("click", function () {
    var name = "backup-" + (CFG.apk || "basket") + "-" + new Date().toISOString().slice(0, 10) + (A && A.exportBackup ? ".zip" : ".json");
    if (A && A.exportBackup) { A.exportBackup(backupJson(), name); return; }
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([backupJson()], { type: "application/json" }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
    $("bk-msg").textContent = "✅ Backup scaricato (senza foto dei referti).";
  });
  $("bk-import").addEventListener("click", function () {
    if (!restoreArmed) {
      restoreArmed = true;
      $("bk-import").textContent = "Tocca ancora: sostituisce i dati attuali";
      setTimeout(function () { restoreArmed = false; $("bk-import").textContent = "Ripristina da backup"; }, 4000);
      return;
    }
    restoreArmed = false; $("bk-import").textContent = "Ripristina da backup";
    if (A && A.importBackup) { A.importBackup(); return; }
    var inp = document.createElement("input"); inp.type = "file"; inp.accept = ".json,application/json";
    inp.onchange = function () { var f = inp.files[0]; if (!f) return; var r = new FileReader(); r.onload = function () { restoreBackup(r.result); }; r.readAsText(f); };
    inp.click();
  });

  // ---------- Calendario del mese (PDF) ----------
  function monthHtml(y, m) {
    var pref = y + "-" + Logic.pad(m + 1);
    var list = filtered().filter(function (g) { return g.data.slice(0, 7) === pref && (ui.showTrain || !Logic.isTraining(g) || Logic.isEvent(g)); });
    var byDay = {};
    list.forEach(function (g) { (byDay[g.data] = byDay[g.data] || []).push(g); });
    var rows = Object.keys(byDay).sort().map(function (d) {
      return byDay[d].map(function (g, i) {
        var t = TM[g.team], tr = Logic.isTraining(g);
        return "<tr class=\"" + (g.stato === "annullata" ? "x" : "") + (tr ? " tr" : "") + "\">" +
          (i ? "<td></td>" : '<td class="d" rowspan="1"><b>' + esc(Logic.dayLabel(d).replace(/ \d{4}$/, "")) + "</b></td>") +
          "<td>" + esc(g.ora) + (g.oraFine ? "–" + esc(g.oraFine) : "") + "</td>" +
          '<td><span class="c ' + t.club + '"></span>' + esc(tr ? (g.gruppo || "Allenamento " + t.club) : Logic.teamLabel(t)) + "</td>" +
          "<td>" + esc(tr ? "Allenamento" : Logic.matchTitle(g)) + (g.amichevole ? " (amichevole)" : "") + (g.stato === "annullata" ? " — ANNULLATA" : "") +
          (g.ritrovo && !tr && g.stato !== "annullata" ? '<div class="s">Ritrovo ' + esc(g.ritrovo) + "</div>" : "") + "</td>" +
          "<td>" + esc(g.sede || "") + "</td></tr>";
      }).join("");
    }).join("");
    var title = MESI[m].charAt(0).toUpperCase() + MESI[m].slice(1) + " " + y;
    return '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Calendario ' + title + "</title><style>" +
      "body{font:10.5pt system-ui,sans-serif;color:#111;margin:20px}h1{margin:0 0 4px;font-size:18pt}p{margin:0 0 12px;color:#555}" +
      "table{width:100%;border-collapse:collapse}td,th{border-bottom:1px solid #ddd;padding:5px 6px;text-align:left;vertical-align:top}th{font-size:9pt;color:#555}" +
      "td.d{white-space:nowrap}.s{font-size:9pt;color:#555}.tr{color:#555}.x{color:#999;text-decoration:line-through}" +
      ".c{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px;background:#2443c8}.c.LIONS{background:#1f7a3d}</style></head><body>" +
      "<h1>" + esc(title) + "</h1><p>" + esc(CFG.nome) + " · " + list.length + " impegni</p>" +
      (rows ? "<table><tr><th>Giorno</th><th>Ora</th><th>Squadra</th><th>Impegno</th><th>Dove</th></tr>" + rows + "</table>" : "<p>Nessun impegno in questo mese con i filtri attuali.</p>") +
      '<p style="margin-top:18px;font-size:8pt;color:#888">Stampato il ' + Logic.fmtDM(new Date().toISOString().slice(0, 10)) + ". Mostra le squadre e gli allenamenti scelti nei filtri.</p></body></html>";
  }
  $("btn-month-pdf").addEventListener("click", function () {
    var html = monthHtml(ui.month.y, ui.month.m), name = "Calendario " + MESI[ui.month.m] + " " + ui.month.y;
    if (A && A.printHtml) A.printHtml(html, name);
    else { var w = window.open("", "_blank"); if (w) { w.document.write(html); w.document.close(); setTimeout(function () { w.print(); }, 400); } }
  });

  function attendanceHtml(teamId) {
    var a = Logic.attendance(DATA, teamId);
    if (!a.sedute) return '<p class="empty">Nessuna presenza segnata.</p>';
    return '<div class="kpis"><div class="kpi"><b>' + a.sedute + '</b><span>Allenamenti segnati</span></div>' +
      '<div class="kpi"><b>' + a.giocatori.length + '</b><span>Giocatori</span></div>' +
      '<div class="kpi"><b>' + Math.round(a.giocatori.reduce(function (s, x) { return s + x.perc; }, 0) / Math.max(1, a.giocatori.length) * 100) + '%</b><span>Presenza media</span></div></div>' +
      "<h2>Presenze per numero</h2>" + '<div class="card bars">' + a.giocatori.map(function (x, i) {
        return '<div class="q"><div><b>#' + x.n + '</b></div><div class="track"><div class="bar f" style="width:' + (x.perc * 100) + "%;animation-delay:" + (i * 50) + 'ms"></div>' +
          '<div class="v">' + x.presenze + " su " + a.sedute + " · " + Math.round(x.perc * 100) + "%</div></div></div>";
      }).join("") + "</div>";
  }

  // Punteggio nello stesso ordine del titolo "Casa – Ospite" (r da Logic.stats: fatti/subiti della nostra squadra).
  function scoreInOrder(r) {
    var mineCasa = r.g.squadraCasa === TM[r.g.team].club;
    return mineCasa ? r.fatti + "–" + r.subiti : r.subiti + "–" + r.fatti;
  }
  // ---------- Resoconto di stagione (PDF) ----------
  function reportHtml(teamId) {
    var t = TM[teamId], st = Logic.stats(DATA, teamId), a = Logic.attendance(DATA, teamId.indexOf("bd-") === 0 ? "bd-all" : "li-all");
    var f1 = function (x) { return (Math.round(x * 10) / 10).toString().replace(".", ","); };
    var rows = st.partite.map(function (r) {
      return "<tr><td>" + esc(Logic.dayLabel(r.g.data)) + "</td><td>" + esc(Logic.matchTitle(r.g)) + "</td><td>" + scoreInOrder(r) + "</td><td>" + { vinta: "V", persa: "P", pari: "=" }[r.esito] + "</td></tr>";
    }).join("");
    var pl = st.giocatori.map(function (x) {
      return "<tr><td>#" + x.n + "</td><td>" + x.partite + "</td><td>" + (x.partitePunti ? x.punti : "–") + "</td><td>" + (x.partitePunti ? f1(x.punti / x.partitePunti) : "–") + "</td><td>" + x.falli + "</td></tr>";
    }).join("");
    var q = st.quarti.map(function (x) { return "<tr><td>" + x.periodo + "</td><td>" + f1(x.fatti) + "</td><td>" + f1(x.subiti) + "</td></tr>"; }).join("");
    var pres = a.giocatori.map(function (x) { return "<tr><td>#" + x.n + "</td><td>" + x.presenze + " su " + a.sedute + "</td><td>" + Math.round(x.perc * 100) + "%</td></tr>"; }).join("");
    var logo = window.LOGHI[t.club === "LIONS" ? "lions" : "bulldogs"];
    var col = t.club === "LIONS" ? "#1f7a3d" : "#2443c8";
    return '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Resoconto ' + esc(Logic.teamLabel(t)) + "</title><style>" +
      "body{font:12pt system-ui,sans-serif;color:#111;margin:24px}h1{margin:0;color:" + col + "}h2{font-size:13pt;margin:22px 0 6px;color:" + col + "}" +
      "table{width:100%;border-collapse:collapse}td,th{border-bottom:1px solid #ddd;padding:5px 6px;text-align:left}th{font-size:10pt;color:#555}" +
      ".h{display:flex;gap:16px;align-items:center}.h img{width:72px;height:72px}.k{display:flex;gap:24px;margin-top:10px}.k b{font-size:20pt;display:block}</style></head><body>" +
      '<div class="h"><img src="' + logo + '"><div><h1>' + esc(Logic.teamLabel(t)) + "</h1><div>" + esc(t.campionato) + " · stagione 2026/27</div></div></div>" +
      '<div class="k"><div><b>' + st.vinte + "–" + st.perse + "</b>vinte–perse</div><div><b>" + f1(st.mediaFatti) + "</b>punti fatti (media)</div><div><b>" + f1(st.mediaSubiti) + "</b>punti subiti (media)</div></div>" +
      (rows ? "<h2>Partite</h2><table><tr><th>Data</th><th>Partita</th><th>Punti</th><th>Esito</th></tr>" + rows + "</table>" : "") +
      (q ? "<h2>Media per quarto</h2><table><tr><th>Quarto</th><th>Fatti</th><th>Subiti</th></tr>" + q + "</table>" : "") +
      (pl ? "<h2>Giocatori (per numero)</h2><table><tr><th>N°</th><th>Gare</th><th>Punti</th><th>Media</th><th>Falli</th></tr>" + pl + "</table>" : "") +
      (pres ? "<h2>Presenze agli allenamenti</h2><table><tr><th>N°</th><th>Presenze</th><th>%</th></tr>" + pres + "</table>" : "") +
      '<p style="margin-top:24px;font-size:9pt;color:#777">Generato da ' + esc(CFG.nome) + " il " + Logic.fmtDM(new Date().toISOString().slice(0, 10)) + "</p></body></html>";
  }
  $("btn-report").addEventListener("click", function () {
    var id = /-all$/.test(statsTeam) ? (statsTeam.indexOf("bd-") === 0 ? "bd-u15" : "li-sen") : statsTeam;
    if (!TM[id]) id = BASE.squadre[0].id;
    var html = reportHtml(id);
    if (A && A.printHtml) A.printHtml(html, "Resoconto " + Logic.teamLabel(TM[id]));
    else { var w = window.open("", "_blank"); if (w) { w.document.write(html); w.document.close(); setTimeout(function () { w.print(); }, 400); } }
  });

  // ---------- Grafica per WhatsApp ----------
  var imgData = "", imgName = "";
  function openImage(id) {
    var g = findGame(id), t = TM[g.team];
    var post = !!Logic.esito(g, t);
    var top = (g.tabellino || []).filter(function (r) { return r.p !== null && r.p !== undefined && r.p > 0; })
      .sort(function (a, b) { return b.p - a.p; }).slice(0, 3);
    var gd = Logic.dayLabel(g.data);
    $("img-title").textContent = post ? "Grafica del risultato" : "Grafica della partita";
    $("img-prev").removeAttribute("src");
    $("img-sheet").classList.add("open");
    $("sheet-bg").classList.add("open");
    FX.cardImage({
      tipo: post ? "post" : "pre", club: t.club, squadra: Logic.teamLabel(t), campionato: g.amichevole ? "Amichevole" : t.campionato,
      giorno: gd.charAt(0).toUpperCase() + gd.slice(1), ora: g.ora, casa: g.casa, casaNome: g.squadraCasa, ospiteNome: g.squadraOspite,
      ritrovo: g.ritrovo, luogoRitrovo: g.luogoRitrovo, sede: g.sede, ris: g.risultato, marcatori: top,
      tab: post ? (g.tabellino || []).slice().sort(function (a, b) { return (b.p || 0) - (a.p || 0) || b.f - a.f || a.n - b.n; }) : [],
      quarti: post && g.risultato.parziali ? g.risultato.parziali.map(function (p) { return g.squadraCasa === t.club ? p : [p[1], p[0]]; }) : [],
      tempi: t.tempi || 0, noiNome: t.club, loroNome: g.squadraCasa === t.club ? g.squadraOspite : g.squadraCasa
    }, function (url) {
      imgData = url;
      imgName = (post ? "risultato-" : "partita-") + g.id + ".png";
      $("img-prev").src = url;
    });
  }
  function closeImage() { $("img-sheet").classList.remove("open"); $("sheet-bg").classList.remove("open"); }
  $("img-close").addEventListener("click", closeImage);
  $("img-share").addEventListener("click", function () { if (imgData) { FX.vibrate(12); FX.shareImage(imgData, imgName); } });

  // ---------- Condivisione ----------
  function shareOut(text) {
    if (A && A.share) A.share(text);
    else if (navigator.share) navigator.share({ text: text });
  }
  function copyOut(text) {
    if (A && A.copy) A.copy(text);
    else if (navigator.clipboard) navigator.clipboard.writeText(text);
    $("sh-msg").textContent = "Copiato negli appunti.";
  }

  function shareListText() {
    var days = +$("sh-period").value;
    var withTrain = $("sh-train").checked;
    var now = new Date();
    var from = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var to = days ? new Date(from.getFullYear(), from.getMonth(), from.getDate() + days) : null;
    var games = filtered().filter(function (g) {
      var d = Logic.toDate(g.data);
      return d >= from && (!to || d < to) && (withTrain || !Logic.isTraining(g) || Logic.isEvent(g));
    });
    if (!games.length) return "";
    var head = "🏀 *Impegni " + (days ? "dei prossimi " + days + " giorni" : "in programma") + "*";
    return head + "\n\n" + games.map(function (g) { return Logic.shareText(g, TM[g.team]); }).join("\n\n—\n\n");
  }

  function openShare() {
    $("sh-msg").textContent = "";
    refreshShare();
    $("share-sheet").classList.add("open");
    $("sheet-bg").classList.add("open");
  }
  function refreshShare() {
    var t = shareListText();
    $("sh-text").value = t;
    $("sh-count").textContent = t ? "" : "Nessun impegno nel periodo con i filtri scelti.";
  }
  function closeShare() {
    $("share-sheet").classList.remove("open");
    $("sheet-bg").classList.remove("open");
  }
  $("btn-share").addEventListener("click", openShare);
  $("sh-period").addEventListener("change", refreshShare);
  $("sh-train").addEventListener("change", refreshShare);
  $("sh-copy").addEventListener("click", function () { if ($("sh-text").value) copyOut($("sh-text").value); });
  $("sh-send").addEventListener("click", function () { if ($("sh-text").value) shareOut($("sh-text").value); });
  $("sh-close").addEventListener("click", closeShare);

  // ---------- Statistiche ----------
  var statsTeam = "bd-u15";
  function renderStats(verso) {
    var teams = BASE.squadre.filter(function (t) { return !/-all$/.test(t.id) || Logic.attendance(DATA, t.id).sedute > 0; });
    var withRes = teams.filter(function (t) { var x = Logic.stats(DATA, t.id); return x.giocate > 0 || x.giocatori.length > 0 || Logic.attendance(DATA, t.id).sedute > 0; });
    var list = withRes.length ? withRes : teams.filter(function (t) { return t.id === statsTeam; });
    if (!list.some(function (t) { return t.id === statsTeam; }) && list.length) statsTeam = list[0].id;
    $("stats-team").innerHTML = list.map(function (t) {
      return '<button data-st="' + t.id + '"' + (t.id === statsTeam ? ' class="on"' : "") + ">" + esc(t.nome.replace("Under ", "U")) + " " + (t.club === "LIONS" ? "LIONS" : "BD") + "</button>";
    }).join("");
    $("stats-team").querySelectorAll("button").forEach(function (b) {
      b.addEventListener("click", function () {
        if (V2 && b.dataset.st === statsTeam) return;
        var ids = list.map(function (t) { return t.id; }), verso = ids.indexOf(b.dataset.st) > ids.indexOf(statsTeam) ? 1 : -1;
        statsTeam = b.dataset.st; FX.vibrate(6); renderStats(verso);
      });
    });
    if (V2) {
      $("view-stats").style.setProperty("--k", tinteDi(statsTeam)[0]);
      slidePill($("stats-team"));
    }
    var st = Logic.stats(DATA, statsTeam), t = TM[statsTeam];
    document.getElementById("view-stats").style.setProperty("--accent", t.club === "LIONS" ? "var(--lions)" : "var(--bulldogs)");
    if (/-all$/.test(statsTeam)) { $("stats").innerHTML = attendanceHtml(statsTeam); return; }
    if (!st.giocate && !st.giocatori.length) {
      $("stats").innerHTML = '<p class="empty">Nessun risultato inserito per ' + esc(Logic.teamLabel(t)) + '. Aggiungili da una partita con «Risultato e referto».</p>';
      return;
    }
    if (V2) { statsV2(st, t, verso); return; }
    var hasMin = st.giocatori.some(function (x) { return x.partiteMinuti; });
    var max = 1;
    st.quarti.forEach(function (q) { max = Math.max(max, q.fatti, q.subiti); });
    var f1 = function (x) { return (Math.round(x * 10) / 10).toString().replace(".", ","); };
    $("stats").innerHTML =
      '<div class="kpis"><div class="kpi"><b>' + st.vinte + "–" + st.perse + (st.pari ? "–" + st.pari : "") + "</b><span>Vinte–perse</span></div>" +
      '<div class="kpi" style="animation-delay:60ms"><b>' + f1(st.mediaFatti) + "</b><span>Punti fatti (media)</span></div>" +
      '<div class="kpi" style="animation-delay:120ms"><b>' + f1(st.mediaSubiti) + "</b><span>Punti subiti (media)</span></div></div>" +
      (st.partite.length ? "<h2>Ultime partite</h2>" + '<div class="form-row">' + st.partite.slice(-5).map(function (r, i) {
        return '<span class="fdot ' + r.esito + '" style="animation-delay:' + (i * 60) + 'ms">' + { vinta: "V", persa: "P", pari: "=" }[r.esito] + "</span>";
      }).join("") + "</div>" : "") +
      trendChart(st) +
      scorerCards(st) +
      (st.quarti.length ? "<h2>Media per quarto</h2>" + '<div class="card bars">' + st.quarti.map(function (q, i) {
        return '<div class="q"><div>' + esc(q.periodo) + '</div><div class="track">' +
          '<div class="bar f" style="width:' + (q.fatti / max * 100) + "%;animation-delay:" + (i * 70) + 'ms"></div>' +
          '<div class="bar s" style="width:' + (q.subiti / max * 100) + "%;animation-delay:" + (i * 70 + 35) + 'ms"></div>' +
          '<div class="v">fatti ' + f1(q.fatti) + " · subiti " + f1(q.subiti) + "</div></div></div>";
      }).join("") + '<div class="legend"><span class="dot" style="background:var(--ok)"></span> Fatti <span class="dot" style="background:var(--warn)"></span> Subiti</div></div>' : "") +
      (st.giocatori.length ? "<h2>Giocatori (per numero)</h2>" + '<div class="card ptab"><table><thead><tr><th>N°</th><th>Gare</th><th>Punti</th><th>Media</th><th>Max</th><th>Falli</th><th>F/gara</th>' + (hasMin ? "<th>Min</th><th>Q5</th>" : "") + "</tr></thead><tbody>" +
        st.giocatori.map(function (x) {
          var pp = x.partitePunti;
          return "<tr><td><b>" + esc(x.n) + "</b></td><td>" + x.partite + "</td><td><b>" + (pp ? x.punti : "–") + "</b></td><td>" + (pp ? f1(x.punti / pp) : "–") +
            "</td><td>" + (pp ? x.max : "–") + '</td><td class="' + (x.falli / x.partite >= 4 ? "ko" : "") + '">' + x.falli + "</td><td>" + f1(x.falli / x.partite) + "</td>" +
            (hasMin ? "<td>" + (x.partiteMinuti ? x.minuti : "–") + "</td><td>" + (x.quintetti || "–") + "</td>" : "") + "</tr>";
        }).join("") + "</tbody></table></div>" : "") +
      (st.partite.length ? "<h2>Partite</h2>" : "") + st.partite.map(function (r) {
        return '<div class="card res"><div><div>' + esc(Logic.matchTitle(r.g)) + '</div><div class="hint" style="margin:0">' +
          esc(Logic.dayLabel(r.g.data)) + "</div></div>" +
          '<div class="e ' + (r.esito === "vinta" ? "ok" : r.esito === "persa" ? "ko" : "") + '">' + scoreInOrder(r) + "</div></div>";
      }).join("");
    if (V2) { $("stats").querySelectorAll(".kpi b, .scorer .num").forEach(function (b) { b.setAttribute("data-count", ""); }); countUp($("stats")); }
  }

  // ---------- Statistiche in stile "Scena" (grafica v2): stessi numeri, solo aspetto e movimento ----------
  // Pillola scura che scivola sotto il pulsante scelto (anche in una fila che scorre).
  function slidePill(bar) {
    var on = bar.querySelector("button.on"); if (!on) return;
    var ind = bar.querySelector(".pill-ind");
    if (!ind) { ind = document.createElement("i"); ind.className = "pill-ind"; ind.setAttribute("aria-hidden", "true"); bar.insertBefore(ind, bar.firstChild); }
    var place = function () { ind.style.width = on.offsetWidth + "px"; ind.style.transform = "translateX(" + on.offsetLeft + "px)"; };
    place();
    var key = on.dataset.st || on.dataset.k;
    if (bar.dataset.prev !== key) {
      bar.dataset.prev = key;
      var x = on.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2;
      bar.scrollTo({ left: x, behavior: window.Kit && window.Kit.fermo.matches ? "auto" : "smooth" });
    }
  }
  var f1s = function (x) { return (Math.round(x * 10) / 10).toString().replace(".", ","); };
  // I numeri con data-n scorrono fino al loro valore quando entrano nello schermo.
  var contaOcchio = "IntersectionObserver" in window ? new IntersectionObserver(function (E) {
    E.forEach(function (e) {
      if (!e.isIntersecting) return;
      contaOcchio.unobserve(e.target);
      var v = +e.target.dataset.n, dec = e.target.dataset.dec === "1";
      if (window.Kit) window.Kit.conta(e.target, v, function (x) { return dec ? f1s(x) : String(Math.round(x)); });
    });
  }, { threshold: .4 }) : null;
  function numSpan(v, dec) {
    return '<span class="num-c" data-n="' + v + '"' + (dec ? ' data-dec="1"' : "") + ">" + (dec ? f1s(v) : v) + "</span>";
  }
  function statsV2(st, t, verso) {
    var el = $("stats"), P = st.partite, maxF = 1;
    P.forEach(function (r) { maxF = Math.max(maxF, r.fatti, r.subiti); });
    var ultima = P[P.length - 1];
    var vMax = Math.max(1, st.mediaFatti, st.mediaSubiti);
    var html =
      '<div class="capo" data-s="capo"><p class="cq">' + esc(Logic.teamLabel(t)) + "</p>" +
      '<div class="cifra"><span id="st-n">0</span><span id="st-u"></span></div><p class="scarto" id="st-s"></p>' +
      (P.length ? '<div class="colonne st-col nasce" id="st-c" role="group" aria-label="Partite giocate">' + P.map(function (r, i) {
        return '<button style="--h:' + Math.max(.06, r.fatti / maxF).toFixed(3) + ";--n:" + i + '" class="' + r.esito + '" data-i="' + i + '" aria-pressed="false" aria-label="' +
          esc(Logic.dayLabel(r.g.data) + ", " + Logic.matchTitle(r.g) + ", " + scoreInOrder(r)) + '"><i></i><span>' + Number(r.g.data.slice(8)) + "</span></button>";
      }).join("") + "</div>" : "") + "</div>" +
      '<section class="sc-sez" data-s="medie"><h2>Punti a partita</h2>' +
      '<div class="coppia cresce"><span>Fatti</span><div class="pista"><i style="--w:' + (st.mediaFatti / vMax).toFixed(3) + '"></i><b>' + numSpan(st.mediaFatti, true) + "</b></div>" +
      '<span>Subiti</span><div class="pista"><i class="sp" style="--w:' + (st.mediaSubiti / vMax).toFixed(3) + ';--n:1"></i><b>' + numSpan(st.mediaSubiti, true) + "</b></div></div></section>";
    if (P.length) {
      html += '<section class="sc-sez" data-s="forma"><h2>Ultime partite</h2><div class="forma cresce">' + P.slice(-5).map(function (r, i) {
        return '<span class="fd ' + r.esito + '" style="--n:' + i + '">' + { vinta: "V", persa: "P", pari: "=" }[r.esito] + "</span>";
      }).join("") + "</div></section>";
    }
    var tr = trendChart(st).replace(/<h2>Andamento · (.*?)<\/h2>/, '<h2>Andamento</h2><p class="m sotto">$1</p>');
    if (tr) html += '<section class="sc-sez st-trend cresce" data-s="andamento">' + tr + "</section>";
    var top = st.giocatori.filter(function (x) { return x.partitePunti && x.punti > 0; }).slice(0, 3);
    if (top.length) {
      html += '<section class="sc-sez sc-flush" data-s="marcatori"><h2>Migliori marcatori</h2>' + top.map(function (x, i) {
        return '<div class="annata cresce"><span class="num">#' + esc(x.n) + "</span><b>" + numSpan(x.punti) + " punti</b>" +
          '<span class="m">' + f1s(x.punti / x.partitePunti) + " a gara</span><span></span>" +
          '<i class="quota" style="--w:' + (x.punti / top[0].punti).toFixed(3) + ";--n:" + i + '"></i></div>';
      }).join("") + "</section>";
    }
    if (st.quarti.length) {
      var qm = 1; st.quarti.forEach(function (q) { qm = Math.max(qm, q.fatti, q.subiti); });
      html += '<section class="sc-sez" data-s="quarti"><h2>Media per ' + (t.tempi ? "tempo" : "quarto") + "</h2>" +
        st.quarti.map(function (q, i) {
          return '<p class="qlab">' + esc(q.periodo) + '</p><div class="coppia cresce"><span>Fatti</span><div class="pista"><i style="--w:' + (q.fatti / qm).toFixed(3) + ";--n:" + i + '"></i><b>' + f1s(q.fatti) + "</b></div>" +
            '<span>Subiti</span><div class="pista"><i class="sp" style="--w:' + (q.subiti / qm).toFixed(3) + ";--n:" + i + '"></i><b>' + f1s(q.subiti) + "</b></div></div>";
        }).join("") + "</section>";
    }
    if (st.giocatori.length) {
      var hasMin = st.giocatori.some(function (x) { return x.partiteMinuti; });
      html += '<section class="sc-sez" data-s="giocatori"><h2>Giocatori per numero</h2><div class="ptab"><table><thead><tr><th>N°</th><th>Gare</th><th>Punti</th><th>Media</th><th>Max</th><th>Falli</th><th>F/gara</th>' + (hasMin ? "<th>Min</th><th>Q5</th>" : "") + "</tr></thead><tbody>" +
        st.giocatori.map(function (x) {
          var pp = x.partitePunti;
          return "<tr><td><b>" + esc(x.n) + "</b></td><td>" + x.partite + "</td><td><b>" + (pp ? x.punti : "–") + "</b></td><td>" + (pp ? f1s(x.punti / pp) : "–") +
            "</td><td>" + (pp ? x.max : "–") + '</td><td class="' + (x.falli / x.partite >= 4 ? "ko" : "") + '">' + x.falli + "</td><td>" + f1s(x.falli / x.partite) + "</td>" +
            (hasMin ? "<td>" + (x.partiteMinuti ? x.minuti : "–") + "</td><td>" + (x.quintetti || "–") + "</td>" : "") + "</tr>";
        }).join("") + "</tbody></table></div></section>";
    }
    if (P.length) {
      html += '<section class="sc-sez sc-flush" data-s="partite"><h2>Partite</h2>' + P.slice().reverse().map(function (r) {
        return '<div class="voce"><div class="tx"><b>' + esc(Logic.matchTitle(r.g)) + '</b><span class="m">' + esc(cap1(Logic.dayLabel(r.g.data))) + "</span></div>" +
          '<span class="ris ' + r.esito + '">' + scoreInOrder(r) + "</span></div>";
      }).join("") + "</section>";
    }
    el.innerHTML = html;
    // scena in cima: vinte della stagione; toccando o trascinando sulle colonne si vede la singola partita
    var sel = -1;
    function mostra(i) {
      sel = i;
      document.querySelectorAll("#st-c button").forEach(function (b) { b.setAttribute("aria-pressed", String(+b.dataset.i === i)); });
      var n = $("st-n");
      if (i < 0) {
        if (window.Kit) window.Kit.conta(n, st.vinte); else n.textContent = st.vinte;
        $("st-u").textContent = st.vinte === 1 ? "vinta" : "vinte";
        $("st-s").textContent = "su " + st.giocate + (st.giocate === 1 ? " partita" : " partite") + ", " + st.perse + (st.perse === 1 ? " persa" : " perse") + (st.pari ? ", " + st.pari + " pari" : "");
      } else {
        var r = P[i];
        if (window.Kit) window.Kit.conta(n, r.fatti); else n.textContent = r.fatti;
        $("st-u").textContent = "punti";
        $("st-s").textContent = cap1(Logic.dayLabel(r.g.data)) + ": " + { vinta: "vinta", persa: "persa", pari: "pari" }[r.esito] + " " + r.fatti + " a " + r.subiti + " contro " + (r.g.squadraCasa === t.club ? r.g.squadraOspite : r.g.squadraCasa);
      }
    }
    var col = $("st-c");
    if (col) {
      var drag = false;
      var pick = function (e) {
        var rc = col.getBoundingClientRect(), i = Math.max(0, Math.min(P.length - 1, Math.floor((e.clientX - rc.left) / rc.width * P.length)));
        if (i !== sel) { mostra(i); FX.vibrate(6); }
      };
      col.addEventListener("pointerdown", function (e) { drag = true; pick(e); });
      col.addEventListener("pointermove", function (e) { if (drag) pick(e); });
      col.addEventListener("pointerup", function () { drag = false; });
      col.addEventListener("pointercancel", function () { drag = false; });
      el.querySelector(".capo").addEventListener("click", function (e) { if (!e.target.closest("#st-c") && sel >= 0) { mostra(-1); } });
    }
    mostra(-1);
    if (window.Kit) window.Kit.osserva(el);
    if (contaOcchio) el.querySelectorAll(".num-c").forEach(function (x) { x.textContent = "0"; contaOcchio.observe(x); });
    if (verso && window.Kit) window.Kit.entra(el.querySelectorAll(".capo>*,.sc-sez"), verso);
  }

  // Andamento del punteggio quarto per quarto nell'ultima gara con parziali.
  function trendChart(st) {
    var last = st.partite.filter(function (r) { return r.g.risultato.parziali && r.g.risultato.parziali.length; }).slice(-1)[0];
    if (!last) return "";
    var g = last.g, mineCasa = g.squadraCasa === TM[g.team].club;
    var a = [0], b = [0];
    g.risultato.parziali.forEach(function (p) {
      a.push(a[a.length - 1] + (mineCasa ? p[0] : p[1]));
      b.push(b[b.length - 1] + (mineCasa ? p[1] : p[0]));
    });
    var W = 320, H = 150, P = 24, max = Math.max(a[a.length - 1], b[b.length - 1], 1), n = a.length - 1;
    var pt = function (arr) {
      return arr.map(function (v, i) { return (P + i * (W - 2 * P) / n).toFixed(1) + "," + (H - P - v / max * (H - 2 * P)).toFixed(1); }).join(" ");
    };
    var lab = a.map(function (v, i) {
      return i ? '<text class="lbl" x="' + (P + i * (W - 2 * P) / n) + '" y="' + (H - 6) + '" text-anchor="middle">' + i + "°</text>" : "";
    }).join("");
    var opp = mineCasa ? g.squadraOspite : g.squadraCasa;
    return "<h2>Andamento · " + esc(Logic.matchTitle(g)) + "</h2>" +
      '<div class="card trend"><svg viewBox="0 0 ' + W + " " + H + '">' +
      '<polyline class="ln" style="stroke:var(--accent)" points="' + pt(a) + '"/>' +
      '<polyline class="ln" style="stroke:var(--muted);animation-delay:.15s" points="' + pt(b) + '"/>' + lab +
      '<text class="lbl" x="' + (W - P) + '" y="' + (H - P - a[n] / max * (H - 2 * P) - 6) + '" text-anchor="end">' + a[n] + "</text>" +
      '<text class="lbl" x="' + (W - P) + '" y="' + (H - P - b[n] / max * (H - 2 * P) - 6) + '" text-anchor="end">' + b[n] + "</text></svg>" +
      '<div class="legend"><span class="dot" style="background:var(--accent)"></span> ' + esc(TM[g.team].club) +
      ' <span class="dot"></span> ' + esc(opp) + "</div></div>";
  }

  function scorerCards(st) {
    var top = st.giocatori.filter(function (x) { return x.partitePunti && x.punti > 0; }).slice(0, 3);
    if (!top.length) return "";
    var f1 = function (x) { return (Math.round(x * 10) / 10).toString().replace(".", ","); };
    return "<h2>Migliori marcatori</h2>" + '<div class="scorers">' + top.map(function (x, i) {
      return '<div class="scorer' + (i ? "" : " first") + '" style="animation-delay:' + (i * 80) + 'ms"><div class="num">#' + esc(x.n) + "</div>" +
        '<div class="pts"><b>' + x.punti + "</b> punti · " + f1(x.punti / x.partitePunti) + " a gara</div></div>";
    }).join("") + "</div>";
  }

  // ---------- Ritrovo e pause ----------
  function renderRitrovo() {
    $("ritrovo-set").innerHTML = (CFG.club ? [CFG.club] : ["Bulldogs", "LIONS"]).map(function (c) {
      var r = settings.ritrovo[c];
      var opt = function (k) {
        return [0, 15, 20, 30, 45, 60, 75, 90, 120].map(function (m) {
          return '<option value="' + m + '"' + (+r[k] === m ? " selected" : "") + ">" + (m ? m + " min prima" : "Nessuno") + "</option>";
        }).join("");
      };
      return "<p><b>" + c + "</b></p>" +
        '<div class="row2"><label>In casa<select data-rc="' + c + '" data-k="casa">' + opt("casa") + "</select></label>" +
        '<label>In trasferta<select data-rc="' + c + '" data-k="trasferta">' + opt("trasferta") + "</select></label></div>" +
        '<div class="row2"><label>Luogo ritrovo (casa)<input type="text" data-rc="' + c + '" data-k="luogoCasa" value="' + esc(r.luogoCasa) + '" placeholder="es. in palestra"></label>' +
        '<label>Luogo ritrovo (trasferta)<input type="text" data-rc="' + c + '" data-k="luogoTrasferta" value="' + esc(r.luogoTrasferta) + '" placeholder="es. parcheggio"></label></div>';
    }).join("");
    $("ritrovo-set").querySelectorAll("[data-rc]").forEach(function (i) {
      i.addEventListener("change", function () {
        var v = i.tagName === "SELECT" ? +i.value : i.value.trim();
        settings.ritrovo[i.dataset.rc][i.dataset.k] = v;
        saveSettings(); renderAll(); sync(true);
      });
    });
  }

  function renderPause() {
    var nomeClub = { tutti: "Bulldogs e LIONS", Bulldogs: "Bulldogs", LIONS: "LIONS" };
    $("pause-list").innerHTML = settings.pause.length ? settings.pause.map(function (p, i) {
      return '<div class="pz"><div><b>' + esc(p.nome || "Pausa") + "</b><br><small>" + Logic.fmtDM(p.dal) + " – " + Logic.fmtDM(p.al) +
        " · " + nomeClub[p.club] + '</small></div><button class="btn ghost small" data-pz="' + i + '">Togli</button></div>';
    }).join("") : '<p class="empty">Nessuna pausa impostata.</p>';
    $("pause-list").querySelectorAll("[data-pz]").forEach(function (b) {
      b.addEventListener("click", function () {
        settings.pause.splice(+b.dataset.pz, 1);
        saveSettings(); renderAll(); renderPause(); sync(true);
      });
    });
  }
  $("pz-add").addEventListener("click", function () {
    var dal = $("pz-dal").value, al = $("pz-al").value;
    if (!dal || !al || al < dal) { $("pz-err").textContent = "Scegli le date: la fine non può essere prima dell'inizio."; return; }
    $("pz-err").textContent = "";
    settings.pause.push({ dal: dal, al: al, club: $("pz-club").value, nome: $("pz-nome").value.trim() });
    settings.pause.sort(function (a, b) { return a.dal < b.dal ? -1 : 1; });
    $("pz-dal").value = ""; $("pz-al").value = ""; $("pz-nome").value = "";
    saveSettings(); renderAll(); renderPause(); sync(true);
  });

  // ---------- Tema chiaro/scuro ----------
  function currentTheme() {
    var t = (A && A.getStore ? A.getStore("tema") : "") || (function () { try { return localStorage.getItem("tema"); } catch (e) { return ""; } })() || "auto";
    return ["auto", "light", "dark"].indexOf(t) >= 0 ? t : "auto";
  }
  function applyTheme(t) {
    if (t === "auto") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
    try { localStorage.setItem("tema", t); } catch (e) {}
    var dark = t === "dark" || (t === "auto" && window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
    if (A && A.setBars) { try { A.setBars(dark); } catch (e) {} }
    document.querySelectorAll("#theme-pick button").forEach(function (b) { b.classList.toggle("on", b.dataset.theme === t); });
  }
  document.querySelectorAll("#theme-pick button").forEach(function (b) {
    b.addEventListener("click", function () {
      if (A && A.setStore) A.setStore("tema", b.dataset.theme);
      applyTheme(b.dataset.theme);
      FX.vibrate(10);
    });
  });
  applyTheme(currentTheme());
  if (window.matchMedia) {
    var mq = matchMedia("(prefers-color-scheme: dark)");
    var onMq = function () { if (currentTheme() === "auto") applyTheme("auto"); };
    if (mq.addEventListener) mq.addEventListener("change", onMq); else if (mq.addListener) mq.addListener(onMq);
  }

  // ---------- Icona dell'app ----------
  function renderIcon() {
    var cur = A && A.getIcon ? A.getIcon() : "ball";
    document.querySelectorAll("#icon-pick button").forEach(function (b) { b.classList.toggle("on", b.dataset.icon === cur); });
  }
  document.querySelectorAll("#icon-pick button").forEach(function (b) {
    b.addEventListener("click", function () {
      if (!A || !A.setIcon) return;
      A.setIcon(b.dataset.icon);
      FX.vibrate(15);
      renderIcon();
    });
  });

  // ---------- Impostazioni ----------
  function renderTeamSettings() {
    $("team-settings").innerHTML = BASE.squadre.map(function (t) {
      var s = settings.squadre[t.id];
      var n = DATA.partite.filter(function (g) { return g.team === t.id; }).length;
      var role = t.ruolo ? t.ruolo : (CFG.club ? t.campionato : "quadro generale");
      return '<div class="card trow">' +
        '<div><div class="n">' + esc(Logic.teamLabel(t)) + '</div><div class="r">' + esc(role) + " · " +
        (n ? n + " gare" : esc(t.nota || "nessuna gara")) + "</div></div>" +
        '<label class="toggle"><input type="checkbox" data-t="' + t.id + '" data-k="notifiche"' + (s.notifiche ? " checked" : "") + ">Notifiche</label>" +
        '<label class="toggle"><input type="checkbox" data-t="' + t.id + '" data-k="calendar"' + (s.calendar ? " checked" : "") + ">Calendar</label>" +
        "</div>";
    }).join("");
    document.querySelectorAll("#team-settings input").forEach(function (i) {
      i.addEventListener("change", function () {
        settings.squadre[i.dataset.t][i.dataset.k] = i.checked;
        saveSettings();
        if (i.dataset.k === "calendar") setSync("Squadre cambiate: premi Sincronizza ora per aggiornare Google Calendar.");
      });
    });
  }

  function renderMieSet() {
    if (CFG.club) { $("mie-h").textContent = "Squadre da mostrare"; $("mie-hint").textContent = "Scegli le squadre che segui: le altre non compaiono nell'elenco e nel calendario."; }
    var clubs = {};
    BASE.squadre.forEach(function (t) { (clubs[t.club] = clubs[t.club] || []).push(t); });
    $("mie-set").innerHTML = Object.keys(clubs).map(function (c) {
      return '<div class="mie-club"><b>' + esc(c) + "</b>" + clubs[c].map(function (t) {
        return '<label class="check"><input type="checkbox" data-mie="' + t.id + '"' + (MIE.indexOf(t.id) >= 0 ? " checked" : "") + "> " + esc(Logic.teamLabel(t)) + "</label>";
      }).join("") + "</div>";
    }).join("") + '<div class="row"><button class="btn ghost small" id="mie-reset">Torna alle squadre predefinite</button></div>';
    $("mie-set").querySelectorAll("[data-mie]").forEach(function (c) {
      c.addEventListener("change", function () {
        var sel = Array.prototype.filter.call($("mie-set").querySelectorAll("[data-mie]"), function (x) { return x.checked; }).map(function (x) { return x.dataset.mie; });
        if (!sel.length) { c.checked = true; return; } // almeno una squadra
        settings.mie = sel; saveSettings(); computeMie(); renderChips(); renderAll();
      });
    });
    $("mie-reset").addEventListener("click", function () {
      delete settings.mie; saveSettings(); computeMie(); renderMieSet(); renderChips(); renderAll();
    });
  }
  function renderUfficiali() {
    var byUrl = {};
    BASE.squadre.forEach(function (t) {
      if (!t.ufficiale) return;
      (byUrl[t.ufficiale.url] = byUrl[t.ufficiale.url] || { u: t.ufficiale, teams: [] }).teams.push(Logic.teamLabel(t));
    });
    var keys = Object.keys(byUrl);
    $("uff-list").innerHTML = keys.length ? keys.map(function (k) {
      var x = byUrl[k];
      return '<button class="set-item sub uff" data-url="' + esc(k) + '"><span class="tx"><b>' + esc(x.u.nome) + " ↗</b><small>" + esc(x.teams.join(", ")) + '</small></span></button>';
    }).join("") : '<p class="empty">Nessun calendario ufficiale collegato.</p>';
    $("uff-list").querySelectorAll("[data-url]").forEach(function (b) {
      b.addEventListener("click", function () { openUrl(b.dataset.url); });
    });
  }
  function renderSetSummaries() {
    var r = settings.ritrovo || {}, rc = r.Bulldogs || r.LIONS || {};
    $("sum-squadre").textContent = "Le mie: " + MIE.length + (MIE.length === 1 ? " squadra" : " squadre") +
      (Object.keys(settings.sedeCasa || {}).length ? " · palestre scelte: " + Object.keys(settings.sedeCasa).length : "");
    $("sum-partite").textContent = "Ritrovo " + (rc.casa || 0) + "' in casa, " + (rc.trasferta || 0) + "' fuori · " +
      (settings.pause.length ? settings.pause.length + (settings.pause.length === 1 ? " pausa" : " pause") : "nessuna pausa");
    if (CFG.web) {
      $("sum-avvisi-t").textContent = "Calendario dell'iPhone";
      $("sum-avvisi").textContent = "Abbonati ai calendari delle squadre";
    } else {
      $("sum-avvisi").textContent = (settings.preOre ? "Avviso " + (settings.preOre === 24 ? "il giorno prima" : settings.preOre + (settings.preOre === 1 ? " ora" : " ore") + " prima") : "Avviso pre-gara spento") +
        " · " + (settings.orgGiorni ? "organizzazione " + settings.orgGiorni + " giorni prima" : "organizzazione spenta") +
        (settings.calendarId ? " · Google Calendar collegato" : "");
    }
    var tema = { auto: "Automatico", light: "Chiaro", dark: "Scuro" }[document.documentElement.dataset.theme || ""] ||
      ({ auto: "Automatico", light: "Chiaro", dark: "Scuro" }[(function () { try { return localStorage.getItem("tema"); } catch (e) { return ""; } })()] || "Automatico");
    $("sum-aspetto").textContent = "Tema: " + tema + ($("compact").checked ? " · schede compatte" : "");
    $("sum-dati").textContent = "Dati al " + BASE.versione.split("-").reverse().join("/") + " · backup e modifiche tue";
  }

  // Palestre del club: quelle delle gare in casa e degli allenamenti già nel calendario.
  function clubGyms(club) {
    var set = {};
    BASE.partite.forEach(function (g) {
      var t = TM[g.team];
      if (t && t.club === club && g.sede && (g.casa || Logic.isTraining(g))) set[g.sede] = 1;
    });
    (BASE.allenamenti || []).forEach(function (a) { var t = TM[a.team]; if (t && t.club === club && a.sede) set[a.sede] = 1; });
    return Object.keys(set).sort();
  }
  function renderSedeCasa() {
    var teams = BASE.squadre.filter(function (t) {
      return BASE.partite.some(function (g) { return g.team === t.id && g.casa && !Logic.isTraining(g); });
    });
    $("sede-casa").innerHTML = teams.map(function (t) {
      var cur = settings.sedeCasa[t.id] || "", gyms = clubGyms(t.club), altra = cur && gyms.indexOf(cur) < 0;
      var mancanti = BASE.partite.filter(function (g) { return g.team === t.id && g.casa && !g.sede; }).length;
      return '<div class="sc-row"><label>' + esc(Logic.teamLabel(t)) +
        (mancanti ? ' <small class="sc-miss">' + mancanti + (mancanti === 1 ? " gara senza palestra" : " gare senza palestra") + "</small>" : "") +
        '<select data-sc="' + t.id + '"><option value="">Come da calendario</option>' +
        gyms.map(function (x) { return '<option' + (x === cur ? " selected" : "") + ">" + esc(x) + "</option>"; }).join("") +
        '<option value="__altra"' + (altra ? " selected" : "") + ">Altra palestra…</option></select></label>" +
        '<input type="text" data-sct="' + t.id + '" placeholder="Nome palestra e indirizzo" value="' + (altra ? esc(cur) : "") + '"' + (altra ? "" : " hidden") + "></div>";
    }).join("") || '<p class="empty">Nessuna squadra con gare in casa.</p>';
    function save(id, v) {
      if (v) settings.sedeCasa[id] = v; else delete settings.sedeCasa[id];
      saveSettings(); renderAll(); sync(true);
    }
    document.querySelectorAll("#sede-casa [data-sc]").forEach(function (sel) {
      sel.addEventListener("change", function () {
        var inp = document.querySelector('#sede-casa [data-sct="' + sel.dataset.sc + '"]');
        if (sel.value === "__altra") { inp.hidden = false; inp.focus(); return; }
        inp.hidden = true; inp.value = "";
        save(sel.dataset.sc, sel.value);
      });
    });
    document.querySelectorAll("#sede-casa [data-sct]").forEach(function (i) {
      i.addEventListener("change", function () { save(i.dataset.sct, i.value.trim()); });
    });
  }

  function fillSelect(id, values, current, fmt) {
    $(id).innerHTML = values.map(function (v) {
      return '<option value="' + v + '"' + (v === current ? " selected" : "") + ">" + fmt(v) + "</option>";
    }).join("");
  }

  function renderPromemoria() {
    fillSelect("org-days", [0, 10, 11, 12, 13, 14, 15], settings.orgGiorni, function (v) { return v ? v + " giorni prima" : "Disattivato"; });
    fillSelect("pre-hours", [0, 1, 2, 3, 4, 6, 24], settings.preOre, function (v) { return v ? (v === 24 ? "Il giorno prima (24 ore)" : v + (v === 1 ? " ora" : " ore") + " prima") : "Disattivato"; });
    $("org-time").value = settings.orgOra;
  }
  $("org-days").addEventListener("change", function (e) { settings.orgGiorni = +e.target.value; saveSettings(); });
  $("pre-hours").addEventListener("change", function (e) { settings.preOre = +e.target.value; saveSettings(); });
  $("org-time").addEventListener("change", function (e) { if (e.target.value) { settings.orgOra = e.target.value; saveSettings(); } });

  function renderNotifStatus(count) {
    var el = $("notif-status");
    if (!A) { el.textContent = "Anteprima da browser: notifiche non disponibili."; return; }
    var perm = A.hasNotificationPermission();
    if (count === undefined) count = Logic.buildReminders(DATA, settings, new Date()).length;
    el.innerHTML = perm
      ? '<span class="ok">Notifiche attive</span> · ' + count + " promemoria programmati"
      : '<span class="ko">Notifiche non consentite</span>';
    $("btn-notif-perm").style.display = perm ? "none" : "";
  }
  $("btn-notif-perm").addEventListener("click", function () { if (A) A.requestNotificationPermission(); });
  $("btn-notif-test").addEventListener("click", function () { if (A) A.testNotification(); });

  function renderEditsStatus() {
    var nm = Object.keys(edits.mod).length, na = edits.add.length, nd = edits.del.length;
    $("edits-status").textContent = nm + " gare modificate · " + na + " aggiunte · " + nd + " eliminate";
    $("btn-restore-del").style.display = nd ? "" : "none";
  }
  $("btn-restore-del").addEventListener("click", function () { edits.del = []; saveEdits(); });

  // ---------- Google Calendar ----------
  function setSync(msg) { $("sync-status").textContent = msg; }

  function renderCalSettings() {
    var st = $("cal-status");
    var sel = $("cal-select");
    if (!A) { st.textContent = "Anteprima da browser: calendario non disponibile."; return; }
    var perm = A.hasCalendarPermission();
    $("btn-cal-perm").style.display = perm ? "none" : "";
    $("btn-cal-sync").disabled = !perm || !settings.calendarId;
    if (!perm) { st.innerHTML = '<span class="ko">Accesso al calendario non consentito</span>'; return; }
    var cals = [];
    try { cals = JSON.parse(A.listCalendars()); } catch (e) {}
    sel.innerHTML = '<option value="">— nessuno —</option>' + cals.map(function (c) {
      return '<option value="' + c.id + '"' + (String(c.id) === String(settings.calendarId) ? " selected" : "") + ">" +
        esc(c.nome) + " (" + esc(c.account) + ")</option>";
    }).join("");
    var found = cals.some(function (c) { return String(c.id) === String(settings.calendarId); });
    st.innerHTML = found ? '<span class="ok">Calendario collegato</span>' :
      (cals.length ? "Scegli il calendario di destinazione." : "Nessun calendario scrivibile trovato sul telefono.");
    var last = A.getLastSync();
    if (last) setSync(last);
  }
  $("btn-cal-perm").addEventListener("click", function () { if (A) A.requestCalendarPermission(); });
  $("cal-select").addEventListener("change", function (e) {
    settings.calendarId = e.target.value;
    saveSettings();
    renderCalSettings();
    if (settings.calendarId) setSync("Calendario scelto: premi Sincronizza ora.");
  });

  function sync(auto) {
    if (!A || !settings.calendarId || !A.hasCalendarPermission()) return;
    var ev = Logic.buildCalendarEvents(DATA, settings);
    var res;
    try { res = JSON.parse(A.syncCalendar(String(settings.calendarId), JSON.stringify(ev))); }
    catch (e) { setSync("Errore di sincronizzazione."); return; }
    if (res.errore) { setSync("Errore: " + res.errore); return; }
    if (auto && !res.aggiunti && !res.aggiornati && !res.rimossi) return;
    setSync(res.messaggio);
  }
  $("btn-cal-sync").addEventListener("click", function () { sync(false); });

  // Richiamate dal codice Android.
  window.onNativePermission = function () { renderNotifStatus(); renderCalSettings(); reschedule(); };
  var lastCheck = Date.now();
  window.onNativeResume = function () {
    renderNotifStatus(); renderCalSettings();
    if (typeof renderAutoUpd === "function") renderAutoUpd();
    if (waitingInstallPerm) { waitingInstallPerm = false; lastCheck = Date.now(); checkApp(); }
    // ogni volta che riapri l'app (al massimo ogni 2 minuti) controlla se ci sono dati nuovi
    if (Date.now() - lastCheck > 120000) { lastCheck = Date.now(); checkData(); checkApp(); }
  };

  // ---------- Avvio ----------
  function renderFiltered() { renderList(); renderCalendar(); renderLuoghi(); }

  // ---------- Elenco / Luoghi, ricerca, schede compatte, trascina per aggiornare ----------
  document.querySelectorAll("#pmode button").forEach(function (b) {
    b.addEventListener("click", function () {
      document.querySelectorAll("#pmode button").forEach(function (x) { x.classList.toggle("on", x === b); });
      var l = b.dataset.mode === "luoghi";
      $("pane-elenco").hidden = l; $("pane-luoghi").hidden = !l;
      $(l ? "pane-luoghi" : "pane-elenco").classList.remove("pane-in"); void $("pane-elenco").offsetWidth;
      $(l ? "pane-luoghi" : "pane-elenco").classList.add("pane-in");
    });
  });
  var qTimer = null;
  var typingT = null;
  $("q").addEventListener("input", function () {
    document.body.classList.add("typing");
    clearTimeout(typingT); typingT = setTimeout(function () { document.body.classList.remove("typing"); }, 700);
  });
  $("q").addEventListener("input", function (e) {
    clearTimeout(qTimer);
    qTimer = setTimeout(function () { ui.q = e.target.value; renderList(); }, 180);
  });
  function applyCompact(on) { document.body.classList.toggle("compact", on); $("compact").checked = on; }
  applyCompact((function () { try { return localStorage.getItem("compatte") !== "0"; } catch (e) { return true; } })());
  $("compact").addEventListener("change", function (e) {
    try { localStorage.setItem("compatte", e.target.checked ? "1" : "0"); } catch (x) {}
    applyCompact(e.target.checked);
  });
  // Con una finestra aperta (dettagli, modifica, Dal vivo...) la pagina sotto resta ferma.
  (function lockScrollUnderSheets() {
    var panels = document.querySelectorAll(".sheet, .live"), lockedY = null;
    function update() {
      var open = Array.prototype.some.call(panels, function (p) { return p.classList.contains("open"); });
      if (open && lockedY === null) {
        lockedY = window.scrollY;
        document.body.style.top = -lockedY + "px";
        document.body.classList.add("scroll-lock");
      } else if (!open && lockedY !== null) {
        var y = lockedY; lockedY = null;
        document.body.classList.remove("scroll-lock");
        document.body.style.top = "";
        window.scrollTo(0, y);
      }
    }
    var mo = new MutationObserver(update);
    Array.prototype.forEach.call(panels, function (p) { mo.observe(p, { attributes: true, attributeFilter: ["class"] }); });
  })();
  (function pullToRefresh() {
    var startY = 0, dy = 0, pulling = false, ptr = $("ptr");
    var main = document.querySelector("main");
    main.addEventListener("touchstart", function (e) {
      pulling = ui.view === "partite" && window.scrollY <= 0 && !e.target.closest("input,textarea,select,.sheet");
      startY = e.touches[0].clientY; dy = 0;
    }, { passive: true });
    main.addEventListener("touchmove", function (e) {
      if (!pulling) return;
      dy = e.touches[0].clientY - startY;
      if (dy <= 0) { ptr.style.height = "0"; return; }
      var h = Math.min(80, dy * 0.5);
      ptr.style.height = h + "px";
      ptr.classList.toggle("ready", h >= 60);
      $("ptr-txt").textContent = h >= 60 ? "Rilascia per aggiornare" : "Trascina per aggiornare";
    }, { passive: true });
    main.addEventListener("touchend", function () {
      if (!pulling) return;
      pulling = false;
      if (ptr.classList.contains("ready")) {
        ptr.classList.add("loading"); $("ptr-txt").textContent = "Controllo i dati…";
        FX.vibrate(12);
        checkData(true); checkApp();
        setTimeout(function () { ptr.classList.remove("loading", "ready"); ptr.style.height = "0"; }, 1400);
      } else { ptr.classList.remove("ready"); ptr.style.height = "0"; }
    });
  })();
  function renderAll() {
    renderFiltered(); renderIncroci(); renderTeamSettings(); renderSedeCasa(); renderEditsStatus();
    if (ui.view === "stats") renderStats();
  }

  // ---------- Aggiornamenti automatici ----------
  var fetchCbs = {};
  window.__fetchCb = function (id, ok, text) { var f = fetchCbs[id]; delete fetchCbs[id]; if (f) f(ok, text); };
  function fetchText(url, cb) {
    if (!A || !A.fetchAsync) return;
    var id = "f" + Date.now() + Math.random().toString(36).slice(2);
    fetchCbs[id] = cb;
    A.fetchAsync(url, id);
  }

  function showBanner(html, btnText, onClick) {
    var b = $("update-banner");
    b.innerHTML = "<span>" + html + "</span>" + (btnText ? '<button class="btn" id="banner-btn">' + esc(btnText) + "</button>" : "");
    b.classList.add("show");
    if (btnText) $("banner-btn").addEventListener("click", onClick);
    else setTimeout(function () { b.classList.remove("show"); }, 5000);
  }

  function checkData(manual) {
    if (manual && !(A && A.fetchAsync)) { $("upd-msg").textContent = "Disponibile nell'app sul telefono."; return; }
    if (manual) $("upd-msg").textContent = "Controllo in corso…";
    fetchText(DATA_URL + "?t=" + Date.now(), function (ok, text) {
      if (!ok) { if (manual) $("upd-msg").textContent = "Nessuna connessione: riprova tra poco."; return; }
      var json;
      try { json = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)); } catch (e) { return; }
      if (!json.partite || !json.squadre || (json.rev || 0) <= (BASE.rev || 0)) {
        if (manual) $("upd-msg").textContent = "Hai già i dati più recenti (rev. " + (BASE.rev || 0) + ").";
        return;
      }
      storeJSON("remoteData", json);
      setBase(json);
      settings = Logic.mergeSettings(BASE, settings);
      storeJSON("settings", settings);
      rebuild();
      renderChips(); renderAll(); renderVersion();
      reschedule();
      sync(true);
      showBanner("Partite aggiornate (" + BASE.partite.length + " gare).");
      if (manual) $("upd-msg").textContent = "Dati aggiornati (rev. " + BASE.rev + ").";
    });
  }

  function checkApp() {
    fetchText(RELEASE_URL, function (ok, text) {
      if (!ok) return;
      try {
        var r = JSON.parse(text);
        var n = parseInt(String(r.tag_name).replace(/\D/g, ""), 10);
        var re = new RegExp("^" + CFG.apk + "-v\\d+\\.apk$");
        var asset = (r.assets || []).filter(function (x) { return re.test(x.name); })[0];
        if (n > A.getVersionCode() && asset) {
          var url = asset.browser_download_url;
          if (A.selfUpdate && settings.autoUpd !== false) {
            if (A.canSelfUpdate()) {
              showBanner("Aggiorno l'app alla versione " + n + "…");
              A.selfUpdate(url);
            } else {
              showBanner("Nuova versione " + n + ": consenti gli aggiornamenti automatici", "Consenti", function () {
                waitingInstallPerm = true; A.openInstallSettings();
              });
            }
          } else {
            showBanner("Nuova versione v" + n + " dell'app", "Scarica", function () { openUrl(url); });
          }
        }
      } catch (e) {}
    });
  }

  $("btn-upd").addEventListener("click", function () { FX.vibrate(10); checkData(true); checkApp(); });

  // ---------- Aggiornamento automatico dell'app ----------
  var waitingInstallPerm = false;
  window.onUpdateProgress = function (stato, pc) {
    var b = $("update-banner");
    if (stato === "scarico") b.innerHTML = "<span>Scarico l'aggiornamento… " + pc + "%</span>";
    else if (stato === "installo") b.innerHTML = "<span>Installo l'aggiornamento: l'app si chiuderà un attimo.</span>";
    else b.innerHTML = "<span>Aggiornamento non riuscito (" + esc(stato.replace(/^errore: /, "")) + "). Riprova da Impostazioni.</span>";
    b.classList.add("show");
  };
  function renderAutoUpd() {
    if (!A || !A.selfUpdate) { $("au-wrap").style.display = "none"; return; }
    $("au-toggle").checked = settings.autoUpd !== false;
    var ok = A.canSelfUpdate();
    $("au-status").innerHTML = ok ? '<span class="ok">Installazione consentita</span> · gli aggiornamenti arrivano da soli' :
      '<span class="ko">Serve il permesso di Android</span> (una volta sola)';
    $("au-perm").style.display = ok ? "none" : "";
  }
  $("au-toggle").addEventListener("change", function (e) { settings.autoUpd = e.target.checked; saveSettings(); renderAutoUpd(); });
  $("au-perm").addEventListener("click", function () { waitingInstallPerm = true; A.openInstallSettings(); });

  function renderVersion() {
    $("data-version").textContent = "Dati aggiornati al " + BASE.versione.split("-").reverse().join("/") +
      " (rev. " + (BASE.rev || 0) + ") · " + BASE.partite.length + " partite" +
      (A ? " · app v" + A.getVersionCode() : "");
  }

  rebuild();
  renderVersion();
  if (["mie", "Bulldogs", "LIONS", "tutte"].indexOf(filtri.scope) >= 0) ui.scope = filtri.scope;
  if (CFG.web) document.body.classList.add("web-app");
  if (CFG.club && CFG.ics) {
    var sl = CFG.slug || (CFG.club === "LIONS" ? "lions" : "bulldogs");
    var feeds = [[sl + ".ics", "Tutto " + CFG.club + " (gare e allenamenti)"]];
    BASE.squadre.forEach(function (t) { feeds.push([sl + "-" + t.id.replace(/^(bd|li)-/, "") + ".ics", Logic.teamLabel(t)]); });
    if (CFG.web) {
      $("ics-list").innerHTML = feeds.map(function (f) {
        return '<a class="ics-row" href="' + esc(CFG.ics.replace(/^https:/, "webcal:") + f[0]) + '">' + esc(f[1]) + "<span>Abbonati</span></a>";
      }).join("");
    } else {
      $("ics-title").textContent = "Calendario in abbonamento";
      $("ics-hint").textContent = "Per avere le partite in Google Calendar senza le notifiche dell'app: copia il link, poi da computer su calendar.google.com → Altri calendari → «+» → Da URL, e incollalo. Si aggiorna da solo.";
      $("ics-list").innerHTML = feeds.map(function (f) {
        return '<button class="ics-row" style="width:100%;background:none;border:0;border-bottom:1px solid var(--line)" data-ics="' + esc(CFG.ics + f[0]) + '">' + esc(f[1]) + "<span>Copia link</span></button>";
      }).join("");
      $("ics-list").querySelectorAll("[data-ics]").forEach(function (b) {
        b.addEventListener("click", function () {
          var u = b.dataset.ics;
          if (A && A.copy) A.copy(u); else if (navigator.clipboard) navigator.clipboard.writeText(u);
          $("ics-msg").textContent = "Link copiato: " + u;
          FX.vibrate(10);
        });
      });
    }
  }
  if (CFG.club) {
    ui.scope = CFG.club;
    document.body.classList.add("club-app");
    $("app-title").textContent = CFG.nome;
    $("sp-name").textContent = CFG.nome;
    document.title = CFG.nome;
  }
  if (CFG.squadre) { $("app-title").textContent = CFG.nome; $("sp-name").textContent = CFG.nome; document.title = CFG.nome; }
  if (typeof filtri.showPast === "boolean") ui.showPast = filtri.showPast;
  if (typeof filtri.showTrain === "boolean") ui.showTrain = filtri.showTrain;
  document.querySelectorAll("#scope button").forEach(function (x) { x.classList.toggle("on", x.dataset.scope === ui.scope); });
  $("show-past").checked = ui.showPast;
  $("show-train").checked = ui.showTrain;
  function renderSettingsAll() { computeMie(); renderPromemoria(); renderRitrovo(); renderPause(); renderMieSet(); renderAll(); renderSetSummaries(); }
  renderChips(); renderAll(); renderPromemoria(); renderRitrovo(); renderPause(); renderIcon(); applyClubTheme(); renderMieSet(); renderUfficiali(); renderSetSummaries();
  FX.splash();
  renderNotifStatus(); renderCalSettings(); renderAutoUpd();
  reschedule();
  sync(true); // dopo un aggiornamento dell'app porta i nuovi dati nel calendario
  checkData();
  checkApp();
})();
