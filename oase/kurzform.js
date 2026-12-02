/* Kurzformulare: Rückruf-Wunsch und Schnellbewerbung.
   Jedes sendet an ein eigenes Wix-Formular ("Rückruf-Wunsch" bzw. "Bewerbung"), damit der Formularname
   im Betreff der Benachrichtigung an die Praxis steht. Die Nachricht beginnt zusätzlich mit [Rückruf] bzw. [Schnellbewerbung]. */
(function(){
"use strict";
// Jede Praxis hat bei Wix eine eigene Client-ID; sie gehört zum jeweiligen Formular.
var CLIENTS={
  "07473774-3c78-4b2c-8d7d-aa1201ab2622":"f9da01b0-389a-4f6b-9d95-600e881eedcf", // Mack Kontaktformular
  "0624af06-8a7c-4e52-9f84-ea4ba6fcbf7f":"f9da01b0-389a-4f6b-9d95-600e881eedcf", // Mack Rückruf-Wunsch
  "42ec07b5-a7af-4938-a8f4-0e624302d0aa":"f9da01b0-389a-4f6b-9d95-600e881eedcf", // Mack Bewerbung
  "289d3fc0-8af3-415e-b2ad-3e1a77f29d97":"21831ddd-18c7-458d-b0f5-2a9a8606bc50", // Oase Kontaktformular
  "18704bfe-1e1a-4667-90f2-79832849612c":"21831ddd-18c7-458d-b0f5-2a9a8606bc50", // Oase Rückruf-Wunsch
  "78287ec1-45b3-46f5-a09a-a5c7ad4b0e2d":"21831ddd-18c7-458d-b0f5-2a9a8606bc50", // Oase Bewerbung
  "d6aa603e-06d7-4245-835e-069c2267e560":"f9da01b0-389a-4f6b-9d95-600e881eedcf", // Mack Terminanfrage (Liste kurzfristige Termine)
  "e3d8cc5c-14d5-4507-a529-0be7987e26d2":"21831ddd-18c7-458d-b0f5-2a9a8606bc50"  // Oase Terminanfrage (Liste kurzfristige Termine)
};
var tokens={};
function getToken(formId){
  var cid=CLIENTS[formId];
  if(!cid)return Promise.reject(new Error("client"));
  if(tokens[cid])return Promise.resolve(tokens[cid]);
  return fetch("https://www.wixapis.com/oauth2/token",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({clientId:cid,grantType:"anonymous"})})
    .then(function(r){return r.json();})
    .then(function(d){if(!d.access_token)throw new Error("token");tokens[cid]=d.access_token;return d.access_token;});
}
// Wix verlangt das internationale Format, z. B. +495511234567
function e164(p){var s=String(p).trim(),d=s.replace(/[^\d]/g,"");if(/^\+/.test(s))return "+"+d;if(/^00/.test(d))return "+"+d.slice(2);if(/^0/.test(d))return "+49"+d.slice(1);return "+49"+d;}
function submit(formId,data){
  return getToken(formId).then(function(tk){
    return fetch("https://www.wixapis.com/form-submission-service/v4/submissions",{method:"POST",headers:{"Content-Type":"application/json","Authorization":tk},body:JSON.stringify({submission:{formId:formId,submissions:data}})});
  });
}
function mailOk(a){return /^[^\s@,;:<>()\[\]\\]+@[a-z0-9äöüß-]+(\.[a-z0-9äöüß-]+)*\.[a-zäöü]{2,}$/i.test(a)&&a.indexOf("..")===-1;}
function phoneOk(p){var d=p.replace(/[^\d]/g,"");return d.length>=6&&d.length<=16&&/^[+\d\s()\/-]+$/.test(p);}

[].forEach.call(document.querySelectorAll("form.kf"),function(form){
  var kind=form.getAttribute("data-kind");
  var formId=form.getAttribute("data-form");
  var tel=form.getAttribute("data-tel")||"";
  var msg=form.querySelector(".kf-msg");
  var btn=form.querySelector("button[type=submit]");
  function show(t,cls){msg.textContent=t;msg.className="kf-msg "+(cls||"");}
  function v(n){var el=form.elements[n];return el&&el.value?String(el.value).trim():"";}
  function checked(n){return [].filter.call(form.querySelectorAll("input[name='"+n+"']"),function(i){return i.checked;}).map(function(i){return i.value;});}
  function mark(el,bad){if(!el)return;if(bad)el.setAttribute("aria-invalid","true");else el.removeAttribute("aria-invalid");}
  form.addEventListener("input",function(e){if(e.target&&e.target.removeAttribute)e.target.removeAttribute("aria-invalid");});

  form.addEventListener("submit",function(e){
    e.preventDefault();
    if(form.elements["website"]&&form.elements["website"].value)return;
    var first=v("first"),last=v("last"),phone=v("phone"),mail=v("email");
    var miss=[];
    mark(form.elements["first"],!first);if(!first)miss.push(form.elements["first"]);
    mark(form.elements["last"],!last);if(!last)miss.push(form.elements["last"]);
    mark(form.elements["phone"],!phoneOk(phone));if(!phoneOk(phone))miss.push(form.elements["phone"]);
    var optMail=kind==="rueckruf"||kind==="warteliste";   // hier ist die E-Mail freiwillig
    var mailBad=optMail?(mail!==""&&!mailOk(mail)):!mailOk(mail);
    mark(form.elements["email"],mailBad);if(mailBad)miss.push(form.elements["email"]);
    var lines=[],noUmfang=false,noTage=false;
    if(kind==="warteliste"){
      var tage=checked("tage");
      if(!tage.length){noTage=true;miss.push(form.querySelector("input[name='tage']"));}
      var heute=new Date(),bis=new Date(heute.getTime()+28*864e5);
      function dm(d){return d.getDate()+"."+(d.getMonth()+1)+"."+d.getFullYear();}
      lines.push("[Kurzfristige Termine] Bitte anrufen, wenn kurzfristig ein Termin frei wird: "+phone);
      lines.push("Mögliche Tage: "+(tage.join(", ")||"–"));
      lines.push("Tageszeit: "+(checked("zeit")[0]||"egal wann"));
      lines.push("Vorlauf: "+(checked("vorlauf")[0]||"–"));
      if(v("behandlung"))lines.push("Behandlung: "+v("behandlung"));
      if(checked("status")[0])lines.push("Schon in Behandlung: "+checked("status")[0]);
      if(v("note"))lines.push("Hinweis: "+v("note"));
      lines.push("Eingetragen am "+dm(heute)+", gültig bis "+dm(bis));
    }else if(kind==="rueckruf"){
      var zeit=checked("zeit")[0]||"egal";
      lines.push("[Rückruf] Bitte zurückrufen: "+phone);
      lines.push("Zeitfenster: "+zeit);
      if(v("anliegen"))lines.push("Anliegen: "+v("anliegen"));
      if(v("note"))lines.push("Nachricht: "+v("note"));
    }else{
      var umfang=checked("umfang");
      var erf=checked("erfahrung")[0]||"";
      if(!umfang.length){noUmfang=true;miss.push(form.querySelector("input[name='umfang']"));}
      lines.push("[Schnellbewerbung] Physiotherapeut:in (m/w/d)");
      lines.push("Telefon: "+phone);
      lines.push("Umfang: "+(umfang.join(", ")||"–"));
      if(erf)lines.push("Berufserfahrung: "+erf);
      if(v("start"))lines.push("Start: "+v("start"));
      if(v("skills"))lines.push("Schwerpunkte/Fortbildungen: "+v("skills"));
      if(v("note"))lines.push("Nachricht: "+v("note"));
    }
    var consent=form.elements["consent"]&&form.elements["consent"].checked;
    if(miss.length||!consent){
      if(noUmfang&&miss.length===1&&consent)show("Bitte wähle aus, welcher Umfang für dich in Frage kommt.","err");
      else if(noTage&&miss.length===1&&consent)show("Bitte wählen Sie mindestens einen Tag aus.","err");
      else if(optMail&&mailBad&&miss.length===1&&consent)show("Bitte prüfen Sie Ihre E-Mail-Adresse oder lassen Sie das Feld leer.","err");
      else if(kind==="warteliste")show("Bitte geben Sie Ihren Namen und eine Telefonnummer an, wählen Sie mindestens einen Tag und stimmen Sie der Verwendung Ihrer Angaben zu.","err");
      else show(kind==="rueckruf"?"Bitte geben Sie Ihren Namen und eine erreichbare Telefonnummer an und stimmen Sie der Verwendung Ihrer Angaben zu.":"Bitte gib deinen Namen, eine Telefonnummer und deine E-Mail-Adresse an, wähle den Umfang und stimme der Verwendung deiner Angaben zu.","err");
      if(miss[0]&&miss[0].focus)miss[0].focus();
      return;
    }
    var data={first_name_a1c2:first,last_name_b3d4:last,email_c5e6:mail,phone_d7f8:e164(phone),message_e9a0:lines.join("\n"),privacy_consent_f1b2:true};
    if(!mail)delete data.email_c5e6;
    if(kind==="warteliste"){
      data={topic_9d13:"Liste für kurzfristige Termine",first_name_4485:first,last_name_8546:last,phone_bb3e:e164(phone),message_2975:lines.join("\n"),privacy_consent_482a:true};
      if(mail)data.email_1b0f=mail;
    }
    btn.disabled=true;show("Wird gesendet …","");
    submit(formId,data).then(function(r){
      if(r.ok)return r;
      delete data.phone_d7f8;delete data.phone_bb3e;   // Telefonformat abgelehnt: Nummer steht ohnehin in der Nachricht
      return submit(formId,data);
    }).then(function(r){
      if(!r.ok)throw new Error("submit");
      form.reset();
      show(kind==="warteliste"?"Sie stehen jetzt auf unserer Liste für kurzfristige Termine. Wird ein passender Termin frei, rufen wir Sie an. Ihr Eintrag gilt vier Wochen.":kind==="rueckruf"?"Vielen Dank! Wir rufen Sie zu unseren Praxiszeiten so bald wie möglich zurück.":"Danke für deine Bewerbung! Wir melden uns in den nächsten Tagen telefonisch bei dir.","ok");
    }).catch(function(){
      show((kind!=="bewerbung"?"Das Senden hat leider nicht geklappt. Bitte rufen Sie uns an: ":"Das Senden hat leider nicht geklappt. Ruf uns gern an: ")+tel+".","err");
    }).then(function(){btn.disabled=false;});
  });
});
})();
