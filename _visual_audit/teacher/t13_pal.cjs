// t13_pal.cjs — tap P/A/L radios directly; Mark All Present; P1-2 students clean nav; P0-7 Prev/Next offset.
const fs = require('fs'); const path = require('path');
const OUT = 'D:/_edumid_main_all/_visual_audit/teacher';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
class C {
  constructor(ws) { this.ws = ws; this.id = 0; this.p = new Map(); this.netCalls = []; this._pr = new Map();
    ws.addEventListener('message', e => { const m = JSON.parse(e.data);
      if (m.method === 'Network.requestWillBeSent') { const r = m.params.request; if (/\/api\/v1\//.test(r.url)) this._pr.set(m.params.requestId, { method: r.method, url: r.url }); }
      if (m.method === 'Network.responseReceived') { const r = m.params.response; if (/\/api\/v1\//.test(r.url)) { const pre = this._pr.get(m.params.requestId) || {}; this.netCalls.push({ method: pre.method || '?', url: r.url.replace('http://192.168.29.233:3000','').replace('http://127.0.0.1:3000',''), status: r.status }); this._pr.delete(m.params.requestId); } }
      if (m.id && this.p.has(m.id)) { const x = this.p.get(m.id); this.p.delete(m.id); m.error ? x.reject(new Error(JSON.stringify(m.error))) : x.resolve(m.result); } }); }
  send(m, p = {}) { const id = ++this.id; return new Promise((res, rej) => { this.p.set(id, { resolve: res, reject: rej }); this.ws.send(JSON.stringify({ id, method: m, params: p })); setTimeout(() => { if (this.p.has(id)) { this.p.delete(id); rej(new Error('timeout ' + m)); } }, 30000); }); }
  async eval(x) { const r = await this.send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 300)); return r.result.value; }
  async semFull() { await this.eval(`(()=>{const p=document.querySelector('flt-semantics-placeholder');if(p)p.click();return 1})()`); await sleep(900);
    return this.eval(`(()=>[...document.querySelectorAll('flt-semantics')].map(e=>{const r=e.getBoundingClientRect();return {role:e.getAttribute('role'),text:(e.textContent||'').trim(),x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height)}}).filter(x=>x.w>0&&x.h>0))()`); }
  async screenName() { const t = await this.semFull(); const head = t.find(x => x.text && x.y < 130 && x.y >= 0 && x.w > 250 && x.text.length > 6 && !/Tab \d of 5/.test(x.text)); return head ? head.text.split('\n')[0].slice(0,40) : 'unknown'; }
  async shot(f) { const r = await this.send('Page.captureScreenshot', { format: 'png' }); const full = path.join(OUT, f); fs.writeFileSync(full, Buffer.from(r.data, 'base64')); return { file: f, bytes: fs.statSync(full).size }; }
  async tapAt(x, y) { await this.send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y}); await this.send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1}); await sleep(60); await this.send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1}); await sleep(2600); }
  async scroll(dy) { await this.send('Input.dispatchMouseEvent',{type:'mouseWheel',x:195,y:400,deltaX:0,deltaY:dy}); await sleep(700); }
  async navTab(label) { let tree = await this.semFull(); const tab = tree.find(n => n.text && n.text.startsWith(label) && /Tab \d of 5/.test(n.text)); if (!tab) return false; const x=tab.x+Math.round(tab.w/2), y=tab.y+Math.round(tab.h/2); await this.tapAt(x,y); await sleep(2500); return true; }
  async bringIntoView(pred) { let tree = await this.semFull(); let node = tree.find(pred);
    for (let k=0;k<20;k++){ if(!node) return {found:false,node:null}; const cy=node.y+node.h/2; if(cy>=100&&cy<=760) return {found:true,node,inView:true}; const dy=cy>760?280:-280; await this.scroll(dy); tree=await this.semFull(); node=tree.find(pred); }
    return {found:!!node,node,inView:false}; }
  async tapBy(pred, tag) { const s = await this.bringIntoView(pred); if(!s.found||!s.node) return { tag, target:null, dead_tap:true, reason:'element-not-found', api_calls:this.netCalls.slice(), screen_changed:false, after_short:[] };
    const n=s.node; const tx=n.x+Math.round(n.w/2), ty=n.y+Math.round(n.h/2); const before=await this.screenName(); await this.tapAt(tx,ty); const after=await this.screenName(); const at=await this.semFull();
    return { tag, target:{x:n.x,y:n.y,w:n.w,h:n.h,tapX:tx,tapY:ty,centreY:ty,inView:s.inView}, dead_tap:false, reason:s.inView?'tapped-in-view':'tapped-offscreen', api_calls:this.netCalls.slice(), screen_changed:before!==after, screen_before:before, screen_after:after, after_short:at.filter(x=>x.text&&x.text.length<70).map(x=>x.text.replace(/\n/g,'|')).slice(0,14) }; }
}
(async () => {
  const t = await (await fetch('http://127.0.0.1:9222/json/new?about:blank', { method: 'PUT' })).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r,j)=>{ws.addEventListener('open',r);ws.addEventListener('error',j);});
  const c = new C(ws); await c.send('Page.enable'); await c.send('Runtime.enable'); await c.send('Network.enable');
  await c.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await c.send('Page.navigate',{url:'http://127.0.0.1:8184/'}); await sleep(12000);
  const R = {}; const shots=[];
  await c.navTab('Attendance'); await sleep(2000);
  // tap 6-A selector
  await c.tapBy(n=>n.text&&n.text.trim()==='6-A'&&n.role==='button','sel6a'); await sleep(1500);
  // scroll to student rows
  let tree=await c.semFull(); let rows=[];
  for (let i=0;i<8;i++){ tree=await c.semFull(); rows=tree.filter(n=>n.role==='radio'&&n.w>40); if(rows.length) break; await c.scroll(300); }
  R['P0-5_radio_count']=rows.length;
  R['P0-5_radios']=rows.slice(0,6).map(n=>({x:n.x,y:n.y,w:n.w,h:n.h}));
  // tap first radio (P at x~230) — capture API
  if (rows[0]) { c.netCalls=[]; const before=await c.screenName(); await c.tapAt(rows[0].x+Math.round(rows[0].w/2), rows[0].y+Math.round(rows[0].h/2)); const after=await c.screenName();
    R['P0-5_tap_radio1']={tap:(rows[0].x+Math.round(rows[0].w/2))+','+(rows[0].y+Math.round(rows[0].h/2)), api:c.netCalls.slice(), changed:before!==after}; }
  // scroll back up to Mark All Present
  for (let i=0;i<6;i++){ tree=await c.semFull(); if (tree.find(n=>n.text&&n.text.trim()==='Mark All Present')) break; await c.scroll(-300); }
  c.netCalls=[]; R['P0-5_MarkAllPresent']=await c.tapBy(n=>n.text&&n.text.trim()==='Mark All Present','p05_map');
  R['P0-5_map_api']=R['P0-5_MarkAllPresent']?R['P0-5_MarkAllPresent'].api_calls:[];
  shots.push(await c.shot('t13_80_attendance.png'));

  // P1-2 Students — clean nav Home -> tap Assigned students
  await c.navTab('Home'); await sleep(2000);
  tree=await c.semFull();
  R['P1-2_home_nodes']=tree.filter(n=>/Assigned students|Today's classes/.test(n.text)).map(n=>({t:n.text.slice(0,30),x:n.x,y:n.y,w:n.w,h:n.h}));
  c.netCalls=[]; R['P1-2_open']=await c.tapBy(n=>n.text&&/Assigned students/.test(n.text),'p12_stat');
  R['P1-2_screen']=await c.screenName();
  tree=await c.semFull();
  R['P1-2_empty']=tree.find(n=>/No students/i.test(n.text))?tree.find(n=>/No students/i.test(n.text)).text.slice(0,60):null;
  R['P1-2_has95']=!!tree.find(n=>/\b95\b/.test(n.text));
  R['P1-2_studentscreen_nodes']=tree.filter(n=>n.text&&/student|Student|Adm|Roll|class/i.test(n.text)&&n.w>200).map(n=>n.text.slice(0,50)).slice(0,5);
  shots.push(await c.shot('t13_81_students.png'));

  // P0-7 Prev/Next — merged node offset tap
  await c.navTab('More'); await sleep(1500);
  await c.tapBy(n=>n.text&&n.text.startsWith('Verify Students')&&n.w>200,'p07open'); await sleep(2500);
  tree=await c.semFull();
  const merged=tree.find(n=>/^Prev\|Next\|Save Review/.test(n.text));
  R['P0-7_merged']=merged?{x:merged.x,y:merged.y,w:merged.w,h:merged.h,t:merged.text.slice(0,28)}:null;
  if (merged) { c.netCalls=[]; const before=await c.screenName(); await c.tapAt(merged.x+45, merged.y+15); await sleep(2000); const after=await c.screenName(); R['P0-7_prev_tap']={api:c.netCalls.slice(), changed:before!==after, before, after};
    c.netCalls=[]; const b2=await c.screenName(); await c.tapAt(merged.x+merged.w-60, merged.y+15); await sleep(2000); const a2=await c.screenName(); R['P0-7_next_tap']={api:c.netCalls.slice(), changed:b2!==a2, before:b2, after:a2}; }
  shots.push(await c.shot('t13_82_verify.png'));

  fs.writeFileSync(path.join(OUT,'t13_pal_evidence.json'), JSON.stringify(R,null,2));
  console.log('=== T13 PAL EVIDENCE WRITTEN ===');
  for (const k of Object.keys(R)) { const v=R[k]; if(v&&typeof v==='object'&&v.dead_tap!==undefined) console.log(`${k}: dead=${v.dead_tap} reason=${v.reason} api=${v.api_calls?v.api_calls.length:'?'} changed=${v.screen_changed}`); }
  await fetch('http://127.0.0.1:9222/json/close/'+t.id).catch(()=>{}); ws.close(); process.exit(0);
})().catch(e => { console.error('CDP_FAIL_STOP:', e.message); process.exit(1); });
