const { connectAndLogin, tapTab } = require('./audit26_infra.cjs');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const c = await connectAndLogin();
  await tapTab(c, 'More'); await sleep(2000);
  const sem = await c.semFull();
  console.log('=== MORE SCREEN SEMANTICS (' + sem.length + ') ===');
  sem.forEach((s, i) => {
    console.log(`[${i}] role=${s.role} x=${s.x} y=${s.y} w=${s.w} h=${s.h} :: ${s.text}`);
  });
  await c.shot('a26_more_screen.png');
  process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
