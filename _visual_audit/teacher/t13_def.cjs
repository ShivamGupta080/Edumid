// t13_def.cjs — T13 DEFINITIVE fresh CDP audit. Exact-match targets, self-contained flows.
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
  async screenName() { const t = await this.semFull(); const head = t.find(x => x.text && x.y < 130 && x.y >= 0 && x.w > 250 && x.text.length > 6 && !/Tab \d of 5/.test(x.text)); return head ? head.text.split('\n')[0].slice(0,40) : 'unknown'; }
  async shot(f) { const r = await this.send('Page.captureScreenshot', { format: 'png' }); const full = path.join(OUT, f); fs.writeFileSync(full, Buffer.from(r.data, 'base64')); return { file: f, bytes: fs.statSync(full).size }; }
  async pressState(x, y) { const b = await this.send('Page.captureScreenshot',{format:'png'}); await this.send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y}); await this.send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1}); await sleep(120); const d = await this.send('Page.captureScreenshot',{format:'png'}); await this.send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1}); await sleep(2600);
    const md = (b) => crypto.createHash('md5').update(Buffer.from(b.data,'base64')).digest('hex').slice(0,10); const bm=md(b), dm=md(d); return { press_md5_before: bm, press_md5_during: dm, press_state_changed: bm!==dm }; }
  async navTab(label) { let tree = await this.semFull(); const tab = tree.find(n => n.text && n.text.startsWith(label) && /Tab \d of 5/.test(n.text)); if (!tab) return {found:false}; const x=tab.x+Math.round(tab.w/2), y=tab.y+Math.round(tab.h/2); await this.tapAt(x,y); await sleep(2500); return {found:true}; }
  async tapAt(x, y) { await this.send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y}); await this.send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1}); await sleep(60); await this.send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1}); await sleep(2600); }
  async scroll(dy) { await this.send('Input.dispatchMouseEvent',{type:'mouseWheel',x:195,y:400,deltaX:0,deltaY:dy}); await sleep(750); }
  // Scroll a matching node into [100,760]; return node with centreY
  async bringIntoView(pred) { let tree = await this.semFull(); let node = tree.find(pred);
    for (let k=0;k<20;k++){ if(!node) return {found:false,node:null,centreY:null}; const cy=node.y+node.h/2; if(cy>=100&&cy<=760) return {found:true,node,centreY:cy,inView:true}; const dy=cy>760?280:-280; await this.scroll(dy); tree=await this.semFull(); node=tree.find(pred); }
    return {found:!!node,node,centreY:node?node.y+node.h/2:null,inView:false,outOfReach:true}; }
  // Tap node with evidence
  async tapNodeEv(node, tag) { const tx=node.x+Math.round(node.w/2), ty=node.y+Math.round(node.h/2); const before=await this.screenName(); const press=await this.pressState(tx,ty); const after=await this.screenName(); const at=await this.semFull();
    return { tag, target:{x:node.x,y:node.y,w:node.w,h:node.h,tapX:tx,tapY:ty,centreY:ty}, dead_tap:false, api_calls:this.netCalls.slice(), screen_changed:before!==after, screen_before:before, screen_after:after, press, after_short:at.filter(x=>x.text&&x.text.length<70).map(x=>x.text.replace(/\n/g,'|')).slice(0,14) }; }
  async tapBy(pred, tag, opts={}) { const s = await this.bringIntoView(pred); if(!s.found||!s.node) return { tag, target:null, dead_tap:true, reason:'element-not-found', api_calls:this.netCalls.slice(), screen_changed:false, press:null, after_short:[] };
    const n=s.node; const tx=n.x+Math.round(n.w/2), ty=n.y+Math.round(n.h/2); const before=await this.screenName(); const press=await this.pressState(tx,ty); const after=await this.screenName(); const at=await this.semFull();
    return { tag, target:{x:n.x,y:n.y,w:n.w,h:n.h,tapX:tx,tapY:ty,centreY:ty,inView:s.inView}, dead_tap:false, reason: s.inView?'tapped-in-view':'tapped-offscreen', api_calls:this.netCalls.slice(), screen_changed:before!==after, screen_before:before, screen_after:after, press, after_short:at.filter(x=>x.text&&x.text.length<70).map(x=>x.text.replace(/\n/g,'|')).slice(0,14) }; }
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
  await login(c); R.login = { screen: await c.screenName() };
  shots.push(await c.shot('t13_60_home.png'));

  // ---- P1-1 home over-exposed ----
  try { const tree = await c.semFull();
    const big = tree.filter(n => n.w>250 && n.h>80 && !/Tab \d of 5/.test(n.text)).map(n=>({t:n.text.slice(0,45),x:n.x,y:n.y,w:n.w,h:n.h}));
    R['P1-1_big_nodes'] = big;
  } catch(e){ R['P1-1']={error:e.message}; }

  // ---- P0-6 More: Support/Receive/Notifications ----
  try { await c.navTab('More'); await sleep(1500);
    for (const lbl of ['Support','Receive cards','Notifications']) { c.netCalls=[]; const r=await c.tapBy(n=>n.text&&n.text.startsWith(lbl)&&n.w>200&&n.h>40,'p06_'+lbl.replace(/\s+/g,'_')); R['P0-6_'+lbl.replace(/\s+/g,'_')]=r; await c.navTab('More'); await sleep(1500); }
    shots.push(await c.shot('t13_61_more.png'));
  } catch(e){ R['P0-6']={error:e.message}; }

  // ---- P0-4/P1-4 Classes 6-B navbar overlap ----
  try { await c.navTab('Classes'); await sleep(1500); R['P0-4_classes_screen']=await c.screenName();
    let tree = await c.semFull();
    const groups = {};
    for (const n of tree.filter(x=>x.text&&/^(Open Class|Student List|Take Attendance|Verify Data|Review Proof|Proof PDF)$/.test(x.text.trim()))) { const key = n.y<530?'g1':'g2'; (groups[key]=groups[key]||[]).push(n); }
    R['P0-4_groups'] = Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,v.map(n=>({t:n.text,x:n.x,y:n.y,w:n.w,h:n.h}))]));
    // 6-B = g2 (lower). Test noscroll (as-is) then scrolled.
    for (const lbl of ['Take Attendance','Review Proof','Proof PDF']) {
      const node = groups.g2 && groups.g2.find(n=>n.text===lbl);
      if (!node) { R['P0-4_6b_'+lbl.replace(/\s+/g,'_')]={dead_tap:true,reason:'no g2 node'}; continue; }
      c.netCalls=[]; const noSc = await c.tapNodeEv(node, 'p04_6b_'+lbl.replace(/\s+/g,'_')+'_noscroll'); R['P0-4_6b_'+lbl.replace(/\s+/g,'_')+'_noscroll']=noSc;
      // scroll back to classes top, then bringIntoView + tap
      await c.navTab('Classes'); await sleep(1500);
      c.netCalls=[]; const sc = await c.tapBy(n=>n.text&&n.text===lbl&&n.w<170&&n.w>80,'p04_6b_'+lbl.replace(/\s+/g,'_')+'_scrolled'); R['P0-4_6b_'+lbl.replace(/\s+/g,'_')+'_scrolled']=sc;
      await c.navTab('Classes'); await sleep(1500);
    }
    shots.push(await c.shot('t13_62_classes.png'));
  } catch(e){ R['P0-4']={error:e.message}; }

  // ---- P0-1/P1-3 Classdetail 6-A ----
  try { await c.navTab('Classes'); await sleep(1500);
    c.netCalls=[]; const openA = await c.tapBy(n=>n.text&&n.text.trim()==='Open Class'&&n.w<140,'p01_open_6a'); R['P0-1_open_6a']=openA;
    shots.push(await c.shot('t13_63_class6a.png'));
    // read the classdetail counts BEFORE taps
    let tree = await c.semFull();
    const total = tree.find(n=>/Total Students/.test(n.text)); R['P0-1_total_students']=total?total.text.replace(/\n/g,'|'):null;
    for (const f of ['All Students','Without Photo','Incomplete Data','Ready to Print','In Printing']) {
      c.netCalls=[]; const r=await c.tapBy(n=>n.text&&n.text.startsWith(f)&&n.w>200&&n.h>40,'p01_'+f.replace(/\s+/g,'_')); R['P0-1_'+f.replace(/\s+/g,'_')]=r;
    }
    c.netCalls=[]; const mf=await c.tapBy(n=>n.text&&/^Missing Fields/.test(n.text)&&n.w>200,'p01_missing'); R['P0-1_missing_fields']=mf;
    shots.push(await c.shot('t13_64_classdetail.png'));
  } catch(e){ R['P0-1']={error:e.message}; }

  // ---- P0-2 editprofile: Missing Fields -> Improve Now ----
  try { c.netCalls=[]; const mf=await c.tapBy(n=>n.text&&/^Missing Fields/.test(n.text)&&n.w>200,'p02_missing'); R['P0-2_missing_fields']=mf;
    let tree=await c.semFull(); const improve=tree.find(n=>/Improve Now/i.test(n.text));
    if (improve) { c.netCalls=[]; const r=await c.tapBy(n=>/Improve Now/i.test(n.text),'p02_improve'); R['P0-2_improve_now']=r; shots.push(await c.shot('t13_65_editprofile.png')); }
    else R['P0-2_improve_now']={dead_tap:true, reason:'Improve Now not found', after:tree.filter(n=>/Improve|Missing|Edit|Field/i.test(n.text)).map(n=>n.text.slice(0,40))};
  } catch(e){ R['P0-2']={error:e.message}; }

  // ---- P0-5 Attendance ----
  try { await c.navTab('Attendance'); await sleep(2000); R['P0-5_screen']=await c.screenName();
    c.netCalls=[]; const sel=await c.tapBy(n=>n.text&&n.text.trim()==='6-A'&&n.role==='button','p05_sel6a'); R['P0-5_selector_6a']=sel;
    let tree=await c.semFull();
    // scroll to find student rows with P/A/L
    let palNodes=[]; let srow=null;
    for (let i=0;i<8;i++){ tree=await c.semFull(); srow = tree.find(n=>n.text&&/Roll/.test(n.text)&&n.w>300&&n.h>100&&n.h<800); if (srow) break; await c.scroll(300); }
    R['P0-5_student_row'] = srow?{text:srow.text.slice(0,60),x:srow.x,y:srow.y,w:srow.w,h:srow.h}:null;
    // P/A/L chips inside row — find small nodes near the row
    palNodes = tree.filter(n=>n.h>20&&n.h<60&&n.w<80&&n.y>srow.y-10&&n.y<srow.y+srow.h);
    R['P0-5_pal_count']=palNodes.length;
    R['P0-5_pal_nodes']=palNodes.slice(0,9).map(n=>({t:n.text.slice(0,20),x:n.x,y:n.y,w:n.w,h:n.h}));
    // tap first row's P (right area), A, L
    for (const [lbl,dx] of [['P',-60],['A',0],['L',60]]) {
      const tx=srow.x+srow.w-40, ty=srow.y+Math.round(srow.h/2)+dx*0; // approximate; will use pal node if found
      c.netCalls=[]; 
      const exact = palNodes.find(n=>n.text.trim()===lbl);
      if (exact) { const r=await c.tapNodeEv(exact,'p05_'+lbl); R['P0-5_pal_'+lbl]=r; }
      else { const r=await c.tapBy(n=>n.text&&n.text.trim()===lbl,'p05_'+lbl); R['P0-5_pal_'+lbl]=r; }
    }
    // Mark All Present / Absent / Reset
    for (const lbl of ['Mark All Present','Mark All Absent','Reset']) { c.netCalls=[]; const r=await c.tapBy(n=>n.text&&n.text.trim()===lbl,'p05_'+lbl.replace(/\s+/g,'_')); R['P0-5_'+lbl.replace(/\s+/g,'_')]=r; }
    shots.push(await c.shot('t13_66_attendance.png'));
  } catch(e){ R['P0-5']={error:e.message}; }

  // ---- P0-7/P1-5 Verify ----
  try { await c.navTab('More'); await sleep(1500);
    c.netCalls=[]; const openV=await c.tapBy(n=>n.text&&n.text.startsWith('Verify Students')&&n.w>200,'p07_open'); R['P0-7_open']=openV;
    shots.push(await c.shot('t13_67_verify.png'));
    let tree=await c.semFull();
    R['P0-7_pending_count'] = tree.find(n=>/Verify Students/.test(n.text)&&/pending/i.test(n.text))?tree.find(n=>/Verify Students/.test(n.text)&&/pending/i.test(n.text)).text.slice(0,40):null;
    // tap Verify button (scroll into view)
    c.netCalls=[]; const verify=await c.tapBy(n=>n.text&&n.text.trim()==='Verify'&&n.h<60,'p07_verify'); R['P0-7_verify_btn']=verify;
    R['P0-7_verify_post']=verify.api_calls.filter(x=>/verify|students/i.test(x.url));
    shots.push(await c.shot('t13_68_verify_after.png'));
    // Prev / Next in top card
    c.netCalls=[]; const prev=await c.tapBy(n=>n.text&&n.text.trim()==='Prev','p07_prev'); R['P0-7_prev']=prev;
    c.netCalls=[]; const nxt=await c.tapBy(n=>n.text&&n.text.trim()==='Next','p07_next'); R['P0-7_next']=nxt;
  } catch(e){ R['P0-7']={error:e.message}; }

  // ---- P1-2 Students ----
  try { await c.navTab('Home'); await sleep(1500);
    c.netCalls=[]; const st=await c.tapBy(n=>n.text&&/Assigned students/.test(n.text),'p12_stat'); R['P1-2_open']=st;
    shots.push(await c.shot('t13_69_students.png'));
    let tree=await c.semFull();
    R['P1-2_roster_empty']=tree.find(n=>/No students/i.test(n.text))?tree.find(n=>/No students/i.test(n.text)).text.slice(0,60):null;
    R['P1-2_has95']=!!tree.find(n=>/\b95\b/.test(n.text));
    R['P1-2_roster_text']=tree.filter(n=>/student|Student/i.test(n.text)&&n.w>300).map(n=>n.text.slice(0,60)).slice(0,3);
    c.netCalls=[]; R['P1-2_sort']=await c.tapBy(n=>n.text&&/^Sort|^Filter/.test(n.text),'p12_sort');
  } catch(e){ R['P1-2']={error:e.message}; }

  fs.writeFileSync(path.join(OUT,'t13_evidence.json'), JSON.stringify(R,null,2));
  console.log('\n=== T13 EVIDENCE WRITTEN ===');
  for (const k of Object.keys(R)) { const v=R[k]; if(v&&typeof v==='object'&&v.dead_tap!==undefined) console.log(`${k}: dead=${v.dead_tap} reason=${v.reason} tap=${v.target?('('+v.target.tapX+','+v.target.tapY+')'):'-'} api=${v.api_calls?v.api_calls.length:'?'} changed=${v.screen_changed}`); }
  await fetch('http://127.0.0.1:9222/json/close/'+t.id).catch(()=>{}); ws.close(); process.exit(0);
})().catch(e => { console.error('CDP_FAIL_STOP:', e.message); process.exit(1); });
