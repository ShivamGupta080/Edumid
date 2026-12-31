// ============================================================================
// AUDIT26 MAIN v3 — Fast: skip nav/badge nodes, no per-tap screen check, background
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

// Skip nav bar (y>740), badges (text like '1','6','95'), and dialog headers
function isMeaningful(node) {
  const t = node.text.trim();
  if (node.y > 740) return false; // nav bar
  if (/^(1|6|95|0|50|2|88)$/.test(t)) return false; // badges/counts
  if (t.length < 2) return false;
  if (t === 'Home' || t === 'Classes' || t === 'Data' || t === 'Attendance' || t === 'More') return false; // nav
  return true;
}

async function auditScreen(screenName, returnTo) {
  const sem = await c.semFull();
  const tappable = sem.filter(s => s.h <= 200 && s.text && s.text.trim().length > 0 && s.text.trim().length < 100 && isMeaningful(s));
  const unique = [];
  for (const n of tappable) {
    const idx = unique.findIndex(u => Math.abs(u.x - n.x) < 6 && Math.abs(u.y - n.y) < 6);
    if (idx >= 0) continue;
    unique.push(n);
  }
  unique.sort((a, b) => a.y - b.y);
  console.log(`\n=== ${screenName}: ${unique.length} meaningful tappable nodes ===`);
  for (const node of unique) {
    const label = node.text.split('\n')[0].substring(0, 60);
    const r = await doTapByNode(c, node);
    record(screenName, label, r);
    await sleep(400);
    if (returnTo && r.screen_changed) { await returnTo(); await sleep(800); }
  }
  return unique.length;
}

async function auditMerged(screenName, mergedText, knownLabels, returnTo) {
  console.log(`\n=== ${screenName}: merged node ===`);
  for (const label of knownLabels) {
    if (mergedText.includes(label)) {
      const r = await doTap(c, label);
      record(screenName, label, r);
      await sleep(400);
      if (returnTo && r.screen_changed) { await returnTo(); await sleep(800); }
    }
  }
}

(async () => {
  console.log('=== STARTING 26-SCREEN AUDIT v3 ===');
  c = await connectAndLogin();

  await goHome(); await c.shot('a26_home.png');
  await auditScreen('home', goHome);
  const semHome = await c.semFull();
  const mergedHome = semHome.find(s => s.text && s.text.includes('Verify Students') && s.h > 200);
  if (mergedHome) await auditMerged('home', mergedHome.text, ['Verify Students', 'Product Gallery', 'Recognition'], goHome);

  await goClasses(); await c.shot('a26_classes.png');
  await auditScreen('classes', goClasses);
  const semClasses = await c.semFull();
  const mergedClasses = semClasses.find(s => s.text && s.text.includes('Open Class') && s.h > 200);
  if (mergedClasses) await auditMerged('classes', mergedClasses.text, ['Open Class', 'Add Student', 'Student List', 'Take Attendance', 'Verify Data', 'Review Proof', 'Proof PDF'], goClasses);

  await goClasses(); await doTap(c, 'Open Class', 0); await sleep(1500);
  await c.shot('a26_classdetail.png');
  await auditScreen('classdetail', () => { goClasses(); doTap(c, 'Open Class', 0); });

  await goData(); await c.shot('a26_datahome.png');
  await auditScreen('datahome', goData);

  await goData(); await doTap(c, 'Students'); await sleep(1500);
  await c.shot('a26_students.png');
  await auditScreen('students', () => { goData(); doTap(c, 'Students'); });

  const semStudents = await c.semFull();
  const studentRow = semStudents.find(s => s.text && /SHAKYA|PRIYANSHU/i.test(s.text) && s.h <= 200);
  if (studentRow) {
    await doTapByNode(c, studentRow); await sleep(1500);
    await c.shot('a26_student.png');
    await auditScreen('student', () => { goData(); doTap(c, 'Students'); doTapByNode(c, studentRow); });
  }

  await goAttendance(); await c.shot('a26_attendance.png');
  await auditScreen('attendance', goAttendance);

  const semAtt = await c.semFull();
  const attRow = semAtt.find(s => s.h <= 200 && s.text && s.text.length > 0 && s.text.length < 50 && s.y > 600 && s.y < 950);
  if (attRow) {
    await doTapByNode(c, attRow); await sleep(1500);
    await c.shot('a26_attdetail.png');
    await auditScreen('attdetail', goAttendance);
  }

  await goHome(); await doTap(c, 'Verify Students'); await sleep(1500);
  await c.shot('a26_verify.png');
  await auditScreen('verify', goHome);

  await goClasses(); await doTap(c, 'Review Proof'); await sleep(1500);
  await c.shot('a26_proof.png');
  await auditScreen('proof', goClasses);

  await goMore(); await doTap(c, 'Reprint Requests'); await sleep(1500);
  await c.shot('a26_reprint.png');
  await auditScreen('reprint', goMore);

  await goMore(); await doTap(c, 'Corrections'); await sleep(1500);
  await c.shot('a26_corrections.png');
  await auditScreen('corrections', goMore);

  await goMore(); await doTap(c, 'Timetable'); await sleep(1500);
  await c.shot('a26_timetable.png');
  await auditScreen('timetable', goMore);

  await goMore(); await doTap(c, 'Reports'); await sleep(1500);
  await c.shot('a26_reports.png');
  await auditScreen('reports', goMore);

  await goMore(); await doTap(c, 'Support'); await sleep(1500);
  await c.shot('a26_support.png');
  await auditScreen('support', goMore);

  await goMore();
  const semMore = await c.semFull();
  const notifNode = semMore.find(s => s.text && s.text.includes('Notifications'));
  if (notifNode) {
    await doTapByNode(c, notifNode); await sleep(1500);
    await c.shot('a26_notifications.png');
    await auditScreen('notifications', goMore);
  }

  await goMore(); await doTap(c, 'Product Gallery'); await sleep(1500);
  await c.shot('a26_products.png');
  await auditScreen('products', goMore);

  const semProducts = await c.semFull();
  const productNode = semProducts.find(s => s.text && s.text.length > 0 && s.text.length < 50 && s.h <= 200 && s.y > 200);
  if (productNode) {
    await doTapByNode(c, productNode); await sleep(1500);
    await c.shot('a26_product.png');
    await auditScreen('product', () => { goMore(); doTap(c, 'Product Gallery'); doTapByNode(c, productNode); });
  }

  await goMore(); await doTap(c, 'Social & Recognition'); await sleep(1500);
  await c.shot('a26_social.png');
  await auditScreen('social', goMore);

  await goMore(); await c.shot('a26_more.png');
  await auditScreen('more', goMore);

  await goClasses(); await doTap(c, 'Add Student'); await sleep(1500);
  await c.shot('a26_addstudent.png');
  await auditScreen('addstudent', goClasses);

  await goMore(); await doTap(c, 'Receive cards'); await sleep(1500);
  await c.shot('a26_cards.png');
  await auditScreen('cards', goMore);

  await goMore();
  const semMore2 = await c.semFull();
  const profileHeader = semMore2.find(s => s.text && s.text.includes('Rajesh Kumar') && s.h <= 200);
  if (profileHeader) {
    await doTapByNode(c, profileHeader); await sleep(1500);
    await c.shot('a26_profile.png');
    await auditScreen('profile', goMore);
  }

  await goMore(); await doTap(c, 'Reprint Requests'); await sleep(1500);
  const semReprint = await c.semFull();
  const reprintReq = semReprint.find(s => s.text && s.text.length > 0 && s.text.length < 60 && s.h <= 200 && s.y > 200);
  if (reprintReq) {
    await doTapByNode(c, reprintReq); await sleep(1500);
    await c.shot('a26_reprintdetail.png');
    await auditScreen('reprintdetail', () => { goMore(); doTap(c, 'Reprint Requests'); doTapByNode(c, reprintReq); });
  }

  await goMore(); await doTap(c, 'Corrections'); await sleep(1500);
  const semCorr = await c.semFull();
  const corrReq = semCorr.find(s => s.text && s.text.length > 0 && s.text.length < 60 && s.h <= 200 && s.y > 200);
  if (corrReq) {
    await doTapByNode(c, corrReq); await sleep(1500);
    await c.shot('a26_corrdetail.png');
    await auditScreen('corrdetail', () => { goMore(); doTap(c, 'Corrections'); doTapByNode(c, corrReq); });
  }

  fs.writeFileSync(RESULTS_FILE, JSON.stringify(RESULTS, null, 2));
  console.log('\n=== AUDIT COMPLETE ===');
  console.log('Total taps recorded:', RESULTS.length);
  const dead = RESULTS.filter(r => r.dead_tap).length;
  const withApi = RESULTS.filter(r => r.net_calls_after_tap.length > 0).length;
  console.log('Dead taps:', dead, '| With API:', withApi);
  process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
