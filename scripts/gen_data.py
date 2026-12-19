import json,sys
T=[
 ("bd-u15","Bulldogs","Under 15","Confederation Cup · Girone A","capo coach",True),
 ("bd-aqu","Bulldogs","Aquilotti","Aquilotti 2016-17 · Girone 2",None,False),
 ("bd-eso","Bulldogs","Esordienti","Esordienti ASI",None,False),
 ("bd-all","Bulldogs","Allenamenti","Allenamenti settimanali",None,True),
 ("li-sen","LIONS","Senior","Amatori Senior UISP","giocatore",True),
 ("li-u9","LIONS","Under 9","Under 9","assistente",True),
 ("li-u12","LIONS","Under 12","Under 12 UISP","assistente",True),
 ("li-u10","LIONS","Under 10","Under 10 UISP","assistente",True),
 ("li-u14","LIONS","Under 14","Under 14 UISP",None,True),
 ("li-u17","LIONS","Under 17","Under 17 Silver",None,True),
 ("li-soc","LIONS","Società","Eventi della società",None,True),
]
teams=[dict(id=a,club=b,nome=c,campionato=d,ruolo=e,mia=f) for a,b,c,d,e,f in T]
next(t for t in teams if t["id"]=="li-u9")["nota"]="Calendario non ancora ricevuto"
# Calendari ufficiali online (link forniti dall'utente): pulsante nell'app per controllarli
UISP={"nome":"Campionati UISP Roma","url":"https://www.campionatiuisproma.it/pallacanestro/calendario.php"}
FIP_U17={"nome":"FIP Lazio (PDF)","url":"https://backend.fip.it/api/v1/calendario.pdf?comitato_codice=RLA&regione_codice=LA&sesso=M&codice_campionato=U17S/M&codice_fase=2&codice_girone=86566"}
for t in teams:
    if t["id"] in ("li-sen","li-u14","li-u12","li-u10"): t["ufficiale"]=UISP
    if t["id"]=="li-u17": t["ufficiale"]=FIP_U17
# Minibasket Under 10: 6 tempi (referto UISP gara 1090)
next(t for t in teams if t["id"]=="li-u10")["tempi"]=6
G=[]
def g(team,code,data,ora,casa,avv,sede="",fonte="",verifica="ufficiale",stato="programmata",note="",storico=None,collegata=None):
    t=next(x for x in teams if x["id"]==team)
    me="Bulldogs" if t["club"]=="Bulldogs" else "LIONS"
    G.append(dict(id=f"{team}-{code}",team=team,giornata=code,data=data,ora=ora,casa=casa,
      squadraCasa=me if casa else avv, squadraOspite=avv if casa else me,
      sede=sede,stato=stato,verifica=verifica,fonte=fonte,note=note,storico=storico or [],collegata=collegata))
# --- Bulldogs U15 (ConfederationCupCale.pdf)
F="ConfederationCupCale.pdf"; H="IIS Margherita Hack - Via Falisca, snc, Rignano Flaminio"
g("bd-u15","1","2026-11-13","18:30",True,"PRO Club Under 16",H,F,stato="annullata",note="Gara ufficiale n. 1 annullata. Recupero: vedi 30/01/2027.",collegata="bd-u15-1R")
g("bd-u15","1R","2027-01-30","17:30",True,"PRO Club Under 16",H,F,stato="recupero",
  note="Recupero gara n. 1, confermato nel calendario ufficiale aggiornato (01/12/2026).",
  storico=[{"testo":"Prima indicato da aggiornamento utente, senza palestra; ora ufficiale: IIS Margherita Hack, Rignano Flaminio"},{"testo":"Proposta precedente: 30/01/2027 ore 16:00 (superata)"},{"testo":"Alternative valutate e non confermate: 24 o 25/02/2027 ore 18:30"}],collegata="bd-u15-1")
g("bd-u15","4","2026-11-21","12:00",False,"CRSport Arancio Under 16","Pala CRS - Viale Battista Bardanzellu, 83, Roma",F)
g("bd-u15","7","2026-12-07","19:15",False,"Ares Under 15","Palestra Scolastica Borghi - Largo Borghi, 6, Roma",F)
g("bd-u15","10","2026-12-18","18:30",True,"Tiber Basket Under 15",H,F)
g("bd-u15","13","2026-12-20","16:00",False,"SPES Mentana Basket Under 15","Palestra Don Vincenzo - Via Pierluigi da Palestrina, 3, Mentana",F)
g("bd-u15","16","2027-01-17","10:30",False,"PRO Club Under 16","Scuola Borsi - Via dei Salentini, 15, Roma",F,
  storico=[{"testo":"Indirizzo precedente: Scuola Borsi - Via Tiburtina Vecchia, 25, Roma (cambiato nel calendario aggiornato del 01/12/2026)"}])
g("bd-u15","19","2027-01-22","18:30",True,"CRSport Arancio Under 16",H,F)
g("bd-u15","22","2027-02-05","18:30",True,"Ares Under 15",H,F)
g("bd-u15","25","2027-02-13","10:15",False,"Tiber Basket Under 15","Palestra Tiber - Via Clelia Bertini Attilij, 45, Roma",F)
g("bd-u15","28","2027-02-19","18:30",True,"SPES Mentana Basket Under 15",H,F)
# --- Aquilotti: foglio partite Bulldogs (agg. 20/11/2026), storico = calendario PDF Girone 2
F="Foglio partite Bulldogs (agg. 20/11/2026)"; H="IIS Margherita Hack - Via Falisca, snc, Rignano Flaminio"
P="Calendario PDF Girone 2"
for c,d,o,casa,a,s,old in [
 ("1","2026-11-28","15:30",0,"Blu Star Rosso","Via Michelangelo Cagiano de Azevedo 4, Bagnoregio",P+": 28/11 ore 11:00 in casa (Tursport)"),
 ("2","2026-12-06","16:00",0,"Soriano Virus","Palazzetto Comunale",P+": ore 10:00"),
 ("3","2026-12-19","11:00",0,"Virtus Capranica Basket","Tensostruttura Rosa Simeoni",P+": 12/12 ore 10:00"),
 ("4","2027-01-10","10:00",0,"Civita Basket","Palestra Maurizio Mascioli",None),
 ("5","2027-01-17","12:00",0,"Pallacanestro Ants A","PalaMalè",None),
 ("6","2027-01-23","11:00",1,"Blu Star Rosso",H,P+": 23/01 ore 15:30 in trasferta (Bagnoregio)"),
 ("7","2027-01-30","16:00",1,"Soriano Virus",H,P+": ore 11:00 (Tursport)"),
 ("8","2027-02-06","11:00",1,"Virtus Capranica Basket",H,P+": campo Tursport"),
 ("9","2027-02-13","11:00",1,"Civita Basket",H,P+": campo Tursport"),
 ("10","2027-02-20","11:00",1,"Pallacanestro Ants A",H,P+": campo Tursport")]:
    g("bd-aqu",c,d,o,bool(casa),a,s,F,storico=[{"testo":old}] if old else None)
# --- Amichevoli Bulldogs (foglio partite)
g("bd-u15","A1","2026-10-26","17:30",False,"Ares","Largo Giampaolo Borghi, Roma",F)
g("bd-u15","A2","2026-11-16","17:30",False,"Civita Castellana","Istituto Ragioneria - Via Petrarca, Civita Castellana",F)
g("bd-aqu","A1","2026-10-30","17:30",False,"Civita Castellana","Istituto Ragioneria - Via Petrarca, Civita Castellana",F)
# --- Esordienti ASI: foglio partite Bulldogs (agg. 20/11/2026). Sostituisce il calendario Esordienti Bronze Girone C (17/12/2026).
F="Foglio partite Bulldogs (agg. 20/11/2026)"; H="IIS Margherita Hack - Via Falisca, snc, Rignano Flaminio"
for c,d,o,casa,a,s_ in [("1","2026-11-21","16:00",0,"Roma Team Up","PalEmi - Viale Kant, 305, Roma"),
 ("2","2026-11-28","11:30",0,"RIM Sport Cerveteri","Centro Sportivo RIM - Via Claudio Graziosi, 7, Cerveteri"),
 ("3","2026-12-13","10:00",0,"Montesacro Roma","Palazzetto - Via Giovanni Papini, 21, Roma"),
 ("5","2027-01-08","17:30",1,"RIM Sport Cerveteri",H),("6","2027-01-15","17:30",1,"Montesacro Roma",H),
 ("4","2027-01-23","12:00",1,"Team Up",H)]:
    if c=="2": g("bd-eso",c,d,o,bool(casa),a,s_,F,stato="annullata",note="Da rinviare a fine prima fase (nuova data da definire).")
    else: g("bd-eso",c,d,o,bool(casa),a,s_,F)
# --- LIONS Senior (tabella utente 27/11/2026; ICS 13/11/2026 come storico)
F="Tabella Amatori Senior (27/11/2026)"
for c,d,o,casa,a,s in [("2a","2026-11-21","21:30",1,"Ortana",""),("3a","2026-12-02","20:30",0,"DBN Salario","UPS - Via Cocco Ortu 77, Roma"),
 ("4a","2026-12-14","21:00",0,"Cristo Re","Palestra Cristo Re - Via Acherusio 29, Roma"),("6a","2027-01-10","20:30",0,"Montesacro","PalaFucini - Via Renato Fucini 265 (ingresso parco), Roma"),
 ("7a","2027-01-14","21:30",0,"Ladispoli","Palasorbo - Via delle Primule snc, Ladispoli"),("1r","2027-01-23","21:30",1,"Fiumicino",""),
 ("2r","2027-02-03","21:15",0,"Ortana","Palaguzzaroni - Via del Campo Sportivo 15, Orte (VT)"),("3r","2027-02-06","21:30",1,"DBN Salario",""),
 ("4r","2027-02-13","21:30",1,"Cristo Re",""),("5r","2027-02-19","21:00",0,"Tuscania","Scuola - Via Roma SP113, Arlena di Castro"),
 ("6r","2027-02-27","21:30",1,"Montesacro",""),("7r","2027-03-20","21:30",1,"Ladispoli","")]:
    g("li-sen",c,d,o,bool(casa),a,s,F)
g("li-sen","1a","2026-12-10","21:15",False,"Fiumicino","Pala Supernova, palestra I.C. Fregene - Via Serrenti 70, Passoscuro",F,
  note="Spostata: evidenziata nella tabella.",storico=[{"testo":"ICS 13/11/2026: 17/11/2026 ore 21:15"}])
g("li-sen","5a","2027-01-16","21:30",True,"Tuscania","","Elenco gare UISP del 03/12/2026",
  note="Spostata al 16/01/2027 nell'elenco gare UISP del 03/12/2026.",storico=[{"testo":"Prima: 12/12/2026 ore 21:30 (tabella)"},{"testo":"ICS 13/11/2026: 19/12/2026 ore 21:30"}])
# --- LIONS U17
F="Tabella Under 17 Silver"
for c,d,o,casa,a,s in [("1a","2026-11-14","20:00",1,"Boys 90",""),("2a","2026-11-22","12:00",0,"Aurelio S.G.","PalAurelio - Via Boccea 360, Roma"),
 ("3a","2026-11-27","20:30",0,"Polyssportiva","Ist. I. Vian - Via della Mainella, Anguillara Sabazia"),("4a","2026-12-03","19:00",1,"Murialdo BK Vit",""),
 ("5a","2026-12-13","11:30",0,"Civitavecchia","Palestra Vincenzo Riccucci - Piazzale F. Cinciari, Civitavecchia"),("6a","2026-12-19","20:00",1,"Viterbo BK Accademy",""),
 ("7a","2027-01-10","17:00",0,"Romana","C.S. Quartaccio - Via T. Mann 18, Roma"),("8a","2027-01-16","20:00",1,"Basket Primavalle",""),
 ("9a","2027-01-20","20:30",0,"BK Anguillara","Ist. I. Vian - Via della Mainella, Anguillara Sabazia"),("1r","2027-01-30","17:30",0,"Boys 90","Palestra Sc. Emilio Segrè - Via del Faro 225, Fiumicino"),
 ("2r","2027-02-06","20:00",1,"Aurelio S.G.",""),("3r","2027-02-13","20:00",1,"Polyssportiva",""),("4r","2027-02-21","11:30",0,"Murialdo BK Vit","Murialdo - Via Caduti IX Stormo, Viterbo"),
 ("5r","2027-02-27","20:00",1,"Civitavecchia",""),("6r","2027-03-07","12:00",0,"Viterbo BK Accademy","PalaMalè - Via Monti Cimini, Viterbo"),
 ("7r","2027-03-13","20:00",1,"Romana",""),("8r","2027-03-21","18:00",0,"Basket Primavalle","Istituto Bachelet - Via Di Nazareth 172/A, Roma"),("9r","2027-04-03","20:00",1,"BK Anguillara","")]:
    g("li-u17",c,d,o,bool(casa),a,s,F)
# --- LIONS U14
F="Tabella Under 14 UISP"
for c,d,o,casa,a,s in [("1a","2026-11-29","11:00",0,"Monterosi","Palestra Comunale - Via dello Sport snc, Monterosi (VT)"),("2a","2026-12-05","12:30",1,"Tolfa",""),
 ("3a","2026-12-19","12:00",1,"Murialdo",""),("4a","2027-01-07","18:00",0,"Formello","Palazzetto Formello - Via di Monte Aguzzo 3, Formello (RM)"),
 ("5a","2027-01-17","12:00",0,"Capranica","Tensostruttura Rosa Simeoni - Via Madre Teresa di Calcutta, Capranica (VT)"),("1r","2027-01-23","12:30",1,"Monterosi",""),
 ("2r","2027-01-31","17:30",0,"Tolfa","Palazzetto - Via delle Colonie snc, Santa Marinella"),("3r","2027-02-06","11:30",0,"Murialdo","Palestra Murialdo - Via Caduti IX Stormo snc, Viterbo"),
 ("4r","2027-02-13","12:30",1,"Formello",""),("5r","2027-02-22","16:30",1,"Capranica","")]:
    g("li-u14",c,d,o,bool(casa),a,s,F)
# --- LIONS U12
F="Tabella Under 12 UISP"
for c,d,o,casa,a,s in [("1a","2026-11-28","09:30",1,"Passo Corese (Città del Basket)",""),("2a","2026-12-05","17:45",0,"Follis","Liceo Benedetto da Norcia - Via Saracinesco 18, Roma"),
 ("3a","2026-12-12","12:00",0,"Ponte di Nona","Palestra E. Amaldi - Via Pietrasecca 99, Roma"),("4a","2026-12-19","09:00",1,"Amatori",""),
 ("1r","2027-01-16","11:00",0,"Passo Corese (Città del Basket)","Palazzetto dello Sport - Viale della Gioventù snc, Passo Corese"),("2r","2027-01-23","09:00",1,"Follis",""),
 ("3r","2027-01-30","09:00",1,"Ponte di Nona",""),("4r","2027-02-06","09:30",0,"Amatori","Pallone Tenso - Via Selva dei Cavalieri 53, Fonte Nuova (RM)")]:
    g("li-u12",c,d,o,bool(casa),a,s,F)
# --- LIONS U10
F="Tabella Under 10 UISP"
for c,d,o,casa,a,s in [("1a","2027-01-30","11:00",1,"C. Futura",""),("2a","2026-12-05","10:30",1,"San Cesareo",""),
 ("3a","2026-12-13","10:00",0,"Pacinotti","Via G. Pasquariello 27, Roma"),("4a","2026-12-19","10:30",1,"Subiaco",""),
 ("5a","2027-01-13","18:30",0,"Carver","Tensostruttura - Via Oppido Mamertina 66, Roma"),("6a","2027-01-16","10:00",0,"Roma XV","I.C. Fratelli Cervi - Via Casetta Mattei 279, Roma"),
 ("7a","2027-01-23","10:30",1,"Motta Cam","")]:
    g("li-u10",c,d,o,bool(casa),a,s,F)
CAMBI={"li-u17-4r":("Prima: ore 12:00 (tabella)","Orario cambiato: 11:30","Calendario FIP U17 Silver del 03/12/2026"),
 "li-u14-3a":("Prima: 12/12/2026 ore 12:30","Spostata al 19/12/2026 ore 12:00"),
 "li-u12-2a":("Prima: ore 16:30","Orario cambiato: 17:45"),
 "li-u10-1a":("Prima: 28/11/2026 ore 11:00","Rinviata al 30/01/2027 ore 11:00"),
 "bd-u15-10":("Prima: venerdì 11/12/2026 ore 18:30","Spostata a venerdì 18/12/2026 ore 18:30","Comunicazione della società del 10/12/2026"),
 "li-u14-5a":("Prima: Via Madre Teresa di Calcutta, Capranica (VT)","Palestra precisata: Tensostruttura Rosa Simeoni")}
for x in G:
    if x["id"] in CAMBI:
        prima,nota,*fonte=CAMBI[x["id"]]
        fonte=fonte[0] if fonte else "Elenco gare UISP del 03/12/2026"
        x["storico"]=[{"testo":prima}]+(x.get("storico") or [])
        x["note"]=nota+" ("+fonte+")."
        x["fonte"]=fonte
RIS={"bd-u15-4":{"casa":100,"ospite":31,"parziali":[[25,10],[24,5],[21,11],[30,5]],"fonte":"Referto ufficiale gara 4"},
 "li-u12-1a":{"casa":16,"ospite":23,"parziali":[[6,8],[6,7],[2,4],[2,4]],"fonte":"Referto UISP gara 1024"},
 "li-u17-1a":{"casa":31,"ospite":80,"fonte":"Calendario FIP U17 Silver (03/12/2026)"},
 "li-u17-2a":{"casa":76,"ospite":39,"fonte":"Calendario FIP U17 Silver (03/12/2026)"},
 "li-u17-3a":{"casa":70,"ospite":57,"fonte":"Calendario FIP U17 Silver (03/12/2026)"},
 "li-sen-3a":{"casa":20,"ospite":0,"fonte":"Sito UISP (03/12/2026): 20-0, senza referto pubblicato"},
 "li-u14-1a":{"casa":27,"ospite":46,"fonte":"Sito UISP (03/12/2026)"},
 "bd-u15-7":{"casa":38,"ospite":56,"parziali":[[8,14],[14,18],[6,12],[10,12]],"fonte":"Referto ASI gara 7 (progressivo 38-56)"},
 "li-u14-2a":{"casa":45,"ospite":22,"parziali":[[6,5],[17,2],[13,13],[9,2]],"fonte":"Referto UISP gara 735"},
 "li-u10-2a":{"casa":58,"ospite":30,"parziali":[[9,7],[13,7],[8,6],[9,4],[11,0],[8,6]],"fonte":"Referto UISP gara 1090 (6 tempi; progressivo 58-30)"},
 "li-u17-6a":{"casa":38,"ospite":36,"parziali":[[6,11],[8,2],[12,13],[12,10]],"fonte":"Referto FIP gara 6590 del 19/12/2026 (progressivo LIONS-Viterbo Basket Academy 38-36)"},
 "li-u17-4a":{"casa":24,"ospite":77,"parziali":[[9,20],[7,28],[4,17],[4,12]],"fonte":"Referto FIP gara 6581 (parziali progressivi 9-20, 16-48, 20-65, 24-77)"},
 "li-sen-2a":{"casa":45,"ospite":79,"parziali":[[15,27],[9,14],[8,24],[13,14]],"fonte":"Referto UISP gara 199 (parziali progressivi 15-27, 24-41, 32-65, 45-79)"},
 "li-u10-3a":{"casa":55,"ospite":16,"parziali":[[11,7],[12,3],[2,2],[6,4],[6,0],[18,0]],"fonte":"Referto UISP U10 del 13/12/2026 (6 tempi; progressivo Pacinotti-LIONS 55-16)"},
 "li-sen-4a":{"casa":34,"ospite":46,"parziali":[[6,14],[16,10],[4,11],[8,11]],"fonte":"Referto UISP gara 208 del 14/12/2026 (progressivo Cristo Re-LIONS 34-46; parziali dalla foto del 15/12)"},
 "bd-u15-10":{"casa":37,"ospite":72,"parziali":[[9,19],[11,18],[11,15],[6,20]],"fonte":"Referto ASI gara 10 del 18/12/2026 (progressivo 37-72; 1° periodo Tiber 19 dal progressivo)"},
 "li-u12-4a":{"casa":15,"ospite":20,"parziali":[[2,4],[6,6],[2,6],[5,4]],"fonte":"Referto UISP gara 1010 del 19/12/2026 (progressivo LIONS-Amatori Fontenuova 15-20)"},
 "li-u10-4a":{"casa":43,"ospite":26,"parziali":[[2,6],[10,10],[0,2],[15,0],[4,4],[12,4]],"fonte":"Referto UISP U10 gara 1097 del 19/12/2026 (6 tempi; progressivo LIONS-Vis Subiaco 43-26)"},
 "li-u14-3a":{"casa":64,"ospite":28,"parziali":[[12,11],[14,4],[12,13],[26,0]],"fonte":"Referto UISP gara 339 del 19/12/2026 (64-28 confermato dall'utente; Murialdo fermo a 28 dalla fine del 3° periodo, 4° periodo LIONS 26 dal progressivo)"},
 "li-sen-1a":{"casa":72,"ospite":38,"parziali":[[15,8],[19,9],[18,15],[20,6]],"fonte":"Referto UISP del 10/12/2026 (Supernova-LIONS 72-38, progressivo 15-8, 34-17, 52-32, 72-38)"}}
TAB={"li-u12-4a":[{"n":n,"p":p,"f":f} for n,p,f in [(53,6,0),(6,5,1),(2,2,1),(55,2,0),(50,0,0),(13,0,0),(37,0,0),(43,0,0),(7,0,0),(59,0,0)]],
 "li-u10-4a":[{"n":n,"p":p,"f":f} for n,p,f in [(53,21,0),(2,8,0),(55,6,0),(0,4,0),(37,2,0),(5,2,0),(13,0,1),(17,0,1),(11,0,1),(9,0,0),(7,0,0),(56,0,0),(10,0,0),(6,0,0)]],
 "li-u14-3a":[{"n":n,"p":p,"f":f} for n,p,f in [(13,14,2),(9,12,0),(5,12,1),(14,8,1),(3,8,1),(0,2,3),(24,2,1),(25,2,2),(2,2,0),(59,2,1),(6,0,0),(12,0,0),(43,0,0)]],
 "bd-u15-10":[{"n":n,"p":p,"f":f} for n,p,f in [(26,12,5),(6,6,1),(5,6,1),(25,5,2),(18,4,0),(20,3,2),(30,1,2),(14,0,1),(16,0,0),(24,0,0),(91,0,0)]],
 "bd-u15-7":[{"n":n,"p":p,"f":f} for n,p,f in [(20,16,2),(26,14,1),(91,8,1),(25,6,2),(14,6,3),(24,4,0),(5,2,1),(16,0,0),(30,0,0)]],
 "li-u14-2a":[{"n":n,"p":p,"f":f} for n,p,f in [(98,9,3),(14,9,0),(3,8,0),(13,6,1),(15,5,3),(9,4,0),(10,4,0),(5,0,1),(2,0,0)]],
 "li-u10-2a":[{"n":n,"p":p,"f":f} for n,p,f in [(53,14,1),(55,13,1),(1,7,1),(37,6,1),(7,5,0),(13,4,0),(5,3,0),(9,2,0),(50,2,2),(11,2,2),(17,0,0),(10,0,0)]],
 "li-u17-6a":[{"n":n,"p":p,"f":f} for n,p,f in [(9,14,3),(16,10,4),(23,5,1),(5,4,0),(14,3,0),(8,2,0),(1,0,4),(15,0,3),(75,0,1),(26,0,0)]],
 "li-u17-4a":[{"n":n,"p":p,"f":f} for n,p,f in [(9,13,1),(21,3,5),(5,2,3),(1,2,1),(8,2,1),(10,2,1),(19,0,3),(75,0,1),(14,0,0),(26,0,0),(23,0,0)]],
 "li-u12-1a":[{"n":n,"p":p,"f":f} for n,p,f in [(44,6,1),(59,4,0),(0,2,0),(1,2,0),(53,2,1),(6,0,1),(55,0,2),(10,0,1),(37,0,0),(7,0,0)]],
 "bd-u15-4":[{"n":n,"p":None,"f":f} for n,f in [(6,1),(14,0),(25,0),(91,0),(26,1),(20,2),(16,0),(24,2),(5,0),(30,0)]],
 "li-sen-2a":[{"n":0,"p":18,"f":0},{"n":32,"p":8,"f":0},{"n":13,"p":5,"f":1},{"n":1,"p":4,"f":3},{"n":9,"p":4,"f":0},
  {"n":27,"p":4,"f":1},{"n":14,"p":2,"f":0},{"n":8,"p":0,"f":1},{"n":10,"p":0,"f":1}],
 "li-u10-3a":[{"n":n,"p":p,"f":f} for n,p,f in [(53,11,0),(55,4,0),(7,1,0),(50,0,0),(5,0,0),(13,0,0),(17,0,0),(37,0,0),(10,0,0),(11,0,0),(3,0,0),(56,0,0)]],
 "li-sen-4a":[{"n":n,"p":p,"f":f} for n,p,f in [(2,16,4),(12,11,3),(1,9,2),(0,5,0),(27,3,3),(32,2,1),(5,0,1),(15,0,1)]],
 "li-sen-1a":[{"n":n,"p":p,"f":f} for n,p,f in [(2,15,0),(0,12,0),(1,5,3),(15,2,2),(12,2,1),(32,2,0),(8,0,2),(27,0,1),(5,0,0)]]}
for x in G:
    if x["id"] in RIS: x["risultato"]=RIS[x["id"]]
    if x["id"] in TAB: x["tabellino"]=TAB[x["id"]]
LIONS_CASA=("Pallone S. Delogu - Castelnuovo di Porto","https://maps.app.goo.gl/U1QByRbHckL5UM7e6")
for x in G:
    if x["team"].startswith("li-") and x["casa"] and not x["sede"]:
        x["sede"],x["mappa"]=LIONS_CASA
for x in G:
    if x["giornata"].startswith("A"): x["amichevole"]=True
G.sort(key=lambda x:(x["data"],x["ora"]))
ids=[x["id"] for x in G]; assert len(ids)==len(set(ids))
ALL=[dict(id="bd-all-lun",titolo="Bulldogs",team="bd-all",giorno=1,inizio="17:30",fine="19:00",sede="Piazzi - Morlupo",dal="2026-11-27",al=None),
 dict(id="bd-all-mer",titolo="Bulldogs",team="bd-all",giorno=3,inizio="19:00",fine="20:00",sede="Palestra Nervi - Via Falisca, snc, Rignano Flaminio",dal="2026-11-27",al=None),
 dict(id="bd-all-ven",titolo="Bulldogs",team="bd-all",giorno=5,inizio="18:30",fine="20:00",sede="Palestra Nervi - Via Falisca, snc, Rignano Flaminio",dal="2026-11-27",al=None)]
for gi,nm in [(2,"mar"),(4,"gio")]:
    ALL.append(dict(id=f"li-all-min-{nm}",titolo="LIONS U9-U10-U12",team="li-all",giorno=gi,inizio="17:00",fine="18:30",sede="Pallone S. Delogu - Castelnuovo di Porto",mappa="https://maps.app.goo.gl/U1QByRbHckL5UM7e6",dal="2026-11-27",al=None))
    ALL.append(dict(id=f"li-all-sen-{nm}",titolo="LIONS Senior",team="li-all",giorno=gi,inizio="18:45",fine="20:45",sede="Pallone S. Delogu - Castelnuovo di Porto",mappa="https://maps.app.goo.gl/U1QByRbHckL5UM7e6",dal="2026-11-27",al=None))
# Eventi (riunioni ecc.): non sono partite
G.append(dict(id="li-u12-riunione-20261215",team="li-u12",tipo="evento",etichetta="Riunione",titolo="Riunione Under 12",giornata="",
  data="2026-12-15",ora="16:45",oraFine="17:45",casa=False,squadraCasa="",squadraOspite="",sede="",stato="programmata",verifica="ufficiale",
  fonte="Comunicazione della società del 10/12/2026",note="",storico=[],collegata=None))
G.append(dict(id="li-soc-natale-20261222",team="li-soc",tipo="evento",etichetta="Festa",titolo="Natale in casa LIONS",giornata="",
  data="2026-12-22",ora="17:00",oraFine="18:30",casa=False,squadraCasa="",squadraOspite="",sede="Pallone - Via Don Mario Zuccante",
  stato="programmata",verifica="ufficiale",fonte="Messaggio della società del 17/12/2026",
  note="Festa di Natale per tutti: giochi e sfide a squadre miste genitori e atleti (scarpe da ginnastica anche per i genitori). Merenda: ognuno porta qualcosa da mangiare o da bere.",
  storico=[],collegata=None))
G.sort(key=lambda x:(x["data"],x["ora"]))
# Data/ora di prima per le gare spostate (servono per il messaggio di avviso ai genitori)
PRIMA={"bd-u15-10":("2026-12-11","18:30"),"li-u14-3a":("2026-12-12","12:30"),"li-u12-2a":(None,"16:30"),
 "li-u10-1a":("2026-11-28","11:00"),"li-u17-4r":(None,"12:00"),"li-sen-5a":("2026-12-12","21:30")}
for x in G:
    if x["id"] in PRIMA:
        d,o=PRIMA[x["id"]]; x["prima"]={"data":d or x["data"],"ora":o}
# Allenamenti tolti su richiesta dell'utente (03/12/2026); rimessi solo quelli Bulldogs (07/12/2026).
# Le definizioni LIONS restano sopra per poterle rimettere.
out={"versione":"2026-12-19","rev":46,"allenamenti":[a for a in ALL if a["team"]=="bd-all"],"pause":[{"dal":"2026-12-22","al":"2027-01-06","club":"Bulldogs","nome":"di Natale"}],"fuso":"Europe/Rome","squadre":teams,"partite":G,
 "regole":{"u15WeekendCasa":"Le gare U15 Bulldogs in casa di sabato/domenica sono ammesse solo nelle date in cui gioca anche l'Aquilotti."}}
open(sys.argv[1],"w").write("window.BASKET_DATA = "+json.dumps(out,ensure_ascii=False,indent=1)+";\n")
from collections import Counter; print(len(G),Counter(x["team"] for x in G))
