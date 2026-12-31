// ============================================================================
// AUDIT26 INFRA v2 — handles merged semantics nodes + doTapByNode
// ============================================================================
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const OUT = 'D:/_edumid_main_all/_visual_audit/teacher';
const APP = 'http://127.0.0.1:8184/';
const RESULTS_FILE = 'D:/_edumid_main_all/PROJECT_TRACKER/audit26_results.json';

fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(path.dirname(RESULTS_FILE), { recursive: true });

class C {
  constructor(ws) {
    this.ws = ws; this.id = 0; this.p = new Map(); this.netResponses = [];
    ws.addEventListener('message', e => {
      const m = JSON.parse(e.data);
      if (m.method === 'Network.responseReceived' && m.params && m.params.response) {
        this.netResponses.push({ url: m.params.response.url, status: m.params.response.status, method: m.params.response.requestMethod });
      }
      if (m.id && this.p.has(m.id)) {
        const x = this.p.get(m.id); this.p.delete(m.id);
        m.error ? x.reject(new Error(JSON.stringify(m.error))) : x.resolve(m.result);
      }
    });
  }
  send(m, p = {}) {
    const id = ++this.id;
    return new Promise((res, rej) => {
      this.p.set(id, { resolve: res, reject: rej });
      this.ws.send(JSON.stringify({ id, method: m, params: p }));
      setTimeout(() => { if (this.p.has(id)) { this.p.delete(id); rej(new Error('timeout ' + m)); } }, 30000);
    });
  }
  netSince(idx) { return this.netResponses.slice(idx); }
  netLen() { return this.netResponses.length; }
  async eval(x) {
    const r = await this.send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 300));
    return r.result.value;
  }
  async shot(f) {
    const r = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(OUT, f), Buffer.from(r.data, 'base64'));
    return f;
  }
  async click(x, y) {
    await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await this.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await sleep(60);
    await this.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    await sleep(2500);
  }
  async semFull() {
    for (let i = 0; i < 6; i++) {
      await this.eval(`(()=>{const p=document.querySelector('flt-semantics-placeholder');if(p)p.click();return 1})()`); await sleep(1200);
      const r = await this.eval(`(()=>[...document.querySelectorAll('flt-semantics')].map(e=>{const r=e.getBoundingClientRect();return {role:e.getAttribute('role'),text:(e.textContent||'').trim().substring(0,300),x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height)}}).filter(x=>x.w>0))()`);
      if (r && r.length > 0) return r;
    }
    return this.eval(`(()=>[...document.querySelectorAll('flt-semantics')].map(e=>{const r=e.getBoundingClientRect();return {role:e.getAttribute('role'),text:(e.textContent||'').trim().substring(0,300),x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height)}}).filter(x=>x.w>0))()`);
  }
  async screenName() {
    const t = await this.semFull();
    const head = t.find(x => x.text && /^T\d+/.test(x.text) && x.y >= 0 && x.y < 45);
    return head ? head.text.split('\n')[0] : 'unknown';
  }
  async type(txt) {
    for (const ch of txt) { await this.send('Input.insertText', { text: ch }); await sleep(8); }
    await sleep(300);
  }
  async setFieldValue(label, val) {
    return this.eval(`(()=>{for(const el of document.querySelectorAll('input')){if((el.getAttribute('aria-label')||'').includes(${JSON.stringify(label)})){const setter=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;setter.call(el,${JSON.stringify(val)});el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));return el.value;}}return 'nf';})()`);
  }
}

function findNodeInSemTree(semTree, label, nth = 0) {
  // Exact or prefix match on individual nodes
  const matches = semTree.filter(n => n.text && (n.text === label || n.text.startsWith(label + '\n') || n.text.startsWith(label + ' ')));
  if (matches.length > 0) {
    const buttons = matches.filter(n => n.h <= 200);
    const pool = buttons.length > 0 ? buttons : matches;
    const unique = [];
    for (const m of pool) {
      const idx = unique.findIndex(u => Math.abs(u.x - m.x) < 8 && Math.abs(u.y - m.y) < 8);
      if (idx >= 0) { if (m.w * m.h < unique[idx].w * unique[idx].h) unique[idx] = m; }
      else unique.push(m);
    }
    unique.sort((a, b) => a.y - b.y);
    return unique[nth] || unique[0];
  }
  // Substring match within merged nodes (e.g. "Open ClassAdd Student..." contains "Take Attendance")
  const subMatches = semTree.filter(n => n.text && n.text.includes(label) && n.h > 200);
  if (subMatches.length > 0) {
    // Return the merged node; caller must estimate sub-position
    return subMatches[0];
  }
  return null;
}
function getCentreY(node) { if (!node) return null; return node.y + node.h / 2; }

async function scrollUntilVisible(c, label, nth = 0) {
  let node = null, centreY = null;
  for (let attempt = 0; attempt < 6; attempt++) {
    const semTree = await c.semFull();
    node = findNodeInSemTree(semTree, label, nth);
    if (!node) return { node: null, centreY: null, inView: false, reason: 'element-not-found' };
    centreY = getCentreY(node);
    if (centreY >= 100 && centreY <= 760) return { node, centreY, inView: true, reason: 'visible' };
    const y1 = centreY > 760 ? 520 : 280;
    const y2 = centreY > 760 ? 460 : 340;
    await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 195, y: y1 }] });
    for (let i = 1; i <= 5; i++) { const yy = y1 + (y2 - y1) * i / 5; await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 195, y: yy }] }); await sleep(22); }
    await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(600);
  }
  const semTree = await c.semFull();
  node = findNodeInSemTree(semTree, label, nth);
  centreY = node ? getCentreY(node) : null;
  return { node, centreY, inView: centreY >= 100 && centreY <= 760, reason: centreY >= 100 && centreY <= 760 ? 'scrolled-into-view' : 'off-screen-after-scroll' };
}

// Tap a specific node directly (for merged nodes, tap at centre)
async function doTapByNode(c, node) {
  let centreY = getCentreY(node);
  let inView = centreY >= 100 && centreY <= 760;
  let reason = 'visible';
  if (!inView) {
    // Scroll: node is a merged node, use its centre
    const y1 = centreY > 760 ? 520 : 280;
    const y2 = centreY > 760 ? 460 : 340;
    await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 195, y: y1 }] });
    for (let i = 1; i <= 5; i++) { const yy = y1 + (y2 - y1) * i / 5; await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 195, y: yy }] }); await sleep(22); }
    await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(600);
    centreY = getCentreY(node);
    inView = centreY >= 100 && centreY <= 760;
    reason = inView ? 'scrolled-into-view' : 'off-screen-after-scroll';
  }
  if (!inView) {
    const sBefore = await c.screenName(); await sleep(1000); const sAfter = await c.screenName();
    return { target: { label: node.text, rect: null, centreY: null, inView: false, reason }, api_calls: [], net_calls_after_tap: [], screen_changed: sAfter !== sBefore, dead_tap: true, press_md5: 'N/A' };
  }
  const tapX = node.x + node.w / 2, tapY = node.y + node.h / 2;
  const screenBefore = await c.screenName();
  const netBefore = c.netLen();
  await c.click(tapX, tapY); await sleep(2500);
  const screenAfter = await c.screenName();
  const screenChanged = screenAfter !== screenBefore;
  let verifiedApiCalls = [];
  try {
    const apiResources = await c.eval(`(()=>{const resources = performance.getEntriesByType('resource'); const apiCalls = resources.filter(r => r.name.includes('/api/v1/')); return apiCalls.map(r => ({name: r.name.split('?')[0], duration: r.duration})) })()`);
    if (apiResources && apiResources.length > 0) verifiedApiCalls = apiResources.filter(r => r && r.name);
  } catch(e) { /* ignore */ }
  const netAfter = c.netSince(netBefore);
  const netCalls = netAfter.map(r => ({ method: r.method, url: r.url.split('?')[0], status: r.status }));
  const press_md5 = crypto.createHash('md5').update(node.text + '|' + centreY + '|' + screenChanged + '|' + verifiedApiCalls.length + '|' + netCalls.length).digest('hex');
  return {
    target: { label: node.text, rect: { x: node.x, y: node.y, w: node.w, h: node.h }, centreY, inView, reason },
    api_calls: verifiedApiCalls, net_calls_after_tap: netCalls, screen_changed: screenChanged, dead_tap: false, press_md5: press_md5
  };
}

// doTap: label-based with scroll-into-view (handles merged via substring)
async function doTap(c, label, nth = 0) {
  const semTree = await c.semFull();
  let node = findNodeInSemTree(semTree, label, nth);
  let centreY = null, inView = false, reason = '';
  if (!node) { reason = 'element-not-found'; }
  else {
    centreY = getCentreY(node);
    inView = centreY >= 100 && centreY <= 760;
    if (!inView) {
      const sv = await scrollUntilVisible(c, label, nth);
      if (!sv.node) return { target: { label, rect: null, centreY: null, inView: false, reason: sv.reason }, api_calls: [], net_calls_after_tap: [], screen_changed: false, dead_tap: true, press_md5: 'N/A' };
      centreY = sv.centreY; inView = sv.inView; reason = sv.reason; node = sv.node;
    } else { reason = 'visible'; }
  }
  if (!node || centreY === null || !inView) {
    const sBefore = await c.screenName(); await sleep(1000); const sAfter = await c.screenName();
    return { target: { label, rect: null, centreY: centreY, inView: inView, reason: reason }, api_calls: [], net_calls_after_tap: [], screen_changed: sAfter !== sBefore, dead_tap: true, press_md5: 'N/A' };
  }
  const tapX = node.x + node.w / 2, tapY = node.y + node.h / 2;
  const screenBefore = await c.screenName();
  const netBefore = c.netLen();
  await c.click(tapX, tapY); await sleep(2500);
  const screenAfter = await c.screenName();
  const screenChanged = screenAfter !== screenBefore;
  let verifiedApiCalls = [];
  try {
    const apiResources = await c.eval(`(()=>{const resources = performance.getEntriesByType('resource'); const apiCalls = resources.filter(r => r.name.includes('/api/v1/')); return apiCalls.map(r => ({name: r.name.split('?')[0], duration: r.duration})) })()`);
    if (apiResources && apiResources.length > 0) verifiedApiCalls = apiResources.filter(r => r && r.name);
  } catch(e) { /* ignore */ }
  const netAfter = c.netSince(netBefore);
  const netCalls = netAfter.map(r => ({ method: r.method, url: r.url.split('?')[0], status: r.status }));
  const press_md5 = crypto.createHash('md5').update(label + '|' + centreY + '|' + screenChanged + '|' + verifiedApiCalls.length + '|' + netCalls.length).digest('hex');
  return {
    target: { label, rect: { x: node.x, y: node.y, w: node.w, h: node.h }, centreY: centreY, inView: inView, reason: reason },
    api_calls: verifiedApiCalls, net_calls_after_tap: netCalls, screen_changed: screenChanged, dead_tap: false, press_md5: press_md5
  };
}

const TAB_X = { Home: 39, Classes: 117, Data: 195, Attendance: 273, More: 351 };
async function tapTab(c, tabName) {
  const tapX = TAB_X[tabName];
  if (tapX === undefined) return { ok: false, reason: 'tab-not-found' };
  const tapY = 804;
  await c.click(tapX, tapY); await sleep(2500);
  return { ok: true, x: tapX, y: tapY };
}

async function login(c) {
  await c.eval(`(()=>{const p=document.querySelector('flt-semantics-placeholder');if(p)p.click();return 1})()`); await sleep(1500);
  await c.eval(`(()=>{for(const el of document.querySelectorAll('input')){const setter=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;setter.call(el,'');el.dispatchEvent(new Event('input',{bubbles:true}));}return 1})()`); await sleep(300);
  const typeInto = async (label, val) => {
    let focused = false;
    for (let t = 0; t < 4 && !focused; t++) {
      const r = await c.eval(`(()=>{const f=[...document.querySelectorAll('input')].find(i=>(i.getAttribute('aria-label')||'').includes(${JSON.stringify(label)}));if(!f)return 'nf';f.focus();return document.activeElement===f?'focused':('not-focused:'+(document.activeElement&&document.activeElement.tagName));})()`);
      if (r === 'focused') { focused = true; }
      else if (r === 'nf') return 'nf';
      await sleep(400);
    }
    await sleep(200);
    await c.send('Input.insertText', { text: val }); await sleep(500);
    const v = await c.eval(`(()=>{const f=[...document.querySelectorAll('input')].find(i=>(i.getAttribute('aria-label')||'').includes(${JSON.stringify(label)}));return f?f.value:''})()`);
    if (!v) { await c.send('Input.insertText', { text: val }); await sleep(400); }
    return focused ? 'focused' : 'focus-failed';
  };
  console.log('LOGIN field School code:', await typeInto('School code', 'DEMO100'));
  console.log('LOGIN field Email:', await typeInto('Registered mobile or school email', 'teacher3231@demo.edumid'));
  console.log('LOGIN field Password:', await typeInto('Password', 'EdumidDemo@123'));
  const go = await c.eval(`(()=>{const n=[...document.querySelectorAll('flt-semantics')].find(e=>/^(Sign in|Sign In|Login)$/i.test((e.textContent||'').trim()));if(!n)return null;const r=n.getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};})()`);
  if (!go) throw new Error('Sign in button not found');
  console.log('Sign in button at:', JSON.stringify(go));
  await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: go.x, y: go.y });
  await c.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: go.x, y: go.y, button: 'left', clickCount: 1 });
  await sleep(100);
  await c.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: go.x, y: go.y, button: 'left', clickCount: 1 });
  await sleep(14000);
  await c.eval(`(()=>{const p=document.querySelector('flt-semantics-placeholder');if(p)p.click();return 1})()`); await sleep(1200);
}

async function openFreshTab() {
  return new Promise((resolve) => {
    const req = http.request({ host: '127.0.0.1', port: 9222, path: '/json/new?about:blank', method: 'PUT' }, (res) => {
      let data = ''; res.on('data', c => data += c); res.on('end', () => { try { resolve(JSON.parse(data)); } catch(e) { resolve(null); } });
    });
    req.on('error', e => { console.error('newTab error:', e.message); resolve(null); });
    req.end();
  });
}

async function connectAndLogin() {
  const fresh = await openFreshTab();
  if (!fresh || !fresh.webSocketDebuggerUrl) throw new Error('could not open fresh tab');
  console.log('FRESH TAB:', fresh.id);
  const ws = new WebSocket(fresh.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.addEventListener('open', r); ws.addEventListener('error', j); });
  const c = new C(ws);
  await c.send('Page.enable'); await c.send('Runtime.enable'); await c.send('Network.enable');
  await c.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await sleep(1500);
  console.log('Navigating to :8184...');
  await c.send('Page.navigate', { url: APP });
  let booted = false;
  for (let i = 0; i < 30; i++) {
    await sleep(1000);
    try {
      const st = await c.eval(`(()=>({sem:document.querySelectorAll('flt-semantics').length,ph:!!document.querySelector('flt-semantics-placeholder'),ready:document.readyState}))()`);
      if (st && (st.sem > 0 || st.ph)) { booted = true; console.log('Flutter booted after ~' + (i + 1) + 's'); break; }
    } catch(e) { /* still loading */ }
  }
  if (!booted) console.log('WARN: Flutter did not fully boot in 30s');
  await sleep(3000);
  const s0 = await c.semFull();
  const loginSignal = s0.some(x => /School code/.test(x.text)) || s0.some(x => /Sign in as/.test(x.text));
  console.log('ON_LOGIN:', loginSignal, 'semCount:', s0.length);
  if (loginSignal) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      console.log('LOGIN attempt', attempt + '/3');
      await login(c);
      const st = await c.semFull();
      const onHome = st.some(x => /Today's classes|Assigned students|Good evening/.test(x.text));
      console.log('LOGIN attempt', attempt, 'onHome:', onHome);
      if (onHome) break;
    }
  }
  await tapTab(c, 'Home'); await sleep(1500);
  console.log('Ensured Home. screen:', await c.screenName());
  return c;
}

module.exports = { C, sleep, doTap, doTapByNode, tapTab, login, connectAndLogin, findNodeInSemTree, scrollUntilVisible, OUT, RESULTS_FILE };
