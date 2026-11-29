/* EdumID Student ID Card — overlays: detail, edit, share, dialogs, menu, lightbox */
(function(){
'use strict';
var E=window.EdumID, V=window.EdumID_View, A=window.EdumID_App, ic=E.ic, esc=E.esc, STAGES=E.STAGES, STATUS=E.STATUS, now=E.nowStamp, missing=E.missingFields;
var S=A.S, byId=A.byId;
var overlay=null;   /* current open overlay root element */

function closeOverlay(){ if(overlay){ overlay.remove(); overlay=null; } if(window.EdumID_Over&&window.EdumID_Over._sc){ try{window.EdumID_Over._sc.remove();}catch(_){} window.EdumID_Over._sc=null; } }
function openOverlay(html,cls){
 closeOverlay();
 overlay=document.createElement('div');
 overlay.className='scrim'+(cls?' '+cls:'');
 overlay.innerHTML=html;
 document.body.appendChild(overlay);
 overlay.addEventListener('click',function(e){ if(e.target===overlay) closeOverlay(); });
 return overlay;
}
var toastEl=null, toastTimer=null;
function toast(msg,action,fn){
 if(toastEl){ clearTimeout(toastTimer); toastEl.remove(); toastEl=null; }
 toastEl=document.createElement('div'); toastEl.className='toast';
 toastEl.innerHTML='<span>'+esc(msg)+'</span>'+(action?'<button class="snk-action" role="button">'+esc(action)+'</button>':'');
 document.body.appendChild(toastEl);
 requestAnimationFrame(function(){ if(toastEl) toastEl.classList.add('show'); });
 var dwell=action?5200:2200;
 toastTimer=setTimeout(function(){ if(!toastEl) return; var el=toastEl; el.classList.remove('show'); setTimeout(function(){ el.remove(); if(toastEl===el) toastEl=null; },300); },dwell);
 if(action&&fn){ toastEl.querySelector('.snk-action').addEventListener('click',function(){ fn(); if(toastEl){ var el=toastEl; el.classList.remove('show'); setTimeout(function(){ el.remove(); if(toastEl===el) toastEl=null; },300);} }); }
}

/* ---------- status helpers shared ---------- */
function setStage(s,n){ s.stage=Math.max(s.stage,n); }

/* ============ CONTEXT MENU (3-dot) ============ */
function openMenu(btn,id){
 var s=byId(id); if(!s) return;
 var printing=s.stage>=4;   /* once sent for print / in pipeline */
 var items = printing
  ? [['Request Edit','edit','reqedit'],['Lost & Reprint','refresh','lost']]
  : [['Edit','edit','edit'],['Delete','trash','delete','danger']];
 var m=document.createElement('div'); m.className='ctx';
 m.innerHTML=items.map(function(it){ return '<button data-mact="'+it[2]+'" data-id="'+id+'"'+(it[3]?' class="danger"':'')+'>'+ic(it[1])+it[0]+'</button>'; }).join('');
 document.body.appendChild(m);
 var r=btn.getBoundingClientRect();
 m.style.top=Math.min(r.bottom+6,window.innerHeight-m.offsetHeight-10)+'px';
 m.style.left=Math.max(8,Math.min(r.right-m.offsetWidth,window.innerWidth-m.offsetWidth-8))+'px';
 setTimeout(function(){
  document.addEventListener('click',function h(e){ if(!m.contains(e.target)){ m.remove(); document.removeEventListener('click',h); } });
 },0);
 m.addEventListener('click',function(e){
  var b=e.target.closest('[data-mact]'); if(!b) return;
  m.remove(); var act=b.getAttribute('data-mact');
  if(act==='edit') openEdit(id);
  else if(act==='reqedit'){ openEdit(id,'reqedit'); toast('Request Edit — tracked as SCHOOL fault'); }
  else if(act==='lost'){ openEdit(id,'lost'); toast('Lost & Reprint — tracked as STUDENT fault'); }
  else if(act==='delete'){ deleteStudent(id); }
 });
}

/* ============ DELETE ============ */
function deleteStudent(id){
 var s=byId(id); if(!s) return;
 var sc=openOverlay('<div class="dialog"><h3>Delete student?</h3><p>'+esc(s.name)+' ('+esc(s.id)+') will be removed from the list. This cannot be undone.</p>'
  +'<div class="btn-row"><button class="btn btn-soft" data-dlg="cancel">Cancel</button><button class="btn btn-primary" style="background:var(--red)" data-dlg="ok">Delete</button></div></div>');
 sc.addEventListener('click',function(e){
  var b=e.target.closest('[data-dlg]'); if(!b) return;
  if(b.getAttribute('data-dlg')==='ok'){ var i=E.ROSTER.indexOf(s); if(i>-1){ E.ROSTER.splice(i,1); var nm=s.name; toast('Student deleted','Undo',function(){ E.ROSTER.splice(Math.min(i,E.ROSTER.length),0,s); A.render(); toast('Restored '+nm); }); } }
  closeOverlay(); A.render();
 });
}

/* ============ PHOTO LIGHTBOX ============ */
function openPhoto(id){
 var s=byId(id); if(!s) return;
 var lb=document.createElement('div'); lb.className='lightbox';
 lb.innerHTML='<button class="lb-x" aria-label="Close">'+ic('close')+'</button>'
  +'<div class="lb-av">'+(s.photo?'<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="8" r="4"/><path d="M4 21v-1c0-4 3.6-6 8-6s8 2 8 6v1z"/></svg>':ic('user'))+'</div>'
  +'<div class="lb-nm">'+esc(s.name)+'</div><div class="lb-id">'+esc(s.id)+' · '+esc(s.cls)+'</div>';
 document.body.appendChild(lb);
 function close(){ lb.remove(); document.removeEventListener('keydown',k); }
 function k(e){ if(e.key==='Escape') close(); }
 lb.addEventListener('click',close); document.addEventListener('keydown',k);
}

/* ============ DETAIL POPUP (tap card) ============ */
function openDetail(id){
 var s=byId(id); if(!s) return;
 var pc=STATUS[s.status]||STATUS.COMPLETE;
 var profLabel=s.missing>0?(s.missing+' field'+(s.missing>1?'s':'')+' incomplete'):'PROFILE COMPLETE';
 var pct=Math.round(s.stage/8*100), done=s.stage===8;
 var tiles=STAGES.map(function(st,i){
  var t=V.histFor(s,i);
  var cls='tile'+(t?' done':(i===s.stage&&s.stage<8?' cur':' pend'));
  var tt=t?(i===s.stage&&s.stage<8?'In progress · '+t:t):'Pending';
  return '<div class="'+cls+'"><span class="tdot">'+(t?ic('check'):(i+1))+'</span>'
   +'<div class="tmain"><div class="tl">'+esc(st.label)+'</div><div class="tt">'+esc(tt)+'</div></div></div>';
 }).join('');
 var html='<div class="sheet"><div class="sheet-head" style="border-bottom:none;padding-bottom:0">'
  +'<div class="d-head"><div class="d-av">'+(s.photo?'<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="8" r="4"/><path d="M4 21v-1c0-4 3.6-6 8-6s8 2 8 6v1z"/></svg>':ic('user'))+'</div>'
  +'<div><h2 class="d-nm">'+esc(s.name)+'</h2><div class="d-sb">'+esc(s.cls)+' · '+esc(s.id)+'</div>'
  +'<div class="chips-row"><span class="mini-pill profile">'+esc(profLabel)+'</span><span class="mini-pill tone-'+pc.tone+'">'+esc(pc.label)+'</span></div>'
  +'</div></div><button class="sheet-x" data-act="close">'+ic('close')+'</button></div>'
  +'<div class="sheet-body">'
  +'<div class="sect">Profile Details</div>'
  +'<div class="kv">'
  + '<span class="k">Date of Birth</span><span class="v'+(s.dob?'':'" style="color:var(--orange);font-style:italic')+'">'+esc(s.dob||'Not set')+'</span>'
  + '<span class="k">Class / Section</span><span class="v">'+esc(s.cls)+'</span>'
  + '<span class="k">Father</span><span class="v">'+esc(s.father)+'</span>'
  + '<span class="k">Mother</span><span class="v">'+esc(s.mother)+'</span>'
  + '<span class="k">Contact</span><span class="v"><a class="tel-link" href="tel:'+String(s.ph||'').replace(/[^0-9+]/g,'')+'">'+esc(s.ph)+'</a></span>'
  + '<span class="k">Admission ID</span><span class="v">'+esc(s.id)+'</span>'
  + '<span class="k">Address</span><span class="v">'+esc(s.addr)+'</span>'
  +'</div>'
  +'<div class="sect">Full Status Bar</div>'
  +'<div class="rail'+(done?' done':'')+'"><div class="fill" style="width:'+pct+'%"></div></div>'
  +'<div class="rail-pct'+(done?' done':'')+'"><b>'+s.stage+' / 8</b> · '+pct+'%</div>'
  +'<div class="tiles">'+tiles+'</div>'
  +'<div class="summary">'
  + '<div class="sum-c"><div class="sum-k">Current</div><div class="sum-v">'+esc(done?'Received':STAGES[s.stage].label)+'</div></div>'
  + '<div class="sum-c"><div class="sum-k">Print Vendor</div><div class="sum-v">'+esc(s.vendor||'Not assigned')+'</div></div>'
  + '<div class="sum-c"><div class="sum-k">Received By</div><div class="sum-v">'+esc(s.receivedBy||'Awaiting')+'</div></div>'
  +'</div>'
  +(s.track?'<div class="sect">Logistics &amp; Handover</div>'+V.handoverHTML(s):'')
  +'</div>'
  +'<div class="sheet-foot" id="dfoot">'+V.cardAction(s).replace(/data-act/g,'data-act')+'<button class="btn btn-soft" style="flex:0 0 auto;width:auto" data-act="close">'+ic('close')+'</button></div></div>';
 var sc=openOverlay(html);
 sc.addEventListener('click',function(e){ var b=e.target.closest('[data-act]'); if(!b) return;
  e.stopPropagation();
  var act=b.getAttribute('data-act'), id=s.id;
  if(act==='close'){ closeOverlay(); return; }
  if(act==='edit'){ window.EdumID_Over.runAction('edit',id,function(){ closeOverlay(); openDetail(id); }); return; }
  window.EdumID_Over.runAction(act,id,function(){ closeOverlay(); openDetail(id); });
 });
}

/* ============ EDIT PROFILE SHEET ============ */
function openEdit(id,mode){
 var s=byId(id); if(!s) return;
 var miss=missing(s);
 var title= mode==='reqedit'?'Request Edit':(mode==='lost'?'Lost & Reprint':'Edit Profile');
 var incBanner = miss.length
  ? '<div class="inc-banner warn"><h4>'+ic('alert')+'Incomplete in profile</h4><div class="inc-chips">'+miss.map(function(m){return '<span class="inc-chip">'+ic('close')+esc(m)+'</span>';}).join('')+'</div></div>'
  : '<div class="inc-banner ok"><h4>'+ic('checkCircle')+'Profile complete</h4></div>';
 function fi(label,val,req,miss,full,name){
  return '<div class="fg'+(full?' full':'')+'"><label class="flabel">'+esc(label)+(req?' <span class="req">* required</span>':'')+'</label>'
   +'<input class="finput'+(miss?' missing':'')+'" data-field="'+name+'" value="'+esc(val||'')+'"'+(name==='addr'?' placeholder="Full address"':'')+'>'
   +'</div>';
 }
 var html='<div class="sheet"><div class="sheet-head"><button class="sheet-x" data-act="close">'+ic('back')+'</button>'
  +'<h2 class="sheet-title">'+esc(title)+'</h2></div><div class="sheet-body">'
  +incBanner
  +'<div class="photo-edit"><div class="pe-av'+(s.photo?' has':' missing')+'">'+(s.photo?'<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="8" r="4"/><path d="M4 21v-1c0-4 3.6-6 8-6s8 2 8 6v1z"/></svg>':ic('user'))+'</div>'
  +'<div class="pe-info"><span class="pe-lbl'+(s.photo?'':' missing')+'">'+(s.photo?'Photo added':'Photo missing')+'</span>'
  +'<div style="display:flex;gap:8px"><button class="mini-btn" data-edit="upload">'+ic('camera')+(s.photo?'Change Photo':'Upload Photo')+'</button>'
  +(s.photo?'<button class="mini-btn" data-edit="remove">Remove</button>':'')+'</div></div></div>'
  +'<div class="form-grid">'
  + fi('Full Name',s.name,true,false,true,'name')
  + fi('Class',s.cls.split('-')[0].trim(),false,false,false,'clsA')+fi('Section',s.cls.split('-')[1]?s.cls.split('-')[1].trim():'',false,false,false,'clsB')
  + fi('Date of Birth (D.O.B.)',s.dob,true,!s.dob,true,'dob')
  + fi("Father's Name",s.father,false,false,false,'father')+fi("Mother's Name",s.mother,false,false,false,'mother')
  + fi('Phone Number',s.ph,false,!s.ph,true,'ph')
  + fi('Address',s.addr,false,false,true,'addr')
  +'</div></div>'
  +'<div class="sheet-foot"><button class="btn btn-soft" data-act="cancel">Cancel</button><button class="btn btn-primary" data-act="save">Save Changes</button></div></div>';
 var sc=openOverlay(html);
 sc.querySelectorAll('[data-field]').forEach(function(inp){
  inp.addEventListener('input',function(){ liveBanner(sc,inp.getAttribute('data-field'),inp.value,s); });
 });
 sc.addEventListener('click',function(e){
  var b=e.target.closest('[data-act],[data-edit]'); if(!b) return;
  if(b.hasAttribute('data-edit')){
   if(b.getAttribute('data-edit')==='upload'){ s.photo=true; toast('Photo updated'); closeOverlay(); openEdit(id,mode); }
   else { s.photo=false; toast('Photo removed'); closeOverlay(); openEdit(id,mode); }
   return;
  }
  var act=b.getAttribute('data-act');
  if(act==='close'||act==='cancel'){ closeOverlay(); return; }
  if(act==='save'){
   sc.querySelectorAll('[data-field]').forEach(function(inp){
    var f=inp.getAttribute('data-field'), v=inp.value.trim();
    if(f==='name')s.name=v||s.name; else if(f==='dob')s.dob=v||null;
    else if(f==='father')s.father=v; else if(f==='mother')s.mother=v;
    else if(f==='ph')s.ph=v||null; else if(f==='addr')s.addr=v;
    else if(f==='clsA'||f==='clsB'){ s._c=s._c||{}; s._c[f]=v; }
   });
   if(s._c){ var a=(s._c.clsA||'').trim(),bb=(s._c.clsB||'').trim(); if(a||bb) s.cls=(a||'')+' - '+(bb||''); delete s._c; }
   s.missing=missing(s).length;
   if(s.missing===0 && (s.status==='INCOMPLETE'||s.status==='NOPHOTO')) s.status='COMPLETE';
   var h=s.history||(s.history={});
   if(!h.edited){ h.edited=now(); setStage(s,Math.max(s.stage,2)); }
   toast(mode?('Request submitted ('+(mode==='reqedit'?'school fault':'student fault')+')'):'Changes saved');
   closeOverlay(); A.render();
  }
 });
}
function liveBanner(sc,field,val,s){
 var tmp={photo:s.photo,dob:s.dob,ph:s.ph};
 if(field==='dob')tmp.dob=val.trim(); if(field==='ph')tmp.ph=val.trim();
 var m=missing(tmp);
 var bn=sc.querySelector('.inc-banner');
 if(m.length){ bn.className='inc-banner warn'; bn.innerHTML='<h4>'+ic('alert')+'Incomplete in profile</h4><div class="inc-chips">'+m.map(function(x){return '<span class="inc-chip">'+ic('close')+esc(x)+'</span>';}).join('')+'</div>'; }
 else { bn.className='inc-banner ok'; bn.innerHTML='<h4>'+ic('checkCircle')+'Profile complete</h4>'; }
}

window.EdumID_Over={openDetail:openDetail,openEdit:openEdit,openPhoto:openPhoto,openMenu:openMenu,closeOverlay:closeOverlay,toast:toast,setStage:setStage,runAction:null};
})();
