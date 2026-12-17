# Prompt – Modulo "Calendario" per l'app Gestione Società (SportManager)

> Da incollare in una nuova chat (Claude Code) che lavora sul repository **tankizzu/-SportManager-**.
> Scritto il 15/12/2026 a partire dall'app **Calendari Basket** (repository pubblico **tankizzu/Basket-Calendar**, versione v58, dati rev 38), che è in uso da staff e genitori e funziona bene.

---

## Il compito

Integra nell'app **Gestione Società (SportManager)** un modulo **Calendario** che riproduca il più fedelmente possibile l'app **Calendari Basket**: stesse funzioni, stesso modo di usarla, stessi testi da condividere. Gli utenti la conoscono già e la usano in tanti: **non va reinventata, va trasferita**, adattandola soltanto dove l'app della società lo richiede (vedi "Adattamenti obbligatori").

Prima di scrivere codice:
1. Leggi `PROJECT_STATUS.md`, `PROJECT_ARCHITECTURE.md` e `CHANGELOG.md` di **SportManager** e il codice attuale.
2. Studia il codice sorgente di **Calendari Basket** (repository pubblico `tankizzu/Basket-Calendar`):
   - `app/src/main/assets/www/logic.js` – tutta la logica pura e testata (da riusare il più possibile);
   - `app/src/main/assets/www/app.js` – interfaccia, finestre, salvataggi;
   - `app/src/main/assets/www/fx.js` – grafica su canvas per WhatsApp, animazioni;
   - `app/src/main/assets/www/diretta.js` – diretta della partita;
   - `app/src/main/assets/www/index.html`, `style.css` – struttura e stile;
   - `scripts/gen_data.py` – come sono fatti i dati (squadre, partite, risultati, tabellini);
   - `scripts/test-logic.js` – test della logica;
   - `CHANGELOG.md` – storia completa delle scelte.
3. Presentami un piano (cosa riusi così com'è, cosa adatti, cosa resta fuori, file toccati, rischi, come lo verifichi) e **aspetta la mia approvazione** prima di implementare.

---

## Adattamenti obbligatori (decisioni già prese per SportManager)

- **Tutto generico**: nessun riferimento a LIONS, Bulldogs, UISP, FIP, palestre o nomi reali nel codice. Società, categorie, colori, loghi, palestre, campionati e link ai calendari ufficiali sono **dati configurabili** dai dirigenti. Nell'app attuale c'è roba scritta a mano per i due club (es. ritrovo per "Bulldogs"/"LIONS", vincolo "U15 in casa nel weekend solo con gara Aquilotti", colori verde/blu negli incroci): va trasformata in impostazioni o regole configurabili, oppure lasciata fuori.
- **Dati**: niente `data.js` fisso su GitHub. Calendari, risultati e tabellini stanno nei dati della società (Google Drive dell'account della società o in locale, come già deciso per SportManager).
- **Ruoli**:
  - **dirigenti / allenatori** della categoria: creano e modificano partite, eventi, allenamenti, risultati, tabellini, foto del referto; le modifiche valgono **per tutti**;
  - **genitori e giocatori**: consultano, condividono, seguono la diretta, ricevono avvisi; **non modificano** i dati comuni.
  - Nell'app attuale ognuno modifica solo sul proprio telefono (e poi avvisa lo staff via WhatsApp): in SportManager questa parte diventa una modifica condivisa riservata ai dirigenti.
- **Niente Google Calendar**: la sincronizzazione con Google Calendar dell'app attuale **non va portata**. Tutto passa dall'app. (Valuta con me se tenere il file .ics in abbonamento: proponi, non decidere da solo.)
- **Incarichi alle partite** (segnapunti, cronometrista ecc.): nell'app attuale esistono ma sono spenti; in SportManager vanno assegnati ai genitori **con avviso**.
- **Partita in diretta**: rimandata (manca il personale per gestirla). Mantieni il codice pronto e spento, o progetta il modulo in modo che si possa accendere dopo.
- **Privacy (minori)**: nei dati condivisi i giocatori nei tabellini compaiono **solo con il numero di maglia**, mai con il nome. Se SportManager ha l'anagrafica, il collegamento numero → giocatore resta visibile solo a chi è autorizzato.
- Versione per **telefono, tablet e PC**.

---

## Cosa fa oggi Calendari Basket (da riprodurre)

### 1. Dati
- **Squadre/categorie**: id, società, nome, campionato, ruolo dell'utente, "mia" (compare in «Le mie»), link al calendario ufficiale `{nome, url}`, `tempi` (numero di periodi se diverso da 4: es. minibasket a 6 tempi → si chiamano "1° tempo… 6° tempo" invece di quarti).
- **Partita**: id, squadra, giornata (es. "10", "4a", "1R"), data, ora, casa/trasferta, squadra di casa e ospite, sede (palestra con indirizzo), stato (programmata, annullata, recupero), fonte (da dove arriva il dato), note, **storico** dei cambi, **collegata** (partita annullata ↔ suo recupero), **prima** `{data, ora}` se è stata spostata, **risultato** `{casa, ospite, parziali [[c,o],…]}`, **tabellino** `[{n: numero maglia, p: punti, f: falli, m: minuti, s: in quintetto}]`.
- **Allenamenti**: regole settimanali (giorno, ora inizio–fine, palestra, gruppo, dal/al) espanse in singole date; **pause** (es. vacanze di Natale); **annullamento automatico** dell'allenamento nei giorni in cui la squadra ha partita; presenze e note per ogni allenamento.
- **Eventi che non sono partite** (`tipo: "evento"`, es. riunioni, feste): titolo, etichetta (es. "Riunione"), ora inizio–fine, luogo (anche "Luogo non indicato"). Si vedono sempre, non contano come partite (niente incroci, statistiche, Dal vivo).
- **Ritrovo**: minuti prima della partita, diversi per casa e trasferta, con luogo di ritrovo; modificabile per singola partita.
- **Palestra di casa** per ogni squadra, scelta da elenco.

### 2. Schermata principale – Partite
- Elenco unico raggruppato per giorno, con in alto la **prossima partita**.
- **Filtri a comparsa** (un solo pulsante che apre la lista): Le mie / per società / per squadra / passate / allenamenti; **ricerca** per testo.
- **Scheda partita** (si apre toccandola): ora, squadra con logo, titolo "Casa – Ospite", palestra, ritrovo, segni (Annullata, Rinviata, Recupero, Amichevole, In casa/Trasferta…), risultato e parziali se c'è, fonte, note, storico dei cambi, precedenti contro lo stesso avversario.
- Pulsanti della scheda, in quest'ordine: **Modifica, Condividi, Risultato e referto** (per gli allenamenti: Presenze), **Segna annullata, Dal vivo, Mappa, Riepilogo**.
- **Partite rinviate**: restano anche alla **data di prima**, barrate, con il segno "Rinviata" e accanto "➡️ Nuova data: ven 18 dic 2026 · 18:30"; nella scheda: "Vai alla nuova data" e "Avviso per genitori". Alla nuova data compare la riga "🔁 Rinviata: era ven 11 dic 2026 ore 18:30" (o "Orario cambiato: era alle 16:30"). La copia alla data vecchia non conta negli incroci, nella prossima partita, nei promemoria.
- **Annullate**: restano in calendario, barrate.

### 3. Calendario mensile
- Griglia del mese grande, ogni giorno con i **loghi** delle squadre che giocano (se sono tante, loghi sovrapposti; righe sempre della stessa altezza); logo barrato se annullata/rinviata; puntini piccoli per allenamenti, puntino scuro per eventi.
- Toccando un giorno si apre una **finestra a comparsa** con le attività del giorno ("2 partite · 1 allenamento · 1 evento") e le stesse schede della lista.
- Legenda con i loghi.

### 4. Incroci
- Sovrapposizioni nello stesso giorno (più partite, staff impegnato in due posti), colorate per società, con il segnale quando nello stesso giorno giocano due società diverse.
- Allenamenti in conflitto con partite.
- Gare senza sede.
- Regole/vincoli: nell'app attuale c'è un vincolo scritto a mano; in SportManager rendilo una **regola configurabile** o lascialo fuori (proponi).

### 5. Condividi
Il pulsante **Condividi** apre una scelta:
- **Messaggio** (testo WhatsApp con grassetti `*…*` ed emoji). Esempi reali:

```
🏀 *Under 15 Bulldogs* · Confederation Cup · Girone A
📅 Ven 18 dic 2026 · ⏰ 18:30
🆚 Bulldogs – Tiber Basket Under 15 (gara 10)
🏠 In casa
📍 IIS Margherita Hack - Via Falisca, snc, Rignano Flaminio
```
```
🏀 *Senior LIONS* · Amatori Senior UISP
📅 Lun 14 dic 2026 · ⏰ 21:00
🆚 Cristo Re – LIONS (gara 4a)
🚌 In trasferta
📍 Palestra Cristo Re - Via Acherusio 29, Roma
🏁 Cristo Re 34 – 46 LIONS
📊 Parziali: 6-14, 16-10, 4-11, 8-11
```
  (con ritrovo, note e annullamento quando ci sono; per gli allenamenti e gli eventi un testo analogo).
- **Grafica** (immagine generata su canvas, pronta per WhatsApp/social): squadre e loghi, risultato, punti per quarto/tempo, tabellino con migliori marcatori, minuti se presenti, "Miglior tempo". Tutti i giocatori a referto compaiono, anche con 0 punti.
- **Avviso per genitori e giocatori** (solo se la partita è annullata o spostata): messaggio pronto, modificabile, con **Copia** e **Invia su WhatsApp**. Si apre **automaticamente** quando un dirigente tocca "Segna annullata". Esempio:

```
⚠️ *AVVISO – Under 15 Bulldogs*

La partita contro *Tiber Basket Under 15*, prevista ven 11 dic 2026 alle 18:30, è *SPOSTATA* 🔁

Nuova data:
📅 Ven 18 dic 2026 · ⏰ 18:30
📍 IIS Margherita Hack - Via Falisca, snc, Rignano Flaminio (in casa)
🕐 Ritrovo ore 18:00

Grazie a tutti! 🏀
```
  Per le annullate: "è *ANNULLATA* ❌" + il recupero se esiste, altrimenti "Vi aggiorniamo appena sappiamo la nuova data."
- Condivisione di più partite insieme (es. "i prossimi impegni della settimana") e **PDF del mese**.
- WhatsApp si apre **senza numero preimpostato**: chi condivide sceglie chat e destinatari.

### 6. Risultato e referto
- Risultato, parziali (4 quarti o N tempi, supplementari), **tabellino per numero di maglia** (punti, falli, minuti, quintetto), **foto del referto** (con conferma prima di eliminarla).
- Regola: nel tabellino vanno **sempre tutti i giocatori scritti a referto**, anche con 0 punti e 0 falli.
- **Riepilogo** della partita con statistiche e "Miglior tempo".
- **Statistiche** per squadra: vinte/perse, punti fatti/subiti, migliori marcatori per numero, andamento per quarto, precedenti contro ogni avversario.
- Lettura del referto: oggi la faccio fare a Claude in chat dalla foto (punteggio progressivo canestro per canestro, controllo che le somme tornino con parziali e finale). In SportManager l'analisi del referto deve essere **totalmente gratuita**: proponimi come farla, senza servizi a pagamento e senza chiedere numeri di telefono.

### 7. Dal vivo (statistiche durante la partita)
- Roster per numero di maglia (aggiunta con "+ Aggiungi", ricordato per le volte successive).
- **Cambio**: si toccano i 5 in campo; **cronometro** per periodo che si ferma al cambio di quarto; minuti giocati per giocatore e quintetto iniziale.
- Pulsanti **+1 TL, +2, +3, Fallo** → poi il numero; avversari **+1/+2/+3**; falli di squadra per periodo; **Annulla** ultima azione; **Termina partita** (doppio tocco) → salva risultato, parziali e tabellino.
- Pulsante verde; "● Riprendi dal vivo" se una partita è in corso.
- **Diretta** (da tenere pronta ma spenta, vedi sopra): oggi passa da ntfy.sh (gratuito, senza account; max 1 invio ogni 6 s; canale derivato dall'id partita; solo numeri di maglia e punteggi); chi segue vede punteggio, periodo, cronometro, chi è in campo, tabellino e ultime azioni, e chi arriva tardi trova lo stato aggiornato; avviso se due telefoni trasmettono la stessa partita; link "Segui in diretta" da mandare nel gruppo.

### 8. Avvisi e promemoria
- Promemoria prima delle partite/allenamenti/eventi (orari configurabili).
- In SportManager si aggiungono gli avvisi che arrivano dai dirigenti (partita spostata/annullata, incarico assegnato), anche via email se la persona ha inserito l'indirizzo.

### 9. Impostazioni (struttura ad albero che piace molto)
Menu con 5 voci; ogni voce apre una pagina in cui **ogni sezione è un pulsante che apre una finestra a comparsa** (niente sfilze di testo):
- **Squadre**: squadre da mostrare in «Le mie», palestra di casa per squadra;
- **Partite**: ritrovo (minuti e luogo, casa/trasferta), pause degli allenamenti;
- **Avvisi**: promemoria;
- **Aspetto**: tema chiaro/scuro, icona;
- **Dati**: calendari ufficiali (link), aggiornamenti, backup/ripristino, elenco delle modifiche.

### 10. Comportamenti di interfaccia da mantenere
- Le finestre a comparsa **bloccano lo scroll** della pagina sotto.
- Tasto **Indietro** di Android chiude prima la finestra aperta.
- Etichette per lettori di schermo, pulsanti grandi, conferma prima delle azioni distruttive.
- Funziona anche come sito installabile (PWA) sulla schermata Home di iPhone e Android.

---

## Cosa NON portare (o solo dopo avermelo chiesto)
- Sincronizzazione con Google Calendar e widget Android dell'app attuale.
- Modifiche "solo sul mio telefono" per i genitori.
- Riferimenti fissi a società, campionati, palestre, colori dell'app attuale.
- Funzioni spente oggi: Borsa pre-gara (chiedimi se tenerla).

## Modo di lavorare
- Riusa `logic.js` il più possibile: è logica pura con test (`scripts/test-logic.js`); porta anche i test e aggiungine per le parti nuove (ruoli, modifiche condivise).
- Lavora per fasi (analisi → piano → implementazione → verifica → documentazione), un gruppo coerente di funzioni alla volta, partendo da: dati + elenco + scheda + calendario mensile + Condividi messaggio; poi risultati/tabellino/grafica; poi avvisi, Dal vivo, statistiche.
- Verifica davvero (test, prove nel browser con schermo da telefono e da PC) e distingui sempre tra verificato, parzialmente verificato e non verificato.
- Aggiorna `PROJECT_STATUS.md`, `PROJECT_ARCHITECTURE.md`, `CHANGELOG.md` di SportManager.
- Non sono un programmatore: spiegami le scelte in modo semplice e chiedimi conferma prima delle decisioni importanti (struttura dei dati su Drive, ruoli e permessi, cosa lasciare fuori).
