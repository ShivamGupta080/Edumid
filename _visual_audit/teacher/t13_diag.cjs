// t13_diag.cjs — dump full semantics tree after login + after each nav tab.
const fs = require('fs'); const path = require('path');
const OUT = 'D:/_edumid_main_all/_visual_audit/teacher';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
class C {
  constructor(ws) { this.ws = ws; this.id = 0; this.p = new Map();
    ws.addEventListener('message', e => { const m = JSON.parse(e.data);
      if (m.id && this.p.has(m.id)) { const x = this.p.get(m.id); this.p.delete(m.id); m.error ? x.reject(new Error(JSON.stringify(m.error))) : x.resolve(m.result); } }); }
  send(m, p = {}) { const id = ++this.id; return new Promise((res, rej) => { this.p.set(id, { resolve: res, reject: rej }); this.ws.send(JSON.stringify({ id, method: m, params: p })); setTimeout(() => { if (this.p.has(id)) { this.p.delete(id); rej(new Error('timeout ' + m)); } }, 30000); }); }
  async eval(x) { const r = await this.send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 300)); return r.result.value; }
  async semFull() { await this.eval(`(()=>{const p=document.querySelector('flt-semantics-placeholder');if(p)p.click();return 1})()`); await sleep(900);
    return this.eval(`(()=>[...document.querySelectorAll('flt-semantics')].map(e=>{const r=e.getBoundingClientRect();return {role:e.getAttribute('role'),text:(e.textContent||'').trim(),x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height)}}).filter(x=>x.w>0&&x.h>0))()`); }
  async click(x, y) { await this.send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1}); await this.send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1}); await sleep(2500); }
}
async function login(c) {
  await c.eval(`(()=>{const p=document.querySelector('flt-semantics-placeholder');if(p)p.click();return 1})()`); await sleep(1200);
  const by = (re) => c.eval(`(()=>{const n=[...document.querySelectorAll('flt-semantics')].find(i=>${re.toString()} && (i.textContent||'').trim());if(!n)return null;const r=n.getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};})()`);
  const clickAt = async (pt) => { if(!pt)return; await c.send('Input.dispatchMouseEvent',{type:'mousePressed',x:pt.x,y:pt.y,button:'left',clickCount:1}); await c.send('Input.dispatchMouseEvent',{type:'mouseReleased',x:pt.x,y:pt.y,button:'left',clickCount:1}); await sleep(400); };
  const sc = await by(/School code/i); if(!sc) throw new Error('no school code');
  await clickAt(sc); await c.eval(`(()=>{const el=document.activeElement;if(el&&el.select)el.select();return 1})()`); await c.send('Input.insertText',{text:'DEMO100'}); await sleep(400);
  const em = await by(/mobile|email|identifier/i); await clickAt(em); await c.eval(`(()=>{const el=document.activeElement;if(el&&el.select)el.select();return 1})()`); await c.send('Input.insertText',{text:'teacher3231@demo.edumid'}); await sleep(400);
  const pw = await by(/Password/i); await clickAt(pw); await c.eval(`(()=>{const el=document.activeElement;if(el&&el.select)el.select();return 1})()`); await c.send('Input.insertText',{text:'EdumidDemo@123'}); await sleep(400);
  const go = await by(/^(Sign in|Sign In|Login)$/i); if(!go) throw new Error('no sign in');
  await clickAt(go); await sleep(14000);
  await c.eval(`(()=>{const p=document.querySelector('flt-semantics-placeholder');if(p)p.click();return 1})()`); await sleep(1200);
}
function dump(tree, name) {
  const lines = tree.filter(x => x.text && x.text.length < 80).map(x => `${x.role||'?'}|${x.text.replace(/\n/g,'\\\\n').slice(0,70)}|x:${x.x},y:${x.y},w:${x.w},h:${x.h}`);
  console.log(`===== ${name} (${lines.length} nodes) =====`);
  lines.forEach(l => console.log(l));
  return lines;
}
(async () => {
  const t = await (await fetch('http://127.0.0.1:9222/json/new?about:blank', { method: 'PUT' })).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.addEventListener('open', r); ws.addEventListener('error', j); });
  const c = new C(ws);
  await c.send('Page.enable'); await c.send('Runtime.enable');
  await c.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await c.send('Page.navigate', { url: 'http://127.0.0.1:8184/' });
  await sleep(12000);
  await login(c);
  let tree = await c.semFull();
  dump(tree, 'HOME_AFTER_LOGIN');
  // Try to find nav tabs by text
  const navCandidates = tree.filter(x => /^Home$|^Classes$|^Data$|^Attendance$|^More$/.test(x.text.trim()) && x.h < 100 && x.h > 20);
  console.log('NAV_CANDIDATES:', JSON.stringify(navCandidates.map(x=>({t:x.text,x:x.x,y:x.y,w:x.w,h:x.h}))));
  // click More (find it)
  const more = tree.find(x => /^More$/.test(x.text.trim()));
  if (more) { await c.click(more.x+Math.round(more.w/2), more.y+Math.round(more.h/2)); await sleep(3000);
    let mt = await c.semFull(); dump(mt, 'MORE_MENU');
    const att = mt.find(x => /^Attendance$/.test(x.text.trim()));
    if (att) { await c.click(att.x+Math.round(att.w/2), att.y+Math.round(att.h/2)); await sleep(4000); let at=await c.semFull(); dump(at,'ATTENDANCE'); }
  }
  // Classes tab
  const cls = tree.find(x => /^Classes$/.test(x.text.trim()));
  if (cls) { await c.click(cls.x+Math.round(cls.w/2), cls.y+Math.round(cls.h/2)); await sleep(3000);
    let ct = await c.semFull(); dump(ct, 'CLASSES');
  }
  await fetch('http://127.0.0.1:9222/json/close/' + t.id).catch(()=>{});
  ws.close(); process.exit(0);
})().catch(e => { console.error('DIAG_FAIL:', e.message); process.exit(1); });
