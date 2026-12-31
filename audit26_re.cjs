// ============================================================================
// AUDIT26 RE-AUDIT — Screens 11-26 (were stuck on proof dialog)
// Fixed: all callbacks async
// ============================================================================
const { C, sleep, doTap, doTapByNode, tapTab, login, connectAndLogin, findNodeInSemTree, scrollUntilVisible, OUT, RESULTS_FILE } = require('./audit26_infra.cjs');
const fs = require('fs');

const RESULTS = [];
let c = null;

function record(screen, label, tapResult) {
  RESULTS.push({
    screen, label,
    dead_tap: tapResult.dead_tap,
    reason: tapResult.target.reason,
    inView: tapResult.target.inView,
    centreY: tapResult.target.centreY,
    rect: tapResult.target.rect,
    api_calls: tapResult.api_calls,
    net_calls_after_tap: tapResult.net_calls_after_tap,
    screen_changed: tapResult.screen_changed,
    press_md5: tapResult.press_md5
  });
  const status = tapResult.dead_tap ? 'DEAD' : (tapResult.net_calls_after_tap.length > 0 ? 'API' : (tapResult.screen_changed ? 'NAV' : 'NOEFFECT'));
  const apiStr = tapResult.net_calls_after_tap.map(nc => `${nc.method} ${nc.url.split('?')[0]}=${nc.status}`).join(', ');
  console.log(`  [${screen}] '${label}' → ${status} | ${apiStr} | reason=${tapResult.target.reason}`);
}

async function goHome() { await tapTab(c, 'Home'); await sleep(1000); }
async function goClasses() { await tapTab(c, 'Classes'); await sleep(1000); }
async function goData() { await tapTab(c, 'Data'); await sleep(1000); }
async function goAttendance() { await tapTab(c, 'Attendance'); await sleep(1000); }
async function goMore() { await tapTab(c, 'More'); await sleep(1000); }

async function dismissDialog() {
  const sem = await c.semFull();
  const dismiss = sem.find(s => s.text && s.text === 'Dismiss' && s.h <= 200);
  if (dismiss) {
    console.log('  Dismissing dialog at', dismiss.x, dismiss.y);
    await doTapByNode(c, dismiss);
    await sleep(1000);
  }
}

async function auditScreen(screenName, returnTo) {
  await dismissDialog();
  const sem = await c.semFull();
  const tappable = sem.filter(s => s.h <= 200 && s.text && s.text.trim().length > 0 && s.text.trim().length < 100);
  const unique = [];
  for (const n of tappable) {
    const t = n.text.trim();
    if (n.y > 740) continue;
    if (/^(1|6|95|0|50|2|88)$/.test(t)) continue;
    if (t.length < 2) continue;
    if (t === 'Home' || t === 'Classes' || t === 'Data' || t === 'Attendance' || t === 'More') continue;
    const idx = unique.findIndex(u => Math.abs(u.x - n.x) < 6 && Math.abs(u.y - n.y) < 6);
    if (idx >= 0) continue;
    unique.push(n);
  }
  unique.sort((a, b) => a.y - b.y);
  console.log(`\n=== ${screenName}: ${unique.length} tappable nodes ===`);
  for (const node of unique) {
    const label = node.text.split('\n')[0].substring(0, 60);
    const r = await doTapByNode(c, node);
    record(screenName, label, r);
    await sleep(400);
    if (returnTo && r.screen_changed) { await returnTo(); await sleep(800); await dismissDialog(); }
  }
  return unique.length;
}

(async () => {
  console.log('=== RE-AUDIT SCREENS 11-26 ===');
  c = await connectAndLogin();

  // 11. REPRINT
  await goMore(); await dismissDialog();
  await doTap(c, 'Reprint Requests'); await sleep(1500);
  await dismissDialog();
  await c.shot('a26_reprint2.png');
  await auditScreen('reprint', async () => { await goMore(); await doTap(c, 'Reprint Requests'); await sleep(1000); await dismissDialog(); });

  // 12. CORRECTIONS
  await goMore(); await dismissDialog();
  await doTap(c, 'Corrections'); await sleep(1500);
  await dismissDialog();
  await c.shot('a26_corrections2.png');
  await auditScreen('corrections', async () => { await goMore(); await doTap(c, 'Corrections'); await sleep(1000); await dismissDialog(); });

  // 13. TIMETABLE
  await goMore(); await dismissDialog();
  await doTap(c, 'Timetable'); await sleep(1500);
  await dismissDialog();
  await c.shot('a26_timetable2.png');
  await auditScreen('timetable', async () => { await goMore(); await doTap(c, 'Timetable'); await sleep(1000); await dismissDialog(); });

  // 14. REPORTS
  await goMore(); await dismissDialog();
  await doTap(c, 'Reports'); await sleep(1500);
  await dismissDialog();
  await c.shot('a26_reports2.png');
  await auditScreen('reports', async () => { await goMore(); await doTap(c, 'Reports'); await sleep(1000); await dismissDialog(); });

  // 15. SUPPORT
  await goMore(); await dismissDialog();
  await doTap(c, 'Support'); await sleep(1500);
  await dismissDialog();
  await c.shot('a26_support2.png');
  await auditScreen('support', async () => { await goMore(); await doTap(c, 'Support'); await sleep(1000); await dismissDialog(); });

  // 16. NOTIFICATIONS
  await goMore(); await dismissDialog();
  const semMore = await c.semFull();
  const notifNode = semMore.find(s => s.text && s.text.includes('Notifications'));
  if (notifNode) {
    await doTapByNode(c, notifNode); await sleep(1500);
    await dismissDialog();
    await c.shot('a26_notifications2.png');
    await auditScreen('notifications', async () => {
      await goMore();
      const s2 = await c.semFull();
      const n2 = s2.find(x => x.text && x.text.includes('Notifications'));
      if (n2) await doTapByNode(c, n2);
      await sleep(1000);
      await dismissDialog();
    });
  }

  // 17. PRODUCTS
  await goMore(); await dismissDialog();
  await doTap(c, 'Product Gallery'); await sleep(1500);
  await dismissDialog();
  await c.shot('a26_products2.png');
  await auditScreen('products', async () => { await goMore(); await doTap(c, 'Product Gallery'); await sleep(1000); await dismissDialog(); });

  // 18. PRODUCT
  const semProducts = await c.semFull();
  const productNode = semProducts.find(s => s.text && s.text.length > 0 && s.text.length < 50 && s.h <= 200 && s.y > 200);
  if (productNode) {
    await doTapByNode(c, productNode); await sleep(1500);
    await dismissDialog();
    await c.shot('a26_product2.png');
    await auditScreen('product', async () => {
      await goMore(); await doTap(c, 'Product Gallery'); await sleep(1000); await dismissDialog();
      const sp = await c.semFull();
      const pn = sp.find(x => x.text && x.text.length > 0 && x.text.length < 50 && x.h <= 200 && x.y > 200);
      if (pn) await doTapByNode(c, pn);
    });
  }

  // 19. SOCIAL
  await goMore(); await dismissDialog();
  await doTap(c, 'Social & Recognition'); await sleep(1500);
  await dismissDialog();
  await c.shot('a26_social2.png');
  await auditScreen('social', async () => { await goMore(); await doTap(c, 'Social & Recognition'); await sleep(1000); await dismissDialog(); });

  // 20. MORE
  await goMore(); await dismissDialog();
  await c.shot('a26_more2.png');
  await auditScreen('more', goMore);

  // 21. ADD STUDENT
  await goClasses(); await dismissDialog();
  await doTap(c, 'Add Student'); await sleep(1500);
  await dismissDialog();
  await c.shot('a26_addstudent2.png');
  await auditScreen('addstudent', async () => { await goClasses(); await doTap(c, 'Add Student'); await sleep(1000); await dismissDialog(); });

  // 22. CARDS
  await goMore(); await dismissDialog();
  await doTap(c, 'Receive cards'); await sleep(1500);
  await dismissDialog();
  await c.shot('a26_cards2.png');
  await auditScreen('cards', async () => { await goMore(); await doTap(c, 'Receive cards'); await sleep(1000); await dismissDialog(); });

  // 23. PROFILE
  await goMore(); await dismissDialog();
  const semMore2 = await c.semFull();
  const profileHeader = semMore2.find(s => s.text && s.text.includes('Rajesh Kumar') && s.h <= 200);
  if (profileHeader) {
    await doTapByNode(c, profileHeader); await sleep(1500);
    await dismissDialog();
    await c.shot('a26_profile2.png');
    await auditScreen('profile', async () => {
      await goMore();
      const s3 = await c.semFull();
      const ph = s3.find(x => x.text && x.text.includes('Rajesh Kumar') && x.h <= 200);
      if (ph) await doTapByNode(c, ph);
      await sleep(1000);
      await dismissDialog();
    });
  }

  // 25. REPRINT DETAIL
  await goMore(); await dismissDialog();
  await doTap(c, 'Reprint Requests'); await sleep(1500);
  await dismissDialog();
  const semReprint = await c.semFull();
  const reprintReq = semReprint.find(s => s.text && s.text.length > 0 && s.text.length < 60 && s.h <= 200 && s.y > 200 && !s.text.includes('Dismiss'));
  if (reprintReq) {
    await doTapByNode(c, reprintReq); await sleep(1500);
    await dismissDialog();
    await c.shot('a26_reprintdetail2.png');
    await auditScreen('reprintdetail', async () => {
      await goMore(); await doTap(c, 'Reprint Requests'); await sleep(1000); await dismissDialog();
      const sr = await c.semFull();
      const rr = sr.find(x => x.text && x.text.length > 0 && x.text.length < 60 && x.h <= 200 && x.y > 200 && !x.text.includes('Dismiss'));
      if (rr) await doTapByNode(c, rr);
    });
  }

  // 26. CORR DETAIL
  await goMore(); await dismissDialog();
  await doTap(c, 'Corrections'); await sleep(1500);
  await dismissDialog();
  const semCorr = await c.semFull();
  const corrReq = semCorr.find(s => s.text && s.text.length > 0 && s.text.length < 60 && s.h <= 200 && s.y > 200 && !s.text.includes('Dismiss'));
  if (corrReq) {
    await doTapByNode(c, corrReq); await sleep(1500);
    await dismissDialog();
    await c.shot('a26_corrdetail2.png');
    await auditScreen('corrdetail', async () => {
      await goMore(); await doTap(c, 'Corrections'); await sleep(1000); await dismissDialog();
      const sc = await c.semFull();
      const cr = sc.find(x => x.text && x.text.length > 0 && x.text.length < 60 && x.h <= 200 && x.y > 200 && !x.text.includes('Dismiss'));
      if (cr) await doTapByNode(c, cr);
    });
  }

  fs.writeFileSync(RESULTS_FILE, JSON.stringify(RESULTS, null, 2));
  console.log('\n=== RE-AUDIT COMPLETE ===');
  console.log('Total taps recorded:', RESULTS.length);
  const dead = RESULTS.filter(r => r.dead_tap).length;
  const withApi = RESULTS.filter(r => r.net_calls_after_tap.length > 0).length;
  console.log('Dead taps:', dead, '| With API:', withApi);
  process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
