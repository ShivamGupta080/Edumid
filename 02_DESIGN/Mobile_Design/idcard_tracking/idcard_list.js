/* EdumID Student ID Card — list view, smart-float sort, cards */
(function(){
'use strict';
var E=window.EdumID, ic=E.ic, esc=E.esc, STAGES=E.STAGES, STATUS=E.STATUS, FILTERS=E.FILTERS, ROSTER=E.ROSTER, now=E.nowStamp, missing=E.missingFields;

/* ---------- state ---------- */
var S={
 filter:(localStorage.getItem('edumid.stage')||'all'),
 sort:'priority',          // priority | name | adm | new | old | incomplete
 query:'',
 cfilter:'all',            // all | complete | incomplete (compact dashboard)
 cls:'All Classes',        // class filter (compact dashboard)
 detailView:true,          // show full detail card view
 needOnly:false,
 openMenu:null
};
if(!FILTERS.some(function(f){return f.key===S.filter;})) S.filter='all';

/* derived: missing count */
ROSTER.forEach(function(s){ s.missing=missing(s).length; });

function byId(id){ for(var i=0;i<ROSTER.length;i++) if(ROSTER[i].id===id) return ROSTER[i]; return null; }

/* ---------- smart float ordering ----------
   incomplete cards float above complete ones;
   among incomplete: fewest missing first, then A–Z;
   complete cards: A–Z. */
function parseStamp(str){
 if(!str) return 0;
 var m=String(str).match(/^(\d{2})-([A-Z]{3})-(\d{4}) (\d{2}):(\d{2}) (AM|PM)$/);
 if(!m) return 0;
 var M={JAN:0,FEB:1,MAR:2,APR:3,MAY:4,JUN:5,JUL:6,AUG:7,SEP:8,OCT:9,NOV:10,DEC:11};
 var h=(+m[4])%12; if(m[6]==='PM') h+=12;
 return new Date(+m[3],M[m[2]],+m[1],h,+m[5]).getTime();
}
function sortList(list){
 return list.slice().sort(function(a,b){
  if(S.sort==='name') return a.name.localeCompare(b.name);
  if(S.sort==='adm') return a.id.localeCompare(b.id);
  if(S.sort==='new') return parseStamp(b.history&&b.history.data)-parseStamp(a.history&&a.history.data);
  if(S.sort==='old') return parseStamp(a.history&&a.history.data)-parseStamp(b.history&&b.history.data);
  if(S.sort==='incomplete'){
   var ma=a.missing>0?1:0, mb=b.missing>0?1:0;
   if(ma!==mb) return mb-ma;              /* incomplete first */
   if(ma===1 && a.missing!==b.missing) return b.missing-a.missing; /* most missing first */
   return a.name.localeCompare(b.name);
  }
  var ia=a.missing>0?1:0, ib=b.missing>0?1:0;
  if(ia!==ib) return ib-ia;                 /* incomplete first */
  if(ia===1 && a.missing!==b.missing) return a.missing-b.missing;
  return a.name.localeCompare(b.name);
 });
}
function visible(){
 var f=FILTERS.filter(function(x){return x.key===S.filter;})[0]||FILTERS[0];
 var q=S.query.trim().toLowerCase();
 return sortList(ROSTER.filter(function(s){
  if(S.needOnly && !s.needAction) return false;
  if(!f.test(s)) return false;
  if(S.cfilter==='complete' && s.missing>0) return false;
  if(S.cfilter==='incomplete' && s.missing===0) return false;
  if(S.cls && S.cls!=='All Classes' && s.cls!==S.cls) return false;
  if(q && (s.name+' '+s.id+' '+s.cls).toLowerCase().indexOf(q)<0) return false;
  return true;
 }));
}
function countFor(f){
 return ROSTER.filter(function(s){
  if(S.query.trim() && (s.name+' '+s.id).toLowerCase().indexOf(S.query.trim().toLowerCase())<0) return false;
  return f.test(s);
 }).length;
}
function needActionCount(){ return ROSTER.filter(function(s){return s.needAction;}).length; }

/* ---------- stage helpers ---------- */
function stageTone(s){ return (STATUS[s.status]||{}).tone||'purple'; }
function stageDot(s){
 if(s.stage===8) return 'var(--green)';
 if(s.status==='TRANSIT') return 'var(--amber)';
 if(s.status==='DELIVERED') return 'var(--emerald)';
 if(s.status==='PRINTING'||s.status==='PRINTDONE') return 'var(--blue)';
 if(s.status==='SENT') return 'var(--blue)';
 return s.photo?'var(--green)':'var(--red)';
}
function nextLabel(s){
 if(s.stage===8) return 'Journey complete';
 var map={0:'Profile Edited',1:'Photo Added',2:'Sent for Print',3:'Sent for Print',4:'Dispatched by Vendor',5:'Delivered by Vendor',6:'Received at School'};
 return (map[s.stage]||STAGES[s.stage].label);
}
function progressHTML(s){
 var segs='';
 for(var i=0;i<8;i++){
  var c='seg'+(i<s.stage?' done':(i===s.stage&&s.stage<8?' cur':''));
  var tip=STAGES[i].label+(s.history&&histFor(s,i)?' · '+histFor(s,i):'');
  segs+='<div class="'+c+'"><span class="tip">'+esc(tip)+'</span></div>';
 }
 return '<div class="prog"><div class="prog-top">'
  +'<span class="prog-count">'+s.stage+' OF 8 STAGES</span>'
  +'<span class="prog-next">'+esc(nextLabel(s))+'</span></div>'
  +'<div class="bar">'+segs+'</div></div>';
}
function histFor(s,i){
 var h=s.history||{}, keys=['data','edited','photo','sentprint','printing','dispatch','delivered','received'];
 return h[keys[i]]||null;
}

/* ---------- card action (primary button) per workflow ---------- */
function cardAction(s){
 if(s.stage===8) return '<div class="received-stamp">'+ic('checkCircle')+'<span>RECEIVED · '+esc((s.history||{}).received||'')+'</span></div>';
 if(s.missing>0||s.status==='COMPLETE'){
  return '<div class="btn-row">'
   +'<button class="btn btn-soft" data-act="edit" data-id="'+s.id+'">'+ic('edit')+'Edit Profile</button>'
   +'<button class="btn btn-primary" data-act="sendprint" data-id="'+s.id+'">'+ic('send')+'Send Print</button></div>';
 }
 var A={PRINTING:['MARK DONE','printer','blue','markdone'],PRINTDONE:['SEND TRANSIT','truck','primary','sendtransit'],TRANSIT:['MARK DELIVERED','box','emerald','markdelivered'],DELIVERED:['MARK RECEIVED','checkCircle','primary','markreceived']};
 var a=A[s.status]||['MARK DONE','check','primary','markdone'];
 return '<button class="btn btn-'+a[2]+'" data-act="'+a[3]+'" data-id="'+s.id+'">'+ic(a[1])+a[0]+'</button>';
}
function statusNote(s){
 var h=s.history||{};
 if(s.stage===8) return 'Received at school on '+esc(h.received||'')+' by '+esc(s.receivedBy||'staff');
 if(s.status==='DELIVERED') return 'Delivered on '+esc(h.delivered||'')+' by '+esc(s.deliverBy||'vendor');
 if(s.status==='TRANSIT') return 'Packed & sent on '+esc(h.dispatch||'')+' · '+esc(s.track||'');
 if(s.status==='PRINTDONE') return 'Printing completed on '+esc(h.printing||'');
 if(s.status==='PRINTING') return 'Printing in progress since '+esc(h.printing||'');
 if(s.status==='SENT') return 'Sent for print on '+esc(h.sentprint||'');
 if(s.missing>0) return 'Please complete: '+missing(s).join(', ');
 return 'Please check and send print';
}
function handoverHTML(s){
 if(!s.track) return '';
 return '<div class="handover">'
  +'<div class="hv-row">'+ic('box')+'<div><b>'+esc(s.track)+'</b> · '+esc(s.vendor||'')+'</div></div>'
  +'<span class="live"><span class="ld"></span>'+esc(s.live||'')+'</span>'
  +(s.dispatchBy?'<div class="hv-row">'+ic('truck')+'<div>Dispatched by <b>'+esc(s.dispatchBy)+'</b></div></div>':'')
  +(s.deliverBy?'<div class="hv-row">'+ic('checkCircle')+'<div>Delivered by <b>'+esc(s.deliverBy)+'</b></div></div>':'')
  +(s.receivedBy?'<div class="hv-row">'+ic('user')+'<div>Received by <b>'+esc(s.receivedBy)+'</b></div></div>':'')
  +'</div>';
}

/* ---------- detail card (original Readdy style: 3-col + status bar) ---------- */
function cardHTML(s){
 var miss=s.missing>0?'<span class="miss-pill">'+ic('alert')+s.missing+' missing</span>':'';
 var av=s.photo?'<svg class="av" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="8" r="4"/><path d="M4 21v-1c0-4 3.6-6 8-6s8 2 8 6v1z"/></svg>':ic('user','av');
 var dob=s.dob?'<div class="frow">'+ic('cal')+'<span>'+esc(s.dob)+'</span></div>'
              :'<div class="frow unset">'+ic('cal')+'<span>D.O.B. not set</span></div>';
 var cfg=STATUS[s.status]||STATUS.COMPLETE;
 return '<article class="card" data-id="'+s.id+'" role="button" tabindex="0" aria-label="Open ID-card journey for '+esc(s.name)+'">'
  +'<div class="card-grid">'
  + '<div class="photo-col">'
  +  '<div class="photo'+(s.photo?' has':'')+'" data-act="photo" title="Tap to enlarge">'+av+'<span class="st-dot" style="background:'+stageDot(s)+'"></span></div>'
  +  '<span class="adm-pill">'+ic('cal')+esc(s.id)+'</span>'
  +  miss
  + '</div>'
  + '<div class="fields">'
  +  '<div class="name-row">'
  +   '<div class="name-box">'+esc(s.name)+'</div>'
  +   '<button class="ca-btn mute" data-act="menu" aria-label="More">'+ic('more')+'</button>'
  +  '</div>'
  +  dob
  +  '<div class="frow">'+ic('grad')+'<span>'+esc(s.cls)+'</span></div>'
  +  '<div class="frow">'+ic('user')+'<span>'+esc(s.father)+'</span></div>'
  +  '<div class="frow">'+ic('smile')+'<span>'+esc(s.mother)+'</span></div>'
  +  '<div class="frow">'+ic('phone')+'<a class="tel-link" href="tel:'+String(s.ph||'').replace(/[^0-9+]/g,'')+'">'+esc(s.ph)+'</a></div>'
  +  '<div class="frow addr">'+ic('pin')+'<span>'+esc(s.addr)+'</span></div>'
  + '</div>'
  + '<div class="action-col">'
  +  '<button class="ca-btn" data-act="call" aria-label="Call">'+ic('phone')+'</button>'
  +  '<button class="ca-btn wa" data-act="whatsapp" aria-label="WhatsApp">'+ic('whatsapp')+'</button>'
  +  '<button class="ca-btn msg" data-act="message" aria-label="Message">'+ic('message')+'</button>'
  +  '<button class="ca-btn sh" data-act="share" aria-label="Share">'+ic('share')+'</button>'
  + '</div>'
  + '</div>'
  + progressHTML(s)+handoverHTML(s)
  + '<div class="status">'
  +  '<div class="status-block tone-'+cfg.tone+'">'+ic(cfg.tone==='orange'?'alert':(cfg.tone==='red'?'alert':(s.stage===8?'checkCircle':(s.status==='TRANSIT'?'truck':'printer'))))
  +   '<div class="sb-txt"><div class="status-label">STATUS</div><div class="status-name">'+esc(cfg.label)+'</div></div></div>'
  +  '<div class="status-note">'+statusNote(s)+'</div>'
  +  '<div class="status-actions">'+cardAction(s)+'</div>'
  + '</div></article>';
}

/* ---------- compact wireframe card (matches reference dashboard-3.png) ---------- */
function compactCardHTML(s){
 var av=s.photo?'<svg class="wav-svg" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="8" r="4"/><path d="M4 21v-1c0-4 3.6-6 8-6s8 2 8 6v1z"/></svg>':ic('user','wav-svg');
 var cfg=STATUS[s.status]||STATUS.COMPLETE;
 var shortLabel={'PACKED AND IN TRANSIT':'IN TRANSIT'};
 var statusBox=(s.missing>0)
  ?'<span class="wstatus-badge warn">'+ic('alert')+'Incomplete • '+s.missing+' missing</span>'
  :'<span class="wstatus-badge ok">'+ic(cfg.tone==='orange'||cfg.tone==='red'?'alert':(s.stage===8?'checkCircle':(s.status==='TRANSIT'?'truck':'printer')))+esc(shortLabel[cfg.label]||cfg.label)+'</span>';
 function pb(act,ix,lbl){ return '<button class="wbtn send" data-act="'+act+'">'+ic(ix)+lbl+'</button>'; }
 var primaryBtn=(function(){
  switch(s.status){
   case 'PRINTING':  return pb('markdone','check','Mark Done');
   case 'PRINTDONE': return pb('sendtransit','send','Send Transit');
   case 'TRANSIT':   return pb('markdelivered','truck','Mark Delivered');
   case 'DELIVERED': return pb('markreceived','check','Mark Received');
   case 'RECEIVED':  return pb('requestedit','edit','Request Edit')+pb('reprint','refresh','Lost & Reprint');
   default:          return pb('sendprint','send','Send Print');
  }
 })();
 var actions=(s.status==='RECEIVED')
  ?'<div class="wbtn-col">'+primaryBtn+'</div>'
  :'<div class="wbtn-row">'
   +'<button class="wbtn edit" data-act="edit">'+ic('edit')+'Edit</button>'
   +'<button class="wbtn del" data-act="delete" title="Delete student">'+ic('trash')+'</button>'
   +primaryBtn
   +'</div>';
 return '<article class="wcard" data-id="'+s.id+'">'
  +'<div class="wav" data-act="photo" title="Tap to enlarge">'+av+'</div>'
  +'<div class="wcol-info">'
  + '<div class="wname">'+esc(s.name)+'</div>'
  + '<div class="wrow">'+ic('cal')+'<span>'+esc(s.id)+'</span><span class="wsep">|</span><span>Class '+esc(s.cls)+'</span></div>'
  + '<div class="wrow">'+ic('user')+'<span>Father: '+esc(s.father)+'</span></div>'
  + '<div class="wrow">'+ic('phone')+'<span>'+esc(s.ph)+'</span></div>'
  + statusBox
  +'</div>'
  +'<div class="wcol-icons">'
  +  '<button class="wav-icon call" data-act="call" aria-label="Call">'+ic('phone')+'</button>'
  +  '<button class="wav-icon msg" data-act="message" aria-label="Message">'+ic('message')+'</button>'
  +  '<button class="wav-icon wa" data-act="whatsapp" aria-label="WhatsApp">'+ic('whatsapp')+'</button>'
  +  '<button class="wav-icon sh" data-act="share" aria-label="Share">'+ic('share')+'</button>'
  +'</div>'
  +'<div class="wcol-act">'
  + '<div class="wprog-box">'+progressHTML(s)+'</div>'
  + actions
  +'</div>'
  +'</article>';
}
function totalStats(){
 var total=ROSTER.length, comp=0, inc=0;
 ROSTER.forEach(function(s){ if(s.missing>0) inc++; else comp++; });
 return {total:total, comp:comp, inc:inc};
}

window.EdumID_View={S:S,byId:byId,visible:visible,countFor:countFor,needActionCount:needActionCount,cardHTML:cardHTML,compactCardHTML:compactCardHTML,totalStats:totalStats,sortList:sortList,stageDot:stageDot,cardAction:cardAction,statusNote:statusNote,progressHTML:progressHTML,handoverHTML:handoverHTML,histFor:histFor};
})();
