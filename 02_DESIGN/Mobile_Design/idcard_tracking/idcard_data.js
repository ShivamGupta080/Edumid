/* ============================================================
   EdumID · Student ID Card — production, dispatch & handover
   Full 8-stage workflow (v1–v20 spec). Mock data only.
   Stages: Data Received → Profile Edited → Photo Added →
           Sent for Print → Printing Started → Dispatched by
           Vendor → Delivered by Vendor → Received at School
   ============================================================ */
(function(){
'use strict';

/* ---------- icon map (closed — undefined name = blank svg) ---------- */
var ICONS={
 menu:'<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>',
 search:'<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
 sort:'<line x1="3" y1="6" x2="13" y2="6"/><line x1="3" y1="12" x2="11" y2="12"/><line x1="3" y1="18" x2="9" y2="18"/><polyline points="17 8 17 18"/><polyline points="14 15 17 18 20 15"/>',
 filter:'<line x1="4" y1="6" x2="20" y2="6"/><line x1="7" y1="12" x2="17" y2="12"/><line x1="10" y1="18" x2="14" y2="18"/>',
 close:'<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
 back:'<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
 chevron:'<polyline points="6 9 12 15 18 9"/>',
 chevL:'<polyline points="15 18 9 12 15 6"/>', chevR:'<polyline points="9 18 15 12 9 6"/>',
 user:'<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
 cal:'<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
 grad:'<path d="M22 10L12 5 2 10l10 5 10-5z"/><path d="M6 12v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5"/>',
 smile:'<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/>',
 phone:'<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.9.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
 pin:'<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
 more:'<circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/><circle cx="5" cy="12" r="1.6"/>',
 edit:'<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4z"/>',
 trash:'<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
 send:'<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>',
 check:'<polyline points="20 6 9 17 4 12"/>',
 checkCircle:'<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
 printer:'<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
 truck:'<rect x="1" y="5" width="13" height="10" rx="1"/><path d="M14 8h4l3 3v4h-7z"/><circle cx="6" cy="18" r="1.5"/><circle cx="17" cy="18" r="1.5"/>',
 box:'<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><polyline points="3 8 12 13 21 8"/><line x1="12" y1="13" x2="12" y2="21"/>',
 camera:'<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
 share:'<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>',
 copy:'<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
 whatsapp:'<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>',
 message:'<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
 lock:'<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
 target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>',
 alert:'<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
 clock:'<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
 refresh:'<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
 list:'<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
 grid:'<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',
 zoom:'<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/>'
};
function ic(n,cls){return '<svg class="'+(cls||'')+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(ICONS[n]||'')+'</svg>';}

/* ---------- 8-stage definitions ---------- */
var STAGES=[
 {k:'data',    label:'Data Received'},
 {k:'edited',  label:'Profile Edited'},
 {k:'photo',   label:'Photo Added'},
 {k:'sentprint',label:'Sent for Print'},
 {k:'printing',label:'Printing Started'},
 {k:'dispatch',label:'Dispatched by Vendor'},
 {k:'delivered',label:'Delivered by Vendor'},
 {k:'received',label:'Received at School'}
];

/* ---------- helpers ---------- */
function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
function nowStamp(){
 var d=new Date(), M=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
 var t=d.toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit',hour12:true});
 return ('0'+d.getDate()).slice(-2)+'-'+M[d.getMonth()]+'-'+d.getFullYear()+' '+t;
}
function missingFields(s){
 var m=[]; if(!s.photo)m.push('Student Photo'); if(!s.dob)m.push('Date of Birth (D.O.B.)'); if(!s.ph)m.push('Phone Number');
 return m;
}

/* ---------- status config (badge text + tone) ---------- */
var STATUS={
 INCOMPLETE:{label:'PROFILE INCOMPLETE', tone:'orange'},
 NOPHOTO:   {label:'WITHOUT PHOTO',      tone:'red'},
 COMPLETE:  {label:'PROFILE COMPLETE!',  tone:'green'},
 EDITSENT:  {label:'EDIT SENT',          tone:'blue'},
 PRINTING:  {label:'IN PRINTING',        tone:'green'},
 PRINTDONE: {label:'PRINTING DONE',      tone:'blue'},
 TRANSIT:   {label:'PACKED AND IN TRANSIT', tone:'amber'},
 DELIVERED: {label:'DELIVERED',          tone:'emerald'},
 RECEIVED:  {label:'RECEIVED',           tone:'emerald'}
};

/* ---------- filter stages (chips / jump menu) ---------- */
var FILTERS=[
 {key:'all',        label:'All',           test:function(){return true;}},
 {key:'incomplete', label:'Incomplete',    test:function(s){return s.status==='INCOMPLETE'||s.status==='NOPHOTO'||s.missing>0;}},
 {key:'notprinted', label:'Not Printed',   test:function(s){return s.stage<4;}},
 {key:'printing',   label:'Printing',      test:function(s){return s.status==='PRINTING';}},
 {key:'printdone',  label:'Printing Done', test:function(s){return s.status==='PRINTDONE';}},
 {key:'transit',    label:'In Transit',    test:function(s){return s.status==='TRANSIT'||s.status==='DELIVERED';}},
 {key:'notreceived',label:'Not Received',  test:function(s){return s.stage<8;}},
 {key:'received',   label:'Received',      test:function(s){return s.stage===8;}}
];

/* ---------- mock roster (mirrors reference preview) ---------- */
var ROSTER=[
 {id:'ADM10126',name:'Ananya Sharma',   dob:null,        cls:'3 - B',father:'Nilesh Sharma',mother:'Kavita Sharma',ph:'87654 32109',addr:'45, Shanti Nagar, Airport Road, Jaipur - 302018',stage:3,status:'INCOMPLETE',photo:false,needAction:false,history:{data:'28-JUL-2025 09:10 AM',edited:'30-JUL-2025 01:22 PM',photo:null,sentprint:null}},
 {id:'ADM10127',name:'Yash Sharma',     dob:null,        cls:'1 - C',father:'Suresh Sharma',mother:'Neha Sharma', ph:'76543 21098',addr:'78, New Colony, Mansarovar, Jaipur - 302020',  stage:1,status:'NOPHOTO',   photo:false,needAction:false,history:{data:'28-JUL-2025 09:15 AM',edited:null}},
 {id:'ADM10130',name:'Priya Gupta',     dob:'05-01-2017',cls:'2 - A',father:'Amit Gupta',   mother:'Priya Gupta', ph:'93456 78901',addr:'55, Silver Street, Jhotwara, Jaipur - 302012', stage:3,status:'COMPLETE',  photo:true, needAction:false,history:{data:'29-JUL-2025 10:00 AM',edited:'29-JUL-2025 04:10 PM',photo:'29-JUL-2025 04:12 PM'}},
 {id:'ADM10125',name:'Shivam Sharma',   dob:'15-03-2015',cls:'5 - A',father:'Rajesh Sharma',mother:'Pooja Sharma',ph:'98765 43210',addr:'123, Green Park, Sunrise Road, Jaipur - 302001',stage:5,status:'PRINTING',  photo:true, needAction:false,vendor:'Shree Print Solutions',history:{data:'25-JUL-2025 08:30 AM',edited:'26-JUL-2025 11:00 AM',photo:'26-JUL-2025 11:05 AM',sentprint:'01-JUN-2025 08:00 AM',printing:'01-JUN-2025 08:08 AM'}},
 {id:'ADM10131',name:'Vikrant Chauhan', dob:'18-09-2012',cls:'7 - C',father:'Dinesh Chauhan',mother:'Meera Chauhan',ph:'95678 90123',addr:'9, Hilltop Colony, Vaishali Nagar, Jaipur - 302021',stage:5,status:'PRINTING',photo:true,needAction:false,vendor:'Shree Print Solutions',history:{data:'25-JUL-2025 08:40 AM',edited:'26-JUL-2025 12:00 PM',photo:'26-JUL-2025 12:03 PM',sentprint:'31-AUG-2025 09:40 AM',printing:'31-AUG-2025 09:45 AM'}},
 {id:'ADM10128',name:'Riya Patel',      dob:'22-07-2014',cls:'4 - A',father:'Mahesh Patel', mother:'Sunita Patel',ph:'99887 76655',addr:'12, Rose Garden, Civil Lines, Jaipur - 302006', stage:5,status:'PRINTDONE', photo:true, needAction:false,vendor:'Shree Print Solutions',history:{data:'25-JUL-2025 08:50 AM',edited:'26-JUL-2025 01:00 PM',photo:'26-JUL-2025 01:04 PM',sentprint:'20-AUG-2025 09:00 AM',printing:'20-AUG-2025 09:05 AM'}},
 {id:'ADM10129',name:'Arjun Mehta',     dob:'10-11-2013',cls:'6 - B',father:'Rohit Mehta',  mother:'Anita Mehta', ph:'91234 56789',addr:'88, Lake View, Malviya Nagar, Jaipur - 302017', stage:6,status:'TRANSIT',   photo:true, needAction:false,vendor:'Shree Print Logistics',track:'SPL-2025-08841',live:'In transit — Jaipur hub',dispatchBy:'Suresh Kumar (Delivery person)',history:{data:'24-JUL-2025 08:00 AM',edited:'25-JUL-2025 10:00 AM',photo:'25-JUL-2025 10:03 AM',sentprint:'15-AUG-2025 10:00 AM',printing:'15-AUG-2025 10:05 AM',dispatch:'30-AUG-2025 11:00 AM'}},
 {id:'ADM10132',name:'Karan Singh',     dob:'09-05-2011',cls:'8 - A',father:'Balbir Singh', mother:'Simran Kaur', ph:'98123 45670',addr:'21, Sector 4, Vidhyadhar Nagar, Jaipur - 302039',stage:7,status:'DELIVERED',photo:true,needAction:true,vendor:'Blue Dart Express',track:'BD-77120945',live:'Delivered — signed at school gate',dispatchBy:'Ramesh Yadav (Vendor staff)',deliverBy:'Mohan Lal (Delivery person)',history:{data:'22-JUL-2025 08:20 AM',edited:'23-JUL-2025 09:30 AM',photo:'23-JUL-2025 09:35 AM',sentprint:'10-AUG-2025 09:00 AM',printing:'10-AUG-2025 09:06 AM',dispatch:'18-SEP-2025 10:00 AM',delivered:'22-SEP-2025 11:45 AM'}},
 {id:'ADM10133',name:'Meera Nair',      dob:'27-02-2015',cls:'5 - B',father:'Suresh Nair',  mother:'Latha Nair',  ph:'97011 22334',addr:'7, Palm Grove, Vaishali Nagar, Jaipur - 302021',stage:8,status:'RECEIVED',  photo:true, needAction:false,vendor:'Blue Dart Express',track:'BD-88231007',live:'Delivered — signed at school gate',dispatchBy:'Blue Dart Express (Courier company)',deliverBy:'Ravi Shankar (Delivery person)',receivedBy:'Mrs. Anita Verma (Class Teacher)',history:{data:'20-JUL-2025 08:00 AM',edited:'21-JUL-2025 09:00 AM',photo:'21-JUL-2025 09:04 AM',sentprint:'05-AUG-2025 09:00 AM',printing:'05-AUG-2025 09:05 AM',dispatch:'12-SEP-2025 09:00 AM',delivered:'17-SEP-2025 09:00 AM',received:'17-SEP-2025 09:20 AM'}}
];

window.EdumID=window.EdumID||{};
window.EdumID.ic=ic; window.EdumID.esc=esc; window.EdumID.STAGES=STAGES;
window.EdumID.nowStamp=nowStamp; window.EdumID.missingFields=missingFields;
window.EdumID.STATUS=STATUS; window.EdumID.FILTERS=FILTERS; window.EdumID.ROSTER=ROSTER;
})();
