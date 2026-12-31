const { connectAndLogin } = require('./audit26_infra.cjs');

(async () => {
  const c = await connectAndLogin();
  // Explore Home screen semantics
  const sem = await c.semFull();
  console.log('=== HOME SCREEN SEMANTICS (' + sem.length + ') ===');
  sem.forEach((s, i) => {
    console.log(`[${i}] role=${s.role} x=${s.x} y=${s.y} w=${s.w} h=${s.h} :: ${s.text}`);
  });
  // Also capture screenshot
  await c.shot('a26_home_screen.png');
  console.log('Screenshot saved');
  process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
