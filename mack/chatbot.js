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

function build(C,now){
  now=now||new Date();
  var y27=now>=new Date(2027,0,1);
  var FEE=y27?1500:1000;
  var FEETXT=y27?"15 € pro Rezept":"10 € pro Rezept (ab 01.01.2027: 15 €)";
  function eur(c){return (c/100).toFixed(2).replace(".",",")+" €";}
  function share(c){return Math.round(c/10);}
  var tel="[" + C.phone + "](tel:" + C.phoneTel + ")";
  var mail="[" + C.email + "](mailto:" + C.email + ")";
  var TERMIN="[Terminanfrage](terminanfrage.html#anfrage)";
  var KONTAKT="[Kontaktformular](kontakt.html)";
  var ZUL=(C.closures||[]).filter(function(z){return now<new Date(z.to+"T23:59:59");});
  var ZU=ZUL.map(function(z){return "**Hinweis:** "+z.text;}).join("\n");
  var ZUSOON=ZUL.filter(function(z){return now>=new Date(new Date(z.from+"T00:00:00").getTime()-30*864e5);}).length>0;
  var RECHNER="[Zuzahlungsrechner](zuzahlungsrechner.html)";
  var call="Rufen Sie uns an unter " + tel + (C.mobile ? " (mobil: [" + C.mobile + "](tel:" + C.mobileTel + "))" : "") + ".";
  var ex6=share(PRICES.kg.c)*6+FEE;

  // Anschlussfragen
  var F={
    termin:["Termin vereinbaren","Wie vereinbare ich einen Termin?"],
    absage:["Termin absagen","Wie sage ich einen Termin ab?"],
    neu:["Ich bin neu","Ich bin zum ersten Mal bei Ihnen."],
    zeiten:["Öffnungszeiten","Wann sind Sie erreichbar?"],
    verordnung:["Verordnung","Brauche ich eine Verordnung?"],
    kosten:["Kosten","Was kostet eine Behandlung?"],
    rechner:["Zuzahlungsrechner","Wo kann ich meine Zuzahlung ausrechnen?"],
    befreiung:["Befreiung","Kann ich mich von der Zuzahlung befreien lassen?"],
    privat:["Privat versichert","Ich bin privat versichert."],
    zahlung:["Bezahlung","Wie kann ich bezahlen?"],
    mitbringen:["Was mitbringen?","Was muss ich mitbringen?"],
    ablauf:["Erster Termin","Wie läuft der erste Termin ab?"],
    leistungen:["Leistungen","Welche Leistungen bieten Sie an?"],
    hausbesuch:["Hausbesuche","Kommen Sie auch nach Hause?"],
    adresse:["Anfahrt","Wo finde ich Sie?"],
    kontakt:["Kontakt","Wie erreiche ich Sie?"],
    preis:["Was kostet das?","Was kostet das?"]
  };
  function fu(){var a=[];for(var i=0;i<arguments.length;i++)a.push(F[arguments[i]]);return a;}

  var E=[];
  function add(id,keys,a,follow,weight){E.push({id:id,keys:keys,a:a,f:follow||[],w:weight||1});}

  add("termin",["termin","vereinbar","anmeld","buchen","wunschtermin","online termin","wartezeit","warteliste","freie plaetze"],
    "So vereinbaren Sie einen Termin:\n" + call + "\nOder nutzen Sie die " + TERMIN + ": Thema „Terminvereinbarung“ wählen (Praxis oder Hausbesuch) und im Kalender Ihren Wunschtermin aussuchen. Online können Wunschtermine frühestens in einer Woche gewählt werden, für kurzfristigere Termine rufen Sie bitte an. Wir melden uns schnellstmöglich und bestätigen den Termin.",
    fu("neu","verordnung","absage"));
  add("neu",["neupatient","neu bei","erstbesuch","zum ersten mal","erstes mal","neue patient","neuer patient"],
    "Als neue Patientin oder neuer Patient nutzen Sie die " + TERMIN + " und wählen das Thema „Neupatient – Terminanfrage“. Es folgen einige kurze Fragen, zum Beispiel zur ärztlichen Verordnung, zur gewünschten Therapie und zur Dringlichkeit. Dann melden wir uns zur gewünschten Kontaktzeit bei Ihnen.",
    fu("mitbringen","ablauf","kosten"));
  add("zeiten",["oeffnungszeit","sprechzeit","praxiszeit","erreichbar","geoeffnet","geschlossen","wann habt","wann haben","wann sind","wann seid"," offen ","uhrzeit","oeffnen"," zeiten "],
    (ZU?ZU+"\n\n":"") + "Unsere Praxiszeiten:\n" + C.hours + "\nAußerhalb dieser Zeiten nutzen Sie bitte das " + KONTAKT + ". Alle Zeiten finden Sie auch unter [Öffnungszeiten](oeffnungszeiten.html).",
    fu("termin","adresse","kontakt"));
  add("urlaub",["urlaub","ferien","feiertag","weihnacht","silvester","neujahr","zwischen den jahren","betriebsferien","schliesszeit","schliessung","jahreswechsel"],
    (ZU||"Derzeit sind keine Schließzeiten geplant.") + "\nUnsere regulären Praxiszeiten finden Sie unter [Öffnungszeiten](oeffnungszeiten.html).",
    fu("zeiten","termin"),1.3);
  if(C.access)add("barriere",["barrierefrei","rollstuhl","rollator","behindert","stufe","treppe","aufzug","gehbehinder"],C.access+" Mehr dazu unter [Anfahrt](anfahrt.html).",fu("adresse","hausbesuch"),1.3);
  add("verordnung",["verordnung","rezept","ueberweisung","heilmittel","vom arzt","aerztlich","hausarzt"],
    "Gesetzlich Versicherte benötigen für Physiotherapie in der Regel eine ärztliche Verordnung (Heilmittelverordnung). Bringen Sie sie bitte zum ersten Termin mit. Die Behandlung muss in der Regel innerhalb von 28 Tagen nach dem Ausstellungsdatum beginnen, bei dringlichem Behandlungsbedarf innerhalb von 14 Tagen. Bei Fragen dazu rufen Sie uns gern vorher an: " + tel + ".",
    fu("kosten","mitbringen","termin"));
  add("privat",["privat","selbstzahler","selbst zahl","beihilfe"," pkv "],
    "Bitte nehmen Sie telefonisch (" + tel + ") oder über das " + KONTAKT + " Kontakt mit uns auf und nennen Sie, dass Sie Privatzahler sind. Wir klären die Einzelheiten und die Abrechnung gemeinsam mit Ihnen. Für einen Termin nutzen Sie die " + TERMIN + ".",
    fu("termin","kontakt"),1.3);
  add("kosten",["kosten","preis","gebuehr","teuer","abrechn","wie viel","wieviel","kostet","krankenkasse","gesetzlich versichert","kasse zahlt","uebernimmt die kasse","eigenanteil","muss ich bezahlen","muss ich zahlen","was zahle ich"],
    "Für gesetzlich Versicherte übernimmt die Krankenkasse den Großteil. Sie zahlen selbst **10 % des Kassenpreises je Behandlung** und zusätzlich " + FEETXT + ".\nBeispiel: 6 × Krankengymnastik kosten Sie " + eur(ex6) + ".\nIhren genauen Betrag berechnen Sie mit unserem " + RECHNER + ". Kinder und Jugendliche unter 18 Jahren zahlen nichts.",
    fu("rechner","befreiung","privat"));
  add("zuzahlung",["zuzahlung","zuzahl","rezeptgebuehr","verordnungsgebuehr","pauschale"],
    "Die gesetzliche Zuzahlung beträgt **10 % des Kassenpreises je Behandlung** plus " + FEETXT + ". Kinder und Jugendliche unter 18 Jahren sind befreit.\nSie können die Zuzahlung bei uns bar bezahlen oder gegen Rechnung, auf Wunsch auch per E-Mail.\nIhren Betrag ausrechnen: " + RECHNER + ".",
    fu("rechner","befreiung","zahlung"));
  add("zahlung",["bar bezahl","bar zahlen","gegen rechnung","rechnung per mail","ec karte","karte zahlen","ueberweisen","wie bezahle","wie zahle","bezahlen","zahlungsart"],
    "Die Zuzahlung können Sie bei uns bar bezahlen oder gegen Rechnung. Auf Wunsch senden wir Ihnen die Rechnung auch per E-Mail zu. Sagen Sie uns dazu einfach bei der Terminvereinbarung oder im " + KONTAKT + " Bescheid.",
    fu("kosten","rechner"),1.2);
  add("befreiung",["befreiung","befreit","belastungsgrenze","chronisch","zuzahlungsbefrei","befreiungsausweis"],
    "Von der Zuzahlung befreit sind:\n• Kinder und Jugendliche unter 18 Jahren\n• Versicherte, die ihre persönliche Belastungsgrenze erreicht haben: 2 % der jährlichen Bruttoeinnahmen, bei chronisch Kranken 1 %.\nDie Befreiung beantragen Sie bei Ihrer Krankenkasse. Bringen Sie die Befreiungsbescheinigung bitte zum Termin mit.",
    fu("rechner","kosten"),1.2);
  add("rechner",["rechner","berechnen","ausrechnen","selbst rechnen","kalkul"],
    "Mit unserem " + RECHNER + " sehen Sie in wenigen Sekunden, was Sie für Ihr Rezept selbst zahlen: Heilmittel und Anzahl wählen, fertig.",
    fu("befreiung","zahlung"),2.5);
  add("mitbringen",["mitbring","mitnehmen","kleidung","anziehen","handtuch","was brauche ich","was muss ich mit"],
    "Bringen Sie, falls vorhanden, Ihre ärztliche Verordnung sowie Befunde oder Berichte mit, die für die Behandlung wichtig sind. Tragen Sie bequeme Kleidung, in der Sie sich gut bewegen können.",
    fu("ablauf","kosten"));
  add("ablauf",["ablauf","erster termin","erste behandlung","was passiert","wie laeuft","dauer","wie lange"],
    "Der erste Termin: Zuerst sprechen wir über Ihre Beschwerden und Ziele. Danach untersuchen wir Ihre Beweglichkeit und besprechen, wie die Behandlung aussehen soll. Wo es sinnvoll ist, bekommen Sie Übungen für zuhause mit.",
    fu("mitbringen","termin"));
  add("absage",["absag","verschieb","stornier","verhindert","nicht kommen","umbuchen","termin aendern","termin abmelden","sage ich ab","sage ab","absagen"],
    "Bitte sagen Sie Termine so früh wie möglich ab, telefonisch (" + tel + ") oder über die " + TERMIN + " mit dem Thema „Terminverschiebung/Terminabsage“. Wählen Sie im Kalender den betroffenen Termin und nennen Sie uns in der Nachricht gern einen neuen Wunschtermin.\nBitte sagen Sie Termine mindestens 24 Stunden vorher ab. Termine, die nicht rechtzeitig abgesagt werden, stellen wir mit 25 € in Rechnung, da wir den Behandlungsplatz so kurzfristig nicht neu vergeben können.",
    fu("zeiten","kontakt"),1.2);
  add("kinder",[" kind","baby","saeugling","jugendlich","tochter","sohn","entwicklung"],
    "Ja, wir behandeln Kinder und Erwachsene. Die Bobath-Therapie (KG ZNS) unterstützt die Bewegungsentwicklung bei Kindern und die Bewegungsfähigkeit bei Erwachsenen mit neurologischen Erkrankungen. Für Kinder und Jugendliche unter 18 Jahren fällt keine Zuzahlung an. Mehr dazu: [KG ZNS Bobath](bobath.html).",
    fu("termin","verordnung"));
  add("hausbesuch",["hausbesuch","heimbesuch","zu hause","zuhause","pflegeheim","bettlaegerig","pflegeeinrichtung","kommen sie zu","kommt ihr zu","nach hause"],
    "Ja, wir bieten Haus- und Heimbesuche an, zu Hause oder in der Pflegeeinrichtung. " + C.hausbesuchTermin + " Auf der Verordnung muss „Hausbesuch“ angekreuzt sein; ob das möglich ist, entscheidet Ihre Ärztin oder Ihr Arzt. Mehr dazu: [Haus- und Heimbesuche](hausbesuche.html).",
    fu("preis","verordnung","kontakt"));
  add("adresse",["adresse","anfahrt","wo sind","wo seid","wo finde","wo liegt","parkplatz","parken","standort","wegbeschreibung","anreise","hinkommen","wie komme ich"],
    C.name + "\n" + C.address + "\nAnfahrt und Karte: [So finden Sie uns](anfahrt.html).",
    fu("zeiten","termin"));
  add("kontakt",["telefon","anruf","nummer","e mail"," mail ","kontakt","erreichen","whatsapp","schreiben","anrufen"],
    "So erreichen Sie uns:\nTelefon: " + tel + (C.mobile ? "\nMobil: [" + C.mobile + "](tel:" + C.mobileTel + ")" : "") + "\nE-Mail: " + mail + "\nOder über das " + KONTAKT + ".",
    fu("zeiten","termin"));
  add("leistungen",["leistung","angebot","was bieten","was machen sie","behandlungen","therapieformen","spezialisier","schwerpunkt"],
    "Unsere sechs Schwerpunkte:\n• [Krankengymnastik (KG)](kg.html)\n• [KG ZNS Bobath](bobath.html) für Kinder und Erwachsene\n• [Manuelle Therapie](mt.html)\n• [Manuelle Lymphdrainage](mld.html)\n• [CMD – Kiefer](cmd.html)\n• [Haus- und Heimbesuche](hausbesuche.html)",
    fu("kosten","termin"));
  add("kg",["krankengymnastik","gymnastik"," kg ","ruecken","nacken","schulter","gelenk","operation","uebungen","beweglichkeit"," kraft "],
    "Krankengymnastik: Mehr Beweglichkeit und Kraft durch individuell abgestimmte Übungen, bei Bedarf mit Übungen für zuhause. Mehr dazu: [Krankengymnastik](kg.html).",
    fu("preis","termin"));
  add("mt",["manuelle therapie"," mt ","blockade","verspann","mobilisation","bewegungseinschraenkung"],
    "Manuelle Therapie: Gelenke und Weichteile werden gezielt mobilisiert, zum Beispiel bei Verspannungen und Bewegungseinschränkungen. Mehr dazu: [Manuelle Therapie](mt.html).",
    fu("preis","termin"));
  add("mld",["lymphdrainage","lymph"," mld ","schwellung","oedem","entstau"],
    "Manuelle Lymphdrainage: Sanfte Entstauung bei Schwellungen. Die Behandlung ist ruhig und angenehm. Mehr dazu: [Manuelle Lymphdrainage](mld.html).",
    fu("preis","termin"));
  add("cmd",[" cmd ","kiefer","knirsch","zaehne","kiefergelenk","mundoeffnung","knacken"],
    "CMD (Kiefer): Entlastung bei Kieferschmerzen, Knacken im Kiefergelenk und eingeschränkter Mundöffnung. Mehr dazu: [CMD – Kiefer](cmd.html).",
    fu("preis","verordnung"));
  add("bobath",["bobath","kg zns","schlaganfall","parkinson","multiple sklerose","neurolog"],
    "KG ZNS nach dem Bobath-Konzept: Bewegung neu lernen, für Kinder in der Entwicklung und für Erwachsene nach neurologischen Erkrankungen wie Schlaganfall, Multiple Sklerose oder Parkinson. Auf der Verordnung heißt sie „KG ZNS“. Mehr dazu: [KG ZNS Bobath](bobath.html).",
    fu("preis","termin"));
  add("karriere",["stelle","stellenangebot","bewerb","karriere","arbeiten bei"," job","ausbildung","praktikum","mitarbeiter"],
    "Wir suchen Verstärkung: Physiotherapeut:in (m/w/d). Alle Informationen und Kontakt für Bewerbungen finden Sie unter [Karriere](karriere.html).");
  add("recht",["datenschutz","impressum","dsgvo"," daten "],
    "Rechtliche Hinweise finden Sie im [Impressum](impressum.html) und in der [Datenschutzerklärung](datenschutz.html).");
  add("gruss",["hallo","guten tag","guten morgen","guten abend","moin","servus"," hi ","hey"],
    "Guten Tag! Wie kann ich Ihnen helfen? Wählen Sie ein Thema oder stellen Sie Ihre Frage.",fu("termin","zeiten","kosten"),0.6);
  add("danke",["danke","vielen dank","dankeschoen"],
    "Gern geschehen! Kann ich sonst noch etwas für Sie tun?",[],0.6);
  add("tschuess",["tschuess","auf wiedersehen","bis bald","schoenen tag"],
    "Auf Wiedersehen und alles Gute! Bei Fragen erreichen Sie uns unter " + tel + ".",[],0.6);
  add("medizin",["schmerz","diagnose","verletz","taub","kribbel","gebrochen","entzuend","was habe ich","medikament","hilft","helfen","behandelbar","krank ","beschwerden"],
    "Zu Beschwerden, Diagnosen oder Behandlungsempfehlungen kann ich keine Auskunft geben, das kann nur Ihr Arzt oder Ihr Physiotherapeut nach einer Untersuchung. Rufen Sie uns gern an: " + tel + ". Oder vereinbaren Sie über die " + TERMIN + " einen Termin.",
    fu("termin","leistungen"),0.5);

  var EMERG=["notfall","notruf","brustschmerz","atemnot","luftnot","bewusstlos","herzinfarkt","lebensgefahr"," 112 "];
  var EMERGA="Bei einem Notfall wählen Sie bitte sofort den Notruf **112**. Ich kann in Notfällen nicht helfen.";
  var FALL="Dazu habe ich leider keine passende Antwort. Bitte rufen Sie uns an: " + tel + ". Oder schreiben Sie uns über das " + KONTAKT + ". Wir melden uns schnellstmöglich.\nVielleicht hilft Ihnen eines dieser Themen:";
  var MAIN=fu("termin","zeiten","kosten","leistungen","adresse");

  function has(t,keys){for(var i=0;i<keys.length;i++){if(t.indexOf(keys[i])>-1)return true;}return false;}
  function findHM(t){
    for(var i=0;i<HM.length;i++){if(has(t,HM[i].keys))return HM[i].id;}
    return null;
  }
  function line(id){var p=PRICES[id];return "• " + p.n + ": " + eur(p.c) + ", Ihr Anteil " + eur(share(p.c));}
  function priceAnswer(id){
    var a,pre="",link="zuzahlungsrechner.html";
    if(id==="mld"){
      a="Kassenpreise Manuelle Lymphdrainage je Behandlung:\n" + line("mld30") + "\n" + line("mld45") + "\n" + line("mld60");
      link+="#heilmittel=mld45";
    }else if(id==="zns"){
      a="Kassenpreise KG-ZNS (Bobath) je Behandlung:\n" + line("znsE") + "\n" + line("znsK") + " (unter 18 Jahren keine Zuzahlung)";
      link+="#heilmittel=znsE";
    }else if(id==="cmd"){
      a="Die CMD-Behandlung wird je nach Verordnung als Krankengymnastik oder Manuelle Therapie abgerechnet:\n" + line("kg") + "\n" + line("mt");
      link+="#heilmittel=mt";
    }else if(id==="hb"){
      a="Beim Hausbesuch kommt zur Behandlung eine Pauschale hinzu:\n" + line("hb") + " je Termin, ggf. zzgl. Wegegeld.";
    }else{
      var p=PRICES[id];
      a="Der Kassenpreis für " + p.n + " beträgt " + eur(p.c) + " je Behandlung. Ihr Anteil (10 %) liegt bei **" + eur(share(p.c)) + "**.";
      pre="\nBeispiel: Für ein Rezept über 6 Behandlungen zahlen Sie insgesamt " + eur(share(p.c)*6+FEE) + ".";
      link+="#heilmittel=" + id;
    }
    return a + "\nDazu kommt " + FEETXT + "." + pre + "\nIhren genauen Betrag berechnen Sie im [Zuzahlungsrechner](" + link + ").";
  }

  var ctx=null; // zuletzt besprochenes Heilmittel, für „Was kostet das?“
  var TOPIC2HM={kg:"kg",mt:"mt",mld:"mld",cmd:"cmd",bobath:"zns",hausbesuch:"hb"};

  function score(t,words,e){
    var s=0;
    for(var k=0;k<e.keys.length;k++){
      var key=e.keys[k],kt=key.trim();
      if(t.indexOf(key)>-1)s+=kt.length;
      else if(kt.length>=6&&kt.indexOf(" ")<0&&key===kt&&fuzzyHit(words,kt))s+=kt.length*0.8;
    }
    return s*e.w;
  }

  function answer(text){
    var t=norm(text);
    if(t.trim()==="")return {id:"leer",a:"Bitte schreiben Sie Ihre Frage oder wählen Sie ein Thema.",f:MAIN};
    if(has(t,EMERG))return {id:"notfall",a:EMERGA,f:[]};
    var words=t.trim().split(" ");

    // Privatpatienten: eigene Abrechnung, keine GKV-Preise
    if(has(t,["privat","selbstzahler","beihilfe"," pkv "])){for(var q=0;q<E.length;q++){if(E[q].id==="privat")return {id:"privat",a:E[q].a,f:E[q].f};}}

    // Preisfrage zu einem bestimmten Heilmittel
    if(has(t,COSTWORDS)){
      var hm=findHM(t);
      if(!hm&&ctx&&has(t,[" das "," es "," dafuer "," davon "]))hm=ctx;
      if(hm){ctx=hm;return {id:"preis",a:priceAnswer(hm),f:fu("befreiung","zahlung","termin")};}
    }

    var best=null,bs=0;
    for(var j=0;j<E.length;j++){
      var s=score(t,words,E[j]);
      if(s>bs){bs=s;best=E[j];}
    }
    if(!best)return {id:"fallback",a:FALL,f:MAIN};
    if(TOPIC2HM[best.id])ctx=TOPIC2HM[best.id];
    return {id:best.id,a:best.a,f:best.f};
  }
  return {answer:answer,intro:"Guten Tag! Ich beantworte gern Ihre Fragen zu Terminen, Öffnungszeiten, Kosten und Zuzahlung, Leistungen und Anfahrt. Wählen Sie ein Thema oder schreiben Sie Ihre Frage." + (ZU&&ZUSOON?"\n\n"+ZU:""),
    chips:[["Termin vereinbaren","Wie vereinbare ich einen Termin?"],["Öffnungszeiten","Wann sind Sie erreichbar?"],["Verordnung","Brauche ich eine Verordnung?"],["Kosten und Zuzahlung","Was kostet eine Behandlung?"],["Zuzahlungsrechner","Wo kann ich meine Zuzahlung ausrechnen?"],["Hausbesuche","Kommen Sie auch nach Hause?"],["Leistungen","Welche Leistungen bieten Sie an?"],["Anfahrt","Wo finde ich Sie?"]]};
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
st.textContent=".cb-log .cb-follow{padding:0;margin:-2px 0 4px;max-width:92%}.cb-log .cb-follow .cb-chip{font-size:13.5px;padding:6px 12px}.cb-typing{display:inline-flex;gap:4px;align-items:center}.cb-typing i{width:6px;height:6px;border-radius:50%;background:currentColor;opacity:.4;animation:cbdot 1s infinite}.cb-typing i:nth-child(2){animation-delay:.15s}.cb-typing i:nth-child(3){animation-delay:.3s}@keyframes cbdot{0%,80%,100%{opacity:.25}40%{opacity:.9}}@media (prefers-reduced-motion:reduce){.cb-typing i{animation:none}}";
document.head.appendChild(st);

var fab=el("button","cb-fab");fab.type="button";fab.setAttribute("aria-expanded","false");fab.setAttribute("aria-controls","cb-panel");
var ficon=el("span","cb-fab-i","?");ficon.setAttribute("aria-hidden","true");
fab.appendChild(ficon);fab.appendChild(el("span","cb-fab-t","Fragen?"));
var panel=el("section","cb-panel");panel.id="cb-panel";panel.setAttribute("role","dialog");panel.setAttribute("aria-label","Fragen und Antworten");panel.hidden=true;
var head=el("div","cb-head");head.appendChild(el("strong",null,"Fragen und Antworten"));
var close=el("button","cb-x","×");close.type="button";close.setAttribute("aria-label","Schließen");head.appendChild(close);
var log=el("div","cb-log");log.setAttribute("role","log");log.setAttribute("aria-live","polite");
var chips=el("div","cb-chips");
var form=el("form","cb-form");var input=el("input","cb-in");input.type="text";input.placeholder="Ihre Frage …";input.setAttribute("aria-label","Ihre Frage");input.maxLength=200;input.autocomplete="off";
var send=el("button","cb-send","Senden");send.type="submit";form.appendChild(input);form.appendChild(send);
var foot=el("p","cb-foot","Automatischer Assistent, keine medizinische Beratung. Ihre Eingaben werden nicht gespeichert oder übertragen.");
panel.appendChild(head);panel.appendChild(log);panel.appendChild(chips);panel.appendChild(form);panel.appendChild(foot);
document.body.appendChild(fab);document.body.appendChild(panel);

function addMsg(who,text){var m=el("div","cb-m cb-"+who);if(who==="bot")render(m,text);else m.textContent=text;log.appendChild(m);log.scrollTop=log.scrollHeight;return m;}
function addFollow(list){
  [].forEach.call(log.querySelectorAll(".cb-follow"),function(n){n.remove();});
  if(!list||!list.length)return;
  var box=el("div","cb-chips cb-follow");
  list.forEach(function(c){if(!c)return;var b=el("button","cb-chip",c[0]);b.type="button";b.addEventListener("click",function(){ask(c[1]);});box.appendChild(b);});
  log.appendChild(box);log.scrollTop=log.scrollHeight;
}
var busy=false;
function ask(q){
  if(busy)return;busy=true;
  if(chips.parentNode)chips.remove();
  addMsg("me",q);
  var r=B.answer(q);
  var typing=addMsg("bot","");typing.setAttribute("aria-label","Antwort wird geschrieben");
  var dots=el("span","cb-typing");dots.appendChild(el("i"));dots.appendChild(el("i"));dots.appendChild(el("i"));typing.appendChild(dots);
  setTimeout(function(){typing.remove();addMsg("bot",r.a);addFollow(r.f);busy=false;},450);
}
function fillChips(){B.chips.forEach(function(c){var b=el("button","cb-chip",c[0]);b.type="button";b.addEventListener("click",function(){ask(c[1]);});chips.appendChild(b);});}
var started=false;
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