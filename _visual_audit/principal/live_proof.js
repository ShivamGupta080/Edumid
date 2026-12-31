// Minimal CDP live proof for Principal P4A
// Uses the EdumID Principal app at http://127.0.0.1:8184/
const { WebSocket } = require('ws');
const fs = require('fs');
const path = require('path');
const OUT = 'D:/_edumid_main_all/_visual_audit/principal';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function wsUrl() {
  for (let i = 0; i < 60; i++) {
    try {
      const l = await (await fetch('http://127.0.0.1:9222/json')).json();
      const p = l.find(t => t.type === 'page');
      if (p && p.url && p.url.includes(':8184')) return p.webSocketDebuggerUrl;
    } catch (_) { }
    await sleep(500);
  }
  throw new Error('no CDP');
}

const ws = new WebSocket(await wsUrl());
ws.addEventListener('open', () => {
  console.log('CDP connected');
});

ws.addEventListener('message', e => {
  const m = JSON.parse(e.data);
  console.log('CDP msg:', m.method, m.id);
});
