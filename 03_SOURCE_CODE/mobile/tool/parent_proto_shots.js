/* Parent prototype → LIGHT-theme screenshots for the parity sheets.
 *
 * The prototype is fixed to `<html data-theme="light">`
 * (`parent_app_hermes.html:2`), so every proto capture must be light. This
 * drives headless Chrome over CDP and sets the prototype's own router state
 * (`state.loggedIn` / `state.screen` + `render()`) instead of clicking, so one
 * run captures every screen at the same 390x844 @2x viewport as
 * `tool/parent_parity_shots.dart`.
 *
 * Usage (prototype must be served over http — localStorage needs it):
 *   python -m http.server 8199 --bind 127.0.0.1   (in 02_DESIGN/Mobile_Design)
 *   node tool/parent_proto_shots.js http://127.0.0.1:8199/parent_app_hermes.html
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9333;
const OUT = path.join(__dirname, 'shots');
const URL_BASE = process.argv[2] || 'http://127.0.0.1:8199/parent_app_hermes.html';

const SCREENS = [
  ['home', 'home'],
  ['idcard', 'idcard'],
  ['verify', 'verify'],
  ['more', 'more'],
  ['notifications', 'notifications'],
  ['wards', 'wards'],
  ['ward-dash', 'ward_dash'],
  ['bus', 'bus'],
  ['correction', 'correction'],
  ['attendance', 'attendance'],
  ['notices', 'notices'],
  ['social', 'social'],
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const proc = spawn(
    CHROME,
    [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--no-first-run',
      '--remote-debugging-port=' + PORT,
      '--user-data-dir=' + path.join(require('os').tmpdir(), 'edumid-proto-shots'),
      'about:blank',
    ],
    { stdio: 'ignore' },
  );

  let wsUrl = null;
  for (let i = 0; i < 60 && !wsUrl; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const list = await res.json();
      const page = list.find((t) => t.type === 'page');
      if (page) wsUrl = page.webSocketDebuggerUrl;
    } catch (_) {}
    if (!wsUrl) await sleep(250);
  }
  if (!wsUrl) {
    console.error('chrome CDP not reachable on', PORT);
    proc.kill();
    process.exit(1);
  }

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
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    mobile: true,
  });

  await send('Page.navigate', { url: URL_BASE });
  await sleep(2500);

  const theme = await send('Runtime.evaluate', {
    expression: 'document.documentElement.getAttribute("data-theme")',
    returnByValue: true,
  });
  console.log('prototype theme =', theme.result.value);

  for (const [screen, file] of SCREENS) {
    await send('Runtime.evaluate', {
      expression:
        `(function(){state.loggedIn=true;state.screen=${JSON.stringify(screen)};` +
        `var m=document.querySelector('.main');if(m)m.scrollTop=0;render();return state.screen})()`,
      returnByValue: true,
    });
    await sleep(900);
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    const out = path.join(OUT, `parent_parity_${file}_proto.png`);
    fs.writeFileSync(out, Buffer.from(shot.data, 'base64'));
    console.log('wrote', out);
  }

  ws.close();
  proc.kill();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
