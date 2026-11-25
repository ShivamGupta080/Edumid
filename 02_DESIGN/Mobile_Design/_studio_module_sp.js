/* ==========================================================================
   Design & Proof Studio — embedded module (SP_ prefix, Principal)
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
/* Per-campus studio state (C22): each campus keeps its OWN projects, designs,
   assignment rules, allocation and locked version. state.SP_studioByCampus is a
   map keyed by campus code; SP_st() returns the entry for the active campus. */
function SP_studioInit() {
  state.SP_studioByCampus = {};
  /* Global project catalogue (each project belongs to one campus, C22). */
  state.SP_studioProjects = [
    { id:'p-annual',  campus:'GVPS_1', name:'Annual ID Card 2026–27', scope:'Main Campus · Students',    designs:5, status:'In review', due:'15 Dec 2026', stat:'431 cards' },
    { id:'p-adm',     campus:'GVPS_1', name:'New Admission Batch 2026', scope:'Main Campus · New joiners', designs:3, status:'Draft',   due:'30 Nov 2026', stat:'58 cards' },
    { id:'p-staff',   campus:'GVPS_2', name:'Staff Identity Cards 2026', scope:'Sector 21 Campus · Staff', designs:2, status:'Proofing', due:'10 Dec 2026', stat:'186 cards' },
    { id:'p-annual2', campus:'GVPS_2', name:'Annual ID Card 2026–27', scope:'Sector 21 Campus · Students', designs:5, status:'Draft',   due:'20 Dec 2026', stat:'312 cards' },
    { id:'p-annual3', campus:'GVPS_3', name:'Annual ID Card 2026–27', scope:'Rural Campus · Students',   designs:5, status:'In review', due:'18 Dec 2026', stat:'268 cards' }
  ];
  /* Campus-scoped design libraries — every campus starts from the full library. */
  function lib(){ return [
    { id:'dora',  name:'Doraemon Fun',   cat:'Cartoon',  desc:'Playful illustrated identity for early years', color:'#4389ed', sel:false },
    { id:'blue',  name:'Classic Blue',   cat:'Standard', desc:'Clean geometric school identity',             color:'#315efb', sel:false },
    { id:'pink',  name:'Pink Elegance',  cat:'Premium',  desc:'Soft pink contemporary layout',               color:'#df7ca5', sel:false },
    { id:'green', name:'Eco Green',      cat:'Standard', desc:'Fresh green identity design',                 color:'#219b79', sel:false },
    { id:'gold',  name:'Royal Gold',     cat:'Premium',  desc:'Premium gold accent card',                    color:'#bd8b32', sel:false }
  ]; }
  ['GVPS_1','GVPS_2','GVPS_3'].forEach(function(code){
    state.SP_studioByCampus[code] = {
      campus:code, step:'projects', projectId:null,
      designs:lib(), rules:[], ruleSeq:1,
      draft:{ design:'', field:'Class', op:'in', values:[] },
      proofIdx:0, proofQ:'', reviewed:{},
      confirm:{ source:false, photos:false, layout:false },
      locked:false, version:0, requests:[], reqSeq:1
    };
  });
}
/* Active campus studio (defaults to the first campus while in consolidated view). */
function SP_stActiveCampus(){
  return state.SP_campus!=='ALL' ? state.SP_campus : (state.SP_studioLastCampus||'GVPS_1');
}
function SP_st(){
  var code=SP_stActiveCampus();
  if(!state.SP_studioByCampus) SP_studioInit();
  var st=state.SP_studioByCampus[code];
  if(!st){ st=state.SP_studioByCampus[code]={ campus:code, step:'projects', projectId:null,
    designs:[], rules:[], ruleSeq:1, draft:{design:'',field:'Class',op:'in',values:[]},
    proofIdx:0, proofQ:'', reviewed:{}, confirm:{source:false,photos:false,layout:false},
    locked:false, version:0, requests:[], reqSeq:1 }; }
  return st;
}

/* ---- sample data (mock, illustrative counts) ---- */
function SP_stuClasses(){ return ['PG','LKG','UKG','1st','2nd','3rd','4th','5th','6th','7th','8th','9th','10th','11th','12th']; }
/* Per-campus rosters (C22: each campus has its own separate students). */
function SP_stuStudents(){
  var code=SP_stActiveCampus();
  return SP_STUDIO_STUDENTS.filter(function(s){ return s.campus===code; });
}
var SP_STUDIO_STUDENTS = [
  ['Aarav Kumar','LKG','Male','Blue','School Bus','GVPS_1'],['Anaya Sharma','UKG','Female','Red','Private','GVPS_1'],
  ['Vivaan Singh','PG','Male','Green','School Bus','GVPS_1'],['Diya Verma','1st','Female','Yellow','Walk-in','GVPS_1'],
  ['Aditya Gupta','2nd','Male','Blue','School Bus','GVPS_2'],['Myra Mishra','3rd','Female','Red','Private','GVPS_2'],
  ['Reyansh Yadav','5th','Male','Green','School Bus','GVPS_2'],['Saanvi Patel','8th','Female','Yellow','Walk-in','GVPS_2'],
  ['Arjun Khan','10th','Male','Blue','School Bus','GVPS_3'],['Ira Joshi','12th','Female','Yellow','Private','GVPS_3'],
  ['Kabir Das','UKG','Male','Red','School Bus','GVPS_3'],['Aadhya Roy','PG','Female','Green','Walk-in','GVPS_3']
].map(function(a,i){ return { id:i+1, name:a[0], cls:a[1], gender:a[2], house:a[3], transport:a[4], campus:a[5],
  route:'Route '+(i%3+1), club:['Science Club','Sports Club','Music Club'][i%3] }; });
var SP_STUDIO_FIELDS = { 'Class':SP_stuClasses(),'Gender':['Male','Female'],'House':['Blue','Red','Green','Yellow'],
  'Transport Type':['School Bus','Private','Walk-in'],'Route':['Route 1','Route 2','Route 3'],
  'Club Name':['Science Club','Sports Club','Music Club'] };
function SP_stuField(s,f){ return { Class:s.cls,Gender:s.gender,House:s.house,'Transport Type':s.transport,Route:s.route,'Club Name':s.club }[f]; }
function SP_stuDName(s){ return s; }
function SP_studioDesign(id){ var d=SP_st().designs.filter(function(x){return x.id===id;})[0]; return d||null; }
function SP_studioDName(id){ var d=SP_studioDesign(id); return d?d.name:'Unassigned'; }
function SP_opLabel(o){ return ({in:'Is one of',eq:'Is equal to',neq:'Is not equal to',has:'Has any value',empty:'Is empty'})[o]||o; }
function SP_ruleMatch(s,r){
  var v=SP_stuField(s,r.field);
  if(r.op==='has') return v!=null&&String(v).trim()!=='';
  if(r.op==='empty') return v==null||String(v).trim()==='';
  if(r.op==='neq') return r.values.length===1&&v!==r.values[0];
  if(r.op==='eq') return r.values.length===1&&v===r.values[0];
  return r.op==='in'&&r.values.indexOf(v)>=0;
}
function SP_ruleStudents(r){ return SP_stuStudents().filter(function(s){ return SP_ruleMatch(s,r); }); }
function SP_alloc(s){
  var ms=SP_st().rules.filter(function(r){ return SP_ruleMatch(s,r); });
  if(ms.length>1) return { conflict:true, design:null, source:'Conflict', sources:ms };
  if(ms.length===1) return { conflict:false, design:ms[0].design, source:'Rule', sources:ms };
  return { conflict:false, design:null, source:'Unassigned', sources:[] };
}
function SP_selectedDesigns(){ return SP_st().designs.filter(function(d){ return d.sel; }); }
function SP_studioAllocAll(){ return SP_stuStudents().map(function(s){ return { s:s, a:SP_alloc(s) }; }); }

/* ---------- shared markup helpers (app-native classes) ---------- */
function SP_stuStat(val,label,icon){ return '<div class="stat-card"><div class="st-ic">'+ic(icon||'groups')+'</div><div class="st-val">'+val+'</div><div class="st-label">'+label+'</div></div>'; }
function SP_stuPill(text,kind){ return '<span class="pill '+(kind||'')+'"><span class="dot"></span>'+text+'</span>'; }
function SP_stuSteps(){
  var steps=[['projects','Project'],['designs','Designs'],['rules','Assign'],['allocation','Allocate'],['validation','Validate'],['proofs','Proofs'],['approval','Approve']];
  var cur=SP_st().step, idx=steps.map(function(s){return s[0];}).indexOf(cur);
  return '<div class="step-ind" role="list" aria-label="Studio progress">'+steps.map(function(s,i){
    var st= i<idx?'done':(i===idx?'cur':'todo');
    return '<div class="step '+st+'" role="listitem"><span class="step-num">'+(i+1)+'</span><span class="step-lbl">'+s[1]+'</span></div>';
  }).join('')+'</div>';
}
function SP_stuSubNav(){
  var items=[['projects','Project'],['designs','Design library'],['rules','Assignments'],['allocation','Allocation'],['validation','Validation'],
             ['proofs','Proofs'],['approval','Approve &amp; lock'],['changes','Change requests'],['history','Version history']];
  var cur=SP_st().step;
  return '<div class="stack horiz wrap gap-8" style="margin:0 0 14px">'+items.map(function(it){
    return '<button class="chip'+(cur===it[0]?' active':'')+'" data-act="SP-stu-step" data-step="'+it[0]+'">'+it[1]+'</button>';
  }).join('')+'</div>';
}
function SP_stuCardFront(d){
  return '<div class="id-mock"><div class="id-band" style="background:'+d.color+'">'+d.name.toUpperCase()+'</div>'+
    '<div class="id-photo"></div><div class="id-lines"><i></i><i></i><i></i></div></div>';
}
function SP_stuIdPreview(d){
  if(!d) return '';
  return '<div class="id-pair">'+SP_stuCardFront(d)+'<div class="id-mock back"><div class="id-lines"><i></i><i></i><i></i><i></i></div>'+
    '<div class="id-qr" style="border-color:'+d.color+'"></div></div></div>';
}
function SP_stuLockGate(){
  var S=SP_st(), alloc=SP_studioAllocAll(), sel=SP_selectedDesigns();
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
function SP_screenStudio(){
  var S=SP_st(), body='';
  var head='<div class="screen-head"><h2 class="headline-small sh-title" style="margin:0">Design &amp; Proof Studio</h2>'+
    SP_stuPill(S.locked?('Locked · v'+S.version+'.0'):'Draft','ok')+'</div>'+
    '<p class="body-medium t-muted" style="margin:0 0 12px">Configure ID-card designs, assign them by Form Setting data, '+
    'review proofs and approve one authoritative project version.</p>';
  var steps=SP_stuSteps()+SP_stuSubNav();
  switch(S.step){
    case 'projects': body=SP_stuScreenProjects(); break;
    case 'designs': body=SP_stuScreenDesigns(); break;
    case 'rules':   body=SP_stuScreenRules();   break;
    case 'allocation': body=SP_stuScreenAllocation(); break;
    case 'validation': body=SP_stuScreenValidation(); break;
    case 'proofs':  body=SP_stuScreenProofs();  break;
    case 'approval':body=SP_stuScreenApproval();break;
    case 'changes': body=SP_stuScreenChanges(); break;
    case 'history': body=SP_stuScreenHistory(); break;
  }
  return '<section class="screen" data-screen="studio"><div class="content">'+head+steps+body+'</div></section>';
}

/* ---- Stage: Project selection (step 1) ---- */
function SP_stuProject(id){ return (state.SP_studioProjects||[]).filter(function(x){ return x.id===id; })[0]; }
/* Campus scope helpers — the studio follows the app's global campus switcher
   (state.SP_campus: 'ALL' = consolidated across campuses, else a single GVPS_N).
   Per D-019 the Super Principal may see all campuses; per C22 each campus keeps
   its own independent designs, rules and locked versions. */
function SP_stuScopeProjects(){
  var sc=state.SP_campus;
  return (state.SP_studioProjects||[]).filter(function(p){ return sc==='ALL' || p.campus===sc; });
}
function SP_stuScopeBanner(){
  var sc=state.SP_campus;
  var chips=SP_CAMPUSES.map(function(c){
    return '<button class="chip'+(sc===c.code?' active':'')+'" data-sp-scope="'+c.code+'">'+c.code+'</button>';
  }).join('');
  return '<div class="card flat" style="margin:0 0 12px">'
    +'<div class="list-item"><span class="li-lead">'+ic('apartment')+'</span>'
      +'<div style="flex:1;min-width:0"><div class="title-medium">'+SP_scopeName()+'</div>'
      +'<div class="body-small t-muted">'+(sc==='ALL'
          ?'Consolidated view · pick a campus to design for that school'
          :'Designing for this campus only')+'</div></div></div>'
    +'<div class="stack horiz wrap gap-8" style="margin-top:10px">'
      +'<button class="chip'+(sc==='ALL'?' active':'')+'" data-sp-scope="ALL">All</button>'+chips
    +'</div></div>';
}
function SP_stuScreenProjects(){
  var S=SP_st();
  var list=SP_stuScopeProjects();
  var cards=list.map(function(p){
    var sel=p.id===S.projectId;
    return '<div class="card flat'+(sel?' selected':'')+'" style="border-color:'+(sel?'var(--md-primary)':'')+'">'
      +'<div class="title-medium" style="margin:0 0 4px">'+p.name+(sel?' <span class="pill ok">Selected</span>':'')+'</div>'
      +'<div class="body-small t-muted" style="margin:0 0 10px">'+p.scope+'</div>'
      +'<div class="stack horiz wrap gap-8" style="margin:0 0 12px">'
        +'<span class="chip">'+p.designs+' designs</span><span class="chip">'+p.status+'</span><span class="chip">Due '+p.due+'</span>'
      +'</div>'
      +'<div class="body-small t-muted" style="margin:0 0 12px">Estimated volume · '+p.stat+'</div>'
      +'<div class="stack horiz gap-8"><button class="btn'+(sel?' filled':' tonal')+'" data-act="SP-stu-select-project" data-id="'+p.id+'">'+(sel?'Continue to designs →':'Select project')+'</button></div>'
    +'</div>';
  }).join('');
  var empty='<div class="card flat"><div class="body-medium t-muted">No design projects for this campus yet.</div></div>';
  return '<div class="stack gap-12">'+SP_stuScopeBanner()
    +(cards||empty)
    +'<p class="body-small t-muted" style="margin:4px 0 0">Select the project you want to design, assign and approve. '
    +'Each campus keeps its own projects, designs, assignment rules and locked versions.</p></div>';
}

/* ---- Stage: Design library ---- */
function SP_stuScreenDesigns(){
  var S=SP_st(), sel=SP_selectedDesigns();
  var pj='<p class="body-small t-muted" style="margin:0 0 12px">Project · <b>'+S.project+'</b></p>';
  var cards=S.designs.map(function(d){
    return '<div class="card flat'+(d.sel?' selected':'')+'" style="border-color:'+(d.sel?'var(--md-primary)':'')+'">'+
      '<div class="id-pair">'+SP_stuIdPreview(d)+'</div>'+
      '<div class="title-medium" style="margin:10px 0 2px">'+d.name+' <span class="pill">'+d.cat+'</span></div>'+
      '<div class="body-small t-muted" style="margin:0 0 10px">'+d.desc+'</div>'+
      '<div class="stack horiz gap-8">'+
        '<button class="btn '+(d.sel?'tonal':'filled')+'" data-act="SP-stu-toggle-design" data-id="'+d.id+'">'+(d.sel?'✓ Selected':'Select')+'</button>'+
      '</div></div>';
  }).join('');
  var grid='<div class="stack gap-12">'+cards+'</div>';
  return '<div class="card flat"><div class="list-item"><span class="li-lead">'+ic('palette')+'</span>'+
      '<span class="title-medium">Design library</span>'+SP_stuPill(sel.length+' selected','ok')+'</div>'+
    '<p class="body-small t-muted" style="margin:0 0 12px">'+pj+'There is no default design. A student who does not match exactly one '+
    'assignment remains Unassigned and must be resolved before approval.</p></div>'+
    '<div class="studio-grid">'+grid+'</div>'+
    '<div class="stack horiz gap-8" style="margin-top:14px">'+
      '<button class="btn tonal" data-act="SP-stu-step" data-step="projects">← Projects</button>'+
      '<button class="btn filled" data-act="SP-stu-step" data-step="rules">Continue to assignments →</button></div>';
}

/* ---- Stage: Assignments (rule builder = primary surface) ---- */
function SP_stuDraftValues(){
  var S=SP_st(), d=S.draft, vals=SP_STUDIO_FIELDS[d.field]||[];
  if(d.op==='has'||d.op==='empty') return '<p class="body-small t-muted">No value needed for this operator.</p>';
  return '<div class="stack horiz wrap gap-8">'+vals.map(function(v){
    var on=d.values.indexOf(v)>=0;
    return '<button class="chip'+(on?' active':'')+'" data-act="SP-stu-draft-value" data-v="'+v+'">'+v+'</button>';
  }).join('')+'</div>';
}
function SP_stuDraftMatch(){
  var S=SP_st(), d=S.draft, sel=SP_selectedDesigns();
  var r={ design:d.design, field:d.field, op:d.op, values:d.values };
  if(!d.design||!sel.some(function(x){ return x.id===d.design; }))
    return '<p class="body-small t-muted">Select a project design first.</p>';
  var m=SP_ruleStudents(r);
  var conflicts=m.filter(function(s){ return S.rules.some(function(x){ return SP_ruleMatch(s,x); }); });
  var msg = m.length? ('Matches '+m.length+' sample student(s). Example: '+m[0].name+' · '+m[0].cls)
                    : 'No matching sample student.';
  var warn = conflicts.length? ('⚠ '+conflicts.length+' already match another rule — change values to avoid overlap.') : '';
  return '<div class="list-item"><span class="li-lead">'+ic('functions')+'</span><span>'+
      '<b class="title-medium">'+SP_studioDName(d.design)+'</b>'+
      '<div class="body-small t-muted">'+msg+'</div>'+
      (warn?'<div class="body-small" style="color:var(--md-error)">'+warn+'</div>':'')+
    '</span></div>';
}
function SP_stuScreenRules(){
  var S=SP_st(), sel=SP_selectedDesigns();
  var designOpts=sel.map(function(d){ return '<option value="'+d.id+'"'+(S.draft.design===d.id?' selected':'')+'>'+d.name+'</option>'; }).join('');
  var fieldOpts=Object.keys(SP_STUDIO_FIELDS).map(function(f){ return '<option'+(S.draft.field===f?' selected':'')+'>'+f+'</option>'; }).join('');
  var opOpts=[['in','Is one of'],['eq','Is equal to'],['neq','Is not equal to'],['has','Has any value'],['empty','Is empty']]
    .map(function(o){ return '<option value="'+o[0]+'"'+(S.draft.op===o[0]?' selected':'')+'>'+o[1]+'</option>'; }).join('');
  var builder=sel.length? (
    '<div class="field"><label class="body-small t-muted">1 · Design</label>'+
      '<select data-act="SP-stu-draft-design">'+designOpts+'</select></div>'+
    '<div class="field"><label class="body-small t-muted">2 · Form Setting field</label>'+
      '<select data-act="SP-stu-draft-field">'+fieldOpts+'</select></div>'+
    '<div class="field"><label class="body-small t-muted">3 · Operator</label>'+
      '<select data-act="SP-stu-draft-op">'+opOpts+'</select></div>'+
    '<div class="field"><label class="body-small t-muted">4 · Values</label>'+SP_stuDraftValues()+'</div>'+
    '<div class="card flat">'+SP_stuDraftMatch()+'</div>'+
    '<div class="stack horiz gap-8"><button class="btn filled" data-act="SP-stu-save-rule">Save assignment</button></div>'
  ) : '<p class="body-medium t-muted">Select one or more designs in the Design library first.</p>';
  var saved=S.rules.length? S.rules.map(function(r){
    return '<div class="list-item"><span class="li-lead">'+ic('assignment')+'</span><span>'+
        '<b class="title-medium">'+SP_studioDName(r.design)+'</b>'+
        '<div class="body-small t-muted">'+r.field+' · '+SP_opLabel(r.op)+' · '+(r.values.join(', ')||'—')+'</div>'+
        '<div class="body-small">'+SP_ruleStudents(r).length+' student(s)</div></span>'+
        '<button class="icon-btn" data-act="SP-stu-del-rule" data-id="'+r.id+'" aria-label="Remove rule">'+ic('delete')+'</button></div>';
  }).join('') : '<p class="body-medium t-muted">No assignments saved yet.</p>';
  return '<div class="card flat"><div class="list-item"><span class="li-lead">'+ic('rule')+'</span>'+
      '<span class="title-medium">Create a design assignment</span>'+SP_stuPill('Single-field','ok')+'</div>'+
    '<p class="body-small t-muted" style="margin:0 0 12px">One condition controls one design outcome. No priority; overlapping '+
    'rules are conflicts, never silently resolved.</p>'+builder+'</div>'+
    '<div class="card flat"><div class="list-item"><span class="li-lead">'+ic('list')+'</span>'+
      '<span class="title-medium">Saved assignments</span>'+SP_stuPill(S.rules.length+' rules')+'</div>'+saved+'</div>'+
    '<div class="stack horiz gap-8" style="margin-top:8px">'+
      '<button class="btn tonal" data-act="SP-stu-step" data-step="designs">← Designs</button>'+
      '<button class="btn filled" data-act="SP-stu-step" data-step="allocation">Review allocation →</button></div>';
}

/* ---- Stage: Allocation register ---- */
function SP_stuScreenAllocation(){
  var rows=SP_studioAllocAll(), sel=SP_selectedDesigns();
  var stats='<div class="stat-grid">'+
    SP_stuStat(rows.filter(function(x){ return x.a.source==='Rule'; }).length,'Rule matched','check_circle')+
    SP_stuStat(rows.filter(function(x){ return x.a.conflict; }).length,'Conflicts','report')+
    SP_stuStat(rows.filter(function(x){ return !x.a.conflict&&!x.a.design; }).length,'Unassigned','help')+
    '</div>';
  var table=rows.map(function(x){
    var kind=x.a.conflict?'err':(!x.a.design?'warn':'ok');
    var label=x.a.conflict?'Conflict':(!x.a.design?'Unassigned':'Allocated');
    return '<tr><td><b>'+x.s.name+'</b><div class="body-small t-muted">STU-'+String(x.s.id).padStart(4,'0')+'</div></td>'+
      '<td>'+x.s.cls+'</td><td>'+x.s.gender+'</td><td>'+x.s.house+'</td><td>'+x.s.transport+'</td>'+
      '<td>'+(x.a.conflict?'Multiple':SP_studioDName(x.a.design))+'</td>'+
      '<td>'+SP_stuPill(label,kind)+'</td></tr>';
  }).join('');
  return '<div class="card flat">'+stats+
    '<p class="body-small t-muted" style="margin:0 0 10px">Sample records shown. Each record represents 104 project students '+
    'for illustrative counts. Resolve all conflicts and unassigned before approval.</p></div>'+
    '<div class="card flat" style="overflow:auto"><table class="kv-table"><thead><tr>'+
    '<th>Student</th><th>Class</th><th>Gender</th><th>House</th><th>Transport</th><th>Design</th><th>Status</th>'+
    '</tr></thead><tbody>'+table+'</tbody></table></div>'+
    '<div class="stack horiz gap-8" style="margin-top:14px">'+
      '<button class="btn tonal" data-act="SP-stu-step" data-step="rules">← Assignments</button>'+
      '<button class="btn filled" data-act="SP-stu-step" data-step="validation">Continue to validation →</button></div>';
}

/* ---- Stage: Validation ---- */
function SP_stuScreenValidation(){
  var S=SP_st(), sel=SP_selectedDesigns(), alloc=SP_studioAllocAll();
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
      SP_stuPill(c[1]?'Passed':'Pending',c[1]?'ok':'err')+'</div>';
  }).join('');
  return '<div class="card flat"><div class="list-item"><span class="li-lead">'+ic('fact_check')+'</span>'+
      '<span class="title-medium">Validation checklist</span></div>'+list+'</div>'+
    '<div class="stack horiz gap-8" style="margin-top:14px">'+
      '<button class="btn tonal" data-act="SP-stu-step" data-step="allocation">← Allocation</button>'+
      '<button class="btn filled" data-act="SP-stu-step" data-step="proofs">Continue to proofs →</button></div>';
}

/* ---- Stage: Proofs (optional) ---- */
function SP_stuScreenProofs(){
  var S=SP_st(), q=S.proofQ.toLowerCase();
  var list=SP_stuStudents().filter(function(s){ return s.name.toLowerCase().indexOf(q)>=0; });
  if(S.proofIdx>=list.length) S.proofIdx=0;
  var cur=list[S.proofIdx], a=cur?SP_alloc(cur):null, d=cur&&a.design?SP_studioDesign(a.design):null;
  var roster=list.map(function(s,i){
    return '<div class="list-item'+(i===S.proofIdx?' selected':'')+'" data-act="SP-stu-proof-pick" data-i="'+i+'">'+
      '<span><b>'+s.name+'</b><div class="body-small t-muted">'+s.cls+' · '+s.gender+'</div></span>'+
      (S.reviewed[s.id]?SP_stuPill('Reviewed','ok'):'')+'</div>';
  }).join('')||'<p class="body-medium t-muted">No students match.</p>';
  var canvas=cur? (d? SP_stuIdPreview(d) : '<p class="body-medium" style="color:var(--md-error)">'+
      (a.conflict?'Conflict — resolve before a proof can be generated.':'Unassigned — create a rule first.')+'</p>')
    : '<p class="body-medium t-muted">No student selected.</p>';
  return '<div class="card flat"><div class="field"><label class="body-small t-muted">Find student</label>'+
      '<input data-act="SP-stu-proof-search" placeholder="Name or admission no." value="'+S.proofQ+'"></div>'+
      '<div class="stack gap-4" style="max-height:260px;overflow:auto">'+roster+'</div></div>'+
    '<div class="card flat"><div class="list-item"><span class="li-lead">'+ic('badge')+'</span><span>'+
      '<b class="title-medium">'+(cur?cur.name:'—')+'</b>'+
      '<div class="body-small t-muted">'+(cur?(cur.cls+' · '+cur.gender+' · '+cur.house+' House · '+cur.transport):'')+'</div></span>'+
      (d?SP_stuPill(d.name,'ok'):(a&&a.conflict?SP_stuPill('Conflict','err'):SP_stuPill('Unassigned','warn')))+'</div>'+
      '<div class="id-pair" style="justify-content:center;margin:14px 0">'+canvas+'</div>'+
      '<div class="stack horiz gap-8">'+(cur?'<button class="btn tonal" data-act="SP-stu-proof-review">'+
        (S.reviewed[cur.id]?'Mark not reviewed':'Mark reviewed')+'</button>':'')+'</div>'+
      '<p class="body-small t-muted" style="margin:10px 0 0">Individual proof review is optional and does not block locking.</p></div>'+
    '<div class="stack horiz gap-8" style="margin-top:14px">'+
      '<button class="btn tonal" data-act="SP-stu-step" data-step="validation">← Validation</button>'+
      '<button class="btn filled" data-act="SP-stu-step" data-step="approval">Approve &amp; lock →</button></div>';
}

/* ---- Stage: Approve & lock ---- */
function SP_stuScreenApproval(){
  var S=SP_st(), g=SP_stuLockGate();
  var checks=g.pre.map(function(p){
    return '<label class="list-item"><span class="li-lead">'+ic(p[1]?'check_circle':'radio_button_unchecked')+'</span><span>'+
      '<b class="title-medium">'+p[0]+'</b></span></label>';
  }).join('');
  var confirms=['source','photos','layout'].map(function(k){
    var label={source:'I confirm source data &amp; Form Settings are correct.',photos:'I confirm student photos are present &amp; suitable.',layout:'I confirm front/back layout &amp; mapped fields.'}[k];
    return '<label class="list-item"><input type="checkbox" data-act="SP-stu-confirm" data-k="'+k+'"'+(S.confirm[k]?' checked':'')+'>'+
      '<span class="body-medium">'+label+'</span></label>';
  }).join('');
  var reasonLine = g.allOk? '' : '<p class="body-small t-muted" style="margin:8px 0 0">Lock disabled — resolve first: '+
      g.unmet.slice(0,2).map(function(p){ return p[0]; }).join('; ')+(g.unmet.length>2?' +'+(g.unmet.length-2)+' more':'')+'.</p>';
  return '<div class="card flat"><div class="list-item"><span class="li-lead">'+ic('lock')+'</span>'+
      '<span class="title-medium">Pre-lock requirements</span></div>'+checks+'</div>'+
    '<div class="card flat"><div class="list-item"><span class="li-lead">'+ic('verified')+'</span>'+
      '<span class="title-medium">Principal confirmations</span></div>'+confirms+
      '<p class="body-small t-muted" style="margin:8px 0 0">Reviewing every individual proof is optional.</p></div>'+
    '<div class="card flat"><button class="btn filled" style="width:100%" data-act="SP-stu-lock"'+(g.allOk&&!S.locked?'':' disabled')+'>'+
      (S.locked?'Project proof locked':'Approve &amp; lock project proof')+'</button>'+reasonLine+
      (S.locked?'<p class="body-small t-muted" style="margin:8px 0 0">Locked. Use change requests for revisions.</p>':'')+'</div>'+
    '<div class="stack horiz gap-8" style="margin-top:14px">'+
      '<button class="btn tonal" data-act="SP-stu-step" data-step="proofs">← Proofs</button>'+
      '<button class="btn filled" data-act="SP-stu-step" data-step="changes">Change requests →</button></div>';
}

/* ---- Stage: Change requests ---- */
function SP_stuScreenChanges(){
  var S=SP_st();
  var list=S.requests.length? S.requests.map(function(r){
    return '<div class="list-item"><span class="li-lead">'+ic('history')+'</span><span>'+
      '<b class="title-medium">Request #'+r.id+' · '+r.type+'</b>'+
      '<div class="body-small t-muted">'+r.reason+' · '+r.scope+'</div></span>'+SP_stuPill(r.status,'warn')+'</div>';
  }).join('') : '<p class="body-medium t-muted">No change requests submitted.</p>';
  return '<div class="card flat"><div class="list-item"><span class="li-lead">'+ic('edit')+'</span>'+
      '<span class="title-medium">Submit a change request</span></div>'+
    '<p class="body-small t-muted" style="margin:0 0 12px">After lock, request changes instead of editing directly. '+
    'The Production Manager must approve before printing.</p>'+
    '<div class="field"><label class="body-small t-muted">What needs to change?</label>'+
      '<select data-act="SP-stu-cr-type"><option>Design layout or artwork</option><option>Student field mapping</option>'+
      '<option>Student allocation rule</option><option>Card text or data correction</option></select></div>'+
    '<div class="field"><label class="body-small t-muted">Reason and details</label>'+
      '<input data-act="SP-stu-cr-reason" placeholder="Describe the required change"></div>'+
    '<button class="btn filled" data-act="SP-stu-submit-cr">Submit to Production Manager</button></div>'+
    '<div class="card flat"><div class="list-item"><span class="li-lead">'+ic('history')+'</span>'+
      '<span class="title-medium">Request history</span></div>'+list+'</div>'+
    '<div class="stack horiz gap-8" style="margin-top:14px">'+
      '<button class="btn tonal" data-act="SP-stu-step" data-step="approval">← Approve &amp; lock</button>'+
      '<button class="btn filled" data-act="SP-stu-step" data-step="history">Version history →</button></div>';
}

/* ---- Stage: Version history ---- */
function SP_stuScreenHistory(){
  var S=SP_st();
  var list=S.version? '<div class="list-item"><span class="li-lead">'+ic('check_circle')+'</span><span>'+
      '<b class="title-medium">Proof version '+S.version+'.0 locked</b>'+
      '<div class="body-small t-muted">Principal · Entire project scope</div></span>'+SP_stuPill('Active','ok')+'</div>'
    : '<p class="body-medium t-muted">No proof versions locked yet. Your draft configuration is being prepared.</p>';
  return '<div class="card flat"><div class="list-item"><span class="li-lead">'+ic('history')+'</span>'+
      '<span class="title-medium">Proof version history</span></div>'+
    '<p class="body-small t-muted" style="margin:0 0 10px">Trace design selections, assignment changes, approvals, '+
    'locks and controlled revisions.</p>'+list+'</div>'+
    '<div class="stack horiz gap-8" style="margin-top:14px">'+
      '<button class="btn tonal" data-act="SP-stu-step" data-step="changes">← Change requests</button></div>';
}

/* ---------- action handler (called from the app's handleAction) ---------- */
function SP_studioAction(act, el) {
  var S=SP_st();
  /* Targeted refresh: repaint ONLY the studio section (no full-app rebuild).
     Full render() replays .screen's SP_ExprRise spring entrance + resets scroll,
     which read as a bounce on every sub-step tap. Surgical swap avoids both. */
  function rerender(){
    var scr=document.querySelector('[data-screen="studio"]');
    if(!scr){ render(); return; }
    var mainEl=document.querySelector('.main');
    var st=mainEl?mainEl.scrollTop:0;
    var focusId=document.activeElement&&document.activeElement.getAttribute&&document.activeElement.getAttribute('data-act');
    scr.outerHTML=SP_screenStudio();
    /* the freshly-inserted .screen would replay SP_ExprRise (the bounce) — cancel it */
    var fresh=document.querySelector('[data-screen="studio"]');
    if(fresh&&fresh.getAnimations){ fresh.getAnimations().forEach(function(a){ a.cancel(); }); }
    var nm=document.querySelector('.main'); if(nm) nm.scrollTop=st;
    if(focusId){ var f=document.querySelector('[data-act="'+focusId+'"]'); if(f&&f.focus) f.focus(); }
  }
  switch(act){
    case 'SP-stu-step':
      if(S.locked && ['designs','rules'].indexOf(el.dataset.step)>=0){ snackbar('Locked project — submit a change request'); return true; }
      S.step=el.dataset.step; rerender(); return true;
    case 'SP-stu-select-project':
          if(SP_st().locked){ snackbar('Locked project — submit a change request'); return true; }
          var pr=SP_stuProject(el.dataset.id); if(!pr) return true;
          /* designing always happens in the project's own campus context (C22) */
          state.SP_campus=pr.campus; state.SP_studioLastCampus=pr.campus;
          var st=SP_st(); st.projectId=pr.id; st.step='designs';
          snackbar(pr.campus+' · '+pr.name); rerender(); return true;
    case 'SP-stu-toggle-design':
      if(S.locked){ snackbar('Locked project — submit a change request'); return true; }
      var d=SP_studioDesign(el.dataset.id); if(!d) return true;
      d.sel=!d.sel;
      if(!d.sel){ // cascade: drop rules targeting this design
        var before=S.rules.length;
        S.rules=S.rules.filter(function(r){ return r.design!==d.id; });
        if(S.draft.design===d.id) S.draft.design=SP_selectedDesigns()[0]?SP_selectedDesigns()[0].id:'';
        if(S.rules.length<before) snackbar('Design removed · '+before-S.rules.length+' linked rule(s) removed');
      } else { snackbar('Design selected'); }
      rerender(); return true;
    case 'SP-stu-draft-design': S.draft.design=el.value; rerender(); return true;
    case 'SP-stu-draft-field': S.draft.field=el.value; S.draft.values=[]; rerender(); return true;
    case 'SP-stu-draft-op': S.draft.op=el.value;
      if(['eq','neq'].indexOf(el.value)>=0) S.draft.values=S.draft.values.slice(0,1);
      rerender(); return true;
    case 'SP-stu-draft-value':
      var v=el.dataset.v;
      if(['eq','neq'].indexOf(S.draft.op)>=0) S.draft.values=[v];
      else { var i=S.draft.values.indexOf(v); if(i>=0) S.draft.values.splice(i,1); else S.draft.values.push(v); }
      rerender(); return true;
    case 'SP-stu-save-rule': {
      if(S.locked){ snackbar('Locked project — submit a change request'); return true; }
      var r={ design:S.draft.design, field:S.draft.field, op:S.draft.op, values:S.draft.values.slice() };
      if(!r.design||!SP_selectedDesigns().some(function(x){ return x.id===r.design; })){ snackbar('Select a project design first'); return true; }
      if(['has','empty'].indexOf(r.op)<0&&!r.values.length){ snackbar('Select at least one value'); return true; }
      if(['eq','neq'].indexOf(r.op)>=0&&r.values.length!==1){ snackbar('This operator needs exactly one value'); return true; }
      var overlap=SP_stuStudents().filter(function(s){ return SP_ruleMatch(s,r)&&S.rules.some(function(x){ return SP_ruleMatch(s,x); }); });
      if(overlap.length){ snackbar('Conflict: '+overlap.length+' student(s) already match another rule'); return true; }
      r.id=S.ruleSeq++; S.rules.push(r); S.draft.values=[];
      snackbar('Assignment saved'); rerender(); return true;
    }
    case 'SP-stu-del-rule':
      if(S.locked){ snackbar('Locked project — submit a change request'); return true; }
      S.rules=S.rules.filter(function(r){ return r.id!==+el.dataset.id; });
      snackbar('Assignment removed'); rerender(); return true;
    case 'SP-stu-proof-search': S.proofQ=el.value; S.proofIdx=0; rerender(); return true;
    case 'SP-stu-proof-pick': S.proofIdx=+el.dataset.i; rerender(); return true;
    case 'SP-stu-proof-review': {
      var list=SP_stuStudents().filter(function(s){ return s.name.toLowerCase().indexOf(S.proofQ.toLowerCase())>=0; });
      var cur=list[S.proofIdx]; if(!cur) return true;
      if(S.reviewed[cur.id]) delete S.reviewed[cur.id]; else S.reviewed[cur.id]=true;
      rerender(); return true;
    }
    case 'SP-stu-confirm': S.confirm[el.dataset.k]=el.checked; rerender(); return true;
    case 'SP-stu-lock': {
      var g=SP_stuLockGate();
      if(!g.allOk||S.locked){ snackbar('Lock unavailable — complete all requirements first'); return true; }
      S.locked=true; S.version++;
      snackbar('Project proof locked · v'+S.version+'.0'); rerender(); return true;
    }
    case 'SP-stu-cr-reason': S._crReason=el.value; return true;
    case 'SP-stu-cr-type': S._crType=el.value; return true;
    case 'SP-stu-submit-cr': {
      var reasonEl=document.querySelector("[data-act='SP-stu-cr-reason']");
      var typeEl=document.querySelector("[data-act='SP-stu-cr-type']");
      var reason=((reasonEl&&reasonEl.value)||S._crReason||'').trim();
      if(!reason){ snackbar('Enter the reason for this change request'); return true; }
      S.requests.push({ id:S.reqSeq++, type:(typeEl&&typeEl.value)||S._crType||'Design layout or artwork', reason:reason, scope:'Entire project', status:'Pending PM review' });
      S._crReason=''; if(reasonEl) reasonEl.value='';
      snackbar('Change request submitted'); rerender(); return true;
    }
  }
  return false;
}




