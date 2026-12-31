// ============================================================================
// AUDIT26 MAIN v2 — Optimized: no return after every tap, detect screen change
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
  console.log(`  [${screen}] '${label}' → ${status} | ${apiStr} | scrChg=${tapResult.screen_changed} | reason=${tapResult.target.reason}`);
}

async function goHome() { await tapTab(c, 'Home'); await sleep(1200); }
async function goClasses() { await tapTab(c, 'Classes'); await sleep(1200); }
async function goData() { await tapTab(c, 'Data'); await sleep(1200); }
async function goAttendance() { await tapTab(c, 'Attendance'); await sleep(1200); }
async function goMore() { await tapTab(c, 'More'); await sleep(1200); }

async function auditScreen(screenName, returnTo) {
  const sem = await c.semFull();
  const tappable = sem.filter(s => s.h <= 200 && s.text && s.text.trim().length > 0 && s.text.trim().length < 100);
  const unique = [];
  for (const n of tappable) {
    const idx = unique.findIndex(u => Math.abs(u.x - n.x) < 6 && Math.abs(u.y - n.y) < 6);
    if (idx >= 0) continue;
    unique.push(n);
  }
  unique.sort((a, b) => a.y - b.y);
  console.log(`\n=== ${screenName}: ${unique.length} tappable nodes ===`);
  let onScreen = true;
  for (const node of unique) {
    if (!onScreen) { if (returnTo) await returnTo(); await sleep(800); onScreen = true; }
    const label = node.text.split('\n')[0].substring(0, 60);
    const r = await doTapByNode(c, node);
    record(screenName, label, r);
    await sleep(600);
    const after = await c.screenName();
    if (after !== 'unknown' && after !== screenName && !screenName.includes(after)) {
      onScreen = false;
    }
  }
  return unique.length;
}

async function auditMerged(screenName, mergedText, knownLabels, returnTo) {
  console.log(`\n=== ${screenName}: merged node ===`);
  for (const label of knownLabels) {
    if (mergedText.includes(label)) {
      const r = await doTap(c, label);
      record(screenName, label, r);
      await sleep(600);
      if (returnTo) await returnTo();
      await sleep(500);
    }
  }
}

(async () => {
  console.log('=== STARTING 26-SCREEN AUDIT v2 ===');
  c = await connectAndLogin();

  // ---- 1. HOME ----
  await goHome();
  await c.shot('a26_home.png');
  await auditScreen('home', goHome);
  const semHome = await c.semFull();
  const mergedHome = semHome.find(s => s.text && s.text.includes('Verify Students') && s.h > 200);
  if (mergedHome) await auditMerged('home', mergedHome.text, ['Verify Students', 'Product Gallery', 'Recognition'], goHome);

  // ---- 2. CLASSES ----
  await goClasses();
  await c.shot('a26_classes.png');
  await auditScreen('classes', goClasses);
  const semClasses = await c.semFull();
  const mergedClasses = semClasses.find(s => s.text && s.text.includes('Open Class') && s.h > 200);
  if (mergedClasses) await auditMerged('classes', mergedClasses.text, ['Open Class', 'Add Student', 'Student List', 'Take Attendance', 'Verify Data', 'Review Proof', 'Proof PDF'], goClasses);

  // ---- 3. CLASSDETAIL ----
  await goClasses();
  await doTap(c, 'Open Class', 0);
  await sleep(2000);
  await c.shot('a26_classdetail.png');
  await auditScreen('classdetail', () => { goClasses(); doTap(c, 'Open Class', 0); });

  // ---- 4. DATAHOME ----
  await goData();
  await c.shot('a26_datahome.png');
  await auditScreen('datahome', goData);

  // ---- 5. STUDENTS ----
  await goData();
  await doTap(c, 'Students');
  await sleep(2000);
  await c.shot('a26_students.png');
  await auditScreen('students', () => { goData(); doTap(c, 'Students'); });

  // ---- 6. STUDENT ----
  const semStudents = await c.semFull();
  const studentRow = semStudents.find(s => s.text && /SHAKYA|PRIYANSHU/i.test(s.text) && s.h <= 200);
  if (studentRow) {
    await doTapByNode(c, studentRow);
    await sleep(2000);
    await c.shot('a26_student.png');
    await auditScreen('student', () => { goData(); doTap(c, 'Students'); doTapByNode(c, studentRow); });
  } else {
    console.log('  No student row found, skipping student screen');
  }

  // ---- 7. ATTENDANCE ----
  await goAttendance();
  await c.shot('a26_attendance.png');
  await auditScreen('attendance', goAttendance);

  // ---- 8. ATTDETAIL ----
  const semAtt = await c.semFull();
  const attRow = semAtt.find(s => s.h <= 200 && s.text && s.text.length > 0 && s.text.length < 50 && s.y > 600 && s.y < 950);
  if (attRow) {
    await doTapByNode(c, attRow);
    await sleep(2000);
    await c.shot('a26_attdetail.png');
    await auditScreen('attdetail', goAttendance);
  }

  // ---- 9. VERIFY ----
  await goHome();
  await doTap(c, 'Verify Students');
  await sleep(2000);
  await c.shot('a26_verify.png');
  await auditScreen('verify', goHome);

  // ---- 10. PROOF ----
  await goClasses();
  await doTap(c, 'Review Proof');
  await sleep(2000);
  await c.shot('a26_proof.png');
  await auditScreen('proof', goClasses);

  // ---- 11. REPRINT ----
  await goMore();
  await doTap(c, 'Reprint Requests');
  await sleep(2000);
  await c.shot('a26_reprint.png');
  await auditScreen('reprint', goMore);

  // ---- 12. CORRECTIONS ----
  await goMore();
  await doTap(c, 'Corrections');
  await sleep(2000);
  await c.shot('a26_corrections.png');
  await auditScreen('corrections', goMore);

  // ---- 13. TIMETABLE ----
  await goMore();
  await doTap(c, 'Timetable');
  await sleep(2000);
  await c.shot('a26_timetable.png');
  await auditScreen('timetable', goMore);

  // ---- 14. REPORTS ----
  await goMore();
  await doTap(c, 'Reports');
  await sleep(2000);
  await c.shot('a26_reports.png');
  await auditScreen('reports', goMore);

  // ---- 15. SUPPORT ----
  await goMore();
  await doTap(c, 'Support');
  await sleep(2000);
  await c.shot('a26_support.png');
  await auditScreen('support', goMore);

  // ---- 16. NOTIFICATIONS ----
  await goMore();
  const semMore = await c.semFull();
  const notifNode = semMore.find(s => s.text && s.text.includes('Notifications'));
  if (notifNode) {
    await doTapByNode(c, notifNode);
    await sleep(2000);
    await c.shot('a26_notifications.png');
    await auditScreen('notifications', goMore);
  }

  // ---- 17. PRODUCTS ----
  await goMore();
  await doTap(c, 'Product Gallery');
  await sleep(2000);
  await c.shot('a26_products.png');
  await auditScreen('products', goMore);

  // ---- 18. PRODUCT ----
  const semProducts = await c.semFull();
  const productNode = semProducts.find(s => s.text && s.text.length > 0 && s.text.length < 50 && s.h <= 200 && s.y > 200);
  if (productNode) {
    await doTapByNode(c, productNode);
    await sleep(2000);
    await c.shot('a26_product.png');
    await auditScreen('product', () => { goMore(); doTap(c, 'Product Gallery'); doTapByNode(c, productNode); });
  }

  // ---- 19. SOCIAL ----
  await goMore();
  await doTap(c, 'Social & Recognition');
  await sleep(2000);
  await c.shot('a26_social.png');
  await auditScreen('social', goMore);

  // ---- 20. MORE ----
  await goMore();
  await c.shot('a26_more.png');
  await auditScreen('more', goMore);

  // ---- 21. ADDS STUDENT ----
  await goClasses();
  await doTap(c, 'Add Student');
  await sleep(2000);
  await c.shot('a26_addstudent.png');
  await auditScreen('addstudent', goClasses);

  // ---- 22. CARDS ----
  await goMore();
  await doTap(c, 'Receive cards');
  await sleep(2000);
  await c.shot('a26_cards.png');
  await auditScreen('cards', goMore);

  // ---- 23. PROFILE ----
  await goMore();
  const semMore2 = await c.semFull();
  const profileHeader = semMore2.find(s => s.text && s.text.includes('Rajesh Kumar') && s.h <= 200);
  if (profileHeader) {
    await doTapByNode(c, profileHeader);
    await sleep(2000);
    await c.shot('a26_profile.png');
    await auditScreen('profile', goMore);
  }

  // ---- 24. EDITPROFILE ----
  // From profile screen, look for Edit profile button
  // (handled within profile audit if profile screen reached)

  // ---- 25. REPRINTDETAIL ----
  await goMore();
  await doTap(c, 'Reprint Requests');
  await sleep(2000);
  const semReprint = await c.semFull();
  const reprintReq = semReprint.find(s => s.text && s.text.length > 0 && s.text.length < 60 && s.h <= 200 && s.y > 200);
  if (reprintReq) {
    await doTapByNode(c, reprintReq);
    await sleep(2000);
    await c.shot('a26_reprintdetail.png');
    await auditScreen('reprintdetail', () => { goMore(); doTap(c, 'Reprint Requests'); doTapByNode(c, reprintReq); });
  }

  // ---- 26. CORRDETAIL ----
  await goMore();
  await doTap(c, 'Corrections');
  await sleep(2000);
  const semCorr = await c.semFull();
  const corrReq = semCorr.find(s => s.text && s.text.length > 0 && s.text.length < 60 && s.h <= 200 && s.y > 200);
  if (corrReq) {
    await doTapByNode(c, corrReq);
    await sleep(2000);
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
