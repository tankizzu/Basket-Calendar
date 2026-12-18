# Architettura – Calendari Basket

## Panoramica
App Android "guscio" (WebView) con l'interfaccia in HTML/CSS/JavaScript, più lo stesso codice pubblicato come sito installabile (PWA) per iPhone e per lo staff. Nessun server proprio, nessun account, nessun costo (la diretta delle partite passa da ntfy.sh, servizio pubblico gratuito): i dati ufficiali sono un file `data.js` nel repository GitHub pubblico; le modifiche personali restano sul telefono.

## Tecnologie
- Android: Java 17, Android Gradle Plugin 8.5.2, Gradle 8.7, compileSdk/targetSdk 34, minSdk 26. Nessuna libreria esterna (solo `useAndroidX=true`).
- Interfaccia: HTML, CSS, JavaScript ES5 senza framework.
- Build e pubblicazione: GitHub Actions (APK firmato con keystore del repository; sito su GitHub Pages).
- Strumenti: Python 3 (generazione dati), Node.js (sito, test), Playwright + Chrome (prove a video).

## Struttura
```
app/src/main/assets/www/   interfaccia (index.html, style.css, app.js, logic.js, diretta.js, fx.js, logos.js, config.js, img/, data.js)
app/src/main/java/it/tankizzu/basketcal/
  MainActivity   WebView, foto, backup, stampa, tasto Indietro
  Bridge         ponte JavaScript ↔ Android (window.Android)
  Reminders, AlarmReceiver, BootReceiver, Notifier   promemoria
  CalendarSync   eventi nel calendario Google scelto
  BasketWidget   widget
  ImageProvider  condivisione immagini/foto referto
  Backup         ZIP con backup.json + foto referti
  Updater, UpdateReceiver   aggiornamento automatico dell'APK
app/src/bulldogs|lions/    versioni per un solo club (config.js, icona)
                           (sito: anche versioni con squadre scelte, APP_CONFIG.squadre, definite in scripts/build-web.js)
scripts/gen_data.py        FONTE DEI DATI: genera data.js (squadre, partite, risultati, tabellini)
scripts/build-web.js       crea _site/ (siti Bulldogs e LIONS, calendari .ics)
scripts/test-logic.js      test della logica (node scripts/test-logic.js <cartella www>)
.github/workflows/         build-apk.yml (APK + release vN), pages.yml (sito, anche ogni settimana)
```

## Moduli JavaScript
- `logic.js`: logica pura e testabile – applyEdits, allenamenti, annulli automatici, ritrovo, statistiche, sovrapposizioni, testi di condivisione, promemoria, eventi calendario.
- `app.js`: interfaccia, viste (Partite, Calendario, Incroci, Statistiche, Impostazioni), finestre a comparsa, salvataggi.
- `diretta.js`: diretta della partita via ntfy.sh (POST https://ntfy.sh/<canale>, lettura con /json?poll=1&since=latest e /sse). Canale = "bcal-" + hash della partita; un invio ogni 6 s al massimo con ripetizione dopo 15 s se fallisce. Per i test: localStorage "dirBase" cambia il server.
- Grafica v2 (`body.v2`, blocco in fondo a `style.css`): attiva con `APP_CONFIG.design = 2`; regole di movimento: entrate ease-out (`--e-out`), uscite ease-in, molle solo su elementi piccoli (`--e-spring`), durate 120/180/280/420 ms, solo transform/opacity, tutto spento con prefers-reduced-motion.
- `fx.js`: animazioni, grafiche su canvas, condivisione immagini.

## Dati
- `data.js` (`window.BASKET_DATA`): `versione`, `rev`, `squadre` (id, club, nome, campionato, ruolo, mia, ufficiale {nome,url}, tempi = numero di tempi se diverso dai 4 quarti), `partite` (id, team, tipo = "allenamento" | "evento" | assente per le partite; per gli eventi titolo, etichetta, oraFine; giornata, data, ora, casa, squadre, sede, stato, fonte, note, storico, collegata, prima = {data, ora} prima dello spostamento, risultato, tabellino), `allenamenti`, `pause` (pause ufficiali degli allenamenti: dal, al, club, nome).
- Tabellini: solo numeri di maglia, punti, falli. **Mai nomi di giocatori** (repository pubblico, minori).
- Modifiche locali (`edits` sul telefono): mod, add, del, ris, foto, tab, pres, nota, live, inc, borsa.
- Impostazioni locali: promemoria, calendario Google, squadre, palestra di casa, ritrovo, pause, borsa, mie.

## Aggiornare i dati
1. Modificare `scripts/gen_data.py` (e il numero `rev`).
2. `python3 -I scripts/gen_data.py app/src/main/assets/www/data.js`
3. `node scripts/test-logic.js app/src/main/assets/www`
4. Commit e push: il solo `data.js` non ricrea l'APK; l'app lo scarica da sola.

## Compilazione e distribuzione
- Push su `main` con codice cambiato → GitHub Actions crea `CalendariBasket/CalendariBulldogs/CalendariLions-vN.apk` e la release `vN`.
- Sito: https://tankizzu.github.io/Basket-Calendar/ (`/bulldogs/`, `/lions/`), con calendari .ics in abbonamento.
