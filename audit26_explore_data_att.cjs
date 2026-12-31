const { connectAndLogin, tapTab } = require('./audit26_infra.cjs');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const c = await connectAndLogin();
  
  // Explore Data tab
  await tapTab(c, 'Data'); await sleep(1500);
  let sem = await c.semFull();
  console.log('=== DATAHOME SEMANTICS (' + sem.length + ') ===');
  sem.forEach((s, i) => console.log(`[${i}] x=${s.x} y=${s.y} w=${s.w} h=${s.h} :: ${s.text}`));
  await c.shot('a26_datahome.png');
  
  // Explore Attendance tab
  await tapTab(c, 'Attendance'); await sleep(1500);
  sem = await c.semFull();
  console.log('\n=== ATTENDANCE SEMANTICS (' + sem.length + ') ===');
  sem.forEach((s, i) => console.log(`[${i}] x=${s.x} y=${s.y} w=${s.w} h=${s.h} :: ${s.text}`));
  await c.shot('a26_attendance.png');
  
  process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
