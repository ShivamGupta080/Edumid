/* EdumID Student ID Card — workflow actions, share sheet, dialogs, event wiring */
(function(){
'use strict';
var E=window.EdumID, V=window.EdumID_View, A=window.EdumID_App, O=window.EdumID_Over, ic=E.ic, esc=E.esc, now=E.nowStamp, missing=E.missingFields, FILTERS=E.FILTERS;
var S=A.S, byId=A.byId;
O.runAction=runAction;

/* ============ WORKFLOW ACTIONS ============ */
function runAction(act,id,after){
 var s=byId(id); if(!s) return; var h=s.history||(s.history={});
 if(act==='edit'){ O.openEdit(id); return; }
 if(act==='delete'){ confirmDelete(s,after); return; }
 if(act==='requestedit'){ O.toast('Edit request sent to school admin'); return; }
 if(act==='reprint'){ O.toast('Lost card reprint requested for '+esc(s.name)); return; }
 if(act==='sendprint'){
  if(s.missing>0){ O.toast('Complete the profile before sending to print'); O.openEdit(id); return; }
  s.status='PRINTING'; s.photo=true; s.missing=0; set(h,'sentprint'); set(h,'printing');
  s.stage=Math.max(s.stage,5); s.vendor=s.vendor||'Shree Print Solutions';
  O.toast('Sent for print — printing started'); commit(s,after); return;
 }
 if(act==='markdone'){ s.status='PRINTDONE'; set(h,'printing',true); s.stage=Math.max(s.stage,5); O.toast('Marked printing done'); commit(s,after); return; }
 if(act==='sendtransit'){ sendTransit(s,after); return; }
 if(act==='markdelivered'){ markDelivered(s,after); return; }
 if(act==='markreceived'){ markReceived(s,after); return; }
 if(act==='photo'){ O.openPhoto(id); return; }
 if(act==='share'){ openShare(id); return; }
 if(act==='whatsapp'){ O.toast('Opening WhatsApp — '+esc(s.ph)); return; }
 if(act==='message'){ O.toast('Message to '+esc(s.ph)+' (prototype)'); return; }
 if(act==='menu'){ return; } /* handled at capture */
 if(act==='call'){ O.toast('Calling '+esc(s.ph)); return; }
}
function set(h,k,keep){ if(!keep||!h[k]) h[k]=now(); }
/* DELETE student (confirm) */
function confirmDelete(s,after){
 var html='<div class="dialog"><h3>Delete student?</h3><p>Remove <b>'+esc(s.name)+'</b> ('+esc(s.id)+') from the ID-card list? This cannot be undone.</p>'
  +'<div class="btn-row"><button class="btn btn-soft" data-dlg="cancel">Cancel</button><button class="btn btn-danger" data-dlg="ok">Delete</button></div></div>';
 openDialog(html,function(){
  var i=E.ROSTER.findIndex(function(x){return x.id===s.id;});
  if(i>-1){
   E.ROSTER.splice(i,1);
   var nm=s.name, sid=s.id;
   O.toast('Deleted '+esc(nm)+' — '+esc(sid),'Undo',function(){
    E.ROSTER.splice(Math.min(i,E.ROSTER.length),0,s);
    A.render(); if(after) after();
    O.toast('Restored '+esc(nm));
   });
  }
  A.render(); if(after) after();
  return true;
 });
}
function commit(s,after){ s.needAction=(s.stage===7); A.render(); if(after) after(); }

/* SEND TRANSIT form */
function sendTransit(s,after){
 var html='<div class="dialog"><h3>Send in Transit</h3><p>Hand over the printed card to the courier for delivery.</p>'
  +'<div class="fg"><label class="flabel">Handed over by</label><input class="finput" id="t-by" value="'+esc(s.dispatchBy||'Ramesh Yadav (Vendor staff)')+'"></div>'
  +'<div class="fg" style="margin-top:10px"><label class="flabel">Courier / Company</label><input class="finput" id="t-co" value="'+esc(s.vendor||'Blue Dart Express')+'"></div>'
  +'<div class="fg" style="margin-top:10px"><label class="flabel">Tracking ID / AWB <span class="req" style="color:var(--orange)">* required</span></label><input class="finput" id="t-tr" placeholder="e.g. BD-77120945"></div>'
  +'<div class="quick" style="margin-top:12px">'+['Picked up','In transit','Out for delivery','Delayed'].map(function(x,i){return '<button class="mini-btn'+(i===1?' on':'')+'" data-live="'+x+'">'+x+'</button>';}).join('')+'</div>'
  +'<div class="btn-row"><button class="btn btn-soft" data-dlg="cancel">Cancel</button><button class="btn btn-primary" data-dlg="ok">Send Transit</button></div></div>';
 openDialog(html,function(){
  var sc=O._sc;
  var tr=sc.querySelector('#t-tr').value.trim();
  if(!tr){ O.toast('Tracking ID is required so parents can follow the parcel'); return false; }
  var h=s.history||(s.history={});
  s.dispatchBy=sc.querySelector('#t-by').value.trim(); s.vendor=sc.querySelector('#t-co').value.trim();
  s.track=tr; s.live='In transit — '+sc.querySelector('.mini-btn.on').getAttribute('data-live');
  s.status='TRANSIT'; set(h,'dispatch'); s.stage=Math.max(s.stage,6); s.needAction=false;
  O.toast('Packed & sent via '+s.vendor); commit(s,after); return true;
 });
}

/* MARK DELIVERED form */
function markDelivered(s,after){
 var html='<div class="dialog"><h3>Mark Delivered</h3><p>Who delivered the card to the school?</p>'
  +'<div class="quick">'+['Vendor staff','Delivery person','Courier company'].map(function(x,i){return '<button class="mini-btn'+(i===1?' on':'')+'" data-dtype="'+x+'">'+x+'</button>';}).join('')+'</div>'
  +'<div class="fg"><label class="flabel">Name</label><input class="finput" id="d-nm" placeholder="e.g. Mohan Lal"></div>'
  +'<div class="btn-row"><button class="btn btn-soft" data-dlg="cancel">Cancel</button><button class="btn btn-emerald" data-dlg="ok">Mark Delivered</button></div></div>';
 openDialog(html,function(){
  var sc=O._sc;
  var nm=sc.querySelector('#d-nm').value.trim()||sc.querySelector('.mini-btn.on').getAttribute('data-dtype');
  var h=s.history||(s.history={});
  s.deliverBy=nm+' ('+sc.querySelector('.mini-btn.on').getAttribute('data-dtype')+')';
  s.status='DELIVERED'; set(h,'delivered'); s.stage=Math.max(s.stage,7); s.needAction=true; s.live='Delivered — signed at school gate';
  O.toast('Marked delivered — awaiting school receipt'); commit(s,after); return true;
 });
}

/* MARK RECEIVED — teacher/staff form */
function markReceived(s,after){
 var staff=['Mrs. Anita Verma (Class Teacher)','Mr. Rakesh Kumar (Office Staff)','Mrs. Sunita Rao (Principal)'];
 var html='<div class="dialog"><h3>Mark Received</h3><p>Who at school accepted and verified the card?</p>'
  +'<div class="quick">'+staff.map(function(x,i){return '<button class="mini-btn'+(i===0?' on':'')+'" data-staff="'+esc(x)+'">'+esc(x)+'</button>';}).join('')+'</div>'
  +'<div class="fg"><label class="flabel">Or enter name &amp; role</label><input class="finput" id="r-nm" placeholder="Name (Role)"></div>'
  +'<div class="fg" style="margin-top:10px"><label class="flabel">Note (optional)</label><input class="finput" id="r-note" placeholder="e.g. Verified against class list"></div>'
  +'<div class="btn-row"><button class="btn btn-soft" data-dlg="cancel">Cancel</button><button class="btn btn-primary" data-dlg="ok">Confirm Received</button></div></div>';
 openDialog(html,function(){
  var sc=O._sc;
  var nm=sc.querySelector('#r-nm').value.trim()||sc.querySelector('.mini-btn.on').getAttribute('data-staff');
  var h=s.history||(s.history={});
  s.receivedBy=nm; h.received=now(); if(sc.querySelector('#r-note').value.trim()) h.note=sc.querySelector('#r-note').value.trim();
  s.status='RECEIVED'; s.stage=8; s.needAction=false; s.live='Received at school';
  O.toast('Card received by '+nm); commit(s,after); return true;
 });
}

/* small dialog helper; onOk returns false to keep open */
var _sc=null;
function openDialog(html,onOk){
 O.closeOverlay();
 setTimeout(function(){
  var sc=document.createElement('div'); sc.className='scrim'; sc.style.alignItems='center';
  sc.innerHTML='<div style="display:flex;align-items:center;justify-content:center;width:100%;padding:24px">'+html+'</div>';
  document.body.appendChild(sc); _sc=sc; O._sc=sc;
  function close(){ sc.remove(); if(O._sc===sc) O._sc=null; }
  sc.addEventListener('click',function(e){
   if(e.target===sc||e.target.closest('[data-dlg="cancel"]')){ close(); return; }
   var b=e.target.closest('[data-dlg="ok"]');
   if(b){ if(onOk()!==false) close(); return; }
   var opt=e.target.closest('[data-live],[data-dtype],[data-staff]');
   if(opt){ sc.querySelectorAll('.mini-btn.on').forEach(function(x){x.classList.remove('on');}); opt.classList.add('on'); }
  });
 },0);
}

/* ============ SHARE SHEET (parents) ============ */
function openShare(id){
 var s=byId(id); if(!s) return;
 var link='https://edumid.app/p/'+s.id.toLowerCase()+'?v='+Math.random().toString(36).slice(2,8);
 var appLink='https://edumid.app/download';
 var h=s.history||{};
 var hist=V.progressHTML?'' :'';
 var stages=E.STAGES.map(function(st,i){
  var t=V.histFor(s,i);
  return '<div class="tile '+(t?'done':'pend')+'" style="padding:8px 10px"><span class="tdot">'+(t?ic('check'):(i+1))+'</span><div class="tmain"><div class="tl" style="font-size:12.5px">'+esc(st.label)+'</div><div class="tt">'+esc(t||'Pending')+'</div></div></div>';
 }).join('');
 var html='<div class="sheet"><div class="sheet-head"><div class="share-sum" style="margin:0;flex:1">'
  +'<div class="share-av">'+(s.photo?'<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="8" r="4"/><path d="M4 21v-1c0-4 3.6-6 8-6s8 2 8 6v1z"/></svg>':ic('user'))+'</div>'
  +'<div><div class="d-nm" style="font-size:15px">'+esc(s.name)+'</div><div class="d-sb">'+esc(s.cls)+' · '+esc(s.id)+'</div></div></div>'
  +'<button class="sheet-x" data-act="close">'+ic('close')+'</button></div>'
  +'<div class="sheet-body">'
  +'<div class="link-label">Editable Parent Profile Link</div>'
  +'<div class="link-row"><input class="finput" id="sh-link" value="'+esc(link)+'"><button class="mini-btn" data-copy="sh-link">'+ic('copy')+'Copy</button><button class="mini-btn wa" data-wa="'+esc(link)+'">'+ic('whatsapp')+'</button></div>'
  +'<div style="display:flex;gap:8px;margin-bottom:16px"><button class="mini-btn" style="flex:1;justify-content:center" data-act="editlink">'+ic('edit')+'Edit Link</button><button class="mini-btn" style="flex:1;justify-content:center" data-act="savelink">'+ic('check')+'Save</button></div>'
  +'<div class="link-label">Mobile App Download Link</div>'
  +'<div class="link-row"><input class="finput" id="sh-app" value="'+esc(appLink)+'"><button class="mini-btn" data-copy="sh-app">'+ic('copy')+'Copy</button><button class="mini-btn wa" data-wa="'+esc(appLink)+'">'+ic('whatsapp')+'</button></div>'
  +'<div class="lock-row"><div class="lt"><b>Lock Profile</b><span>Prevent further edits once verified</span></div><button class="switch'+(s.locked?' on':'')+'" data-act="lock" aria-label="Lock profile"></button></div>'
  +'<div class="sect">Card Status History <span style="text-transform:none;letter-spacing:0;font-weight:600">(visible to parents)</span></div>'
  +'<div class="tiles">'+stages+'</div>'
  +'</div></div>';
 var sc=document.createElement('div'); sc.className='scrim'; sc.innerHTML=html;
 document.body.appendChild(sc);
 sc.addEventListener('click',function(e){
  if(e.target===sc){ sc.remove(); return; }
  var b=e.target.closest('[data-act],[data-copy],[data-wa]'); if(!b) return;
  var act=b.hasAttribute('data-act')?b.getAttribute('data-act'):null;
  if(b.hasAttribute('data-copy')){ var inp=document.getElementById(b.getAttribute('data-copy')); inp.select(); try{document.execCommand('copy');}catch(_){} O.toast('Link copied'); return; }
  if(b.hasAttribute('data-wa')){ O.toast('Opening WhatsApp share…'); return; }
  if(act==='close'){ sc.remove(); return; }
  if(act==='lock'){ s.locked=!s.locked; b.classList.toggle('on',s.locked); O.toast(s.locked?'Profile locked — edits disabled':'Profile unlocked'); return; }
  if(act==='editlink'){ document.getElementById('sh-link').focus(); O.toast('Edit the link, then Save'); return; }
  if(act==='savelink'){ O.toast('Share link saved'); return; }
 });
}

/* ============ EVENT WIRING ============ */
document.addEventListener('click',function(e){
 var t=e.target;
 /* top bar */
 var top=t.closest('[data-top]');
 if(top){
  var a=top.getAttribute('data-top');
  if(a==='search'){ S.searchOpen=!S.searchOpen; if(!S.searchOpen)S.query=''; A.render(); if(S.searchOpen){var q=document.getElementById('q'); if(q)q.focus();} }
  else if(a==='menu'){ O.toast('Navigation menu (prototype)'); }
  else if(a==='sortfilter'){ openSortFilter(); }
  else if(a==='view'){ S.detailView=!S.detailView; A.render(); O.toast(S.detailView?'Detail card view':'Compact list view'); }
  else if(a==='needonly'){ S.needOnly=!S.needOnly; A.render(); }
  else if(a==='jump'){ S.jumpOpen=!S.jumpOpen; A.render(); }
  else if(a==='scrollL'||a==='scrollR'){ scrollChips(a==='scrollR'?1:-1); }
  else if(a==='showall'){ S.needOnly=false; S.filter='all'; S.cfilter='all'; S.cls='All Classes'; A.render(); }
  return;
 }
 /* filter chips */
 var f=t.closest('[data-filter]');
 if(f){ S.filter=f.getAttribute('data-filter'); localStorage.setItem('edumid.stage',S.filter); S.jumpOpen=false; S.needOnly=false; A.render(); return; }
 /* card actions */
 var act=t.closest('[data-act]');
 if(act){
  var c0=act.closest('.card,.ccard,.wcard,.t4-item')||{};
  var action=act.getAttribute('data-act'), id=act.getAttribute('data-id')||(typeof c0.getAttribute==='function'?c0.getAttribute('data-id'):null);
  if(action==='menu'){ e.stopPropagation(); O.openMenu(act,id); return; }
  runAction(action,id);
  return;
 }
 /* open detail on card tap */
 if(t.closest('.scrim,.sheet,.ctx,.dialog,.lightbox')) return;
 var card=t.closest('.card,.wcard,.t4-item');
 if(card && !t.closest('.photo,.wav,.tel-link,.t4-av')){ O.openDetail(card.getAttribute('data-id')); }
});
/* keyboard: Enter/Space opens a focused card (a11y) */
document.addEventListener('keydown',function(e){
 if(e.key!=='Enter'&&e.key!==' ') return;
 var c=e.target&&e.target.closest?e.target.closest('.card[role="button"],.wcard[role="button"],.t4-item[role="button"]'):null;
 if(!c) return;
 e.preventDefault();
 O.openDetail(c.getAttribute('data-id'));
});

 /* chip carousel drag + hold-arrows + scroll */
function scrollChips(dir){
 var c=document.getElementById('chips'); if(!c) return;
 c.scrollLeft+=dir*c.clientWidth*0.5; A.updateCarousel();
}
(function carousel(){
 document.addEventListener('scroll',function(e){ if(e.target&&e.target.id==='chips') A.updateCarousel(); },true);
 var hold=null;
 document.addEventListener('pointerdown',function(e){
  var ar=e.target.closest('.arrow'); if(!ar) return;
  var dir=ar.classList.contains('r')?1:-1;
  scrollChips(dir);
  var speed=120;
  hold=setInterval(function(){ speed=Math.min(speed+8,320); scrollChips(dir); },60);
  ar.classList.add('active');
 });
 function stop(){ if(hold){ clearInterval(hold); hold=null; } document.querySelectorAll('.arrow.active').forEach(function(a){a.classList.remove('active');}); }
 document.addEventListener('pointerup',stop); document.addEventListener('pointercancel',stop); document.addEventListener('pointerleave',stop);
 /* drag-to-scroll with momentum */
 var down=false,sx=0,sl=0,moved=false,vel=0,lastX=0,lastT=0,mom=null;
 document.addEventListener('pointerdown',function(e){
  var c=document.getElementById('chips'); if(!c) return;
  if(e.target.closest('.chip')&&false) return;
  var bar=e.target.closest('.fbar'); if(!bar||e.target.closest('.arrow,.pill-btn,.need')) return;
  down=true;moved=false;sx=e.clientX;sl=c.scrollLeft;lastX=e.clientX;lastT=Date.now();vel=0;
  c.classList.add('dragging'); if(mom){cancelAnimationFrame(mom);mom=null;}
 });
 document.addEventListener('pointermove',function(e){
  if(!down) return; var c=document.getElementById('chips'); if(!c) return;
  var dx=e.clientX-sx; if(Math.abs(dx)>4)moved=true;
  c.scrollLeft=sl-dx;
  var nowT=Date.now(); vel=(e.clientX-lastX)/Math.max(1,nowT-lastT); lastX=e.clientX; lastT=nowT;
 });
 document.addEventListener('pointerup',function(e){
  if(!down) return; down=false; var c=document.getElementById('chips'); if(!c) return;
  c.classList.remove('dragging');
  if(Math.abs(vel)>0.4){
   var v=vel*16; (function glide(){ if(Math.abs(v)<0.5)return; c.scrollLeft-=v; v*=0.92; mom=requestAnimationFrame(glide); })();
  }
  if(moved) setTimeout(function(){ moved=false; },0);
  A.updateCarousel();
 });
})();
/* tap-and-drag guard: ignore click after a real drag */
document.addEventListener('click',function(e){
 var c=document.getElementById('chips'); if(!c) return;
},true);

/* ============ SORT & FILTER (single button) ============ */
function openSortFilter(){
 var sorts=[['priority','Smart priority'],['new','Newest first'],['old','Oldest first'],['adm','ADM number'],['incomplete','Incomplete first'],['name','Name (A–Z)']];
 var html='<div class="dialog"><h3>Sort &amp; Filter</h3><p>Organise the student list.</p>'
  +'<div class="sect" style="margin-top:0">Sort by</div>'
  +'<div class="quick">'+sorts.map(function(x){return '<button class="mini-btn'+(S.sort===x[0]?' on':'')+'" data-sort="'+x[0]+'">'+x[1]+'</button>';}).join('')+'</div>'
  +'<div class="sect">Filter by stage</div>'
  +'<div class="jump-grid">'+FILTERS.map(function(f){return '<button class="jump-btn'+(S.filter===f.key?' on':'')+'" data-sfilter="'+f.key+'">'+esc(f.label)+'<span class="jc">'+V.countFor(f)+'</span></button>';}).join('')+'</div>'
  +'<div class="quick" style="margin-top:14px"><button class="mini-btn'+(S.detailView?' on':'')+'" data-tog="detail">'+ic(S.detailView?'list':'grid')+(S.detailView?'Detail view: ON':'Detail view: OFF')+'</button></div>'
  +'<div class="btn-row" style="margin-top:8px"><button class="btn btn-soft" data-dlg="cancel">Close</button></div></div>';
 openDialog(html,function(){ return true; });
 setTimeout(function(){
  var sc=O._sc; if(!sc) return;
  sc.addEventListener('click',function(e){
   var so=e.target.closest('[data-sort]'); if(so){ S.sort=so.getAttribute('data-sort'); A.render(); openSortFilter(); return; }
   var sf=e.target.closest('[data-sfilter]'); if(sf){ S.filter=sf.getAttribute('data-sfilter'); localStorage.setItem('edumid.stage',S.filter); A.render(); O.closeOverlay(); return; }
   var tg=e.target.closest('[data-tog]'); if(tg){ S.detailView=!S.detailView; A.render(); O.closeOverlay(); O.toast(S.detailView?'Detail card view':'Compact view'); return; }
  });
 },0);
}

A.render();
})();
