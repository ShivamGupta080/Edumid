// t13_fin.cjs — P0-7 Prev/Next exact coords; P1-2 fresh home tap.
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
  async navTab(label) { let tree = await this.semFull(); const tab = tree.find(n => n.text && n.text.startsWith(label) && /Tab \d of 5/.test(n.text)); if (!tab) return false; const x=tab.x+Math.round(tab.w/2), y=tab.y+Math.round(tab.h/2); await this.tapAt(x,y); await sleep(3000); return true; }
}
(async () => {
  const t = await (await fetch('http://127.0.0.1:9222/json/new?about:blank', { method: 'PUT' })).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r,j)=>{ws.addEventListener('open',r);ws.addEventListener('error',j);});
  const c = new C(ws); await c.send('Page.enable'); await c.send('Runtime.enable'); await c.send('Network.enable');
  await c.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await c.send('Page.navigate',{url:'http://127.0.0.1:8184/'}); await sleep(12000);
  const R = {}; const shots=[];
  // P1-2: Home fresh -> Assigned students tap
  await c.navTab('Home'); await sleep(2000);
  let tree=await c.semFull();
  const stat=tree.find(n=>n.text&&/Assigned students/.test(n.text));
  R['P1-2_stat_node']=stat?{x:stat.x,y:stat.y,w:stat.w,h:stat.h,t:stat.text.slice(0,30)}:null;
  if (stat) { c.netCalls=[]; const b=await c.screenName(); await c.tapAt(stat.x+Math.round(stat.w/2), stat.y+Math.round(stat.h/2)); await sleep(3000); const a=await c.screenName(); R['P1-2_open']={api:c.netCalls.slice(),changed:b!==a,before:b,after:a}; }
  R['P1-2_screen']=await c.screenName();
  tree=await c.semFull();
  R['P1-2_empty']=tree.find(n=>/No students/i.test(n.text))?tree.find(n=>/No students/i.test(n.text)).text.slice(0,60):null;
  R['P1-2_has95']=!!tree.find(n=>/\b95\b/.test(n.text));
  R['P1-2_nodes']=tree.filter(n=>n.text&&/student|Student|Adm|Roll/i.test(n.text)&&n.w>200).map(n=>n.text.slice(0,55)).slice(0,5);
  shots.push(await c.shot('t13_95_students.png'));
  // P0-7: More -> Verify -> Prev/Next exact coords (merged node "Prev|Next|Save Review|1 of 91")
  await c.navTab('More'); await sleep(1500);
  c.netCalls=[]; await c.tapBy2 ? null : null;
  tree=await c.semFull(); const vs=tree.find(n=>n.text&&n.text.startsWith('Verify Students')&&n.w>200&&n.h>40);
  if (vs) { await c.tapAt(vs.x+Math.round(vs.w/2), vs.y+Math.round(vs.h/2)); await sleep(3000); }
  R['P0-7_screen']=await c.screenName();
  tree=await c.semFull();
  const merged=tree.find(n=>/Prev/.test(n.text)&&/Next/.test(n.text)&&/Save Review/.test(n.text));
  R['P0-7_merged']=merged?{x:merged.x,y:merged.y,w:merged.w,h:merged.h,t:merged.text.slice(0,28)}:null;
  if (merged) { c.netCalls=[]; const b=await c.screenName(); await c.tapAt(merged.x+45, merged.y+15); await sleep(2200); const a=await c.screenName(); R['P0-7_prev_tap']={api:c.netCalls.slice(),changed:b!==a,before:b,after:a};
    c.netCalls=[]; const b2=await c.screenName(); await c.tapAt(merged.x+merged.w-55, merged.y+15); await sleep(2200); const a2=await c.screenName(); R['P0-7_next_tap']={api:c.netCalls.slice(),changed:b2!==a2,before:b2,after:a2}; }
  shots.push(await c.shot('t13_96_verify.png'));
  fs.writeFileSync(path.join(OUT,'t13_fin_evidence.json'), JSON.stringify(R,null,2));
  console.log('=== T13 FIN EVIDENCE WRITTEN ===');
  for (const k of Object.keys(R)) { const v=R[k]; if(v&&typeof v==='object'&&v.dead_tap!==undefined) console.log(`${k}: dead=${v.dead_tap} reason=${v.reason} api=${v.api_calls?v.api_calls.length:'?'} changed=${v.screen_changed}`); }
  await fetch('http://127.0.0.1:9222/json/close/'+t.id).catch(()=>{}); ws.close(); process.exit(0);
})().catch(e => { console.error('CDP_FAIL_STOP:', e.message); process.exit(1); });
