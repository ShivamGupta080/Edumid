/* Student prototype → LIGHT-theme screenshots for the parity sheets.
 *
 * The prototype is fixed to `<html data-theme="light">`
 * (`student_app_hermes.html:2`), so every proto capture must be light. This
 * drives headless Chrome over CDP and sets the prototype's own router state
 * (`state.loggedIn` / `state.loading` / `state.screen` + `render()`) instead of
 * clicking, so one run captures every screen at the same 390x844 @2x viewport
 * as `tool/student_parity_shots.dart`.
 *
 * Usage (the prototype must be served over http — localStorage needs it):
 *   python -m http.server 8199 --bind 127.0.0.1   (in 02_DESIGN/Mobile_Design)
 *   node tool/student_proto_shots.js http://127.0.0.1:8199/student_app_hermes.html
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9338;
const OUT = path.join(__dirname, 'shots');
const URL_BASE = process.argv[2] || 'http://127.0.0.1:8199/student_app_hermes.html';

// prototype `state.screen` → output file suffix (same order as the app tool)
const SCREENS = [
  ['student', 'home'],
  ['idcard', 'idcard'],
  ['attendance', 'attendance'],
  ['timetable', 'timetable'],
  ['more', 'more'],
  ['documents', 'documents'],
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
      '--user-data-dir=' + path.join(require('os').tmpdir(), 'edumid-student-proto-shots'),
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
  // The prototype runs its own init (and a first-load skeleton); setting the
  // router state before that settles gets overwritten back to the login gate —
  // which is exactly how the first run captured a dark login screen. Wait for
  // init, then force the state per screen and VERIFY the rendered screen.
  await sleep(4500);

  const theme = await send('Runtime.evaluate', {
    expression: 'document.documentElement.getAttribute("data-theme")',
    returnByValue: true,
  });
  console.log('prototype theme =', theme.result.value);

  for (const [screen, file] of SCREENS) {
    const r = await send('Runtime.evaluate', {
      expression:
        `(function(){state.loggedIn=true;state.loading=false;state.screen=${JSON.stringify(screen)};` +
        `var m=document.querySelector('.main');if(m)m.scrollTop=0;render();` +
        `var s=document.querySelector('[data-screen]');` +
        `return s?s.getAttribute('data-screen'):null})()`,
      returnByValue: true,
    });
    if (r.exceptionDetails) {
      console.error('evaluate failed for', screen, JSON.stringify(r.exceptionDetails));
    }
    await sleep(1200);
    // Prove the capture is the requested screen, not the login gate.
    const now = await send('Runtime.evaluate', {
      expression: `(function(){var s=document.querySelector('[data-screen]');` +
        `return s?s.getAttribute('data-screen'):null})()`,
      returnByValue: true,
    });
    if (now.result.value !== screen) {
      console.error('SCREEN MISMATCH: wanted', screen, 'got', now.result.value);
    }
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    const out = path.join(OUT, `student_parity_${file}_proto.png`);
    fs.writeFileSync(out, Buffer.from(shot.data, 'base64'));
    console.log('wrote', out, '(screen =', now.result.value + ')');
  }

  ws.close();
  proc.kill();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
