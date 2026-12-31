/* Re-capture login after longer CanvasKit load + probe field bands. */
const APP = 'http://127.0.0.1:8188/';
const CDP = 'http://127.0.0.1:9222';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getWs() {
  const list = await (await fetch(`${CDP}/json`)).json();
  let page = list.find((t) => t.type === 'page' && t.url.includes(':8188'));
  if (!page) {
    page = await (await fetch(`${CDP}/json/new?${encodeURIComponent(APP)}`, { method: 'PUT' })).json();
  }
  return page.webSocketDebuggerUrl;
}

async function main() {
  const wsUrl = await getWs();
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
  await sleep(7000);
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  require('fs').writeFileSync(
    'D:/_edumid_main_all/_visual_audit/staff/app_login2.png',
    Buffer.from(shot.data, 'base64'),
  );
  console.log('login2 shot written');
  ws.close();
}
main().catch((e) => { console.error('ERR', e); process.exit(1); });
