/* Mobiles Menü: Schaltfläche, aufklappbare Navigation, Termin-Button im Menü */
(function(){
var h=document.getElementById("siteheader");if(!h)return;
var bar=h.querySelector(".bar"),nav=h.querySelector("nav");if(!bar||!nav)return;
if(!nav.id)nav.id="hauptmenue";
var b=document.createElement("button");
b.type="button";b.className="nav-toggle";
b.setAttribute("aria-expanded","false");b.setAttribute("aria-controls",nav.id);b.setAttribute("aria-label","Menü öffnen");
b.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path class="l1" d="M4 7h16"/><path class="l2" d="M4 12h16"/><path class="l3" d="M4 17h16"/></svg>';
bar.appendChild(b);
var cta=bar.querySelector(".btn-sm");
if(cta){var c=cta.cloneNode(true);c.className="btn nav-cta";nav.appendChild(c);}
function set(o){h.classList.toggle("nav-open",o);b.setAttribute("aria-expanded",o?"true":"false");b.setAttribute("aria-label",o?"Menü schließen":"Menü öffnen");}
b.addEventListener("click",function(){set(!h.classList.contains("nav-open"));});
document.addEventListener("keydown",function(e){if(e.key==="Escape"&&h.classList.contains("nav-open")){set(false);b.focus();}});
document.addEventListener("click",function(e){if(h.classList.contains("nav-open")&&!h.contains(e.target))set(false);});
nav.addEventListener("click",function(e){if(e.target.closest("a"))set(false);});
window.addEventListener("resize",function(){if(window.innerWidth>820)set(false);});
})();
