/* Staff app live-proof CDP driver (shared Edge :9222, app on :8188).
 * Step 1: create a page target, navigate, dump the initial (login) state. */
const APP = 'http://127.0.0.1:8188/';
const CDP = 'http://127.0.0.1:9222';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getWs() {
  // Find a page target pointing at the app; else create one.
  const list = await (await fetch(`${CDP}/json`)).json();
  let page = list.find((t) => t.type === 'page' && t.url.includes(':8188'));
  if (!page) {
    const created = await (await fetch(`${CDP}/json/new?${encodeURIComponent(APP)}`, { method: 'PUT' })).json();
    page = created;
  }
  return page.webSocketDebuggerUrl;
}

async function main() {
  const wsUrl = await getWs();
  console.log('wsUrl =', wsUrl);
  const ws = new WebSocket(wsUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const pending = new Map();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
    }
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const mid = ++id;
      pending.set(mid, { resolve, reject });
      ws.send(JSON.stringify({ id: mid, method, params }));
    });

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 390, height: 844, deviceScaleFactor: 2, mobile: true,
  });
  await send('Page.navigate', { url: APP });
  await sleep(3500);
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  require('fs').writeFileSync(
    'D:/_edumid_main_all/_visual_audit/staff/app_login.png',
    Buffer.from(shot.data, 'base64'),
  );
  // Dump any visible text (Flutter CanvasKit may expose semantic nodes).
  let text = '';
  try {
    const ev = await send('Runtime.evaluate', {
      expression: 'document.body ? document.body.innerText.slice(0,800) : ""',
      returnByValue: true,
    });
    text = ev.result ? ev.result.value : '';
  } catch (_) {}
  console.log('BODY TEXT >>>', JSON.stringify(text));
  console.log('login shot written');
  ws.close();
}
main().catch((e) => { console.error('ERR', e); process.exit(1); });
