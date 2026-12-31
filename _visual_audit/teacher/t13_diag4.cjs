// t13_diag4.cjs — attendance scroll to find student P/A/L rows; verify save/review exact.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
class C {
  constructor(ws) { this.ws = ws; this.id = 0; this.p = new Map();
    ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && this.p.has(m.id)) { const x = this.p.get(m.id); this.p.delete(m.id); m.error ? x.reject(new Error(JSON.stringify(m.error))) : x.resolve(m.result); } }); }
  send(m, p = {}) { const id = ++this.id; return new Promise((res, rej) => { this.p.set(id, { resolve: res, reject: rej }); this.ws.send(JSON.stringify({ id, method: m, params: p })); setTimeout(() => { if (this.p.has(id)) { this.p.delete(id); rej(new Error('timeout ' + m)); } }, 30000); }); }
  async eval(x) { const r = await this.send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 300)); return r.result.value; }
  async semFull() { await this.eval(`(()=>{const p=document.querySelector('flt-semantics-placeholder');if(p)p.click();return 1})()`); await sleep(900);
    return this.eval(`(()=>[...document.querySelectorAll('flt-semantics')].map(e=>{const r=e.getBoundingClientRect();return {role:e.getAttribute('role'),text:(e.textContent||'').trim(),x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height)}}).filter(x=>x.w>0&&x.h>0))()`); }
  async tap(x, y) { await this.send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1}); await this.send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1}); await sleep(2600); }
  async scroll(dy) { await this.send('Input.dispatchMouseEvent',{type:'mouseWheel',x:195,y:400,deltaX:0,deltaY:dy}); await sleep(800); }
  async navTab(label) { let tree = await this.semFull(); const tab = tree.find(n => n.text && n.text.startsWith(label) && /Tab \d of 5/.test(n.text)); if (!tab) return false; const x=tab.x+Math.round(tab.w/2), y=tab.y+Math.round(tab.h/2); await this.tap(x,y); return true; }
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
function dump(tree, name) {
  const lines = tree.filter(x => x.text && x.text.length < 90).map(x => `${x.role||'?'}|${x.text.replace(/\n/g,'\\\\n').slice(0,72)}|x:${x.x},y:${x.y},w:${x.w},h:${x.h}`);
  console.log(`\n===== ${name} (${lines.length}) =====`); lines.forEach(l => console.log(l));
}
(async () => {
  const t = await (await fetch('http://127.0.0.1:9222/json/new?about:blank', { method: 'PUT' })).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r,j)=>{ws.addEventListener('open',r);ws.addEventListener('error',j);});
  const c = new C(ws); await c.send('Page.enable'); await c.send('Runtime.enable');
  await c.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await c.send('Page.navigate',{url:'http://127.0.0.1:8184/'}); await sleep(12000);
  await login(c);
  // ATTENDANCE
  await c.navTab('Attendance'); await sleep(2000);
  // select 6-A button (already default?) — tap the 6-A chip
  let tree = await c.semFull();
  const a6 = tree.find(n => n.text.trim() === '6-A' && n.role === 'button');
  if (a6) { await c.tap(a6.x+Math.round(a6.w/2), a6.y+Math.round(a6.h/2)); await sleep(3000); }
  dump(await c.semFull(), 'ATT_SELECTED_6A');
  // scroll down to find student rows
  for (let i=0;i<6;i++){ await c.scroll(300); tree = await c.semFull(); if (tree.some(n=>/Present|Absent|Late/i.test(n.text) && n.h<40 && n.w<60)) { console.log('scrolled to rows at i=',i); break; } }
  dump(await c.semFull(), 'ATT_SCROLLED');
  // MORE -> VERIFY, scroll to Save/Review
  await c.navTab('More'); await sleep(1500);
  tree = await c.semFull();
  const vs = tree.find(n => /^Verify Students/.test(n.text));
  if (vs) { await c.tap(vs.x+Math.round(vs.w/2), vs.y+Math.round(vs.h/2)); await sleep(3500); }
  for (let i=0;i<6;i++){ await c.scroll(300); tree = await c.semFull(); if (tree.some(n=>/^Verify$/.test(n.text.trim()) && n.h<60)) { console.log('verify btn visible at i=',i); break; } }
  dump(await c.semFull(), 'VERIFY_SCROLLED');
  await fetch('http://127.0.0.1:9222/json/close/'+t.id).catch(()=>{}); ws.close(); process.exit(0);
})().catch(e => { console.error('DIAG_FAIL:', e.message); process.exit(1); });
