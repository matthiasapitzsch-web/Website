/* Hinweisleiste: Text eintragen, um sie auf allen Seiten anzuzeigen, die hinweis.js einbinden. Leer lassen = keine Leiste.
   von / bis (Format JJJJ-MM-TT) sind optional: außerhalb des Zeitraums wird die Leiste ausgeblendet. */
window.HINWEIS = { text: "Diese Website setzt nur technisch notwendige Cookies. Statistik und Werbung sind ausgeschaltet.", linkText: "Mehr im Datenschutz", link: "datenschutz.html", von: "", bis: "" };
(function(){
var h=window.HINWEIS;
if(!h||!h.text)return;
function today(){try{var p=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Berlin",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());return p;}catch(e){return new Date().toISOString().slice(0,10);}}
var t=today();
if(h.von&&t<h.von)return;
if(h.bis&&t>h.bis)return;
var key="hinweis:"+h.text;
try{if(window.sessionStorage.getItem(key)==="1")return;}catch(e){}
function build(){
var bar=document.createElement("div");bar.className="notice";bar.setAttribute("role","status");
var in1=document.createElement("div");in1.className="wrap notice-in";
var sp=document.createElement("span");sp.textContent=h.text;in1.appendChild(sp);
if(h.link&&h.linkText){var a=document.createElement("a");a.href=h.link;a.textContent=h.linkText;in1.appendChild(a);}
var b=document.createElement("button");b.type="button";b.className="notice-x";b.setAttribute("aria-label","Hinweis schließen");b.textContent="×";
b.addEventListener("click",function(){bar.parentNode.removeChild(bar);try{window.sessionStorage.setItem(key,"1");}catch(e){}});
in1.appendChild(b);bar.appendChild(in1);
document.body.insertBefore(bar,document.body.firstChild);
}
if(document.body)build();else document.addEventListener("DOMContentLoaded",build);
})();
