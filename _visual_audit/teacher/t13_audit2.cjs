// t13_audit2.cjs — T13 FRESH live CDP audit (corrected): dynamic bottom-nav tab detection.
const fs = require('fs'); const path = require('path'); const crypto = require('crypto');
const OUT = 'D:/_edumid_main_all/_visual_audit/teacher';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
class C {
  constructor(ws) { this.ws = ws; this.id = 0; this.p = new Map(); this.netCalls = []; this._pr = new Map();
    ws.addEventListener('message', e => { const m = JSON.parse(e.data);
      if (m.method === 'Network.requestWillBeSent') { const r = m.params.request; if (/\/api\/v1\//.test(r.url)) this._pr.set(m.params.requestId, { method: r.method, url: r.url }); }
      if (m.method === 'Network.responseReceived') { const r = m.params.response; if (/\/api\/v1\//.test(r.url)) { const pre = this._pr.get(m.params.requestId) || {}; this.netCalls.push({ method: pre.method || '?', url: r.url.replace('http://192.168.29.233:3000','').replace('http://127.0.0.1:3000',''), status: r.status }); this._pr.delete(m.params.requestId); } }
      if (m.id && this.p.has(m.id)) { const x = this.p.get(m.id); this.p.delete(m.id); m.error ? x.reject(new Error(JSON.stringify(m.error))) : x.resolve(m.result); } }); }
  send(m, p = {}) { const id = ++this.id; return new Promise((res, rej) => { this.p.set(id, { resolve: res, reject: rej }); this.ws.send(JSON.stringify({ id, method: m, params: p })); setTimeout(() => { if (this.p.has(id)) { this.p.delete(id); rej(new Error('timeout ' + m)); } }, 40000); }); }
  async eval(x) { const r = await this.send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error('EVAL_EXC:' + JSON.stringify(r.exceptionDetails).slice(0,300)); return r.result.value; }
  async semFull() { await this.eval(`(()=>{const p=document.querySelector('flt-semantics-placeholder');if(p)p.click();return 1})()`); await sleep(900);
    return this.eval(`(()=>[...document.querySelectorAll('flt-semantics')].map(e=>{const r=e.getBoundingClientRect();return {role:e.getAttribute('role'),text:(e.textContent||'').trim(),x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height)}}).filter(x=>x.w>0&&x.h>0))()`); }
  async screenName() { const t = await this.semFull(); const head = t.find(x => x.text && x.y < 120 && x.y >= 0 && x.w > 300 && x.text.length > 5 && !/Tab \d of 5/.test(x.text)); return head ? head.text.split('\n')[0].slice(0,40) : 'unknown'; }
  async shot(f) { const r = await this.send('Page.captureScreenshot', { format: 'png' }); const full = path.join(OUT, f); fs.writeFileSync(full, Buffer.from(r.data, 'base64')); return { file: f, bytes: fs.statSync(full).size }; }
  async tap(x, y) { await this.send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1}); await this.send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1}); }
  async clickPressState(x, y) { const b = await this.send('Page.captureScreenshot',{format:'png'}); await this.send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y}); await this.send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1}); await sleep(120); const d = await this.send('Page.captureScreenshot',{format:'png'}); await this.send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1}); await sleep(2600);
    const md = (b) => crypto.createHash('md5').update(Buffer.from(b.data,'base64')).digest('hex').slice(0,10); const bm=md(b), dm=md(d); return { press_md5_before: bm, press_md5_during: dm, press_state_changed: bm!==dm }; }
  // Scroll a node into [100,760]. Returns {found,node,offScreenReason}
  async scrollInto(label) { let tree = await this.semFull(); let node = tree.find(n => n.text && n.text.startsWith(label));
    for (let k=0;k<18;k++){ if(!node) return {found:false,node:null}; const cy=node.y+node.h/2; if(cy>=100&&cy<=760) return {found:true,node}; const dy=cy>760?280:-280; await this.send('Input.dispatchMouseEvent',{type:'mouseWheel',x:195,y:400,deltaX:0,deltaY:dy}); await sleep(700); tree=await this.semFull(); node=tree.find(n=>n.text&&n.text.startsWith(label)); }
    return {found:!!node,node,outOfReach:true}; }
  // Bottom-nav tab: find "Tab N of 5" whose text starts with label
  async navTab(label) { let tree = await this.semFull(); const tab = tree.find(n => n.text && n.text.startsWith(label) && /Tab \d of 5/.test(n.text)); if (!tab) return {found:false}; const x=tab.x+Math.round(tab.w/2), y=tab.y+Math.round(tab.h/2); await this.tap(x,y); await sleep(3000); return {found:true, rect:{x:tab.x,y:tab.y,w:tab.w,h:tab.h,tapX:x,tapY:y}}; }
  async tapLabel(label, tag) { const sc = await this.scrollInto(label); if (!sc.found || !sc.node) return { tag, label, target:null, dead_tap:true, reason:'element-not-found', api_calls:[], screen_changed:false, press:null, after_short:[] };
    const n = sc.node; const tx=n.x+Math.round(n.w/2), ty=n.y+Math.round(n.h/2); const rect={x:n.x,y:n.y,w:n.w,h:n.h,tapX:tx,tapY:ty,centreY:ty};
    const before = await this.screenName(); const press = await this.clickPressState(tx,ty); const after = await this.screenName();
    const at = await this.semFull();
    return { tag, label, target:rect, dead_tap:false, reason:'tapped', api_calls:this.netCalls.slice(), screen_changed:before!==after, screen_before:before, screen_after:after, press, after_short: at.filter(x=>x.text&&x.text.length<70).map(x=>x.text.replace(/\n/g,'|')).slice(0,16) }; }
}
async function login(c) {
  await c.eval(`(()=>{const p=document.querySelector('flt-semantics-placeholder');if(p)p.click();return 1})()`); await sleep(1200);
  const by = (re) => c.eval(`(()=>{const n=[...document.querySelectorAll('flt-semantics')].find(i=>${re.toString()} && (i.textContent||'').trim());if(!n)return null;const r=n.getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};})()`);
  const clickAt = async (pt) => { if(!pt)return; await c.send('Input.dispatchMouseEvent',{type:'mousePressed',x:pt.x,y:pt.y,button:'left',clickCount:1}); await c.send('Input.dispatchMouseEvent',{type:'mouseReleased',x:pt.x,y:pt.y,button:'left',clickCount:1}); await sleep(400); };
  const sc = await by(/School code/i); if(!sc) throw new Error('no school code'); await clickAt(sc); await c.eval(`(()=>{const el=document.activeElement;if(el&&el.select)el.select();return 1})()`); await c.send('Input.insertText',{text:'DEMO100'}); await sleep(400);
  const em = await by(/mobile|email|identifier/i); await clickAt(em); await c.eval(`(()=>{const el=document.activeElement;if(el&&el.select)el.select();return 1})()`); await c.send('Input.insertText',{text:'teacher3231@demo.edumid'}); await sleep(400);
  const pw = await by(/Password/i); await clickAt(pw); await c.eval(`(()=>{const el=document.activeElement;if(el&&el.select)el.select();return 1})()`); await c.send('Input.insertText',{text:'EdumidDemo@123'}); await sleep(400);
  const go = await by(/^(Sign in|Sign In|Login)$/i); if(!go) throw new Error('no sign in'); await clickAt(go); await sleep(14000);
  await c.eval(`(()=>{const p=document.querySelector('flt-semantics-placeholder');if(p)p.click();return 1})()`); await sleep(1200);
}
(async () => {
  const t = await (await fetch('http://127.0.0.1:9222/json/new?about:blank', { method: 'PUT' })).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r,j)=>{ws.addEventListener('open',r);ws.addEventListener('error',j);});
  const c = new C(ws); await c.send('Page.enable'); await c.send('Runtime.enable'); await c.send('Network.enable');
  await c.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await c.send('Page.navigate',{url:'http://127.0.0.1:8184/'}); await sleep(12000);
  const R = {}; const shots = [];
  console.log('BOOT:', await c.screenName());
  await login(c); console.log('LOGIN:', await c.screenName());
  R.login = { screen: await c.screenName() };
  shots.push(await c.shot('t13_20_home.png'));

  // ---- P1-1 home/classes over-exposed semantics ----
  try { const tree = await c.semFull();
    R['P1-1_home_header'] = tree.find(n=>/Good afternoon/i.test(n.text)) ? {found:true, text: tree.find(n=>/Good afternoon/i.test(n.text)).text.slice(0,60), rect:(()=>{const n=tree.find(x=>/Good afternoon/i.test(x.text));return {x:n.x,y:n.y,w:n.w,h:n.h};})()} : {found:false};
    R['P1-1_empty_msg'] = tree.find(n=>/Only your assigned classes appear here/i.test(n.text)) ? {found:true} : {found:false};
    const bigTaps = tree.filter(n=>/Good afternoon|Only your assigned classes|Today's classes|Assigned students/i.test(n.text) && n.w>200 && n.h>100).map(n=>({t:n.text.slice(0,40),w:n.w,h:n.h,y:n.y}));
    R['P1-1_big_nodes'] = bigTaps;
  } catch(e){ R['P1-1']={error:e.message}; }

  // ---- P0-6 More menu: Support / Receive cards / Notifications ----
  try { await c.navTab('More'); await sleep(1500); R['P0-6_more_loaded']=true;
    for (const lbl of ['Support','Receive cards','Notifications']) { c.netCalls=[]; const r=await c.tapLabel(lbl,'p06_'+lbl.replace(/\s+/g,'_')); R['P0-6_'+lbl.replace(/\s+/g,'_')]=r; }
    shots.push(await c.shot('t13_21_more.png'));
  } catch(e){ R['P0-6']={error:e.message}; }

  // ---- P0-4/P1-4 T2 classes: open 6-B, test Take Attendance/Review Proof/Proof PDF ----
  try { await c.navTab('Classes'); await sleep(1500); R['P0-4_classes']=await c.screenName();
    shots.push(await c.shot('t13_22_classes.png'));
    let tree = await c.semFull();
    const b6 = tree.find(n=>/6-B|6 B|6B/i.test(n.text) && n.w>150 && n.h>60);
    if (b6) { c.netCalls=[]; const openB=await c.tapLabel('6-B','p04_open6b'); R['P0-4_open_6b']=openB; shots.push(await c.shot('t13_23_class6b.png'));
      for (const lbl of ['Take Attendance','Review Proof','Proof PDF']) { c.netCalls=[]; const rr=await c.tapLabel(lbl,'p04_'+lbl.replace(/\s+/g,'_')); R['P0-4_6b_'+lbl.replace(/\s+/g,'_')]=rr; }
      shots.push(await c.shot('t13_24_class6b_actions.png'));
    } else R['P0-4_open_6b']={dead_tap:true, reason:'6-B tile not found'};
  } catch(e){ R['P0-4']={error:e.message}; }

  // ---- P0-1/P1-3 T3 classdetail: open 6-A, test 5 filters + Missing Fields ----
  try { await c.navTab('Classes'); await sleep(1500);
    const openA = await c.tapLabel('6-A','p01_open6a'); R['P0-1_open_6a']=openA; shots.push(await c.shot('t13_25_class6a.png'));
    for (const f of ['All Students','Without Photo','Incomplete Data','Ready to Print','In Printing']) { c.netCalls=[]; const rr=await c.tapLabel(f,'p01_'+f.replace(/\s+/g,'_')); R['P0-1_'+f.replace(/\s+/g,'_')]=rr; }
    c.netCalls=[]; const mf=await c.tapLabel('Missing Fields','p01_missing'); R['P0-1_missing_fields']=mf; shots.push(await c.shot('t13_26_classdetail.png'));
  } catch(e){ R['P0-1']={error:e.message}; }

  // ---- P0-2 T26 editprofile: Missing Fields -> Improve Now ----
  try { c.netCalls=[]; const mf=await c.tapLabel('Missing Fields','p02_missing'); R['P0-2_missing_fields']=mf;
    let tree=await c.semFull(); const improve=tree.find(n=>/Improve Now/i.test(n.text));
    if (improve) { c.netCalls=[]; const r=await c.tapLabel('Improve Now','p02_improve'); R['P0-2_improve_now']=r; shots.push(await c.shot('t13_27_editprofile.png')); }
    else R['P0-2_improve_now']={dead_tap:true, reason:'Improve Now dialog not found'};
  } catch(e){ R['P0-2']={error:e.message}; }

  // ---- P0-5 T7 attendance: 6-A selector + P/A/L rows ----
  try { await c.navTab('Attendance'); await sleep(2000); R['P0-5_open']=await c.screenName(); shots.push(await c.shot('t13_28_attendance.png'));
    c.netCalls=[]; const sel=await c.tapLabel('6-A','p05_sel6a'); R['P0-5_selector_6a']=sel;
    // per-student P/A/L — find first student row's P/A/L chips
    let tree=await c.semFull(); const pal=tree.filter(n=>/^(P|A|L)$/.test(n.text.trim()) && n.h>20 && n.h<80);
    R['P0-5_pal_nodes']=pal.slice(0,6).map(n=>({t:n.text,x:n.x,y:n.y,w:n.w,h:n.h}));
    for (const lbl of ['P','A','L']) { c.netCalls=[]; const rr=await c.tapLabel(lbl,'p05_'+lbl); R['P0-5_pal_'+lbl]=rr; }
    shots.push(await c.shot('t13_29_attendance_pal.png'));
  } catch(e){ R['P0-5']={error:e.message}; }

  // ---- P0-7/P1-5 T9 verify: Prev/Next/Save/Review + POST persistence ----
  try { await c.navTab('More'); await sleep(1500);
    const openV = await c.tapLabel('Verify Students','p07_open'); R['P0-7_open']=openV; shots.push(await c.shot('t13_30_verify.png'));
    let tree=await c.semFull(); const card=tree.find(n=>/PRIYANSHU|SHAKYA|pending|Pending/i.test(n.text)); R['P0-7_student_card']=card?{found:true,text:card.text.slice(0,100)}:{found:false};
    c.netCalls=[]; const save=await c.tapLabel('Save','p07_save'); R['P0-7_save']=save;
    R['P0-7_verify_post']=save.api_calls.filter(x=>/verify/i.test(x.url));
    c.netCalls=[]; R['P0-7_prev']=await c.tapLabel('Prev','p07_prev');
    c.netCalls=[]; R['P0-7_next']=await c.tapLabel('Next','p07_next');
    c.netCalls=[]; R['P0-7_review']=await c.tapLabel('Review','p07_review');
    shots.push(await c.shot('t13_31_verify_after.png'));
  } catch(e){ R['P0-7']={error:e.message}; }

  // ---- P1-2 T5 students: 95 assigned vs empty roster ----
  try { await c.navTab('Home'); await sleep(1500);
    c.netCalls=[]; const st=await c.tapLabel('Assigned students','p12_stat'); R['P1-2_open']=st; shots.push(await c.shot('t13_32_students.png'));
    let tree=await c.semFull();
    R['P1-2_roster_empty']=tree.find(n=>/No students/i.test(n.text))?tree.find(n=>/No students/i.test(n.text)).text.slice(0,60):null;
    R['P1-2_has95']=!!tree.find(n=>/95/i.test(n.text));
    c.netCalls=[]; R['P1-2_sort']=await c.tapLabel('Sort','p12_sort');
    shots.push(await c.shot('t13_33_students_sort.png'));
  } catch(e){ R['P1-2']={error:e.message}; }

  fs.writeFileSync(path.join(OUT,'t13_evidence.json'), JSON.stringify(R,null,2));
  console.log('=== T13 EVIDENCE WRITTEN ===');
  for (const k of Object.keys(R)) { const v=R[k]; if(v&&typeof v==='object'&&v.dead_tap!==undefined) console.log(`${k}: dead=${v.dead_tap} reason=${v.reason} tap=${v.target?('('+v.target.tapX+','+v.target.tapY+')'):'-'} api=${v.api_calls?v.api_calls.length:'?'} changed=${v.screen_changed}`); }
  await fetch('http://127.0.0.1:9222/json/close/'+t.id).catch(()=>{}); ws.close(); process.exit(0);
})().catch(e => { console.error('CDP_FAIL_STOP:', e.message); process.exit(1); });
