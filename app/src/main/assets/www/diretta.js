// Diretta della partita: chi segna il "Dal vivo" invia il punteggio, gli altri lo seguono.
// Passa da ntfy.sh (gratuito, senza account). Si inviano solo numeri di maglia e punteggi, mai nomi.
// Limiti di ntfy.sh: 250 messaggi al giorno per telefono (indirizzo IP), messaggi tenuti 12 ore.
(function (root) {
  "use strict";
  var SALT = "bc7q-dir";
  var MIN_GAP = 6000;      // al massimo un invio ogni 6 secondi: le azioni vicine si sommano in un solo invio
  var RETRY = 15000;       // se l'invio non riesce, riprova dopo 15 secondi

  function base() {
    try { return localStorage.getItem("dirBase") || "https://ntfy.sh"; } catch (e) { return "https://ntfy.sh"; }
  }
  function hash(s) {
    var a = 5381, b = 52711;
    for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); a = (Math.imul(a, 33) ^ c) | 0; b = (Math.imul(b, 31) ^ c) | 0; }
    return (a >>> 0).toString(36) + (b >>> 0).toString(36);
  }
  // Canale della partita: lo stesso su tutti i telefoni, ma non si ricava dal nome della partita a occhio.
  function topic(id) { return "bcal-" + hash(SALT + "|" + id); }

  var me = (function () {
    try {
      var x = localStorage.getItem("dirMe");
      if (!x) { x = Math.random().toString(36).slice(2, 10); localStorage.setItem("dirMe", x); }
      return x;
    } catch (e) { return Math.random().toString(36).slice(2, 10); }
  })();

  // ---------- Invio (chi segna) ----------
  var pub = {};
  function publish(id, payload, onStatus) {
    var p = pub[id] = pub[id] || { last: 0, pending: null, timer: null };
    p.pending = payload; p.onStatus = onStatus || p.onStatus;
    if (p.timer) return;
    var wait = Math.max(0, p.last + MIN_GAP - Date.now());
    p.timer = setTimeout(function () { flush(id); }, wait);
  }
  function flush(id) {
    var p = pub[id]; p.timer = null;
    if (!p.pending) return;
    var data = p.pending; p.pending = null; p.last = Date.now();
    function status(s) { if (p.onStatus) { try { p.onStatus(s, data); } catch (e) {} } }
    function retry() {
      if (!p.pending) p.pending = data;          // se nel frattempo non c'è un aggiornamento più nuovo
      if (!p.timer) p.timer = setTimeout(function () { flush(id); }, RETRY);
    }
    fetch(base() + "/" + topic(id), { method: "POST", body: JSON.stringify(data) })
      .then(function (r) {
        if (r.ok) status("ok");
        else { status(r.status === 429 ? "limite" : "errore"); retry(); }
      })
      .catch(function () { status("rete"); retry(); });
  }

  // ---------- Lettura (chi segue) ----------
  function parse(m) {
    if (!m || m.event !== "message" || !m.message) return null;
    try { var d = JSON.parse(m.message); d._id = m.id; d._time = m.time; return d; } catch (e) { return null; }
  }
  // Ultimo aggiornamento disponibile (o null se la diretta non è mai partita nelle ultime 12 ore).
  function latest(id) {
    return fetch(base() + "/" + topic(id) + "/json?poll=1&since=latest")
      .then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.text(); })
      .then(function (txt) {
        var last = null;
        txt.split("\n").forEach(function (line) {
          if (!line.trim()) return;
          try { var d = parse(JSON.parse(line)); if (d) last = d; } catch (e) {}
        });
        return last;
      });
  }
  // Segue la partita: onData(dati) a ogni aggiornamento, onStatus("ok" | "rete"). Restituisce la funzione per smettere.
  function follow(id, onData, onStatus) {
    var es = null, stopped = false, lastId = null;
    function data(d) { if (d) { lastId = d._id; onData(d); } }
    function open() {
      if (stopped) return;
      es = new EventSource(base() + "/" + topic(id) + "/sse" + (lastId ? "?since=" + encodeURIComponent(lastId) : ""));
      es.onopen = function () { onStatus("ok"); };
      es.onmessage = function (e) { try { data(parse(JSON.parse(e.data))); } catch (x) {} };
      es.onerror = function () { onStatus("rete"); };   // EventSource si ricollega da solo
    }
    latest(id).then(function (d) { if (!stopped) { data(d); open(); } })
      .catch(function () { onStatus("rete"); open(); });
    return function stop() { stopped = true; if (es) es.close(); };
  }

  root.Diretta = { topic: topic, me: me, publish: publish, latest: latest, follow: follow };
})(typeof window !== "undefined" ? window : this);
