(function(){
"use strict";
function norm(s){return " "+String(s||"").toLowerCase().replace(/ä/g,"ae").replace(/ö/g,"oe").replace(/ü/g,"ue").replace(/ß/g,"ss").replace(/[^a-z0-9 ]+/g," ").replace(/\s+/g," ")+" ";}

// Levenshtein-Distanz für Tippfehler-Toleranz
function lev(a,b){
  if(a===b)return 0;
  var m=a.length,n=b.length,prev=[],cur,i,j;
  for(j=0;j<=n;j++)prev[j]=j;
  for(i=1;i<=m;i++){
    cur=[i];
    for(j=1;j<=n;j++){cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a.charCodeAt(i-1)===b.charCodeAt(j-1)?0:1));}
    prev=cur;
  }
  return prev[n];
}
// Passt ein Wort ungefähr zum Wortanfang? (z. B. "lymfdrainage" ~ "lymphdrainage")
function fuzzyHit(words,key){
  var L=key.length,max=L>=10?2:1;
  for(var i=0;i<words.length;i++){
    var w=words[i];
    if(w.length<L-1)continue;
    for(var d=-1;d<=1;d++){
      var p=w.slice(0,L+d);
      if(p.length<L-1)continue;
      if(lev(p,key)<=max)return true;
    }
  }
  return false;
}

// GKV-Kassenpreise Physiotherapie in Cent, gültig ab 01.01.2026 (wie im Zuzahlungsrechner)
var PRICES={
  kg:{n:"Krankengymnastik (KG)",c:2963},
  mt:{n:"Manuelle Therapie (MT)",c:3559},
  mld30:{n:"Manuelle Lymphdrainage 30 Min.",c:3597},
  mld45:{n:"Manuelle Lymphdrainage 45 Min.",c:5394},
  mld60:{n:"Manuelle Lymphdrainage 60 Min.",c:7194},
  znsE:{n:"KG-ZNS (Bobath) für Erwachsene",c:4706},
  znsK:{n:"KG-ZNS (Bobath) für Kinder",c:5883},
  kmt:{n:"Klassische Massagetherapie (KMT)",c:2163},
  warm:{n:"Warmpackung (Fango)",c:1616},
  rolle:{n:"Heiße Rolle",c:1347},
  kaelte:{n:"Kältetherapie",c:1195},
  elektro:{n:"Elektrotherapie",c:843},
  us:{n:"Ultraschall-Wärmetherapie",c:1466},
  kompr:{n:"Kompressionsbandagierung",c:2292},
  hb:{n:"Hausbesuch",c:2278}
};
// Welche Wörter auf welches Heilmittel zeigen
var HM=[
  {id:"mld",keys:["lymphdrainage","lymph"," mld ","oedem","entstau"]},
  {id:"zns",keys:["bobath","kg zns"," zns ","schlaganfall"]},
  {id:"mt",keys:["manuelle therapie"," mt "]},
  {id:"kg",keys:["krankengymnastik"," kg "]},
  {id:"kmt",keys:["massage"]},
  {id:"warm",keys:["fango","warmpackung","waermetherapie","waerme"]},
  {id:"rolle",keys:["heisse rolle"]},
  {id:"kaelte",keys:["kaelte"," eis "]},
  {id:"elektro",keys:["elektro","strom"," tens "]},
  {id:"us",keys:["ultraschall"]},
  {id:"kompr",keys:["kompression","bandagier"]},
  {id:"cmd",keys:[" cmd ","kiefer"]},
  {id:"hb",keys:["hausbesuch","heimbesuch"]}
];
var COSTWORDS=["kosten","kostet","preis","zuzahl","eigenanteil","bezahl","wie viel","wieviel","teuer","gebuehr","zahle ich","zahlt man","muss ich zahlen"];

// Behandlungsdauer und Mengen je Heilmittel (Heilmittelkatalog, Regelbehandlungszeiten)
var DUR={kg:"15 bis 25 Minuten",mt:"15 bis 25 Minuten",mld:"30, 45 oder 60 Minuten, je nach Verordnung (MLD-30, MLD-45, MLD-60)",zns:"bei Erwachsenen 25 bis 35 Minuten, bei Kindern 30 bis 45 Minuten",cmd:"15 bis 25 Minuten (als KG oder MT)",kmt:"etwa 15 bis 20 Minuten"};
var AMT={kg:"bis zu 6 Behandlungen je Verordnung, insgesamt in der Regel bis zu 18 (Diagnosegruppen WS und EX)",mt:"bis zu 6 Behandlungen je Verordnung, insgesamt in der Regel bis zu 18 (Diagnosegruppen WS und EX)",mld:"bis zu 6 Behandlungen je Verordnung, insgesamt in der Regel bis zu 30 (Diagnosegruppe LY)",zns:"bis zu 10 Behandlungen je Verordnung, insgesamt in der Regel bis zu 30, bei Kindern und Jugendlichen bis zu 50 (Diagnosegruppe ZN)",cmd:"in der Regel bis zu 6 Behandlungen je Verordnung (zahnärztlich: Diagnosegruppe CD1 oder CD2)"};
var DAYS=["Sonntag","Montag","Dienstag","Mittwoch","Donnerstag","Freitag","Samstag"];

function build(C,now){
  now=now||new Date();
  var y27=now>=new Date(2027,0,1);
  var FEE=y27?1500:1000;
  var FEETXT=y27?"15 € pro Rezept":"10 € pro Rezept (ab 01.01.2027: 15 €)";
  function eur(c){return (c/100).toFixed(2).replace(".",",")+" €";}
  function share(c){return Math.round(c/10);}
  function hm(m){var h=Math.floor(m/60),mm=m%60;return h+":"+(mm<10?"0"+mm:mm);}
  var tel="[" + C.phone + "](tel:" + C.phoneTel + ")";
  var mail="[" + C.email + "](mailto:" + C.email + ")";
  var TERMIN="[Terminanfrage](terminanfrage.html#anfrage)";
  var KONTAKT="[Kontaktformular](kontakt.html)";
  var RECHNER="[Zuzahlungsrechner](zuzahlungsrechner.html)";
  var ZUL=(C.closures||[]).filter(function(z){return now<new Date(z.to+"T23:59:59");});
  var ZU=ZUL.map(function(z){return "**Hinweis:** "+z.text;}).join("\n");
  var ZUSOON=ZUL.filter(function(z){return now>=new Date(new Date(z.from+"T00:00:00").getTime()-30*864e5);}).length>0;
  var call="Rufen Sie uns an unter " + tel + (C.mobile ? " (mobil: [" + C.mobile + "](tel:" + C.mobileTel + "))" : "") + ".";
  var ex6=share(PRICES.kg.c)*6+FEE;
  var H=C.H||{};

  // ---------- Öffnungsstatus ----------
  function berlin(d){
    try{var p=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Berlin",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hour12:false,weekday:"short"}).formatToParts(d),o={};p.forEach(function(x){o[x.type]=x.value;});
      var wd={Sun:0,Mon:1,Tue:2,Wed:3,Thu:4,Fri:5,Sat:6}[o.weekday];return {y:+o.year,mo:+o.month,d:+o.day,wd:wd,min:(+o.hour%24)*60+(+o.minute)};}
    catch(e){return {y:d.getFullYear(),mo:d.getMonth()+1,d:d.getDate(),wd:d.getDay(),min:d.getHours()*60+d.getMinutes()};}
  }
  function iso(y,mo,d){var x=new Date(Date.UTC(y,mo-1,d));return x.toISOString().slice(0,10);}
  function closedOn(s){for(var i=0;i<(C.closures||[]).length;i++){var z=C.closures[i];if(s>=z.from&&s<=z.to)return true;}return false;}
  function statusText(){
    var b=berlin(now),today=iso(b.y,b.mo,b.d),t=closedOn(today)?null:H[b.wd];
    if(t&&b.min>=t[0]&&b.min<t[1])return "Ja, wir haben **jetzt geöffnet**, heute bis "+hm(t[1])+" Uhr. Während der Behandlungen können wir nicht immer sofort ans Telefon gehen; versuchen Sie es dann bitte etwas später noch einmal.";
    for(var i=(t&&b.min<t[0])?0:1;i<=60;i++){
      var x=new Date(Date.UTC(b.y,b.mo-1,b.d+i)),s=x.toISOString().slice(0,10),wd=(b.wd+i)%7;
      if(H[wd]&&!closedOn(s)){
        var when=i===0?"heute":i===1?"morgen":DAYS[wd]+", "+x.getUTCDate()+"."+(x.getUTCMonth()+1)+".";
        return (closedOn(today)?"Die Praxis ist derzeit geschlossen (Schließzeit).":"Im Moment ist die Praxis geschlossen.")+" Wir sind wieder da: **"+when+" ab "+hm(H[wd][0])+" Uhr**.\nAußerhalb der Praxiszeiten erreichen Sie uns über das "+KONTAKT+" oder die "+TERMIN+".";
      }
    }
    return "Unsere Praxiszeiten finden Sie unter [Öffnungszeiten](oeffnungszeiten.html).";
  }
  function todayText(){
    var b=berlin(now),t=closedOn(iso(b.y,b.mo,b.d))?null:H[b.wd];
    return t?"Heute ("+DAYS[b.wd]+") sind wir von "+hm(t[0])+" bis "+hm(t[1])+" Uhr für Sie da.":"Heute ("+DAYS[b.wd]+") ist die Praxis geschlossen.";
  }

  // ---------- Anschlussfragen ----------
  // [Beschriftung, angezeigte Frage, optional interner Befehl]
  var F={
    termin:["Termin vereinbaren","Ich möchte einen Termin.","t:start"],
    absage:["Termin absagen","Ich möchte einen Termin absagen oder verschieben.","t:absage"],
    neu:["Ich bin neu","Ich bin zum ersten Mal bei Ihnen.","t:neu"],
    zeiten:["Öffnungszeiten","Wann sind Sie erreichbar?"],
    offen:["Jetzt geöffnet?","Haben Sie gerade geöffnet?","open"],
    verordnung:["Verordnung","Brauche ich eine Verordnung?"],
    gueltig:["Rezept noch gültig?","Ist mein Rezept noch gültig?","r:start"],
    codes:["Was steht auf meinem Rezept?","Was bedeuten die Angaben auf meiner Verordnung?"],
    kosten:["Kosten","Was kostet eine Behandlung?"],
    zz:["Zuzahlung berechnen","Ich möchte meine Zuzahlung berechnen.","z:start"],
    rechner:["Zuzahlungsrechner","Wo kann ich meine Zuzahlung ausrechnen?"],
    befreiung:["Befreiung","Kann ich mich von der Zuzahlung befreien lassen?"],
    privat:["Privat versichert","Ich bin privat versichert."],
    zahlung:["Bezahlung","Wie kann ich bezahlen?"],
    mitbringen:["Was mitbringen?","Was muss ich mitbringen?"],
    ablauf:["Erster Termin","Wie läuft der erste Termin ab?"],
    dauer:["Wie lange dauert es?","Wie lange dauert eine Behandlung?"],
    anzahl:["Wie viele Behandlungen?","Wie viele Behandlungen bekomme ich?"],
    leistungen:["Leistungen","Welche Leistungen bieten Sie an?"],
    passt:["Welche Behandlung passt?","Welche Behandlung passt zu meinen Beschwerden?","b:start"],
    hausbesuch:["Hausbesuche","Kommen Sie auch nach Hause?"],
    adresse:["Anfahrt","Wo finde ich Sie?"],
    barriere:["Barrierefrei?","Ist die Praxis barrierefrei?"],
    kontakt:["Kontakt","Wie erreiche ich Sie?"],
    folge:["Folgerezept","Was mache ich, wenn die Behandlungen aufgebraucht sind?"],
    preis:["Was kostet das?","Was kostet das?"],
    menu:["↩ Hauptmenü","Hauptmenü","menu"]
  };
  function fu(){var a=[];for(var i=0;i<arguments.length;i++)a.push(F[arguments[i]]);return a;}

  var E=[];
  function add(id,keys,a,follow,weight){E.push({id:id,keys:keys,a:a,f:follow===null?null:(follow||[]),w:weight||1});}

  add("termin",["termin","vereinbar","anmeld","buchen","wunschtermin","online termin","freie plaetze","behandlung haben"],
    "So vereinbaren Sie einen Termin:\n" + call + "\nOder nutzen Sie die " + TERMIN + ": Thema wählen und im Kalender Ihren Wunschtermin aussuchen. Online können Wunschtermine frühestens in einer Woche gewählt werden, für kurzfristigere Termine rufen Sie bitte an. Wir melden uns schnellstmöglich und bestätigen den Termin.\nIch kann Sie auch Schritt für Schritt zur passenden Anfrage führen.",
    [F.termin,F.neu,F.absage]);
  add("wartezeit",["wartezeit","warteliste","wie schnell","wie lange warten","wie lange muss ich warten","kurzfristig","zeitnah","bald einen termin","schnell einen termin","dringend","naechste freie"],
    "Neue Patientinnen und Patienten sind herzlich willkommen. Wie schnell wir einen Termin anbieten können, hängt von der aktuellen Auslastung ab. Am schnellsten erfahren Sie es telefonisch: " + tel + ". Online können Wunschtermine frühestens in einer Woche gewählt werden.\nKurzfristig Zeit? Tragen Sie sich in unsere [Liste für kurzfristige Termine](terminanfrage.html#kurzfristig) ein: Wird ein passender Termin frei, rufen wir Sie an.\nDenken Sie daran: Die Behandlung muss in der Regel innerhalb von 28 Tagen nach Ausstellung der Verordnung beginnen, bei dringlichem Behandlungsbedarf innerhalb von 14 Tagen.",
    fu("termin","gueltig","offen"),1.3);
  add("neu",["neupatient","neu bei","erstbesuch","zum ersten mal","erstes mal","neue patient","neuer patient","noch nie bei"],
    "Herzlich willkommen! Als neue Patientin oder neuer Patient nutzen Sie die [Terminanfrage für Neupatienten](terminanfrage.html?anliegen=neu#anfrage). Es folgen einige kurze Fragen, zum Beispiel zur ärztlichen Verordnung, zur gewünschten Therapie und zur Dringlichkeit. Dann melden wir uns zur gewünschten Kontaktzeit bei Ihnen.",
    fu("mitbringen","ablauf","zz"));
  add("zeiten",["oeffnungszeit","sprechzeit","praxiszeit","erreichbar","wann habt","wann haben","wann sind","wann seid","uhrzeit","oeffnen"," zeiten ","wochenende"],
    (ZU?ZU+"\n\n":"") + "Unsere Praxiszeiten:\n" + C.hours + "\nAußerhalb dieser Zeiten nutzen Sie bitte das " + KONTAKT + " oder die " + TERMIN + ". Alle Zeiten finden Sie auch unter [Öffnungszeiten](oeffnungszeiten.html).",
    fu("offen","termin","adresse"));
  add("urlaub",["urlaub","ferien","feiertag","weihnacht","silvester","neujahr","zwischen den jahren","betriebsferien","schliesszeit","schliessung","jahreswechsel","ostern","brueckentag"],
    (ZU||"Derzeit sind keine Schließzeiten geplant.") + "\nUnsere regulären Praxiszeiten finden Sie unter [Öffnungszeiten](oeffnungszeiten.html).",
    fu("zeiten","termin"),1.3);
  if(C.access)add("barriere",["barrierefrei","rollstuhl","rollator","behindert","stufe","treppe","aufzug","gehbehinder","gehhilfe","krücke","kruecke"],C.access+" Mehr dazu unter [Anfahrt](anfahrt.html).",fu("adresse","hausbesuch"),1.3);
  add("verordnung",["verordnung","rezept","ueberweisung","heilmittel","vom arzt","aerztlich","hausarzt","orthopaed"],
    "Gesetzlich Versicherte benötigen für Physiotherapie in der Regel eine ärztliche Verordnung (Heilmittelverordnung, „Rezept“). Bringen Sie sie bitte zum ersten Termin mit. Die Behandlung muss in der Regel innerhalb von 28 Tagen nach dem Ausstellungsdatum beginnen, bei dringlichem Behandlungsbedarf innerhalb von 14 Tagen. Bei Fragen dazu rufen Sie uns gern vorher an: " + tel + ".",
    fu("gueltig","codes","zz"));
  add("ohnerezept",["ohne rezept","ohne verordnung","kein rezept","keine verordnung","selbst bezahlen","selber zahlen","praevention","vorbeugen"],
    "Ohne Verordnung ist eine Behandlung als Selbstzahlerin oder Selbstzahler möglich. Melden Sie sich dazu telefonisch (" + tel + ") oder über das " + KONTAKT + ", dann besprechen wir Ablauf und Kosten mit Ihnen. Für eine Behandlung auf Kosten der gesetzlichen Krankenkasse brauchen Sie eine ärztliche Verordnung.",
    fu("privat","verordnung","kontakt"),1.4);
  add("folge",["folgerezept","folgeverordnung","neues rezept","weiteres rezept","rezept verlaengern","verlaengern","aufgebraucht","noch mehr behandlungen","weitere behandlungen","rezept ist voll","letzte behandlung"],
    "Wenn Ihre Behandlungen fast aufgebraucht sind und es medizinisch sinnvoll ist, weiterzumachen, besprechen Sie eine Folgeverordnung bitte rechtzeitig mit Ihrer Ärztin oder Ihrem Arzt. Wir geben Ihnen auf Wunsch gern eine kurze Rückmeldung zum Behandlungsverlauf mit. Ob und wie viele weitere Behandlungen verordnet werden, entscheidet die Ärztin oder der Arzt.",
    fu("anzahl","gueltig","termin"),1.4);
  add("codes",["diagnosegruppe","leitsymptom","was bedeutet","was heisst","abkuerzung"," ws "," ex "," ly "," zn "," cd1"," cd2"," cs "," icd","was steht auf","angaben auf"],
    "Die wichtigsten Angaben auf Ihrer Verordnung:\n• **Heilmittel:** z. B. KG (Krankengymnastik), MT (Manuelle Therapie), MLD-30/45/60 (Lymphdrainage mit 30/45/60 Minuten), KG-ZNS bzw. KG-ZNS-Kinder (Bobath), KMT (Klassische Massagetherapie)\n• **Diagnosegruppe:** WS = Wirbelsäule, EX = Extremitäten und Becken, LY = Lymphabflussstörungen, ZN = Erkrankungen des zentralen Nervensystems, CD1/CD2 = Kiefer (zahnärztlich)\n• **Leitsymptomatik:** a, b, c oder x beschreibt die Hauptbeschwerden\n• **Behandlungseinheiten und Frequenz:** z. B. 6× und „1–3x wöchentlich“\n• **Hausbesuch: ja/nein** und **dringlicher Behandlungsbedarf** (Beginn innerhalb von 14 Tagen)\nBei Fragen zu Ihrer Verordnung rufen Sie uns gern an: " + tel + ".",
    fu("gueltig","anzahl","zz"),1.2);
  add("privat",["privat","selbstzahler","selbst zahl","beihilfe"," pkv ","privatpatient"],
    "Bitte nehmen Sie telefonisch (" + tel + ") oder über das " + KONTAKT + " Kontakt mit uns auf und nennen Sie, dass Sie Privatzahlerin oder Privatzahler sind. Wir klären die Einzelheiten und die Abrechnung gemeinsam mit Ihnen. Für einen Termin nutzen Sie die " + TERMIN + ".",
    fu("termin","kontakt"),1.3);
  add("bg",["berufsgenossenschaft"," bg ","arbeitsunfall","wegeunfall","unfallkasse","schulunfall","kita unfall"],
    "Nach einem Arbeits-, Wege- oder Schulunfall stellt die Durchgangsärztin oder der Durchgangsarzt eine Verordnung zulasten der Berufsgenossenschaft bzw. Unfallkasse aus. Dafür fällt keine gesetzliche Zuzahlung an. Bitte rufen Sie uns vorab an (" + tel + "), damit wir die Einzelheiten klären können.",
    fu("termin","kontakt"),1.4);
  add("kosten",["kosten","preis","gebuehr","teuer","abrechn","wie viel","wieviel","kostet","krankenkasse","gesetzlich versichert","kasse zahlt","uebernimmt die kasse","eigenanteil","muss ich bezahlen","muss ich zahlen","was zahle ich"],
    "Für gesetzlich Versicherte übernimmt die Krankenkasse den Großteil. Sie zahlen selbst **10 % des Kassenpreises je Behandlung** und zusätzlich " + FEETXT + ".\nBeispiel: 6 × Krankengymnastik kosten Sie " + eur(ex6) + ".\nKinder und Jugendliche unter 18 Jahren zahlen nichts. Ich kann Ihren Betrag auch direkt hier ausrechnen.",
    fu("zz","befreiung","privat"));
  add("zuzahlung",["zuzahlung","zuzahl","rezeptgebuehr","verordnungsgebuehr","pauschale"],
    "Die gesetzliche Zuzahlung beträgt **10 % des Kassenpreises je Behandlung** plus " + FEETXT + ". Kinder und Jugendliche unter 18 Jahren sind befreit.\nSie können die Zuzahlung bei uns bar, mit EC-Karte oder gegen Rechnung bezahlen, die Rechnung auf Wunsch auch per E-Mail. Sie erhalten eine Quittung.",
    fu("zz","befreiung","zahlung"));
  add("zahlung",["bar bezahl","bar zahlen","gegen rechnung","rechnung per mail","ec karte","karte zahlen","kartenzahlung","mit karte","girocard","karte bezahlen","ueberweisen","wie bezahle","wie zahle","bezahlen","zahlungsart","quittung","beleg"],
    "Die Zuzahlung können Sie bei uns bar, mit EC-Karte (girocard) oder gegen Rechnung bezahlen. Auf Wunsch senden wir Ihnen die Rechnung auch per E-Mail zu. Sagen Sie uns dazu einfach bei der Terminvereinbarung oder im " + KONTAKT + " Bescheid. Für Ihre Zahlung erhalten Sie eine Quittung.",
    fu("kosten","zz"),1.2);
  add("befreiung",["befreiung","befreit","belastungsgrenze","chronisch","zuzahlungsbefrei","befreiungsausweis","hartz","buergergeld","rente"],
    "Von der Zuzahlung befreit sind:\n• Kinder und Jugendliche unter 18 Jahren\n• Versicherte, die ihre persönliche Belastungsgrenze erreicht haben: 2 % der jährlichen Bruttoeinnahmen, bei chronisch Kranken 1 %.\nDie Befreiung beantragen Sie bei Ihrer Krankenkasse. Bringen Sie die Befreiungsbescheinigung bitte zum Termin mit.",
    fu("zz","kosten"),1.2);
  add("rechner",["rechner","berechnen","ausrechnen","selbst rechnen","kalkul"],
    "Ich rechne Ihnen das gern direkt hier aus, oder Sie nutzen unseren " + RECHNER + ".",
    [F.zz,F.rechner],2.5);
  add("mitbringen",["mitbring","mitnehmen","kleidung","anziehen","handtuch","was brauche ich","was muss ich mit","versichertenkarte","karte mitbringen"],
    "Bitte mitbringen:\n• Ihre ärztliche Verordnung (falls vorhanden)\n• Befunde oder Berichte, die für die Behandlung wichtig sind (z. B. OP-Bericht, MRT-Befund)\n• ein großes Handtuch\n• ggf. Ihre Befreiungsbescheinigung\nTragen Sie bequeme Kleidung, in der Sie sich gut bewegen können.",
    fu("ablauf","dauer","zz"));
  add("ablauf",["ablauf","erster termin","erste behandlung","ersttermin","was passiert","wie laeuft","befund"],
    "Der erste Termin: Zuerst sprechen wir über Ihre Beschwerden und Ziele. Danach untersuchen wir Ihre Beweglichkeit und besprechen, wie die Behandlung aussehen soll. Wo es sinnvoll ist, bekommen Sie Übungen für zuhause mit. Planen Sie für den ersten Termin etwas mehr Zeit ein.",
    fu("mitbringen","dauer","termin"));
  add("dauer",["wie lange dauert","dauert eine","minuten","behandlungsdauer","behandlungszeit","wie lang"],
    "So lange dauert eine Behandlung in der Regel:\n• Krankengymnastik (KG): " + DUR.kg + "\n• Manuelle Therapie (MT): " + DUR.mt + "\n• Lymphdrainage: " + DUR.mld + "\n• KG-ZNS (Bobath): " + DUR.zns + "\n• CMD: " + DUR.cmd + "\nFür den ersten Termin planen Sie bitte etwas mehr Zeit ein.",
    fu("anzahl","mitbringen","termin"),1.3);
  add("anzahl",["wie viele behandlung","wieviele behandlung","wie oft","pro woche","in der woche","frequenz","wie viele termine","behandlungen bekomme"],
    "Wie viele Behandlungen möglich sind, legt der Heilmittelkatalog fest:\n• KG und MT: " + AMT.kg + "\n• Lymphdrainage: " + AMT.mld + "\n• KG-ZNS (Bobath): " + AMT.zns + "\n• CMD: " + AMT.cmd + "\nÜblich sind 1 bis 3 Behandlungen pro Woche. Was genau verordnet wird, entscheidet Ihre Ärztin oder Ihr Arzt.",
    fu("folge","dauer","termin"),1.3);
  add("absage",["absag","verschieb","stornier","verhindert","nicht kommen","umbuchen","termin aendern","termin abmelden","sage ich ab","sage ab","absagen","ausfallgebuehr","ausfallhonorar","nicht erscheinen"],
    "Bitte sagen Sie Termine **mindestens 24 Stunden vorher** ab, telefonisch (" + tel + ") oder über die [Terminanfrage zur Absage](terminanfrage.html?anliegen=absage#anfrage). Termine, die nicht rechtzeitig abgesagt werden, stellen wir mit 25 € in Rechnung, da wir den Behandlungsplatz so kurzfristig nicht neu vergeben können.",
    fu("termin","kontakt"),1.2);
  add("verspaetung",["verspaet","zu spaet","spaeter kommen","komme spaeter","stau"],
    "Wenn Sie sich verspäten, rufen Sie uns bitte kurz an: " + tel + ". Dann können wir planen, wie es weitergeht.",
    fu("absage","adresse"),1.3);
  add("krank",["erkaelt","fieber","infekt","grippe","corona","covid","husten","krank geworden","ansteckend","magen darm"],
    "Wenn Sie einen ansteckenden Infekt oder Fieber haben, sagen Sie Ihren Termin bitte ab, damit sich niemand ansteckt. Melden Sie sich so früh wie möglich: " + tel + " oder über die [Terminanfrage zur Absage](terminanfrage.html?anliegen=absage#anfrage).",
    fu("absage","termin"),1.3);
  add("kinder",[" kind","baby","saeugling","jugendlich","tochter","sohn","entwicklung","kleinkind","schulkind"],
    "Ja, wir behandeln Kinder jeden Alters, vom Säugling bis zum Jugendlichen. Die Bobath-Therapie (KG-ZNS-Kinder) unterstützt die Bewegungsentwicklung. Eltern sind willkommen und werden einbezogen. Für Kinder und Jugendliche unter 18 Jahren fällt keine Zuzahlung an. Mehr dazu: [KG ZNS Bobath](bobath.html).",
    fu("termin","verordnung","dauer"));
  add("begleitung",["begleit","angehoerig","eltern dabei","darf jemand mit","mitkommen","dolmetsch","uebersetz"],
    "Eine Begleitperson ist willkommen, zum Beispiel Eltern, Angehörige oder jemand, der übersetzt. Sagen Sie uns gern vorher Bescheid, wenn Sie Unterstützung brauchen.",
    fu("termin","barriere"),1.2);
  add("hausbesuch",["hausbesuch","heimbesuch","zu hause","zuhause","pflegeheim","bettlaegerig","pflegeeinrichtung","kommen sie zu","kommt ihr zu","nach hause","altenheim"],
    "Ja, wir bieten Haus- und Heimbesuche an, zu Hause oder in der Pflegeeinrichtung. " + C.hausbesuchTermin + " Auf der Verordnung muss „Hausbesuch: ja“ angekreuzt sein; ob das möglich ist, entscheidet Ihre Ärztin oder Ihr Arzt. Auch für den Hausbesuch fallen 10 % Zuzahlung an. Mehr dazu: [Haus- und Heimbesuche](hausbesuche.html).",
    fu("zz","verordnung","kontakt"));
  add("adresse",["adresse","anfahrt","wo sind","wo seid","wo finde","wo liegt","parkplatz","parken","standort","wegbeschreibung","anreise","hinkommen","wie komme ich","bus","navi"],
    C.name + "\n" + C.address + "\nKarte und Anfahrt: [So finden Sie uns](anfahrt.html)." + (C.access?" Die Praxis hat einen rollstuhlgerechten Parkplatz und Eingang.":""),
    fu("offen","barriere","termin"));
  add("kontakt",["telefon","anruf","nummer","zurueckrufen","ruft mich","e mail"," mail ","kontakt","erreichen","whatsapp","schreiben","anrufen","rueckruf"],
    "So erreichen Sie uns:\nTelefon: " + tel + (C.mobile ? "\nMobil: [" + C.mobile + "](tel:" + C.mobileTel + ")" : "") + "\nE-Mail: " + mail + "\nOder über das " + KONTAKT + ". Während der Behandlungen können wir nicht immer sofort ans Telefon gehen; über das Formular geht Ihre Nachricht nicht verloren.\nOder Sie [fordern einen Rückruf an](kontakt.html#rueckruf), dann melden wir uns bei Ihnen.",
    fu("offen","termin"));
  add("leistungen",["leistung","angebot","was bieten","was machen sie","behandlungen","therapieformen","spezialisier","schwerpunkt","welche therapie"],
    "Unsere Schwerpunkte:\n• [Krankengymnastik (KG)](kg.html)\n• [Manuelle Therapie (MT)](mt.html)\n• [Manuelle Lymphdrainage (MLD)](mld.html)\n• [KG ZNS Bobath](bobath.html) für Kinder und Erwachsene\n• [CMD – Kiefer](cmd.html)\n• [Haus- und Heimbesuche](hausbesuche.html)\nDazu Klassische Massage, Wärme- und Kältetherapie, Elektrotherapie und Kompressionsbandagierung, wenn sie verordnet sind.",
    fu("passt","zz","termin"));
  add("unterschied",["unterschied","was ist besser","kg oder mt","mt oder kg","massage oder"],
    "Kurz erklärt:\n• **Krankengymnastik (KG):** aktive Übungen für Kraft, Beweglichkeit und Koordination\n• **Manuelle Therapie (MT):** gezielte Techniken mit den Händen an Gelenken und Weichteilen, meist kombiniert mit Übungen\n• **Klassische Massage (KMT):** lockert verspannte Muskulatur\nWelches Heilmittel passt, entscheidet Ihre Ärztin oder Ihr Arzt auf Grundlage der Diagnose.",
    fu("passt","dauer"),1.3);
  add("kg",["krankengymnastik","gymnastik"," kg ","ruecken","nacken","schulter","gelenk","operation","uebungen","beweglichkeit"," kraft ","knie","huefte","bandscheibe"],
    "Krankengymnastik: Mehr Beweglichkeit und Kraft durch individuell abgestimmte Übungen, bei Bedarf mit Übungen für zuhause. Auf der Verordnung steht „KG“. Mehr dazu: [Krankengymnastik](kg.html).",
    fu("preis","dauer","termin"));
  add("mt",["manuelle therapie"," mt ","blockade","verspann","mobilisation","bewegungseinschraenkung"],
    "Manuelle Therapie: Gelenke und Weichteile werden gezielt mobilisiert, zum Beispiel bei Verspannungen und Bewegungseinschränkungen. Auf der Verordnung steht „MT“. Mehr dazu: [Manuelle Therapie](mt.html).",
    fu("preis","dauer","termin"));
  add("mld",["lymphdrainage","lymph"," mld ","schwellung","oedem","entstau","lipoedem","geschwollen"],
    "Manuelle Lymphdrainage: Sanfte Entstauung bei Schwellungen, zum Beispiel nach Operationen oder bei Lymph- und Lipödem. Die Behandlung ist ruhig und angenehm. Auf der Verordnung steht „MLD-30“, „MLD-45“ oder „MLD-60“. Mehr dazu: [Manuelle Lymphdrainage](mld.html).",
    fu("preis","dauer","termin"));
  add("cmd",[" cmd ","kiefer","knirsch","zaehne","kiefergelenk","mundoeffnung","knacken","zahnarzt","aufbissschiene"],
    "CMD (Kiefer): Entlastung bei Kieferschmerzen, Knacken im Kiefergelenk und eingeschränkter Mundöffnung. Die Verordnung kommt oft von der Zahnarztpraxis (Diagnosegruppe CD1 oder CD2). Mehr dazu: [CMD – Kiefer](cmd.html).",
    fu("preis","verordnung","termin"));
  add("bobath",["bobath","kg zns","schlaganfall","parkinson","multiple sklerose","neurolog","laehmung","spastik"],
    "KG ZNS nach dem Bobath-Konzept: Bewegung neu lernen, für Kinder in der Entwicklung und für Erwachsene nach neurologischen Erkrankungen wie Schlaganfall, Multiple Sklerose oder Parkinson. Auf der Verordnung steht „KG-ZNS“ bzw. „KG-ZNS-Kinder“. Mehr dazu: [KG ZNS Bobath](bobath.html).",
    fu("preis","dauer","termin"));
  add("team",["wer behandelt","therapeut","team","personal","qualifikation","fortbildung","monika"],
    "Wer Sie behandelt und welche Qualifikationen wir mitbringen, sehen Sie auf der Seite [Unser Team](team.html).",
    fu("leistungen","termin"));
  add("bewertung",["bewertung","google","rezension","erfahrung","empfehl","sterne"],
    "Was Patientinnen und Patienten über uns sagen, finden Sie auf der [Startseite](index.html#bewertungen)." + (C.place?" Über eine [Bewertung auf Google](https://search.google.com/local/writereview?placeid=" + C.place + ") freuen wir uns sehr.":""),
    fu("termin","leistungen"),1.2);
  add("aktuell",["aktuell","neuigkeit","news","neues"],
    "Neuigkeiten aus der Praxis, zum Beispiel Schließzeiten oder Stellenangebote, finden Sie unter [Aktuelles](aktuelles.html).",
    fu("zeiten","termin"));
  add("karriere",["stelle","stellenangebot","bewerb","karriere","arbeiten bei"," job","ausbildung","praktikum","mitarbeiter"],
    "Wir suchen Verstärkung: Physiotherapeut:in (m/w/d). Alle Informationen finden Sie unter [Karriere](karriere.html). Bewerben geht auch in einer Minute über die [Schnellbewerbung](karriere.html#schnellbewerbung).",fu("kontakt"));
  add("recht",["datenschutz","impressum","dsgvo"," daten ","cookie"],
    "Rechtliche Hinweise finden Sie im [Impressum](impressum.html) und in der [Datenschutzerklärung](datenschutz.html). Dieser Assistent speichert Ihre Eingaben nicht und überträgt sie nirgendwohin.");
  add("gruss",["hallo","guten tag","guten morgen","guten abend","moin","servus"," hi ","hey"],
    "Guten Tag! Wie kann ich Ihnen helfen? Wählen Sie ein Thema oder schreiben Sie Ihre Frage.",null,0.6);
  add("danke",["danke","vielen dank","dankeschoen","super","toll","prima"],
    "Gern geschehen! Kann ich sonst noch etwas für Sie tun?",null,0.6);
  add("tschuess",["tschuess","auf wiedersehen","bis bald","schoenen tag"],
    "Auf Wiedersehen und alles Gute! Bei Fragen erreichen Sie uns unter " + tel + ".",[],0.6);
  add("medizin",["schmerz","diagnose","verletz","taub","kribbel","gebrochen","entzuend","was habe ich","medikament","behandelbar","krank ","beschwerden","tut weh"],
    "Zu Diagnosen oder Behandlungsempfehlungen kann ich keine Auskunft geben, das können nur Ihre Ärztin, Ihr Arzt oder unsere Therapeutinnen und Therapeuten nach einer Untersuchung. Ich kann Ihnen aber zeigen, welche unserer Leistungen typischerweise zu Ihrem Anliegen passt.",
    fu("passt","termin","kontakt"),0.5);

  var EMERG=["notfall","notruf","brustschmerz","atemnot","luftnot","bewusstlos","herzinfarkt","lebensgefahr"," 112 ","schlaganfall jetzt","laehmung ploetzlich"];
  var EMERGA="Bei einem Notfall wählen Sie bitte sofort den Notruf **112**. Den ärztlichen Bereitschaftsdienst erreichen Sie unter **116 117**. Ich kann in Notfällen nicht helfen.";
  var MAIN=[F.termin,F.zz,F.passt,F.offen,F.gueltig,F.kosten,F.adresse,F.kontakt];

  function has(t,keys){for(var i=0;i<keys.length;i++){if(t.indexOf(keys[i])>-1)return true;}return false;}
  function findHM(t){for(var i=0;i<HM.length;i++){if(has(t,HM[i].keys))return HM[i].id;}var w=t.trim().split(" ");for(i=0;i<HM.length;i++){for(var k=0;k<HM[i].keys.length;k++){var kk=HM[i].keys[k];if(kk.length>=8&&kk.indexOf(" ")<0&&fuzzyHit(w,kk))return HM[i].id;}}return null;}
  function line(id){var p=PRICES[id];return "• " + p.n + ": " + eur(p.c) + ", Ihr Anteil " + eur(share(p.c));}
  function priceAnswer(id){
    var a,pre="",link="zuzahlungsrechner.html";
    if(id==="mld"){a="Kassenpreise Manuelle Lymphdrainage je Behandlung:\n" + line("mld30") + "\n" + line("mld45") + "\n" + line("mld60");}
    else if(id==="zns"){a="Kassenpreise KG-ZNS (Bobath) je Behandlung:\n" + line("znsE") + "\n" + line("znsK") + " (unter 18 Jahren keine Zuzahlung)";}
    else if(id==="cmd"){a="Die CMD-Behandlung wird je nach Verordnung als Krankengymnastik oder Manuelle Therapie abgerechnet:\n" + line("kg") + "\n" + line("mt");}
    else if(id==="hb"){a="Beim Hausbesuch kommt zur Behandlung eine Pauschale hinzu:\n" + line("hb") + " je Termin.";}
    else{var p=PRICES[id];a="Der Kassenpreis für " + p.n + " beträgt " + eur(p.c) + " je Behandlung. Ihr Anteil (10 %) liegt bei **" + eur(share(p.c)) + "**.";pre="\nBeispiel: Für ein Rezept über 6 Behandlungen zahlen Sie insgesamt " + eur(share(p.c)*6+FEE) + ".";}
    return a + "\nDazu kommt " + FEETXT + "." + pre + "\nIhren genauen Betrag berechnen Sie im [Zuzahlungsrechner](" + link + ").";
  }
  function durAnswer(id){
    var n={kg:"Krankengymnastik",mt:"Manuelle Therapie",mld:"Manuelle Lymphdrainage",zns:"KG-ZNS (Bobath)",cmd:"die CMD-Behandlung",kmt:"die Klassische Massage"}[id];
    return n&&DUR[id]?"Eine Behandlung " + n + " dauert in der Regel " + DUR[id] + "." + (AMT[id]?"\nVerordnet werden " + AMT[id] + ".":""):null;
  }

  // ---------- Geführte Abläufe ----------
  var ZZ_HM=[["KG (Krankengymnastik)","kg"],["MT (Manuelle Therapie)","mt"],["MLD-30","mld30"],["MLD-45","mld45"],["MLD-60","mld60"],["KG-ZNS (Erwachsene)","znsE"],["KG-ZNS-Kinder","znsK"],["KMT (Massage)","kmt"]];
  var BESCHW=[
    ["Rücken, Nacken, Schulter","kg","Bei Rücken-, Nacken- und Schulterbeschwerden helfen gezielte Übungen und manuelle Techniken. Passend: [Krankengymnastik](kg.html) und [Manuelle Therapie](mt.html). Auf der Verordnung meist KG oder MT, Diagnosegruppe WS oder EX."],
    ["Verspannungen, steife Gelenke","mt","Bei Verspannungen und eingeschränkter Beweglichkeit mobilisieren wir Gelenke und Muskulatur gezielt. Passend: [Manuelle Therapie](mt.html), ergänzt durch [Krankengymnastik](kg.html)."],
    ["Nach Operation oder Verletzung","kg","Nach einer Operation oder Verletzung bauen wir Beweglichkeit, Kraft und Sicherheit Schritt für Schritt wieder auf. Passend: [Krankengymnastik](kg.html), bei Schwellungen zusätzlich [Lymphdrainage](mld.html)."],
    ["Schwellungen, Lymphödem","mld","Bei Schwellungen sorgt die sanfte Lymphdrainage für Entstauung, bei Bedarf mit Kompressionsbandagierung. Passend: [Manuelle Lymphdrainage](mld.html), auf der Verordnung MLD-30, MLD-45 oder MLD-60 (Diagnosegruppe LY)."],
    ["Kiefer, Zähneknirschen","cmd","Bei Kieferschmerzen, Knacken oder Zähneknirschen behandeln wir die Kiefergelenke und die Kaumuskulatur. Passend: [CMD – Kiefer](cmd.html), die Verordnung kommt oft von der Zahnarztpraxis."],
    ["Schlaganfall, MS, Parkinson","zns","Bei neurologischen Erkrankungen üben wir alltagsnah nach dem Bobath-Konzept. Passend: [KG ZNS Bobath](bobath.html), auf der Verordnung KG-ZNS (Diagnosegruppe ZN)."],
    ["Entwicklung bei Kindern","zns","Bei Entwicklungsverzögerungen und Bewegungsstörungen unterstützt die Bobath-Therapie Ihr Kind spielerisch. Passend: [KG ZNS Bobath](bobath.html), auf der Verordnung KG-ZNS-Kinder. Unter 18 Jahren keine Zuzahlung."],
    ["Ich kann nicht in die Praxis","hb","Wenn Sie die Praxis nicht aufsuchen können, kommen wir zu Ihnen nach Hause oder in die Pflegeeinrichtung. Passend: [Haus- und Heimbesuche](hausbesuche.html); auf der Verordnung muss „Hausbesuch: ja“ angekreuzt sein."]
  ];
  var state={flow:null};
  var ctx=null;
  var TOPIC2HM={kg:"kg",mt:"mt",mld:"mld",cmd:"cmd",bobath:"zns",hausbesuch:"hb"};
  function r(a,f){return {id:"flow",a:a,f:(f||[]).concat([F.menu])};}
  function parseDate(t){
    var b=berlin(now),m;
    if(/\bheute\b/.test(t))return new Date(Date.UTC(b.y,b.mo-1,b.d));
    if(/\bgestern\b/.test(t))return new Date(Date.UTC(b.y,b.mo-1,b.d-1));
    if(/\bvorgestern\b/.test(t))return new Date(Date.UTC(b.y,b.mo-1,b.d-2));
    var NUM={ein:1,eine:1,einer:1,einem:1,zwei:2,drei:3,vier:4,fuenf:5,sechs:6,sieben:7,acht:8,neun:9,zehn:10,elf:11,zwoelf:12};
    if((m=t.match(/vor\s+(\d{1,3}|[a-z]+)\s+(tag|tagen|woche|wochen|monat|monaten)\b/))){var nn=/\d/.test(m[1])?+m[1]:NUM[m[1]];if(nn){var mul=m[2].indexOf("woche")===0?7:m[2].indexOf("monat")===0?30:1;return new Date(Date.UTC(b.y,b.mo-1,b.d-nn*mul));}}
    if(/letzte woche/.test(t))return new Date(Date.UTC(b.y,b.mo-1,b.d-7));
    if((m=t.match(/(\d{1,2})\s*[.\/ ]\s*(\d{1,2})(?:\s*[.\/ ]\s*(\d{4}|\d{2}))?/))){var y=m[3]?+m[3]:b.y;if(y<100)y+=2000;var d=new Date(Date.UTC(y,+m[2]-1,+m[1]));if(!m[3]&&d>new Date(Date.UTC(b.y,b.mo-1,b.d)))d=new Date(Date.UTC(y-1,+m[2]-1,+m[1]));return d;}
    return null;
  }
  function fmt(d){return DAYS[d.getUTCDay()]+", "+d.getUTCDate()+"."+(d.getUTCMonth()+1)+"."+d.getUTCFullYear();}

  function flow(cmd,raw){
    var p=cmd.split(":");
    // Termin
    if(cmd==="t:start"){state.flow=null;return r("Gern helfe ich Ihnen weiter. Worum geht es?",[["Ich bin neu bei Ihnen","Ich bin neu bei Ihnen.","t:neu"],["Ich war schon in Behandlung","Ich war schon bei Ihnen in Behandlung.","t:alt"],["Termin absagen/verschieben","Ich möchte einen Termin absagen oder verschieben.","t:absage"]]);}
    if(cmd==="t:neu")return r("Herzlich willkommen! Haben Sie schon eine ärztliche Verordnung (Rezept)?",[["Ja, habe ich","Ja, ich habe eine Verordnung.","t:neu:ja"],["Noch nicht","Ich habe noch keine Verordnung.","t:neu:nein"],["Ich bin privat versichert","Ich bin privat versichert.","t:neu:privat"]]);
    if(cmd==="t:neu:ja")return r("Prima. Wo soll die Behandlung stattfinden?",[["In der Praxis","In der Praxis.","t:ziel:neu"],["Bei mir zu Hause","Bei mir zu Hause oder im Pflegeheim.","t:ziel:hausbesuch"]]);
    if(cmd==="t:neu:nein")return r("Für eine Behandlung auf Kosten der gesetzlichen Krankenkasse brauchen Sie eine ärztliche Verordnung. Sprechen Sie dazu mit Ihrer Haus- oder Fachärztin bzw. Ihrem Haus- oder Facharzt. Ohne Verordnung ist eine Behandlung als Selbstzahlerin oder Selbstzahler möglich.\nSie können uns auch schon vorab kontaktieren: " + tel + ".",[F.verordnung,["Als Selbstzahler","Ich möchte ohne Rezept als Selbstzahler kommen."],F.passt]);
    if(cmd==="t:neu:privat")return r("Für Privatversicherte und Selbstzahler klären wir Termin und Abrechnung am besten direkt mit Ihnen: telefonisch unter " + tel + " oder über die [Terminanfrage für Neupatienten](terminanfrage.html?anliegen=neu#anfrage).",[F.mitbringen,F.ablauf]);
    if(cmd==="t:alt")return r("Schön, dass Sie wieder kommen. Wo soll die Behandlung stattfinden?",[["In der Praxis","In der Praxis.","t:ziel:praxis"],["Bei mir zu Hause","Bei mir zu Hause oder im Pflegeheim.","t:ziel:hausbesuch"]]);
    if(cmd==="t:absage")return r("Geht es um einen Termin in der Praxis oder einen Hausbesuch?",[["Praxis","Einen Termin in der Praxis.","t:ziel:absage"],["Hausbesuch","Einen Hausbesuch.","t:ziel:absage-hausbesuch"]]);
    if(p[0]==="t"&&p[1]==="ziel"){
      var k=p[2],url="terminanfrage.html?anliegen="+k+"#anfrage";
      if(k.indexOf("absage")===0)return r("Bitte sagen Sie Termine **mindestens 24 Stunden vorher** ab, sonst stellen wir 25 € in Rechnung.\n→ [Absage jetzt online senden](" + url + ") oder anrufen: " + tel + ".\nIm Formular wählen Sie den betroffenen Termin im Kalender; einen neuen Wunschtermin nennen Sie uns gern in der Nachricht.",[F.termin,F.offen]);
      var extra=k==="hausbesuch"?"\nWichtig: Auf der Verordnung muss „Hausbesuch: ja“ angekreuzt sein. Termine für Hausbesuche sprechen wir am liebsten telefonisch ab: " + tel + ".":"";
      var t2=k==="neu"?"Im Formular fragen wir kurz nach Verordnung, gewünschter Therapie und Dringlichkeit.":"Wählen Sie im Kalender Ihren Wunschtermin; online frühestens in einer Woche, kurzfristiger bitte telefonisch.";
      return r("Hier geht es direkt zur passenden Anfrage:\n→ [Terminanfrage öffnen](" + url + ")\n" + t2 + (extra||"\nOder rufen Sie an: " + tel + "."),[F.mitbringen,F.gueltig,F.offen]);
    }
    // Zuzahlung
    if(cmd==="z:start"){state.flow={z:{}};return r("Dann rechnen wir zusammen. Welches Heilmittel steht auf Ihrer Verordnung?",ZZ_HM.map(function(x){return [x[0],x[0],"z:hm:"+x[1]];}));}
    if(p[0]==="z"&&p[1]==="hm"){
      state.flow={z:{hm:p[2]},await:"zn"};
      var max=/^zns/.test(p[2])?10:6,opts=max===10?[10,8,6]:[6,5,4,3];
      return r("Wie viele Behandlungen stehen auf der Verordnung? Sie können die Zahl auch eintippen.",opts.map(function(n){return [n+"×",n+" Behandlungen","z:n:"+n];}));
    }
    if(p[0]==="z"&&p[1]==="n"){
      if(!state.flow||!state.flow.z)return flow("z:start");
      state.flow.z.n=+p[2];state.flow.await=null;
      return r("Findet die Behandlung als Hausbesuch statt?",[["Nein, in der Praxis","In der Praxis.","z:hb:0"],["Ja, Hausbesuch","Ja, als Hausbesuch.","z:hb:1"]]);
    }
    if(p[0]==="z"&&p[1]==="hb"){
      if(!state.flow||!state.flow.z)return flow("z:start");
      state.flow.z.hb=p[2]==="1";
      if(state.flow.z.hm==="znsK")return flow("z:frei:1");
      return r("Sind Sie unter 18 Jahre alt oder haben Sie eine Befreiung von der Zuzahlung?",[["Nein","Nein.","z:frei:0"],["Ja","Ja, ich bin unter 18 oder befreit.","z:frei:1"]]);
    }
    if(p[0]==="z"&&p[1]==="frei"){
      var z=state.flow&&state.flow.z;if(!z||!z.hm||!z.n)return flow("z:start");
      var pr=PRICES[z.hm],n=z.n,kasse=pr.c*n+(z.hb?PRICES.hb.c*n:0);state.flow=null;ctx=null;
      var link="zuzahlungsrechner.html";
      if(p[2]==="1")return r("Gute Nachricht: **Sie zahlen keine Zuzahlung.** " + (z.hm==="znsK"?"Für Kinder und Jugendliche unter 18 Jahren fällt keine Zuzahlung an.":"Bitte bringen Sie bei einer Befreiung die Bescheinigung Ihrer Krankenkasse mit.") + "\nDie Kosten von " + eur(kasse) + " übernimmt Ihre Krankenkasse.",[F.termin,F.mitbringen]);
      var a1=share(pr.c)*n,a2=z.hb?share(PRICES.hb.c)*n:0,sum=a1+a2+FEE;
      return r("Ihre voraussichtliche Zuzahlung:\n• " + n + " × " + pr.n + ": je " + eur(share(pr.c)) + " = " + eur(a1) + (z.hb?"\n• " + n + " × Hausbesuch: je " + eur(share(PRICES.hb.c)) + " = " + eur(a2):"") + "\n• Pauschale je Rezept: " + eur(FEE) + "\n**Summe: " + eur(sum) + "**\nDen Rest (" + eur(kasse-a1-a2) + ") übernimmt Ihre Krankenkasse. Unverbindliche Berechnung; maßgeblich ist die Abrechnung in der Praxis. Details: [Zuzahlungsrechner](" + link + ").",[F.zahlung,F.befreiung,F.termin,["Neu berechnen","Noch einmal berechnen.","z:start"]]);
    }
    // Beschwerden
    if(cmd==="b:start"){state.flow=null;return r("Wobei brauchen Sie Unterstützung? Wählen Sie, was am besten passt:",BESCHW.map(function(x,i){return [x[0],x[0],"b:"+i];}));}
    if(p[0]==="b"){var x=BESCHW[+p[1]];if(!x)return flow("b:start");ctx=x[1];return r(x[2]+"\nWelches Heilmittel verordnet wird, entscheidet Ihre Ärztin oder Ihr Arzt.",[F.preis,F.termin,["Anderes Anliegen","Ein anderes Anliegen.","b:start"]]);}
    // Rezept-Frist
    if(cmd==="r:start"){state.flow={await:"rdate"};return r("Ich prüfe die Frist für den Behandlungsbeginn. Wann wurde Ihre Verordnung ausgestellt? Schreiben Sie das Datum, zum Beispiel **24.11.** oder **heute**.",[["Heute","heute","r:d:heute"],["Gestern","gestern","r:d:gestern"]]);}
    if(p[0]==="r"&&p[1]==="d"){
      var d=parseDate(" "+String(p.length>2?p.slice(2).join(":"):(raw||"")).toLowerCase()+" ");
      if(!d){state.flow={await:"rdate"};return r("Das Datum habe ich nicht erkannt. Bitte schreiben Sie es so: **24.11.** oder **24.11.2026**.");}
      state.flow=null;
      var b=berlin(now),today=new Date(Date.UTC(b.y,b.mo-1,b.d)),d28=new Date(d.getTime()+28*864e5),d14=new Date(d.getTime()+14*864e5);
      var left=Math.round((d28-today)/864e5);
      var a="Ausgestellt am " + fmt(d) + ":\n• Normaler Fall: Behandlungsbeginn spätestens am **" + fmt(d28) + "**\n• Mit „dringlichem Behandlungsbedarf“: spätestens am **" + fmt(d14) + "**";
      a+= left<0?"\nDie Frist ist bereits abgelaufen. Bitte sprechen Sie mit Ihrer Ärztin oder Ihrem Arzt über eine neue Verordnung oder rufen Sie uns an: " + tel + ".":left<=7?"\nDas ist bald. Bitte melden Sie sich möglichst schnell telefonisch: " + tel + ".":"\nVereinbaren Sie Ihren ersten Termin am besten jetzt, damit es rechtzeitig klappt.";
      return r(a,[F.termin,F.codes]);
    }
    if(cmd==="open"){state.flow=null;return r(statusText()+"\n\n"+todayText(),[F.zeiten,F.kontakt,F.termin]);}
    if(cmd==="menu"){state.flow=null;return {id:"menu",a:"Wobei kann ich Ihnen helfen?",f:MAIN};}
    return null;
  }

  function score(t,words,e){
    var s=0;
    for(var k=0;k<e.keys.length;k++){
      var key=e.keys[k],kt=key.trim();
      if(t.indexOf(key)>-1)s+=kt.length;
      else if(kt.length>=6&&kt.indexOf(" ")<0&&key===kt&&fuzzyHit(words,kt))s+=kt.length*0.8;
    }
    return s*e.w;
  }
  function withMenu(f,id){f=(f||[]).slice();if(id==="tschuess")return f;if(f[f.length-1]!==F.menu)f.push(F.menu);return f;}

  function answer(text,cmd){
    if(cmd){var fr=flow(cmd,text);if(fr)return fr;}
    var t=norm(text);
    if(t.trim()==="")return {id:"leer",a:"Bitte schreiben Sie Ihre Frage oder wählen Sie ein Thema.",f:MAIN};
    if(has(t,EMERG)){state.flow=null;return {id:"notfall",a:EMERGA,f:[F.menu]};}
    // Laufender Ablauf erwartet eine Eingabe
    if(state.flow&&state.flow.await==="zn"){var m=t.match(/\b(\d{1,2})\b/);if(m&&+m[1]>0&&+m[1]<=30)return flow("z:n:"+m[1]);}
    if(state.flow&&state.flow.await==="rdate"){var dd=parseDate(" "+String(text).toLowerCase()+" ")||parseDate(t);if(dd||/\d/.test(t))return flow("r:d",String(text));}
    state.flow=null;
    var words=t.trim().split(" ");

    if(has(t,[" jetzt offen"," jetzt geoeffnet","gerade geoeffnet","gerade offen","heute geoeffnet","heute offen","haben sie offen","seid ihr da","sind sie da"," jetzt da"," heute da","gerade da","heute erreichbar","jetzt erreichbar","noch offen","schon offen","heute auf"]))return flow("open");
    if(has(t,["noch gueltig","rezept gueltig","verordnung gueltig","gueltigkeit","wie lange gilt","frist","abgelaufen","28 tage","14 tage","verfaellt"]))return flow("r:start");
    if(has(t,["ausrechnen","berechnen","rechne"])&&has(t,["zuzahl","kosten","preis","was zahle","betrag","mir"]))return flow("z:start");

    if(has(t,[" hauptmenue"," menue ","von vorne","neu starten"]))return flow("menu");
    if(has(t,["warten","wartezeit","warteliste"])&&!has(t,["wartezimmer","wartebereich"])){for(var w0=0;w0<E.length;w0++){if(E[w0].id==="wartezeit")return {id:"wartezeit",a:E[w0].a,f:withMenu(E[w0].f)};}}
    if(has(t,["befreit","befreiung","belastungsgrenze"])){for(var w1=0;w1<E.length;w1++){if(E[w1].id==="befreiung")return {id:"befreiung",a:E[w1].a,f:withMenu(E[w1].f)};}}
    var SYM=[["ruecken","nacken","schulter","bandscheibe","hexenschuss","ischias"],["verspann","steif","blockade","beweglich"],["operation"," op ","nach der op","unfall","bruch","verletz","meniskus","kreuzband","prothese","endoprothese"],["geschwollen","schwellung","oedem","lymph","lipoedem","wasser in den beinen"],["kiefer","knirsch","zaehne"],["schlaganfall","parkinson","multiple sklerose"," ms ","laehmung"],["mein kind","entwicklung","baby","saeugling","kleinkind"],["kann nicht laufen","nicht in die praxis","bettlaegerig","komme nicht aus dem haus"]];
    if(has(t,["was soll ich","was hilft","was kann ich tun","was empfehlen","welche behandlung","welche therapie","was passt","hilft mir","ich habe","ich hab","habe probleme","tut weh","schmerzen"])){for(var si=0;si<SYM.length;si++){if(has(t,SYM[si]))return flow("b:"+si);}}
    if(has(t,["welche behandlung passt","was passt zu","was hilft bei","was empfehlen","was soll ich machen","welche therapie passt","welche behandlung brauche"]))return flow("b:start");
    var DN=[" sonntag"," montag"," dienstag"," mittwoch"," donnerstag"," freitag"," samstag"];
    for(var di=0;di<7;di++){if(t.indexOf(DN[di])>-1&&!has(t,["termin am","termin fuer","absag","verschieb"])){var hh=H[di];return {id:"tag",a:(hh?"Am "+DAYS[di]+" sind wir von "+hm(hh[0])+" bis "+hm(hh[1])+" Uhr für Sie da.":"Am "+DAYS[di]+" ist die Praxis geschlossen.")+(ZU?"\n"+ZU:"")+"\n\nAlle Praxiszeiten:\n"+C.hours,f:withMenu([F.offen,F.termin,F.adresse])};}}

    if(has(t,["privat","selbstzahler","beihilfe"," pkv "])&&!has(t,["ohne rezept","ohne verordnung"])){for(var q=0;q<E.length;q++){if(E[q].id==="privat")return {id:"privat",a:E[q].a,f:withMenu(E[q].f)};}}

    var hmId=findHM(t);
    if(!hmId&&ctx&&has(t,[" das "," es "," dafuer "," davon "," die "]))hmId=ctx;
    if(has(t,COSTWORDS)&&hmId){ctx=hmId;return {id:"preis",a:priceAnswer(hmId)+(hmId!=="hb"&&has(t,["hausbesuch","heimbesuch","zu hause","zuhause"])?"\nBeim Hausbesuch kommt je Termin hinzu: Hausbesuch " + eur(PRICES.hb.c) + ", Ihr Anteil " + eur(share(PRICES.hb.c)) + ".":""),f:withMenu([F.zz,F.befreiung,F.termin])};}
    if(has(t,["wie lange dauert","dauert","minuten","wie lang"])&&hmId&&durAnswer(hmId)){ctx=hmId;return {id:"dauer1",a:durAnswer(hmId),f:withMenu([F.preis,F.termin])};}

    var best=null,bs=0,ranked=[];
    for(var j=0;j<E.length;j++){var s=score(t,words,E[j]);if(s>0)ranked.push([s,E[j]]);if(s>bs){bs=s;best=E[j];}}
    if(!best){
      return {id:"fallback",a:"Dazu habe ich leider keine passende Antwort. Gern beantworten wir Ihre Frage persönlich: " + tel + " oder über das " + KONTAKT + ".\nVielleicht hilft Ihnen eines dieser Themen:",f:MAIN};
    }
    if(TOPIC2HM[best.id])ctx=TOPIC2HM[best.id];
    var f=best.f;
    if(f===null){f=MAIN;}
    ranked.sort(function(a,b){return b[0]-a[0];});
    if(ranked.length>1&&ranked[1][0]>=bs*0.8&&ranked[1][1].id!==best.id){var alt=ranked[1][1];var lbl=F[alt.id];if(lbl&&f.indexOf(lbl)<0)f=[lbl].concat(f);}
    return {id:best.id,a:best.a,f:f===MAIN?MAIN:withMenu(f,best.id)};
  }
  return {answer:answer,
    intro:"Guten Tag! Ich bin der digitale Praxis-Assistent. Ich helfe bei Terminen, berechne Ihre Zuzahlung, prüfe Ihre Rezeptfrist und beantworte Fragen zu Behandlung, Zeiten und Anfahrt. Wählen Sie ein Thema oder schreiben Sie einfach Ihre Frage." + (ZU&&ZUSOON?"\n\n"+ZU:""),
    chips:MAIN};
}

if(typeof module!=="undefined"&&module.exports){module.exports={build:build,norm:norm};return;}
if(typeof document==="undefined")return;
var C=window.CHATBOT_CFG;if(!C)return;
var B=build(C);

function el(tag,cls,txt){var n=document.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n;}
function render(parent,text){
  var lines=String(text).split("\n");
  for(var i=0;i<lines.length;i++){
    if(i>0)parent.appendChild(document.createElement("br"));
    var line=lines[i],re=/\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)]+)\)/g,last=0,m;
    while((m=re.exec(line))){
      if(m.index>last)parent.appendChild(document.createTextNode(line.slice(last,m.index)));
      if(m[1]){var b=document.createElement("strong");b.textContent=m[1];parent.appendChild(b);}
      else{var url=m[3];if(/^(https?:|tel:|mailto:|[a-z0-9_-]+\.html)/i.test(url)){var a=document.createElement("a");a.href=url;a.textContent=m[2];parent.appendChild(a);}else{parent.appendChild(document.createTextNode(m[2]));}}
      last=re.lastIndex;
    }
    if(last<line.length)parent.appendChild(document.createTextNode(line.slice(last)));
  }
}

var st=document.createElement("style");
st.textContent=".cb-log .cb-follow{padding:0;margin:-2px 0 4px;max-width:92%}.cb-log .cb-follow .cb-chip{font-size:13.5px;padding:6px 12px}.cb-typing{display:inline-flex;gap:4px;align-items:center}.cb-typing i{width:6px;height:6px;border-radius:50%;background:currentColor;opacity:.4;animation:cbdot 1s infinite}.cb-typing i:nth-child(2){animation-delay:.15s}.cb-typing i:nth-child(3){animation-delay:.3s}.cb-hb{display:flex;gap:4px;align-items:center}.cb-re{font-size:18px}#cb-panel.cb-panel{padding:0!important}@media(max-width:520px){#cb-panel .cb-chip{font-size:14px!important;padding:6px 11px!important;min-height:0!important}#cb-panel>.cb-chips{max-height:30vh;overflow:auto;padding-top:4px}#cb-panel .cb-head{padding:12px 16px}}.cb-log .cb-follow .cb-chip-menu{border-style:dashed}.cb-log .cb-follow .cb-chip-menu:not(:hover){background:transparent}.cb-m.cb-bot a{font-weight:600}@keyframes cbdot{0%,80%,100%{opacity:.25}40%{opacity:.9}}@media (prefers-reduced-motion:reduce){.cb-typing i{animation:none}}";
document.head.appendChild(st);

var fab=el("button","cb-fab");fab.type="button";fab.setAttribute("aria-expanded","false");fab.setAttribute("aria-controls","cb-panel");
var ficon=el("span","cb-fab-i","?");ficon.setAttribute("aria-hidden","true");
fab.appendChild(ficon);fab.appendChild(el("span","cb-fab-t","Fragen?"));
var panel=el("section","cb-panel");panel.id="cb-panel";panel.setAttribute("role","dialog");panel.setAttribute("aria-label","Fragen und Antworten");panel.hidden=true;
var head=el("div","cb-head");head.appendChild(el("strong",null,"Praxis-Assistent"));
var hbtns=el("div","cb-hb");var restart=el("button","cb-x cb-re","↺");restart.type="button";restart.setAttribute("aria-label","Gespräch neu beginnen");restart.title="Neu beginnen";hbtns.appendChild(restart);
var close=el("button","cb-x","×");close.type="button";close.setAttribute("aria-label","Schließen");hbtns.appendChild(close);head.appendChild(hbtns);
var log=el("div","cb-log");log.setAttribute("role","log");log.setAttribute("aria-live","polite");
var chips=el("div","cb-chips");
var form=el("form","cb-form");var input=el("input","cb-in");input.type="text";input.placeholder="Frage eintippen, z. B. „Was kostet MT?“";input.setAttribute("aria-label","Ihre Frage");input.maxLength=200;input.autocomplete="off";
var send=el("button","cb-send","Senden");send.type="submit";form.appendChild(input);form.appendChild(send);
var foot=el("p","cb-foot","Automatischer Assistent, keine medizinische Beratung. Ihre Eingaben werden nicht gespeichert oder übertragen.");
panel.appendChild(head);panel.appendChild(log);panel.appendChild(chips);panel.appendChild(form);panel.appendChild(foot);
document.body.appendChild(fab);document.body.appendChild(panel);

function addMsg(who,text){var m=el("div","cb-m cb-"+who);if(who==="bot")render(m,text);else m.textContent=text;log.appendChild(m);log.scrollTop=log.scrollHeight;return m;}
function addFollow(list){
  [].forEach.call(log.querySelectorAll(".cb-follow"),function(n){n.remove();});
  if(!list||!list.length)return;
  var box=el("div","cb-chips cb-follow");
  list.forEach(function(c){if(!c)return;var b=el("button","cb-chip"+(c[2]==="menu"?" cb-chip-menu":""),c[0]);b.type="button";b.addEventListener("click",function(){ask(c[1],c[2]);});box.appendChild(b);});
  log.appendChild(box);log.scrollTop=log.scrollHeight;
}
var busy=false;
function ask(q,cmd){
  if(busy)return;busy=true;
  if(chips.parentNode)chips.remove();
  addMsg("me",q);
  var r=B.answer(q,cmd);
  var typing=addMsg("bot","");typing.setAttribute("aria-label","Antwort wird geschrieben");
  var dots=el("span","cb-typing");dots.appendChild(el("i"));dots.appendChild(el("i"));dots.appendChild(el("i"));typing.appendChild(dots);
  setTimeout(function(){typing.remove();addMsg("bot",r.a);addFollow(r.f);busy=false;if(window.matchMedia&&!matchMedia("(pointer:coarse)").matches)input.focus();},Math.min(900,350+r.a.length*1.5));
}
function fillChips(){B.chips.forEach(function(c){var b=el("button","cb-chip",c[0]);b.type="button";b.addEventListener("click",function(){ask(c[1],c[2]);});chips.appendChild(b);});}
var started=false;
function reset(){if(busy)return;log.innerHTML="";chips.innerHTML="";B=build(C);panel.insertBefore(chips,form);addMsg("bot",B.intro);fillChips();input.focus();}
restart.addEventListener("click",reset);
function open(){panel.hidden=false;fab.setAttribute("aria-expanded","true");if(!started){started=true;addMsg("bot",B.intro);fillChips();}setTimeout(function(){input.focus();},50);}
function shut(){panel.hidden=true;fab.setAttribute("aria-expanded","false");fab.focus();}
fab.addEventListener("click",function(){panel.hidden?open():shut();});
close.addEventListener("click",shut);
document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!panel.hidden)shut();});
form.addEventListener("submit",function(e){e.preventDefault();var v=input.value.trim();if(!v||busy)return;input.value="";ask(v);});
function adj(){var n=document.querySelector(".notice");var off=(n&&n.offsetParent!==null)?(n.offsetHeight+16):0;fab.style.bottom=(18+off)+"px";panel.style.bottom=(78+off)+"px";}
adj();try{new MutationObserver(adj).observe(document.body,{childList:true,subtree:false});}catch(_){}
window.addEventListener("resize",adj);
})();