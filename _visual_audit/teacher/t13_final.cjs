// t13_final.cjs — T13 FINAL authoritative fresh CDP audit.
// Self-contained flows: navigate->scroll-into-view(100..760)->tap->record API+screen change->recover.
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
  async tap(x, y) { await this.send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y}); await this.send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1}); await sleep(60); await this.send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1}); await sleep(2600); }
  async pressState(x, y) { const b = await this.send('Page.captureScreenshot',{format:'png'}); await this.send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y}); await this.send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1}); await sleep(120); const d = await this.send('Page.captureScreenshot',{format:'png'}); await this.send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1}); await sleep(2600);
    const md = (b) => crypto.createHash('md5').update(Buffer.from(b.data,'base64')).digest('hex').slice(0,10); const bm=md(b), dm=md(d); return { press_md5_before: bm, press_md5_during: dm, press_state_changed: bm!==dm }; }
  async navTab(label) { let tree = await this.semFull(); const tab = tree.find(n => n.text && n.text.startsWith(label) && /Tab \d of 5/.test(n.text)); if (!tab) return {found:false}; const x=tab.x+Math.round(tab.w/2), y=tab.y+Math.round(tab.h/2); await this.tap(x,y); await sleep(2500); return {found:true, rect:{x:tab.x,y:tab.y,w:tab.w,h:tab.h,tapX:x,tapY:y}}; }
  // Find node matching regex; optionally scroll so centreY in [100,760]. Returns {found,node,inView,centreY}
  async findScroll(re, opts = {}) { let tree = await this.semFull(); let node = tree.find(n => n.text && re.test(n.text) && n.w > 20 && n.h > 10);
    for (let k = 0; k < 18; k++) { if (!node) return {found:false,node:null,centreY:null,inView:false}; const cy = node.y + node.h/2; if (cy >= 100 && cy <= 760) return {found:true,node,centreY:cy,inView:true}; if (opts.noScroll) return {found:true,node,centreY:cy,inView:(cy>=100&&cy<=760)}; const dy = cy > 760 ? 280 : -280; await this.send('Input.dispatchMouseEvent',{type:'mouseWheel',x:195,y:400,deltaX:0,deltaY:dy}); await sleep(700); tree = await this.semFull(); node = tree.find(n => n.text && re.test(n.text) && n.w > 20 && n.h > 10); }
    return {found:!!node,node,centreY:node?node.y+node.h/2:null,inView:false,outOfReach:true}; }
  // tap a label by regex with scroll-into-view. Returns evidence object.
  async tapByRegex(re, tag, opts = {}) { const s = await this.findScroll(re, opts);
    if (!s.found || !s.node) return { tag, target:null, dead_tap:true, reason:'element-not-found', api_calls:this.netCalls.slice(), screen_changed:false, press:null, after_short:[] };
    const n = s.node; const tx=n.x+Math.round(n.w/2), ty=n.y+Math.round(n.h/2); const rect={x:n.x,y:n.y,w:n.w,h:n.h,tapX:tx,tapY:ty,centreY:ty,inView:s.inView};
    const before = await this.screenName(); const press = await this.pressState(tx,ty); const after = await this.screenName();
    const at = await this.semFull();
    return { tag, target:rect, dead_tap:false, reason: s.inView ? 'tapped-in-view' : 'tapped-offscreen', api_calls:this.netCalls.slice(), screen_changed:before!==after, screen_before:before, screen_after:after, press, after_short: at.filter(x=>x.text&&x.text.length<70).map(x=>x.text.replace(/\n/g,'|')).slice(0,16) }; }
  // tap the FIRST match of a regex among a list of nodes (e.g. specific group's button)
  async tapNode(node, tag) { const tx=node.x+Math.round(node.w/2), ty=node.y+Math.round(node.h/2); const before=await this.screenName(); const press=await this.pressState(tx,ty); const after=await this.screenName(); const at=await this.semFull(); return { tag, target:{x:node.x,y:node.y,w:node.w,h:node.h,tapX:tx,tapY:ty,centreY:ty}, dead_tap:false, api_calls:this.netCalls.slice(), screen_changed:before!==after, screen_before:before, screen_after:after, press, after_short:at.filter(x=>x.text&&x.text.length<70).map(x=>x.text.replace(/\n/g,'|')).slice(0,16) }; }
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
  shots.push(await c.shot('t13_40_home.png'));

  // ============ P1-1: home over-exposed semantics ============
  try { const tree = await c.semFull();
    const big = tree.filter(n => n.w > 200 && n.h > 60 && !/Tab \d of 5/.test(n.text)).map(n => ({ t: n.text.slice(0,50), x:n.x, y:n.y, w:n.w, h:n.h }));
    R['P1-1_big_nodes'] = big;
    R['P1-1_empty_msg'] = tree.find(n => /Only your assigned classes appear here/i.test(n.text)) ? { found:true, text: tree.find(n=>/Only your assigned classes appear here/i.test(n.text)).text.slice(0,80) } : { found:false };
  } catch(e){ R['P1-1']={error:e.message}; }

  // ============ P0-6 More menu: Support / Receive cards / Notifications ============
  try { await c.navTab('More'); await sleep(1500); R['P0-6_more_screen'] = await c.screenName();
    for (const lbl of ['Support','Receive cards','Notifications']) {
      c.netCalls = []; const r = await c.tapByRegex(new RegExp('^' + lbl, 'i'), 'p06_' + lbl.replace(/\s+/g,'_'));
      R['P0-6_' + lbl.replace(/\s+/g,'_')] = r;
      // recover: go back to More tab (item may navigate away)
      await c.navTab('More'); await sleep(1500);
    }
    shots.push(await c.shot('t13_41_more.png'));
  } catch(e){ R['P0-6']={error:e.message}; }

  // ============ P0-4 / P1-4 T2 classes: 6-B buttons (navbar overlap) ============
  try { await c.navTab('Classes'); await sleep(1500); R['P0-4_classes_screen'] = await c.screenName();
    shots.push(await c.shot('t13_42_classes.png'));
    // Find both action groups. 6-A = first group (top), 6-B = second group (bottom).
    let tree = await c.semFull();
    const openClassBtns = tree.filter(n => /^Open Class/.test(n.text.trim()));
    R['P0-4_open_class_count'] = openClassBtns.length;
    // For 6-B: the SECOND Open Class group. Its buttons are lower (y>760).
    // T12: 6-B Take Attendance at y:812, Review Proof/Proof PDF at y:854 (under navbar 764-844).
    // Tap them WITHOUT scroll first to prove overlap (noScroll), then WITH scroll to see if recoverable.
    // Group 2 buttons (6-B): Take Attendance, Review Proof, Proof PDF — the 2nd occurrence of each.
    const all = tree.filter(n => n.text && /^(Take Attendance|Review Proof|Proof PDF|Open Class|Student List|Verify Data)$/.test(n.text.trim()));
    // group them by y clusters
    const clusters = {};
    for (const n of all) { const key = n.y < 530 ? 'g1' : 'g2'; (clusters[key] = clusters[key] || []).push(n); }
    R['P0-4_groups'] = Object.fromEntries(Object.entries(clusters).map(([k,v])=>[k, v.map(n=>({t:n.text,x:n.x,y:n.y,w:n.w,h:n.h}))]));
    // 6-B = g2 (the lower cluster)
    if (clusters.g2) {
      for (const lbl of ['Take Attendance','Review Proof','Proof PDF']) {
        const node = clusters.g2.find(n => n.text === lbl);
        if (node) {
          c.netCalls = [];
          // noScroll tap (as-is position, may be under navbar)
          const noSc = await c.tapNode(node, 'p04_6b_' + lbl.replace(/\s+/g,'_') + '_noscroll');
          R['P0-4_6b_' + lbl.replace(/\s+/g,'_') + '_noscroll'] = noSc;
          // then scroll into view and tap
          c.netCalls = [];
          const sc = await c.tapByRegex(new RegExp('^' + lbl, 'i'), 'p04_6b_' + lbl.replace(/\s+/g,'_') + '_scrolled');
          R['P0-4_6b_' + lbl.replace(/\s+/g,'_') + '_scrolled'] = sc;
          await c.navTab('Classes'); await sleep(1500);
        } else { R['P0-4_6b_' + lbl.replace(/\s+/g,'_')] = { dead_tap:true, reason:'node-not-found' }; }
      }
      shots.push(await c.shot('t13_43_class6b.png'));
    } else { R['P0-4_6b_note'] = 'no g2 cluster found'; }
  } catch(e){ R['P0-4']={error:e.message}; }

  // ============ P0-1 / P1-3 T3 classdetail: open 6-A via Open Class, test filters ============
  try { await c.navTab('Classes'); await sleep(1500);
    c.netCalls = [];
    // tap first Open Class (6-A group, g1) -> classdetail
    const openA = await c.tapByRegex(/^Open Class/, 'p01_open_6a');
    R['P0-1_open_6a'] = openA;
    shots.push(await c.shot('t13_44_class6a_detail.png'));
    // Now on classdetail — test 5 status filters + Missing Fields
    for (const f of ['All Students','Without Photo','Incomplete Data','Ready to Print','In Printing']) {
      c.netCalls = []; const r = await c.tapByRegex(new RegExp(f, 'i'), 'p01_' + f.replace(/\s+/g,'_'));
      R['P0-1_' + f.replace(/\s+/g,'_')] = r;
    }
    c.netCalls = []; const mf = await c.tapByRegex(/Missing Fields/, 'p01_missing');
    R['P0-1_missing_fields'] = mf;
    shots.push(await c.shot('t13_45_classdetail_filters.png'));
  } catch(e){ R['P0-1']={error:e.message}; }

  // ============ P0-2 T26 editprofile: Missing Fields -> Improve Now ============
  try { // still on classdetail (6-A). Tap Missing Fields -> Improve Now
    c.netCalls = []; const mf = await c.tapByRegex(/Missing Fields/, 'p02_missing');
    R['P0-2_missing_fields'] = mf;
    let tree = await c.semFull();
    const improve = tree.find(n => /Improve Now/i.test(n.text));
    if (improve) { c.netCalls = []; const r = await c.tapByRegex(/Improve Now/, 'p02_improve'); R['P0-2_improve_now'] = r; shots.push(await c.shot('t13_46_editprofile.png')); }
    else R['P0-2_improve_now'] = { dead_tap:true, reason:'Improve Now not found after Missing Fields tap', after: tree.filter(n=>/Improve|Missing|Edit/i.test(n.text)).map(n=>n.text.slice(0,40)) };
  } catch(e){ R['P0-2']={error:e.message}; }

  // ============ P0-5 T7 attendance: 6-A selector + per-student P/A/L ============
  try { await c.navTab('Attendance'); await sleep(2000); R['P0-5_screen'] = await c.screenName();
    shots.push(await c.shot('t13_47_attendance.png'));
    c.netCalls = []; const sel = await c.tapByRegex(/^6-A/, 'p05_sel_6a'); R['P0-5_selector_6a'] = sel;
    // per-student P/A/L rows — the student list P/A/L chips
    let tree = await c.semFull();
    const palChips = tree.filter(n => /^(P|A|L)$/.test(n.text.trim()) && n.h >= 20 && n.h <= 80);
    R['P0-5_pal_node_count'] = palChips.length;
    R['P0-5_pal_nodes'] = palChips.slice(0, 9).map(n => ({ t:n.text, x:n.x, y:n.y, w:n.w, h:n.h }));
    // tap first P, A, L
    for (const lbl of ['P','A','L']) {
      const node = palChips.find(n => n.text.trim() === lbl);
      if (node) { c.netCalls = []; const r = await c.tapNode(node, 'p05_' + lbl); R['P0-5_pal_' + lbl] = r; }
      else R['P0-5_pal_' + lbl] = { dead_tap:true, reason:'no '+lbl+' chip' };
    }
    shots.push(await c.shot('t13_48_attendance_pal.png'));
  } catch(e){ R['P0-5']={error:e.message}; }

  // ============ P0-7 / P1-5 T9 verify: Prev/Next/Save/Review + POST ============
  try { await c.navTab('More'); await sleep(1500);
    c.netCalls = []; const openV = await c.tapByRegex(/^Verify Students/, 'p07_open'); R['P0-7_open'] = openV;
    shots.push(await c.shot('t13_49_verify.png'));
    let tree = await c.semFull();
    const card = tree.find(n => /PRIYANSHU|SHAKYA|pending|Pending|Verified/i.test(n.text));
    R['P0-7_student_card'] = card ? { found:true, text: card.text.slice(0,90) } : { found:false };
    for (const lbl of ['Save','Review','Prev','Next']) {
      c.netCalls = []; const r = await c.tapByRegex(new RegExp('^' + lbl + '$', 'i'), 'p07_' + lbl.toLowerCase());
      R['P0-7_' + lbl.toLowerCase()] = r;
    }
    R['P0-7_verify_post'] = R['P0-7_save'] ? R['P0-7_save'].api_calls.filter(x => /verify|students/i.test(x.url)) : [];
    shots.push(await c.shot('t13_50_verify_after.png'));
  } catch(e){ R['P0-7']={error:e.message}; }

  // ============ P1-2 T5 students: 95 assigned vs empty roster ============
  try { await c.navTab('Home'); await sleep(1500);
    c.netCalls = []; const st = await c.tapByRegex(/Assigned students/, 'p12_stat'); R['P1-2_open'] = st;
    shots.push(await c.shot('t13_51_students.png'));
    let tree = await c.semFull();
    const empty = tree.find(n => /No students/i.test(n.text));
    R['P1-2_roster_empty'] = empty ? empty.text.slice(0,70) : null;
    R['P1-2_has95'] = !!tree.find(n => /\b95\b/.test(n.text));
    c.netCalls = []; const sf = await c.tapByRegex(/^Sort|^Filter/, 'p12_sort'); R['P1-2_sort'] = sf;
    shots.push(await c.shot('t13_52_students_sort.png'));
  } catch(e){ R['P1-2']={error:e.message}; }

  fs.writeFileSync(path.join(OUT,'t13_evidence.json'), JSON.stringify(R,null,2));
  console.log('\n=== T13 EVIDENCE WRITTEN: t13_evidence.json ===');
  for (const k of Object.keys(R)) { const v=R[k]; if(v&&typeof v==='object'&&v.dead_tap!==undefined) console.log(`${k}: dead=${v.dead_tap} reason=${v.reason} tap=${v.target?('('+v.target.tapX+','+v.target.tapY+')'):'-'} api=${v.api_calls?v.api_calls.length:'?'} changed=${v.screen_changed}`); }
  await fetch('http://127.0.0.1:9222/json/close/'+t.id).catch(()=>{}); ws.close(); process.exit(0);
})().catch(e => { console.error('CDP_FAIL_STOP:', e.message); process.exit(1); });
