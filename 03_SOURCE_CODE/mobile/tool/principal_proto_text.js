/* Principal prototype → rendered TEXT per screen (parity diff without pixels).
 *
 * vision_analyze 404s on this host, so instead of eyeballing two PNGs we dump
 * the prototype's own rendered `innerText` for every screen and diff it against
 * the Flutter screen's strings. Same CDP router trick as
 * `tool/principal_proto_shots.js`.
 *
 *   node tool/principal_proto_text.js http://127.0.0.1:8199/principal_app_hermes.html
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9335;
const OUT = path.join(__dirname, 'shots');
const URL_BASE = process.argv[2] || 'http://127.0.0.1:8199/principal_app_hermes.html';

const SCREENS = [
  ['principal', 'home'],
  ['datahome', 'datahome'],
  ['data', 'students'],
  ['classes', 'classes'],
  ['teachers', 'teachers'],
  ['attendance', 'attendance'],
  ['notices', 'notices'],
  ['proofs', 'proofs'],
  ['studio', 'studio'],
  ['profile', 'profile'],
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const proc = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
    '--remote-debugging-port=' + PORT,
    '--user-data-dir=' + path.join(require('os').tmpdir(), 'edumid-principal-proto-text'),
    'about:blank',
  ], { stdio: 'ignore' });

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
  if (!wsUrl) { console.error('chrome CDP not reachable'); proc.kill(); process.exit(1); }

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
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const mid = ++id;
    pending.set(mid, { resolve, reject });
    ws.send(JSON.stringify({ id: mid, method, params }));
  });

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride',
    { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await send('Page.navigate', { url: URL_BASE });
  await sleep(2500);

  for (const [screen, file] of SCREENS) {
    const r = await send('Runtime.evaluate', {
      expression:
        `(function(){state.loggedIn=true;state.screen=${JSON.stringify(screen)};render();` +
        `var m=document.querySelector('.main')||document.body;` +
        `return (m.innerText||'').replace(/\\n{2,}/g,'\\n').trim()})()`,
      returnByValue: true,
    });
    const out = path.join(OUT, `principal_${file}_proto.txt`);
    fs.writeFileSync(out, r.result.value || '');
    console.log('wrote', out, (r.result.value || '').length, 'chars');
  }

  ws.close();
  proc.kill();
}

main().catch((e) => { console.error(e); process.exit(1); });
