# Stato del progetto – Calendari Basket 2026/27

Aggiornato: 21/12/2026

## Versioni in uso
- **App Android (personale)**: v72 – `CalendariBasket-v72.apk`, con la grafica Scena accesa (prova dell'utente) (release GitHub). Si aggiorna da sola (PackageInstaller).
- **Sito per lo staff (PWA)**: https://tankizzu.github.io/Basket-Calendar/lions/ e `/bulldogs/` – in prova con lo staff LIONS; Bulldogs passato a staff e genitori (07/12) per il Dal vivo e la diretta. Versione `/senior-u15/` (Senior LIONS + U15 Bulldogs + allenamenti Bulldogs, con tabellini) dal 17/12.
- **APK per i collaboratori** (Calendari Bulldogs / Calendari LIONS): esistono, ma per ora **non vengono distribuiti**: lo staff usa solo il sito finché la versione non è giudicata completa.
- **Dati**: `data.js` rev 46 (19/12/2026). L'app li scarica da GitHub all'apertura, senza nuovo APK.

## Squadre
- Bulldogs: U15 (capo coach), Aquilotti, Esordienti ASI.
- LIONS: Senior (giocatore), U9, U10, U12 (assistente), U14 UISP, U17 Silver; "Società LIONS" per gli eventi di tutti.

## Funzionalità completate
- Calendario unico con filtri a comparsa (Le mie / club / squadre / passate / allenamenti), ricerca, vista Luoghi.
- Vista calendario mensile con loghi delle squadre; tocco sul giorno → finestra con le attività.
- Schede gara: Modifica, Condividi (messaggio, messaggio per il gruppo del campionato, grafica, avviso per genitori e giocatori se annullata o spostata), Risultato e referto, Segna annullata, Dal vivo (punti, falli, cambi, minuti, con diretta da trasmettere), Segui in diretta (il giorno della gara), Mappa, Riepilogo.
- Eventi non partita (es. riunioni) con titolo e orario: Riunione Under 12 LIONS 15/12, Natale in casa LIONS 22/12.
- Partite rinviate visibili anche alla data di prima ("Rinviata" + nuova data); annullate barrate.
- Ritrovo (per club, modificabile per gara), palestra di casa per squadra.
- Incroci: sovrapposizioni stesso giorno (LIONS verde, Bulldogs blu, segnale "Bulldogs + LIONS"), conflitti allenamenti, vincolo U15 in casa nel weekend solo con gara Aquilotti.
- Risultati, parziali, foto referto, tabellino per numero di maglia (niente nomi), statistiche.
- Promemoria (Android), sincronizzazione con un calendario Google scelto, widget, icona a scelta, tema chiaro/scuro.
- Backup/ripristino (ZIP con foto referti), PDF del mese, precedenti contro l'avversario, presenze e note allenamento.
- Versioni collaboratori: "Invia su WhatsApp" per la foto del referto; dopo una modifica, messaggio WhatsApp per avvisare lo staff.
- Link ai calendari ufficiali (UISP Roma, FIP Lazio U17) nelle schede gara e nelle Impostazioni.
- Impostazioni a menu (5 voci) con sezioni in finestre a comparsa; scelta delle squadre di "Le mie".

## Funzioni spente (codice presente, non visibili)
- Incarichi gare in casa, Borsa pre-gara – tolte dall'interfaccia il 02/12/2026 su richiesta. (Dal vivo rimesso il 07/12/2026.)
- Allenamenti LIONS – tolti il 03/12/2026 (definizioni in gen_data.py). Gli allenamenti Bulldogs sono stati rimessi il 07/12/2026 (lun Piazzi Morlupo 17:30–19:00, mer Nervi 19:00–20:00, ven Nervi 18:30–20:00); pausa di Natale 22/12/2026–06/01/2027.

## Decisioni prese
- Esordienti: si usa solo il calendario ASI del foglio Bulldogs; il calendario Bronze Girone C è stato tolto (17/12/2026).
- Tabellini dai referti: inserire **sempre tutti i giocatori della propria squadra scritti a referto**, anche con 0 punti e 0 falli (07/12/2026).
- Messaggio per il gruppo del campionato: sempre nel formato dell'utente (campionato, gara, data, squadre, risultato, parziali, vincente; niente palestra, progressivo o marcatori) (18/12/2026).
- I dati si aggiornano **solo** da materiale che l'utente passa in chat (tabelle, schermate, PDF, link). Nessun controllo automatico dei siti UISP o FIP (03/12/2026).

## Decisioni in sospeso
- **Nuova grafica v2 (stile Scena)**: in anteprima su `/anteprima/` (18/12/2026), per ora rifatte Partite e Statistiche (Calendario, Incroci e Impostazioni hanno solo caratteri e colori); colori decisi (LIONS verdi, Bulldogs blu/giallo, 18/12); menu in alto con Tutte, società e tutte le categorie (scorre di lato); poi le altre schermate; da pubblicare per tutti (design: 2 nei siti e nell'APK) solo dopo l'ok dell'utente.
- **Modifiche condivise dallo staff** (opzione A: foglio Google + script, PIN staff, email): rimandata finché lo staff non usa l'app; ora si usa l'opzione B (messaggio WhatsApp).
- **Presenze alle partite** (genitori che rispondono "ci sarà / non ci sarà"): lasciata stare il 07/12/2026. Serve un archivio comune (proposto foglio Google + script; ntfy.sh tiene i messaggi solo 12 ore). Da riprendere eventualmente con "Gestione Società".
- Distribuzione degli APK collaboratori: dopo i riscontri dello staff.
- Calendari LIONS aggiornati da Coach Ale: in attesa.

## Problemi noti / da verificare sul telefono
- Diretta (v53): provata nel browser del computer con un finto server (due telefoni simulati: invio, aggiornamento, chi arriva dopo, avviso di doppia trasmissione, fine partita) e con ntfy.sh vero dal sito Bulldogs pubblicato in Chrome (invio, ricezione in tempo reale, ultimo messaggio). Da provare sul telefono, anche nell'APK. Limiti ntfy.sh: 250 messaggi al giorno per indirizzo IP, messaggi tenuti 12 ore; il canale è pubblico per chi conosce il codice (solo numeri di maglia e punteggi).
- Aggiornamento automatico dell'APK: mai confermato su un dispositivo reale.
- Invio su WhatsApp (referto e avvisi), tasto Indietro, backup su Android: verificati solo nel browser del computer.
- 16/01/2027: U10 (10:00 Roma) e U12 (11:00 Passo Corese) entrambe in trasferta; U17 20:00 e Senior 21:30 nella stessa palestra.
- Senior gara 3 (02/12) 20–0 senza referto pubblicato: probabile tavolino, da confermare.
- Partite giocate senza referto nei dati (17/12): U12 LIONS 2a (05/12) e 3a (12/12), U17 1a–3a (solo risultato), U17 5a (13/12), U14 1a (solo risultato), Aquilotti 1–2, Esordienti 1 e 3, amichevoli U15 e Aquilotti.

## Prossimi passaggi
1. Raccogliere i riscontri dello staff LIONS sul sito.
2. Inserire i calendari LIONS aggiornati quando arrivano.
