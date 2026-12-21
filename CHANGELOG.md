# Changelog – Calendari Basket

Versioni APK = numero della release GitHub (vN). "Dati rev N" = solo aggiornamento di data.js.

## 21/12/2026
- v72: grafica Scena, **menu in alto con "Tutte", le società e tutte le categorie** (prima solo le squadre di "Le mie"). "Tutte" e le società mostrano nella scena la prossima partita di tutto il gruppo (con il nome della squadra) e le colonne delle ultime 12 giocate e delle prossime 8; l'elenco sotto segue la voce scelta (allenamenti ed eventi della stessa società compresi). La scelta resta salvata. Colori: Tutte grigio (o il colore della società se la versione ne ha una sola), LIONS verde, Bulldogs blu. Solo app personale e anteprima. File: app.js (scTeams, scMatch, scLabel, scTinte).

## 19/12/2026
- Dati rev 46: U17 LIONS gara 6a (19/12, LIONS–Viterbo Basket Academy **38–36**, vittoria) con parziali 6–11, 8–2, 12–13, 12–10 e tabellino dal referto FIP gara 6590 (10 giocatori a referto, solo numeri; due tiri da 3: #14 e #23).
- Dati rev 45: U14 gara 3a, risultato corretto in **LIONS–Murialdo VT 64–28** (confermato dall'utente). Murialdo ha segnato l'ultimo canestro (28) alla fine del 3° periodo: 4° periodo 26–0 (il "29" sul progressivo era la riga di chiusura).
- Dati rev 44: U14 gara 3a corretta con la foto più chiara del referto. Il canestro del 22 è del **#59** (Ucci, 1 fallo; prima letto #15 e il canestro dato al #9, che passa a 12 punti); l'ultimo a referto è il **#43** (Olleni; prima letto #4). Il 3° periodo LIONS è 12 anche a referto; il 4° sembra 25, ma il progressivo dà 26 (totale 64).
- Dati rev 43: tre referti LIONS del 19/12 con parziali e tabellino (tutti i giocatori a referto, solo numeri):
  - U12 gara 4a, LIONS–Amatori Fontenuova 15–20 (referto UISP 1010; parziali 2–4, 6–6, 2–6, 5–4; Corona #5 cancellato a referto, non inserito).
  - U10 gara 4a, LIONS–Vis Subiaco 43–26 (referto UISP 1097; 6 tempi 2–6, 10–10, 0–2, 15–0, 4–4, 12–4; Antonelli #50 cancellato, non inserito). Numeri poco leggibili: Filippi letto #17, Ballini #10, Speranza #9.
  - U14 gara 3a, LIONS–Murialdo VT 64–29 (referto UISP 339; parziali 12–11, 14–4, 12–13, 26–1). A referto il 3° e 4° periodo LIONS sembrano 13 e 25, ma il progressivo (tutti canestri da 2, fine 3° periodo a 38) dà 12 e 26. Il canestro del 22 è scritto "59": assegnato al #9.

## 18/12/2026
- v71: messaggio per il gruppo del campionato nel **formato fisso dato dall'utente**: campionato, gara, data e ora, squadre, risultato finale, parziali, vincente; senza righe vuote e senza palestra. File: logic.js (campionatoText), app.js, index.html.
- v70: messaggio per il gruppo del campionato più corto, come chiesto: tolti progressivo, migliori marcatori e via della palestra (resta solo il nome). File: logic.js (campionatoText), app.js, index.html.
- v69: in **Condividi** nuovo messaggio **"Messaggio per il gruppo del campionato"** (es. gruppo WhatsApp Confederation Cup): campionato e categoria, numero di gara, squadre, risultato finale, parziali, progressivo, chi vince, migliori marcatori per numero di maglia (solo dove i tabellini sono visibili), data, ora e campo; per le gare future data e campo, per annullate e spostate lo stato. Tutte le versioni, non per le amichevoli. File: logic.js (campionatoText), app.js, index.html.
- Dati rev 42: U15 Bulldogs gara 10 (18/12, Bulldogs–Tiber 37–72) con parziali 9–19, 11–18, 11–15, 6–20 e tabellino dal referto ASI gara 10 (11 giocatori a referto). Il 1° periodo di Tiber è scritto 13 nel riquadro dei parziali, ma il progressivo e il totale 72 danno 19. Il "31" a referto è letto come #91 (Canciani, presente anche in gara 7).
- v68: **corretto** – scorrendo col dito tra le squadre in alto (Statistiche e Partite) a volte si cambiava schermata. Ora il gesto "cambia schermata" non parte se il dito è sulla fila delle squadre, sulla scena colorata, sulle colonne o su qualsiasi fila che scorre di lato; ed è più deciso (almeno 100 px, quasi orizzontale, entro mezzo secondo). Vale per tutte le versioni. File: fx.js (inHScroll, soglie), app.js (zone escluse).
- v67: **colori delle squadre decisi**: LIONS sfumature di verde (Senior, U9, U10, U12, U14, U17, Società), Bulldogs blu e giallo come il logo (U15 blu, Aquilotti giallo, Esordienti azzurro, Allenamenti giallo chiaro); toni chiari per leggere bene il testo scuro. **Comparsa a cascata** all'apertura dell'app (quando sparisce la schermata d'avvio) e a ogni cambio di schermata: gli elementi visibili entrano dal basso uno dopo l'altro, nel Calendario i giorni arrivano a onda in diagonale, le colonne della scena ricrescono. Spenta con "riduci animazioni". Solo grafica Scena (app personale e anteprima). File: app.js (TINTE, tinteDi, cascata), fx.js (evento splashout).
- v66: **grafica Scena accesa nella versione personale dell'app** (`design: 2` in `www/config.js`); app Bulldogs e LIONS e siti Bulldogs, LIONS, senior-u15 restano con la grafica di prima. Il menu delle squadre in alto mostra tutte le squadre (oltre 4 diventa una fila che scorre, con la pillola che segue la squadra scelta). Colori provvisori portati a 8 (uno per squadra). File: config.js, app.js, style.css.
- Anteprima: anche **Statistiche** in stile Scena. Testata a colore pieno con le vinte (numero che scorre) e le colonne delle partite (tocco o trascinamento → punti e avversario della singola gara); barre di punti fatti/subiti, per quarto e dei marcatori che crescono quando entrano nello schermo; ultime partite che "saltano" una dopo l'altra; linea dell'andamento che si disegna quando la vedi; fila delle squadre con pillola che scivola. Numeri e calcoli invariati (stesso Logic.stats). File: app.js (statsV2, slidePill), style.css.
- Anteprima (`/anteprima/`): grafica rifatta sullo stile "Scena" della guida dell'utente. Menu delle squadre a pillola sempre in vista; scena a colore pieno con pallone animato, numero grande (giorni/ore alla prossima gara o punti fatti) e colonne delle partite da trascinare; frase riassuntiva con Condividi, Mappa e Scheda; elenco a righe senza riquadri; pulsantiera a pillola che si stringe scorrendo con + separato; caratteri Titoli/Testo (OFL) in `www/fonts/`, movimento in `www/kit.js`. Colori delle squadre provvisori. Siti normali e APK invariati. File: app.js, style.css, index.html, kit.js, fonts/, scripts/build-web.js.
- v63: **nuova grafica (v2) in anteprima** su https://tankizzu.github.io/Basket-Calendar/anteprima/ (versione Bulldogs, link non elencato). Si accende con `APP_CONFIG.design = 2` (o localStorage `design` = `2`); i siti Bulldogs, LIONS, senior-u15 e l'APK restano con la grafica attuale. Novità: locandina "prossima partita" con loghi affiancati e VS, conto alla rovescia a cifre che scorrono; intestazioni dei giorni ferme in cima con "Oggi"/"Domani"; schede più pulite con risultato a destra (V/P colorata) e freccia di apertura; indicatore della barra in basso che scivola; animazioni di entrata a cascata, pressioni "a molla", cambio sezione e mese che scorrono, numeri delle statistiche che salgono; tutto disattivato con "riduci animazioni". Solo aspetto: nessuna funzione cambiata. File: style.css (blocco v2), app.js (heroV2, moveTabInd, countUp, elenco v2), scripts/build-web.js (sito anteprima).

## 17/12/2026
- v62: **corretto** – in Statistiche › Partite e nel Resoconto di stagione (PDF) il punteggio era scritto "nostri–loro" anche quando il titolo era "Avversario – Noi" (es. "Ares Under 15 – Bulldogs 56–38"). Ora segue l'ordine casa–ospite del titolo ("38–56"); colore vinta/persa invariato. File: app.js (scoreInOrder).
- v61: la versione `/senior-u15/` mostra anche i **tabellini** (statistiche per numero di maglia: migliori marcatori, tabella giocatori, grafica con i punti). Nuova opzione `APP_CONFIG.tabellini`; nei siti Bulldogs e LIONS restano nascosti come prima. File: app.js, scripts/build-web.js.
- v60: **versione web con squadre scelte di club diversi** (`APP_CONFIG.squadre`): prima è https://tankizzu.github.io/Basket-Calendar/senior-u15/ con Senior LIONS, Under 15 Bulldogs e allenamenti Bulldogs. Stesse regole delle versioni per club (niente tabellini né ruoli), tutte e 3 tra «Le mie»; link non elencato nella pagina iniziale, senza calendari .ics. File: app.js (perClub, titolo), scripts/build-web.js.
- v59, dati rev 41: **pause ufficiali degli allenamenti nei dati** (`pause` in data.js, valgono per tutti e si sommano a quelle impostate sul telefono). Prima pausa: **allenamenti Bulldogs annullati dal 22/12/2026 al 06/01/2027** ("Pausa di Natale"). File: app.js, scripts/gen_data.py.
- Dati rev 40: evento **"Natale in casa LIONS"**, martedì 22/12/2026 17:00–18:30, Pallone - Via Don Mario Zuccante (giochi a squadre miste genitori/atleti, merenda "ognuno porta qualcosa"). Nuova squadra **"Società LIONS"** (`li-soc`) per gli eventi di tutta la società: si vede nel sito LIONS e nella versione personale.
- Dati rev 39: **Esordienti Bulldogs** – tolto il calendario Esordienti Bronze Girone C (dava una partita inesistente oggi contro Ares) e messo il calendario **Esordienti ASI** dal foglio partite Bulldogs (agg. 20/11/2026): 6 gare, la 2a (Cerveteri, 28/11) annullata "da rinviare a fine prima fase". Controllati U15 e Aquilotti sullo stesso foglio: già allineati (restano i cambi successivi: Tiber al 18/12, Scuola Borsi in Via dei Salentini).

## 15/12/2026
- Dati rev 38: Senior LIONS gara 4a, aggiunti i parziali (6–14, 16–10, 4–11, 8–11) dalla foto del riquadro dei parziali.

## 14/12/2026
- Dati rev 37: Senior LIONS gara 4a (14/12, Cristo Re–LIONS 34–46, vittoria) con tabellino dal referto UISP gara 208 (8 giocatori a referto). Parziali non inseriti: illeggibili nella foto.

## 13/12/2026
- Dati rev 36: U10 LIONS gara 3a (13/12, Pacinotti–LIONS 55–16) con 6 parziali (11–7, 12–3, 2–2, 6–4, 6–0, 18–0) e tabellino dal referto UISP U10 (12 giocatori a referto; falli non segnati sul referto → 0).

## 10/12/2026
- Dati rev 35: Senior LIONS gara 1a (10/12, Supernova Fiumicino–LIONS 72–38) con parziali 15–8, 19–9, 18–15, 20–6 e tabellino dal referto UISP (9 giocatori a referto, solo numeri).
- v58, dati rev 34: **eventi che non sono partite** (nuovo `tipo: "evento"` con `titolo`, `etichetta`, `oraFine`). Primo evento: **Riunione Under 12 LIONS, martedì 15/12/2026 16:45–17:45** (luogo non indicato). Si vede sempre (anche con il filtro allenamenti spento), puntino scuro nel calendario, segno "Riunione"; nei calendari .ics e nei promemoria con il suo titolo; non conta negli incroci, nelle statistiche e negli annulli automatici degli allenamenti. File: logic.js (isTraining comprende gli eventi, isEvent), app.js, style.css, scripts/gen_data.py.
- v57: **le partite rinviate restano anche alla data di prima**, barrate con il segno "Rinviata" e la nuova data accanto ("Vai alla nuova data", "Avviso per genitori"); compaiono nella lista, nel calendario (logo barrato) e nella finestra del giorno, ma non contano negli incroci, nella prossima partita, nei promemoria e nei calendari esterni. Alla nuova data la scheda dice "Rinviata: era …" (o "Orario cambiato: era alle …"). Vale sia per i cambi ufficiali sia per "Modifica" con un'altra data. Le annullate restano come prima, barrate. File: app.js (withRinvii, rinvioCard, goToGame), style.css.
- v56, dati rev 33: **avviso per genitori e giocatori**. Quando si tocca "Segna annullata" su una partita si apre un messaggio pronto (partita annullata, con il recupero se c'è) da copiare o mandare su WhatsApp; nelle versioni per club dopo si apre come prima l'avviso allo staff. Per le partite annullate o spostate lo stesso messaggio è anche in Condividi › "Avviso per genitori e giocatori" (per le spostate: data di prima e nuova data, palestra, ritrovo). Nuovo campo `prima` {data, ora} nelle partite spostate (dati ufficiali e modifiche locali). File: logic.js (avvisoText, applyEdits), app.js, index.html, style.css, scripts/gen_data.py.
- Dati rev 32: U15 Bulldogs gara 10 contro Tiber spostata da venerdì 11/12 a **venerdì 18/12/2026 ore 18:30** (stessa palestra, IIS Margherita Hack). Di conseguenza l'allenamento di venerdì 11/12 torna attivo e quello di venerdì 18/12 è annullato in automatico.

## 07/12/2026
- v55, dati rev 31: **rimessi gli allenamenti Bulldogs** (lunedì 17:30–19:00 Piazzi Morlupo; mercoledì 19:00–20:00 e venerdì 18:30–20:00 Nervi Rignano), visibili anche nel sito Bulldogs. Tornano il filtro Allenamenti e le parti collegate. Restano annullati in automatico nei giorni con una partita U15 (regola già esistente). Fonte mostrata: "Orario allenamenti della società". LIONS ancora senza allenamenti.
- v54: sito, attesa di 20 secondi prima della pubblicazione (GitHub a volte non trovava il pacchetto appena caricato). Nessun cambio all'app.
- v53: **diretta della partita**. Nel "Dal vivo", "📡 Trasmetti in diretta" invia punteggio, periodo, cronometro, chi è in campo, punti/falli/minuti per numero di maglia e ultime azioni; "Invia link" condivide il link per seguirla. Chi segue tocca "📡 Segui in diretta" sulla scheda della partita (solo il giorno della gara) o apre il link: la pagina si aggiorna da sola. Passa da ntfy.sh (gratuito, senza account): al massimo un invio ogni 6 secondi, solo numeri di maglia. Se un altro telefono sta già trasmettendo la stessa partita, l'app avvisa prima. File: diretta.js (nuovo), app.js, index.html, style.css, scripts/build-web.js.
- v52: **rimesso "Dal vivo"** (punti, falli, cambi e cronometro con minuti in campo) nella scheda di ogni partita, in tutte le versioni (anche nei siti dello staff Bulldogs e LIONS). Pulsante verde; "● Riprendi dal vivo" se una partita è in corso.
- Dati rev 30: U17 gara 4a, aggiunto il #23 (a referto, 0 punti, 0 falli) per la nuova regola "tutti i giocatori a referto nel tabellino".
- v51: **corretto** – se sul telefono era stata salvata una copia locale di risultato/tabellino (es. aprendo e salvando "Risultato e referto"), gli aggiornamenti ufficiali successivi non comparivano (grafica U15 gara 7 senza il #30). Ora le copie locali uguali o meno complete dei dati ufficiali vengono tolte da sole, e salvando senza cambiare nulla non se ne crea una nuova.
- Dati rev 28–29: U15 gara 7, nota fonte corretta (2° periodo Bulldogs 18) e aggiunto il #30 (0 punti, 0 falli).
- Dati rev 27: U15 Bulldogs gara 7 (07/12, Ares–Bulldogs 38–56) con parziali e tabellino dal referto ASI gara 7.

## 05/12/2026
- Dati rev 26: U14 LIONS gara 2a (05/12, LIONS–Tolfa 45–22) con parziali e tabellino dal referto UISP 735.
- v50, dati rev 25: U10 LIONS gara 2a (05/12, LIONS–San Cesareo 58–30) con 6 parziali e tabellino dal referto UISP 1090. Le squadre con `tempi` nei dati (U10: 6 tempi) mostrano "tempo" invece di "quarto"/"Suppl." in statistiche, riepilogo e grafica.

## 04/12/2026
- v49, dati rev 24: link ai **calendari ufficiali** (UISP Roma per Senior, U14, U12, U10; FIP Lazio per U17) nella scheda di ogni gara e in Impostazioni › Dati e aggiornamenti › Calendari ufficiali.

## 03/12/2026
- Dati rev 23: U17 LIONS gara 4a (03/12, LIONS–Murialdo 24–77) con parziali e tabellino dal referto FIP 6581.
- v48, dati rev 22: **tolti i calendari degli allenamenti** (Bulldogs e LIONS) su richiesta. Nascosti anche il filtro Allenamenti, le Pause e gli "Allenamenti in conflitto". Le definizioni restano in `scripts/gen_data.py` (lista ALL) per poterli rimettere.
- v47: Incroci con i colori dei club (LIONS verde, Bulldogs blu) e segnale "Bulldogs + LIONS" nei giorni con gare di entrambe le società.
- Dati rev 19–20: LIONS dall'elenco gare UISP (Senior 5a → 16/01/2027; U14 3a → 19/12 12:00; U12 2a → 17:45; U10 1a rinviata al 30/01/2027; palestra U14 Capranica). Risultati Senior 3a 20–0 e U14 1a 27–46.
- Dati rev 21: U17 LIONS dal calendario FIP (link fornito dall'utente): risultati gare 1a–3a, gara 4r alle 11:30.
- Aggiunti `PROJECT_STATUS.md`, `PROJECT_ARCHITECTURE.md`, `CHANGELOG.md`; `scripts/gen_data.py` e `scripts/test-logic.js` ora nel repository.

## 02/12/2026 – v39–v45
- Schede più semplici: tolti Incarichi, Borsa, Dal vivo; Condividi chiede messaggio o grafica; ordine Modifica, Condividi, Risultato e referto, Segna annullata.
- Calendario più grande con loghi; finestra del giorno; righe uguali e loghi sovrapposti; legenda con loghi.
- Palestra di casa per squadra da elenco.
- Impostazioni a menu (5 voci) con sezioni in finestre; scelta di "Le mie"; tasto Indietro Android.
- Revisione UX: etichette per lettori di schermo, conferma prima di eliminare la foto del referto.

## 01/12/2026 – v37–v38, dati rev 16–18
- U15 Bulldogs dal calendario ufficiale aggiornato (recupero gara 1 confermato, nuova sede gara 16).
- U17 e U14 LIONS tra "Le mie".
- Versioni collaboratori: invio referto su WhatsApp; messaggio WhatsApp dopo una modifica.

## 29/11/2026 – v34–v36
- Pagina ferma sotto le finestre aperte; nuovo logo Bulldogs Basket; filtri a comparsa.

## 28/11/2026 – v20–v33
- Minuti in campo, incarichi, borsa, backup, precedenti, note allenamento, PDF del mese.
- Interfaccia più leggera, impostazioni richiudibili, ritrovo per gara, amichevoli, aggiornamento automatico APK, grafica con statistiche, Aquilotti dal foglio del 20/11, risultati U12.

## 27/11/2026 – v1–v19
- Prima versione: calendari Bulldogs e LIONS, promemoria, Google Calendar, modifica/aggiunta/eliminazione con storico, allenamenti, condivisione, risultati e tabellini, statistiche, widget, versioni per club, sito iPhone con .ics, tema chiaro/scuro.
- Provata e tolta la lettura automatica del referto (Mistral): richiedeva numero di telefono.
