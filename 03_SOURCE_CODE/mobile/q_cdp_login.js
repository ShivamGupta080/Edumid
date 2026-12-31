const http = require('http');
const fs = require('fs');
const path = require('path');

const OUT = 'D:/_edumid_main_all/_visual_audit/vendor';
if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true });

function httpGet(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let d = '';
      res.on('data', (c) => (d += c));
      res.on('end', () => resolve(d));
    }).on('error', reject);
  });
}

async function getPage() {
  const list = JSON.parse(await httpGet('http://127.0.0.1:9222/json'));
  return list.find((t) => t.type === 'page' && t.url.includes(':8184'));
}

async function main() {
  let page = await getPage();
  if (!page) {
    const created = JSON.parse(await httpGet('http://127.0.0.1:9222/json/new?http://127.0.0.1:8184/'));
    await new Promise((r) => setTimeout(r, 5000));
    page = await getPage();
  }
  if (!page) { console.log('NO_PAGE'); process.exit(1); }
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0;
  const pending = new Map();
  const send = (method, params = {}) => new Promise((resolve) => {
    const i = ++id;
    pending.set(i, resolve);
    ws.send(JSON.stringify({ id: i, method, params }));
  });
  await new Promise((r) => { ws.onopen = r; });
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      pending.get(m.id)(m.result);
      pending.delete(m.id);
    }
  };
  const evalJs = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r && r.exceptionDetails) { console.log('EVAL_ERR', JSON.stringify(r.exceptionDetails).slice(0, 200)); return undefined; }
    return r && r.result ? r.result.value : undefined;
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const shot = async (name) => {
    const r = await send('Page.captureScreenshot', { format: 'png' });
    if (r && r.data) {
      fs.writeFileSync(path.join(OUT, name), Buffer.from(r.data, 'base64'));
      console.log('SHOT', name);
    } else console.log('NOSHOT', name);
  };

  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 412, height: 915, deviceScaleFactor: 2, mobile: true });

  await evalJs('localStorage.clear(); location.reload(); "ok"');
  await sleep(7000);
  await shot('V4A_00_loading.png');

  const domText = await evalJs('document.body ? document.body.innerText.slice(0, 1200) : ""');
  console.log('DOM_INITIAL:', JSON.stringify(domText));
  const inputs = await evalJs('Array.from(document.querySelectorAll("input")).map(i=>({type:i.type,ph:i.placeholder,name:i.name})).slice(0,10)');
  console.log('INPUTS:', JSON.stringify(inputs));
  ws.close();
}
main().catch((e) => { console.log('ERR', e.message); process.exit(1); });
