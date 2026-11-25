/* ==========================================================================
   Design & Proof Studio — embedded module (PR_ prefix, Principal)
   Ported from principal_design_proof_studio.html to the live M3 engine app.
   Uses the app's OWN M3 classes/helpers (card, btn, chip, field, list-item,
   stat-card, step-ind, pill, snackbar) so it inherits the shared seed theme.
   Business rules preserved 1:1 with the standalone prototype:
   - no default design; a student not matching exactly one rule = Unassigned
   - overlapping rules = Conflict, never silently prioritized
   - single-field rule (design + one Form Setting field + operator + values)
   - lock gate = objective pre-conditions AND Principal confirmations
   - locked project is immutable; changes go through change-request
   ========================================================================== */
function PR_studioInit() {
  state.PR_studio = {
    step: 'projects',           // projects|designs|rules|allocation|validation|proofs|approval|changes|history
    project: 'Annual ID Card 2026–27',
    projects: [
      { id:'p-annual', name:'Annual ID Card 2026–27', scope:'All campuses · Students', designs:5, status:'In review',  due:'15 Dec 2026', stat:'2,140 cards' },
      { id:'p-adm',    name:'New Admission Batch 2026', scope:'Selected campuses · New joiners', designs:3, status:'Draft', due:'30 Nov 2026', stat:'312 cards' },
      { id:'p-staff',  name:'Staff Identity Cards 2026', scope:'All campuses · Staff', designs:2, status:'Proofing', due:'10 Dec 2026', stat:'186 cards' }
    ],
    designs: [
      { id:'dora',  name:'Doraemon Fun',   cat:'Cartoon',  desc:'Playful illustrated identity for early years', color:'#4389ed', sel:false },
      { id:'blue',  name:'Classic Blue',   cat:'Standard', desc:'Clean geometric school identity',             color:'#315efb', sel:false },
      { id:'pink',  name:'Pink Elegance',  cat:'Premium',  desc:'Soft pink contemporary layout',               color:'#df7ca5', sel:false },
      { id:'green', name:'Eco Green',      cat:'Standard', desc:'Fresh green identity design',                 color:'#219b79', sel:false },
      { id:'gold',  name:'Royal Gold',     cat:'Premium',  desc:'Premium gold accent card',                    color:'#bd8b32', sel:false }
    ],
    rules: [], ruleSeq: 1,
    draft: { design:'', field:'Class', op:'in', values:[] },
    proofIdx: 0, proofQ: '', reviewed: {},
    confirm: { source:false, photos:false, layout:false },
    locked:false, version:0, requests:[], reqSeq:1
  };
}
/* ---- sample data (mock, illustrative counts) ---- */
function PR_stuClasses(){ return ['PG','LKG','UKG','1st','2nd','3rd','4th','5th','6th','7th','8th','9th','10th','11th','12th']; }
function PR_stuStudents(){ return PR_STUDIO_STUDENTS; }
var PR_STUDIO_STUDENTS = [
  ['Aarav Kumar','LKG','Male','Blue','School Bus'],['Anaya Sharma','UKG','Female','Red','Private'],
  ['Vivaan Singh','PG','Male','Green','School Bus'],['Diya Verma','1st','Female','Yellow','Walk-in'],
  ['Aditya Gupta','2nd','Male','Blue','School Bus'],['Myra Mishra','3rd','Female','Red','Private'],
  ['Reyansh Yadav','5th','Male','Green','School Bus'],['Saanvi Patel','8th','Female','Yellow','Walk-in'],
  ['Arjun Khan','10th','Male','Blue','School Bus'],['Ira Joshi','12th','Female','Yellow','Private'],
  ['Kabir Das','UKG','Male','Red','School Bus'],['Aadhya Roy','PG','Female','Green','Walk-in']
].map(function(a,i){ return { id:i+1, name:a[0], cls:a[1], gender:a[2], house:a[3], transport:a[4],
  route:'Route '+(i%3+1), club:['Science Club','Sports Club','Music Club'][i%3] }; });
var PR_STUDIO_FIELDS = { 'Class':PR_stuClasses(),'Gender':['Male','Female'],'House':['Blue','Red','Green','Yellow'],
  'Transport Type':['School Bus','Private','Walk-in'],'Route':['Route 1','Route 2','Route 3'],
  'Club Name':['Science Club','Sports Club','Music Club'] };
function PR_stuField(s,f){ return { Class:s.cls,Gender:s.gender,House:s.house,'Transport Type':s.transport,Route:s.route,'Club Name':s.club }[f]; }
function PR_stuDName(s){ return s; }
function PR_studioDesign(id){ var d=state.PR_studio.designs.filter(function(x){return x.id===id;})[0]; return d||null; }
function PR_studioDName(id){ var d=PR_studioDesign(id); return d?d.name:'Unassigned'; }
function PR_opLabel(o){ return ({in:'Is one of',eq:'Is equal to',neq:'Is not equal to',has:'Has any value',empty:'Is empty'})[o]||o; }
function PR_ruleMatch(s,r){
  var v=PR_stuField(s,r.field);
  if(r.op==='has') return v!=null&&String(v).trim()!=='';
  if(r.op==='empty') return v==null||String(v).trim()==='';
  if(r.op==='neq') return r.values.length===1&&v!==r.values[0];
  if(r.op==='eq') return r.values.length===1&&v===r.values[0];
  return r.op==='in'&&r.values.indexOf(v)>=0;
}
function PR_ruleStudents(r){ return PR_stuStudents().filter(function(s){ return PR_ruleMatch(s,r); }); }
function PR_alloc(s){
  var ms=state.PR_studio.rules.filter(function(r){ return PR_ruleMatch(s,r); });
  if(ms.length>1) return { conflict:true, design:null, source:'Conflict', sources:ms };
  if(ms.length===1) return { conflict:false, design:ms[0].design, source:'Rule', sources:ms };
  return { conflict:false, design:null, source:'Unassigned', sources:[] };
}
function PR_selectedDesigns(){ return state.PR_studio.designs.filter(function(d){ return d.sel; }); }
function PR_studioAllocAll(){ return PR_stuStudents().map(function(s){ return { s:s, a:PR_alloc(s) }; }); }

/* ---------- shared markup helpers (app-native classes) ---------- */
function PR_stuStat(val,label,icon){ return '<div class="stat-card"><div class="st-ic">'+ic(icon||'groups')+'</div><div class="st-val">'+val+'</div><div class="st-label">'+label+'</div></div>'; }
function PR_stuPill(text,kind){ return '<span class="pill '+(kind||'')+'"><span class="dot"></span>'+text+'</span>'; }
function PR_stuSteps(){
  var steps=[['projects','Project'],['designs','Designs'],['rules','Assign'],['allocation','Allocate'],['validation','Validate'],['proofs','Proofs'],['approval','Approve']];
  var cur=state.PR_studio.step, idx=steps.map(function(s){return s[0];}).indexOf(cur);
  return '<div class="step-ind" role="list" aria-label="Studio progress">'+steps.map(function(s,i){
    var st= i<idx?'done':(i===idx?'cur':'todo');
    return '<div class="step '+st+'" role="listitem"><span class="step-num">'+(i+1)+'</span><span class="step-lbl">'+s[1]+'</span></div>';
  }).join('')+'</div>';
}
function PR_stuSubNav(){
  var items=[['projects','Project'],['designs','Design library'],['rules','Assignments'],['allocation','Allocation'],['validation','Validation'],
             ['proofs','Proofs'],['approval','Approve &amp; lock'],['changes','Change requests'],['history','Version history']];
  var cur=state.PR_studio.step;
  return '<div class="stack horiz wrap gap-8" style="margin:0 0 14px">'+items.map(function(it){
    return '<button class="chip'+(cur===it[0]?' active':'')+'" data-act="PR-stu-step" data-step="'+it[0]+'">'+it[1]+'</button>';
  }).join('')+'</div>';
}
function PR_stuCardFront(d){
  return '<div class="id-mock"><div class="id-band" style="background:'+d.color+'">'+d.name.toUpperCase()+'</div>'+
    '<div class="id-photo"></div><div class="id-lines"><i></i><i></i><i></i></div></div>';
}
function PR_stuIdPreview(d){
  if(!d) return '';
  return '<div class="id-pair">'+PR_stuCardFront(d)+'<div class="id-mock back"><div class="id-lines"><i></i><i></i><i></i><i></i></div>'+
    '<div class="id-qr" style="border-color:'+d.color+'"></div></div></div>';
}
function PR_stuLockGate(){
  var S=state.PR_studio, alloc=PR_studioAllocAll(), sel=PR_selectedDesigns();
  var conflicts=alloc.some(function(x){ return x.a.conflict; });
  var unassigned=alloc.some(function(x){ return !x.a.conflict&&!x.a.design; });
  var exact=alloc.every(function(x){ return !x.a.conflict&&!!x.a.design&&sel.some(function(d){ return d.id===x.a.design; }); });
  var rulesValid=S.rules.length>0&&S.rules.every(function(r){ return sel.some(function(d){ return d.id===r.design; }); });
  var pre=[
    ['At least one design selected', sel.length>0],
    ['At least one assignment rule saved', S.rules.length>0],
    ['Every student has exactly one selected design', exact],
    ['No student allocation conflicts', !conflicts],
    ['No unassigned students', !unassigned],
    ['Every rule points to a selected design', rulesValid],
    ['Confirms source data &amp; Form Settings', S.confirm.source],
    ['Confirms student photos', S.confirm.photos],
    ['Confirms front/back layout', S.confirm.layout]
  ];
  var allOk=pre.every(function(p){ return p[1]; });
  var unmet=pre.filter(function(p){ return !p[1]; });
  return { pre:pre, allOk:allOk, unmet:unmet, conflicts:conflicts, unassigned:unassigned };
}

/* ---------- the screen ---------- */
function PR_screenStudio(){
  var S=state.PR_studio, body='';
  var head='<div class="screen-head"><h2 class="headline-small sh-title" style="margin:0">Design &amp; Proof Studio</h2>'+
    PR_stuPill(S.locked?('Locked · v'+S.version+'.0'):'Draft','ok')+'</div>'+
    '<p class="body-medium t-muted" style="margin:0 0 12px">Configure ID-card designs, assign them by Form Setting data, '+
    'review proofs and approve one authoritative project version.</p>';
  var steps=PR_stuSteps()+PR_stuSubNav();
  switch(S.step){
    case 'projects': body=PR_stuScreenProjects(); break;
    case 'designs': body=PR_stuScreenDesigns(); break;
    case 'rules':   body=PR_stuScreenRules();   break;
    case 'allocation': body=PR_stuScreenAllocation(); break;
    case 'validation': body=PR_stuScreenValidation(); break;
    case 'proofs':  body=PR_stuScreenProofs();  break;
    case 'approval':body=PR_stuScreenApproval();break;
    case 'changes': body=PR_stuScreenChanges(); break;
    case 'history': body=PR_stuScreenHistory(); break;
  }
  return '<section class="screen" data-screen="studio"><div class="content">'+head+steps+body+'</div></section>';
}

/* ---- Stage: Project selection (step 1) ---- */
function PR_stuProject(id){ return (state.PR_studio.projects||[]).filter(function(x){ return x.id===id; })[0]; }
function PR_stuScreenProjects(){
  var S=state.PR_studio;
  var cards=(S.projects||[]).map(function(p){
    var sel=p.name===S.project;
    return '<div class="card flat'+(sel?' selected':'')+'" style="border-color:'+(sel?'var(--md-primary)':'')+'">'
      +'<div class="title-medium" style="margin:0 0 4px">'+p.name+(sel?' <span class="pill ok">Selected</span>':'')+'</div>'
      +'<div class="body-small t-muted" style="margin:0 0 10px">'+p.scope+'</div>'
      +'<div class="stack horiz wrap gap-8" style="margin:0 0 12px">'
        +'<span class="chip">'+p.designs+' designs</span><span class="chip">'+p.status+'</span><span class="chip">Due '+p.due+'</span>'
      +'</div>'
      +'<div class="body-small t-muted" style="margin:0 0 12px">Estimated volume · '+p.stat+'</div>'
      +'<div class="stack horiz gap-8"><button class="btn'+(sel?' filled':' tonal')+'" data-act="PR-stu-select-project" data-id="'+p.id+'">'+(sel?'Continue to designs →':'Select project')+'</button></div>'
    +'</div>';
  }).join('');
  return '<div class="stack gap-12">'+cards
    +'<p class="body-small t-muted" style="margin:4px 0 0">Select the project you want to design, assign and approve. '
    +'Each project keeps its own designs, assignment rules and locked versions.</p></div>';
}

/* ---- Stage: Design library ---- */
function PR_stuScreenDesigns(){
  var S=state.PR_studio, sel=PR_selectedDesigns();
  var pj='<p class="body-small t-muted" style="margin:0 0 12px">Project · <b>'+S.project+'</b></p>';
  var cards=S.designs.map(function(d){
    return '<div class="card flat'+(d.sel?' selected':'')+'" style="border-color:'+(d.sel?'var(--md-primary)':'')+'">'+
      '<div class="id-pair">'+PR_stuIdPreview(d)+'</div>'+
      '<div class="title-medium" style="margin:10px 0 2px">'+d.name+' <span class="pill">'+d.cat+'</span></div>'+
      '<div class="body-small t-muted" style="margin:0 0 10px">'+d.desc+'</div>'+
      '<div class="stack horiz gap-8">'+
        '<button class="btn '+(d.sel?'tonal':'filled')+'" data-act="PR-stu-toggle-design" data-id="'+d.id+'">'+(d.sel?'✓ Selected':'Select')+'</button>'+
      '</div></div>';
  }).join('');
  var grid='<div class="stack gap-12">'+cards+'</div>';
  return '<div class="card flat"><div class="list-item"><span class="li-lead">'+ic('palette')+'</span>'+
      '<span class="title-medium">Design library</span>'+PR_stuPill(sel.length+' selected','ok')+'</div>'+
    '<p class="body-small t-muted" style="margin:0 0 12px">'+pj+'There is no default design. A student who does not match exactly one '+
    'assignment remains Unassigned and must be resolved before approval.</p></div>'+
    '<div class="studio-grid">'+grid+'</div>'+
    '<div class="stack horiz gap-8" style="margin-top:14px">'+
      '<button class="btn tonal" data-act="PR-stu-step" data-step="projects">← Projects</button>'+
      '<button class="btn filled" data-act="PR-stu-step" data-step="rules">Continue to assignments →</button></div>';
}

/* ---- Stage: Assignments (rule builder = primary surface) ---- */
function PR_stuDraftValues(){
  var S=state.PR_studio, d=S.draft, vals=PR_STUDIO_FIELDS[d.field]||[];
  if(d.op==='has'||d.op==='empty') return '<p class="body-small t-muted">No value needed for this operator.</p>';
  return '<div class="stack horiz wrap gap-8">'+vals.map(function(v){
    var on=d.values.indexOf(v)>=0;
    return '<button class="chip'+(on?' active':'')+'" data-act="PR-stu-draft-value" data-v="'+v+'">'+v+'</button>';
  }).join('')+'</div>';
}
function PR_stuDraftMatch(){
  var S=state.PR_studio, d=S.draft, sel=PR_selectedDesigns();
  var r={ design:d.design, field:d.field, op:d.op, values:d.values };
  if(!d.design||!sel.some(function(x){ return x.id===d.design; }))
    return '<p class="body-small t-muted">Select a project design first.</p>';
  var m=PR_ruleStudents(r);
  var conflicts=m.filter(function(s){ return S.rules.some(function(x){ return PR_ruleMatch(s,x); }); });
  var msg = m.length? ('Matches '+m.length+' sample student(s). Example: '+m[0].name+' · '+m[0].cls)
                    : 'No matching sample student.';
  var warn = conflicts.length? ('⚠ '+conflicts.length+' already match another rule — change values to avoid overlap.') : '';
  return '<div class="list-item"><span class="li-lead">'+ic('functions')+'</span><span>'+
      '<b class="title-medium">'+PR_studioDName(d.design)+'</b>'+
      '<div class="body-small t-muted">'+msg+'</div>'+
      (warn?'<div class="body-small" style="color:var(--md-error)">'+warn+'</div>':'')+
    '</span></div>';
}
function PR_stuScreenRules(){
  var S=state.PR_studio, sel=PR_selectedDesigns();
  var designOpts=sel.map(function(d){ return '<option value="'+d.id+'"'+(S.draft.design===d.id?' selected':'')+'>'+d.name+'</option>'; }).join('');
  var fieldOpts=Object.keys(PR_STUDIO_FIELDS).map(function(f){ return '<option'+(S.draft.field===f?' selected':'')+'>'+f+'</option>'; }).join('');
  var opOpts=[['in','Is one of'],['eq','Is equal to'],['neq','Is not equal to'],['has','Has any value'],['empty','Is empty']]
    .map(function(o){ return '<option value="'+o[0]+'"'+(S.draft.op===o[0]?' selected':'')+'>'+o[1]+'</option>'; }).join('');
  var builder=sel.length? (
    '<div class="field"><label class="body-small t-muted">1 · Design</label>'+
      '<select data-act="PR-stu-draft-design">'+designOpts+'</select></div>'+
    '<div class="field"><label class="body-small t-muted">2 · Form Setting field</label>'+
      '<select data-act="PR-stu-draft-field">'+fieldOpts+'</select></div>'+
    '<div class="field"><label class="body-small t-muted">3 · Operator</label>'+
      '<select data-act="PR-stu-draft-op">'+opOpts+'</select></div>'+
    '<div class="field"><label class="body-small t-muted">4 · Values</label>'+PR_stuDraftValues()+'</div>'+
    '<div class="card flat">'+PR_stuDraftMatch()+'</div>'+
    '<div class="stack horiz gap-8"><button class="btn filled" data-act="PR-stu-save-rule">Save assignment</button></div>'
  ) : '<p class="body-medium t-muted">Select one or more designs in the Design library first.</p>';
  var saved=S.rules.length? S.rules.map(function(r){
    return '<div class="list-item"><span class="li-lead">'+ic('assignment')+'</span><span>'+
        '<b class="title-medium">'+PR_studioDName(r.design)+'</b>'+
        '<div class="body-small t-muted">'+r.field+' · '+PR_opLabel(r.op)+' · '+(r.values.join(', ')||'—')+'</div>'+
        '<div class="body-small">'+PR_ruleStudents(r).length+' student(s)</div></span>'+
        '<button class="icon-btn" data-act="PR-stu-del-rule" data-id="'+r.id+'" aria-label="Remove rule">'+ic('delete')+'</button></div>';
  }).join('') : '<p class="body-medium t-muted">No assignments saved yet.</p>';
  return '<div class="card flat"><div class="list-item"><span class="li-lead">'+ic('rule')+'</span>'+
      '<span class="title-medium">Create a design assignment</span>'+PR_stuPill('Single-field','ok')+'</div>'+
    '<p class="body-small t-muted" style="margin:0 0 12px">One condition controls one design outcome. No priority; overlapping '+
    'rules are conflicts, never silently resolved.</p>'+builder+'</div>'+
    '<div class="card flat"><div class="list-item"><span class="li-lead">'+ic('list')+'</span>'+
      '<span class="title-medium">Saved assignments</span>'+PR_stuPill(S.rules.length+' rules')+'</div>'+saved+'</div>'+
    '<div class="stack horiz gap-8" style="margin-top:8px">'+
      '<button class="btn tonal" data-act="PR-stu-step" data-step="designs">← Designs</button>'+
      '<button class="btn filled" data-act="PR-stu-step" data-step="allocation">Review allocation →</button></div>';
}

/* ---- Stage: Allocation register ---- */
function PR_stuScreenAllocation(){
  var rows=PR_studioAllocAll(), sel=PR_selectedDesigns();
  var stats='<div class="stat-grid">'+
    PR_stuStat(rows.filter(function(x){ return x.a.source==='Rule'; }).length,'Rule matched','check_circle')+
    PR_stuStat(rows.filter(function(x){ return x.a.conflict; }).length,'Conflicts','report')+
    PR_stuStat(rows.filter(function(x){ return !x.a.conflict&&!x.a.design; }).length,'Unassigned','help')+
    '</div>';
  var table=rows.map(function(x){
    var kind=x.a.conflict?'err':(!x.a.design?'warn':'ok');
    var label=x.a.conflict?'Conflict':(!x.a.design?'Unassigned':'Allocated');
    return '<tr><td><b>'+x.s.name+'</b><div class="body-small t-muted">STU-'+String(x.s.id).padStart(4,'0')+'</div></td>'+
      '<td>'+x.s.cls+'</td><td>'+x.s.gender+'</td><td>'+x.s.house+'</td><td>'+x.s.transport+'</td>'+
      '<td>'+(x.a.conflict?'Multiple':PR_studioDName(x.a.design))+'</td>'+
      '<td>'+PR_stuPill(label,kind)+'</td></tr>';
  }).join('');
  return '<div class="card flat">'+stats+
    '<p class="body-small t-muted" style="margin:0 0 10px">Sample records shown. Each record represents 104 project students '+
    'for illustrative counts. Resolve all conflicts and unassigned before approval.</p></div>'+
    '<div class="card flat" style="overflow:auto"><table class="kv-table"><thead><tr>'+
    '<th>Student</th><th>Class</th><th>Gender</th><th>House</th><th>Transport</th><th>Design</th><th>Status</th>'+
    '</tr></thead><tbody>'+table+'</tbody></table></div>'+
    '<div class="stack horiz gap-8" style="margin-top:14px">'+
      '<button class="btn tonal" data-act="PR-stu-step" data-step="rules">← Assignments</button>'+
      '<button class="btn filled" data-act="PR-stu-step" data-step="validation">Continue to validation →</button></div>';
}

/* ---- Stage: Validation ---- */
function PR_stuScreenValidation(){
  var S=state.PR_studio, sel=PR_selectedDesigns(), alloc=PR_studioAllocAll();
  var conflicts=alloc.filter(function(x){ return x.a.conflict; }).length;
  var unassigned=alloc.filter(function(x){ return !x.a.conflict&&!x.a.design; }).length;
  var exact=alloc.every(function(x){ return !x.a.conflict&&!!x.a.design&&sel.some(function(d){ return d.id===x.a.design; }); });
  var rulesValid=S.rules.length>0&&S.rules.every(function(r){ return sel.some(function(d){ return d.id===r.design; }); });
  var checks=[
    ['At least one design selected', sel.length>0,'Select designs in the library.'],
    ['At least one assignment rule saved', S.rules.length>0,'Create explicit rules; there is no default.'],
    ['Every student has exactly one design', exact,'Each student must match exactly one rule.'],
    ['No overlapping assignments', conflicts===0,'Students matching 2+ rules are conflicts.'],
    ['No unassigned students', unassigned===0,'Every student must be allocated.'],
    ['Rules use selected designs', rulesValid,'Each rule must point to a selected design.'],
    ['Form Settings ↔ design mapping', sel.length>0,'Review the field mapping table.']
  ];
  var list=checks.map(function(c){
    return '<div class="list-item"><span class="li-lead">'+ic(c[1]?'check_circle':'error')+'</span><span>'+
      '<b class="title-medium">'+c[0]+'</b><div class="body-small t-muted">'+c[2]+'</div></span>'+
      PR_stuPill(c[1]?'Passed':'Pending',c[1]?'ok':'err')+'</div>';
  }).join('');
  return '<div class="card flat"><div class="list-item"><span class="li-lead">'+ic('fact_check')+'</span>'+
      '<span class="title-medium">Validation checklist</span></div>'+list+'</div>'+
    '<div class="stack horiz gap-8" style="margin-top:14px">'+
      '<button class="btn tonal" data-act="PR-stu-step" data-step="allocation">← Allocation</button>'+
      '<button class="btn filled" data-act="PR-stu-step" data-step="proofs">Continue to proofs →</button></div>';
}

/* ---- Stage: Proofs (optional) ---- */
function PR_stuScreenProofs(){
  var S=state.PR_studio, q=S.proofQ.toLowerCase();
  var list=PR_stuStudents().filter(function(s){ return s.name.toLowerCase().indexOf(q)>=0; });
  if(S.proofIdx>=list.length) S.proofIdx=0;
  var cur=list[S.proofIdx], a=cur?PR_alloc(cur):null, d=cur&&a.design?PR_studioDesign(a.design):null;
  var roster=list.map(function(s,i){
    return '<div class="list-item'+(i===S.proofIdx?' selected':'')+'" data-act="PR-stu-proof-pick" data-i="'+i+'">'+
      '<span><b>'+s.name+'</b><div class="body-small t-muted">'+s.cls+' · '+s.gender+'</div></span>'+
      (S.reviewed[s.id]?PR_stuPill('Reviewed','ok'):'')+'</div>';
  }).join('')||'<p class="body-medium t-muted">No students match.</p>';
  var canvas=cur? (d? PR_stuIdPreview(d) : '<p class="body-medium" style="color:var(--md-error)">'+
      (a.conflict?'Conflict — resolve before a proof can be generated.':'Unassigned — create a rule first.')+'</p>')
    : '<p class="body-medium t-muted">No student selected.</p>';
  return '<div class="card flat"><div class="field"><label class="body-small t-muted">Find student</label>'+
      '<input data-act="PR-stu-proof-search" placeholder="Name or admission no." value="'+S.proofQ+'"></div>'+
      '<div class="stack gap-4" style="max-height:260px;overflow:auto">'+roster+'</div></div>'+
    '<div class="card flat"><div class="list-item"><span class="li-lead">'+ic('badge')+'</span><span>'+
      '<b class="title-medium">'+(cur?cur.name:'—')+'</b>'+
      '<div class="body-small t-muted">'+(cur?(cur.cls+' · '+cur.gender+' · '+cur.house+' House · '+cur.transport):'')+'</div></span>'+
      (d?PR_stuPill(d.name,'ok'):(a&&a.conflict?PR_stuPill('Conflict','err'):PR_stuPill('Unassigned','warn')))+'</div>'+
      '<div class="id-pair" style="justify-content:center;margin:14px 0">'+canvas+'</div>'+
      '<div class="stack horiz gap-8">'+(cur?'<button class="btn tonal" data-act="PR-stu-proof-review">'+
        (S.reviewed[cur.id]?'Mark not reviewed':'Mark reviewed')+'</button>':'')+'</div>'+
      '<p class="body-small t-muted" style="margin:10px 0 0">Individual proof review is optional and does not block locking.</p></div>'+
    '<div class="stack horiz gap-8" style="margin-top:14px">'+
      '<button class="btn tonal" data-act="PR-stu-step" data-step="validation">← Validation</button>'+
      '<button class="btn filled" data-act="PR-stu-step" data-step="approval">Approve &amp; lock →</button></div>';
}

/* ---- Stage: Approve & lock ---- */
function PR_stuScreenApproval(){
  var S=state.PR_studio, g=PR_stuLockGate();
  var checks=g.pre.map(function(p){
    return '<label class="list-item"><span class="li-lead">'+ic(p[1]?'check_circle':'radio_button_unchecked')+'</span><span>'+
      '<b class="title-medium">'+p[0]+'</b></span></label>';
  }).join('');
  var confirms=['source','photos','layout'].map(function(k){
    var label={source:'I confirm source data &amp; Form Settings are correct.',photos:'I confirm student photos are present &amp; suitable.',layout:'I confirm front/back layout &amp; mapped fields.'}[k];
    return '<label class="list-item"><input type="checkbox" data-act="PR-stu-confirm" data-k="'+k+'"'+(S.confirm[k]?' checked':'')+'>'+
      '<span class="body-medium">'+label+'</span></label>';
  }).join('');
  var reasonLine = g.allOk? '' : '<p class="body-small t-muted" style="margin:8px 0 0">Lock disabled — resolve first: '+
      g.unmet.slice(0,2).map(function(p){ return p[0]; }).join('; ')+(g.unmet.length>2?' +'+(g.unmet.length-2)+' more':'')+'.</p>';
  return '<div class="card flat"><div class="list-item"><span class="li-lead">'+ic('lock')+'</span>'+
      '<span class="title-medium">Pre-lock requirements</span></div>'+checks+'</div>'+
    '<div class="card flat"><div class="list-item"><span class="li-lead">'+ic('verified')+'</span>'+
      '<span class="title-medium">Principal confirmations</span></div>'+confirms+
      '<p class="body-small t-muted" style="margin:8px 0 0">Reviewing every individual proof is optional.</p></div>'+
    '<div class="card flat"><button class="btn filled" style="width:100%" data-act="PR-stu-lock"'+(g.allOk&&!S.locked?'':' disabled')+'>'+
      (S.locked?'Project proof locked':'Approve &amp; lock project proof')+'</button>'+reasonLine+
      (S.locked?'<p class="body-small t-muted" style="margin:8px 0 0">Locked. Use change requests for revisions.</p>':'')+'</div>'+
    '<div class="stack horiz gap-8" style="margin-top:14px">'+
      '<button class="btn tonal" data-act="PR-stu-step" data-step="proofs">← Proofs</button>'+
      '<button class="btn filled" data-act="PR-stu-step" data-step="changes">Change requests →</button></div>';
}

/* ---- Stage: Change requests ---- */
function PR_stuScreenChanges(){
  var S=state.PR_studio;
  var list=S.requests.length? S.requests.map(function(r){
    return '<div class="list-item"><span class="li-lead">'+ic('history')+'</span><span>'+
      '<b class="title-medium">Request #'+r.id+' · '+r.type+'</b>'+
      '<div class="body-small t-muted">'+r.reason+' · '+r.scope+'</div></span>'+PR_stuPill(r.status,'warn')+'</div>';
  }).join('') : '<p class="body-medium t-muted">No change requests submitted.</p>';
  return '<div class="card flat"><div class="list-item"><span class="li-lead">'+ic('edit')+'</span>'+
      '<span class="title-medium">Submit a change request</span></div>'+
    '<p class="body-small t-muted" style="margin:0 0 12px">After lock, request changes instead of editing directly. '+
    'The Production Manager must approve before printing.</p>'+
    '<div class="field"><label class="body-small t-muted">What needs to change?</label>'+
      '<select data-act="PR-stu-cr-type"><option>Design layout or artwork</option><option>Student field mapping</option>'+
      '<option>Student allocation rule</option><option>Card text or data correction</option></select></div>'+
    '<div class="field"><label class="body-small t-muted">Reason and details</label>'+
      '<input data-act="PR-stu-cr-reason" placeholder="Describe the required change"></div>'+
    '<button class="btn filled" data-act="PR-stu-submit-cr">Submit to Production Manager</button></div>'+
    '<div class="card flat"><div class="list-item"><span class="li-lead">'+ic('history')+'</span>'+
      '<span class="title-medium">Request history</span></div>'+list+'</div>'+
    '<div class="stack horiz gap-8" style="margin-top:14px">'+
      '<button class="btn tonal" data-act="PR-stu-step" data-step="approval">← Approve &amp; lock</button>'+
      '<button class="btn filled" data-act="PR-stu-step" data-step="history">Version history →</button></div>';
}

/* ---- Stage: Version history ---- */
function PR_stuScreenHistory(){
  var S=state.PR_studio;
  var list=S.version? '<div class="list-item"><span class="li-lead">'+ic('check_circle')+'</span><span>'+
      '<b class="title-medium">Proof version '+S.version+'.0 locked</b>'+
      '<div class="body-small t-muted">Principal · Entire project scope</div></span>'+PR_stuPill('Active','ok')+'</div>'
    : '<p class="body-medium t-muted">No proof versions locked yet. Your draft configuration is being prepared.</p>';
  return '<div class="card flat"><div class="list-item"><span class="li-lead">'+ic('history')+'</span>'+
      '<span class="title-medium">Proof version history</span></div>'+
    '<p class="body-small t-muted" style="margin:0 0 10px">Trace design selections, assignment changes, approvals, '+
    'locks and controlled revisions.</p>'+list+'</div>'+
    '<div class="stack horiz gap-8" style="margin-top:14px">'+
      '<button class="btn tonal" data-act="PR-stu-step" data-step="changes">← Change requests</button></div>';
}

/* ---------- action handler (called from the app's handleAction) ---------- */
function PR_studioAction(act, el) {
  var S=state.PR_studio;
  /* Targeted refresh: repaint ONLY the studio section (no full-app rebuild).
     Full render() replays .screen's PR_ExprRise spring entrance + resets scroll,
     which read as a bounce on every sub-step tap. Surgical swap avoids both. */
  function rerender(){
    var scr=document.querySelector('[data-screen="studio"]');
    if(!scr){ render(); return; }
    var mainEl=document.querySelector('.main');
    var st=mainEl?mainEl.scrollTop:0;
    var focusId=document.activeElement&&document.activeElement.getAttribute&&document.activeElement.getAttribute('data-act');
    scr.outerHTML=PR_screenStudio();
    /* the freshly-inserted .screen would replay PR_ExprRise (the bounce) — cancel it */
    var fresh=document.querySelector('[data-screen="studio"]');
    if(fresh&&fresh.getAnimations){ fresh.getAnimations().forEach(function(a){ a.cancel(); }); }
    var nm=document.querySelector('.main'); if(nm) nm.scrollTop=st;
    if(focusId){ var f=document.querySelector('[data-act="'+focusId+'"]'); if(f&&f.focus) f.focus(); }
  }
  switch(act){
    case 'PR-stu-step':
      if(S.locked && ['designs','rules'].indexOf(el.dataset.step)>=0){ snackbar('Locked project — submit a change request'); return true; }
      S.step=el.dataset.step; rerender(); return true;
    case 'PR-stu-select-project':
      if(S.locked){ snackbar('Locked project — submit a change request'); return true; }
      var pr=PR_stuProject(el.dataset.id); if(!pr) return true;
      S.project=pr.name; S.step='designs'; snackbar('Project · '+pr.name); rerender(); return true;
    case 'PR-stu-toggle-design':
      if(S.locked){ snackbar('Locked project — submit a change request'); return true; }
      var d=PR_studioDesign(el.dataset.id); if(!d) return true;
      d.sel=!d.sel;
      if(!d.sel){ // cascade: drop rules targeting this design
        var before=S.rules.length;
        S.rules=S.rules.filter(function(r){ return r.design!==d.id; });
        if(S.draft.design===d.id) S.draft.design=PR_selectedDesigns()[0]?PR_selectedDesigns()[0].id:'';
        if(S.rules.length<before) snackbar('Design removed · '+before-S.rules.length+' linked rule(s) removed');
      } else { snackbar('Design selected'); }
      rerender(); return true;
    case 'PR-stu-draft-design': S.draft.design=el.value; rerender(); return true;
    case 'PR-stu-draft-field': S.draft.field=el.value; S.draft.values=[]; rerender(); return true;
    case 'PR-stu-draft-op': S.draft.op=el.value;
      if(['eq','neq'].indexOf(el.value)>=0) S.draft.values=S.draft.values.slice(0,1);
      rerender(); return true;
    case 'PR-stu-draft-value':
      var v=el.dataset.v;
      if(['eq','neq'].indexOf(S.draft.op)>=0) S.draft.values=[v];
      else { var i=S.draft.values.indexOf(v); if(i>=0) S.draft.values.splice(i,1); else S.draft.values.push(v); }
      rerender(); return true;
    case 'PR-stu-save-rule': {
      if(S.locked){ snackbar('Locked project — submit a change request'); return true; }
      var r={ design:S.draft.design, field:S.draft.field, op:S.draft.op, values:S.draft.values.slice() };
      if(!r.design||!PR_selectedDesigns().some(function(x){ return x.id===r.design; })){ snackbar('Select a project design first'); return true; }
      if(['has','empty'].indexOf(r.op)<0&&!r.values.length){ snackbar('Select at least one value'); return true; }
      if(['eq','neq'].indexOf(r.op)>=0&&r.values.length!==1){ snackbar('This operator needs exactly one value'); return true; }
      var overlap=PR_stuStudents().filter(function(s){ return PR_ruleMatch(s,r)&&S.rules.some(function(x){ return PR_ruleMatch(s,x); }); });
      if(overlap.length){ snackbar('Conflict: '+overlap.length+' student(s) already match another rule'); return true; }
      r.id=S.ruleSeq++; S.rules.push(r); S.draft.values=[];
      snackbar('Assignment saved'); rerender(); return true;
    }
    case 'PR-stu-del-rule':
      if(S.locked){ snackbar('Locked project — submit a change request'); return true; }
      S.rules=S.rules.filter(function(r){ return r.id!==+el.dataset.id; });
      snackbar('Assignment removed'); rerender(); return true;
    case 'PR-stu-proof-search': S.proofQ=el.value; S.proofIdx=0; rerender(); return true;
    case 'PR-stu-proof-pick': S.proofIdx=+el.dataset.i; rerender(); return true;
    case 'PR-stu-proof-review': {
      var list=PR_stuStudents().filter(function(s){ return s.name.toLowerCase().indexOf(S.proofQ.toLowerCase())>=0; });
      var cur=list[S.proofIdx]; if(!cur) return true;
      if(S.reviewed[cur.id]) delete S.reviewed[cur.id]; else S.reviewed[cur.id]=true;
      rerender(); return true;
    }
    case 'PR-stu-confirm': S.confirm[el.dataset.k]=el.checked; rerender(); return true;
    case 'PR-stu-lock': {
      var g=PR_stuLockGate();
      if(!g.allOk||S.locked){ snackbar('Lock unavailable — complete all requirements first'); return true; }
      S.locked=true; S.version++;
      snackbar('Project proof locked · v'+S.version+'.0'); rerender(); return true;
    }
    case 'PR-stu-cr-reason': S._crReason=el.value; return true;
    case 'PR-stu-cr-type': S._crType=el.value; return true;
    case 'PR-stu-submit-cr': {
      var reasonEl=document.querySelector("[data-act='PR-stu-cr-reason']");
      var typeEl=document.querySelector("[data-act='PR-stu-cr-type']");
      var reason=((reasonEl&&reasonEl.value)||S._crReason||'').trim();
      if(!reason){ snackbar('Enter the reason for this change request'); return true; }
      S.requests.push({ id:S.reqSeq++, type:(typeEl&&typeEl.value)||S._crType||'Design layout or artwork', reason:reason, scope:'Entire project', status:'Pending PM review' });
      S._crReason=''; if(reasonEl) reasonEl.value='';
      snackbar('Change request submitted'); rerender(); return true;
    }
  }
  return false;
}




