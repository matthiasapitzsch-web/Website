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

/* Zuzahlung als Schwebe-Button neben dem Fragen-Assistenten (30.11.2026) */
(function(){
  if(/zuzahlungsrechner\.html$/.test(location.pathname))return;
  var a=document.createElement("a");a.className="zzr-fab";a.href="zuzahlungsrechner.html";
  a.setAttribute("aria-label","Zuzahlungsrechner: Eigenanteil berechnen");
  a.innerHTML='<span class="zzr-fab-i" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8.5 7h7M8.5 11h.01M12 11h.01M15.5 11h.01M8.5 14.5h.01M12 14.5h.01M15.5 14.5h.01M8.5 18h.01M12 18h3.5"/></svg></span><span class="zzr-fab-t">Zuzahlung</span>';
  function place(){
    var f=document.querySelector(".cb-fab");
    if(!a.parentNode)document.body.appendChild(a);
    if(!f){a.style.right="18px";a.style.bottom="18px";return false;}
    var cs=getComputedStyle(f),r=f.getBoundingClientRect();
    a.style.right=cs.right;a.style.bottom=(parseFloat(cs.bottom)+r.height+12)+"px";
    a.classList.toggle("zzr-fab-off",f.getAttribute("aria-expanded")==="true");a.classList.add("zzr-ready");
    return true;
  }
  function start(){
    place();var n=0,t=setInterval(function(){var f=document.querySelector(".cb-fab");if(f){place();clearInterval(t);
      new MutationObserver(place).observe(f,{attributes:true,attributeFilter:["aria-expanded","class","style"]});}
      if(++n>50)clearInterval(t);},100);
    window.addEventListener("resize",place);window.addEventListener("load",place);
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
})();
