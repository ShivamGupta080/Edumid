/* EdumID Student ID Card — app shell, filter carousel, overlays */
(function(){
'use strict';
var E=window.EdumID, V=window.EdumID_View, ic=E.ic, esc=E.esc, STAGES=E.STAGES, STATUS=E.STATUS, FILTERS=E.FILTERS, ROSTER=E.ROSTER, now=E.nowStamp;
var S=V.S, byId=V.byId;

var app=document.getElementById('app');

/* ============ HEADER ============ */
function headerHTML(){
 return '<header class="hdr"><div class="hdr-in">'
  +'<div class="hdr-side"><button class="icon-btn" data-top="menu" aria-label="Menu">'+ic('menu')+'</button></div>'
  +'<h1 class="hdr-title">Students</h1>'
  +'<div class="hdr-side" style="margin-left:auto">'
  + '<button class="icon-btn'+(S.query?' on':'')+'" data-top="search" aria-label="Search">'+ic('search')+'</button>'
  + '<button class="pill-btn" data-top="sortfilter">'+ic('sort')+'Sort &amp; Filter</button>'
  + '<button class="icon-btn'+(S.detailView?'':' on')+'" data-top="view" aria-label="Toggle detail view" title="'+(S.detailView?'Hide':'Show')+' detail view">'+(S.detailView?ic('list'):ic('grid'))+'</button>'
  +'</div></div>'
  +'<div class="search-wrap'+(S.query||S.searchOpen?' open':'')+'"><div class="search-in">'+ic('search')
  + '<input id="q" type="search" placeholder="Search by name, admission ID or class…" value="'+esc(S.query)+'">'
  +'</div></div></header>';
}

/* ============ FILTER BAR ============ */
function fbarHTML(){
 var need=V.needActionCount();
 return '<div class="fbar">'
  +'<div class="fbar-top">'
  + '<button class="need'+(need?'':' ok')+'" data-top="needonly"><span class="ring"></span>'+(need?need+' need action':'All caught up')+'</button>'
  + '<span class="spacer"></span>'
  + '<button class="pill-btn" data-top="sortfilter">'+ic('filter')+'Sort &amp; Filter</button>'
  +'</div></div>';
}

/* ============ BODY ============ */
function listHTML(){
 var list=V.visible();
 var inc=ROSTER.filter(function(s){return s.missing>0;}).length;
 var hint='<p class="hint">'+ic('clock')+inc+' incomplete card'+(inc===1?'':'s')+' float on top · fewest missing fields first, then A–Z</p>';
 if(!list.length) return hint+'<div class="empty">No cards match this filter.<button class="btn btn-soft" data-top="showall">Show all cards</button></div>';
 return hint+list.map(S.detailView?V.cardHTML:V.compactCardHTML).join('');
}

/* ============ RENDER ============ */
function render(){
 app.className='app'+(S.detailView?'':' compact');
 app.innerHTML='<div class="app-inner">'+headerHTML()+fbarHTML()+'<main class="body">'+listHTML()+'</main></div>';
 var q=document.getElementById('q');
 if(q){ q.addEventListener('input',function(){ S.query=q.value; refreshList(); }); }
 requestAnimationFrame(function(){ updateCarousel(); centerChip(); });
}
function refreshList(){
 var body=app.querySelector('.body');
 if(!body) return;
 var scroll=body.scrollTop;
 body.innerHTML=listHTML();
 body.scrollTop=scroll;
 updateCounts();
}
function updateCounts(){
 var bars=app.querySelectorAll('[data-filter]');
 FILTERS.forEach(function(f,i){
  var n=V.countFor(f);
  if(bars[i]) bars[i].querySelector('.cnt').textContent=n;
 });
 var jp=app.querySelector('.jump-panel');
 if(jp){ var jb=jp.querySelectorAll('[data-filter]'); FILTERS.forEach(function(f,i){ if(jb[i]) jb[i].querySelector('.jc').textContent=V.countFor(f); }); }
}

/* ============ CAROUSEL ============ */
function chipsEl(){ return document.getElementById('chips'); }
function updateCarousel(){
 var c=chipsEl(); if(!c) return;
 var fbar=c.closest('.fbar');
 var max=c.scrollWidth-c.clientWidth;
 var l=fbar.querySelector('.arrow.l'), r=fbar.querySelector('.arrow.r');
 if(l) l.disabled=max<=2;
 if(r) r.disabled=max<=2;
 var fl=fbar.querySelector('.fade.l'), fr=fbar.querySelector('.fade.r');
 if(fl) fl.classList.toggle('show',c.scrollLeft>4);
 if(fr) fr.classList.toggle('show',c.scrollLeft<max-4);
 var ind=fbar.querySelector('.scroll-ind'), th=fbar.querySelector('.thumb');
 if(ind&&th){
  if(max<=2){ ind.style.display='none'; }
  else{
   ind.style.display='block';
   var w=c.clientWidth/c.scrollWidth;
   th.style.width=(w*100)+'%';
   th.style.left=(c.scrollLeft/max*(1-w)*100)+'%';
  }
 }
}
function centerChip(){
 var c=chipsEl(); if(!c) return;
 var on=c.querySelector('.chip.on'); if(!on) return;
 c.scrollLeft=on.offsetLeft-(c.clientWidth/2)+(on.offsetWidth/2);
 updateCarousel();
}

window.EdumID_App={render:render,refreshList:refreshList,updateCarousel:updateCarousel,centerChip:centerChip,S:S,byId:byId,app:app};
})();
