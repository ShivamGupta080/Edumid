// ============================================================================
// AUDIT26 MAIN — Full 26-screen CDP audit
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
  console.log(`  [${screen}] '${label}' → ${status} | ${apiStr} | screenChanged=${tapResult.screen_changed} | reason=${tapResult.target.reason}`);
}

// Navigate to a screen and return a "return" function
async function goHome() { await tapTab(c, 'Home'); await sleep(1500); }
async function goClasses() { await tapTab(c, 'Classes'); await sleep(1500); }
async function goData() { await tapTab(c, 'Data'); await sleep(1500); }
async function goAttendance() { await tapTab(c, 'Attendance'); await sleep(1500); }
async function goMore() { await tapTab(c, 'More'); await sleep(1500); }
async function goClassDetail() { await goClasses(); const r = await doTap(c, 'Open Class', 0); await sleep(2000); return r; }

// Audit all tappable nodes on current screen, then return to nav point
async function auditAllNodes(screenName, returnFn) {
  const sem = await c.semFull();
  const tappable = sem.filter(s => s.h <= 200 && s.text && s.text.trim().length > 0 && s.text.trim().length < 100);
  // Dedup by position
  const unique = [];
  for (const n of tappable) {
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
    await sleep(800);
    if (returnFn) await returnFn();
    await sleep(500);
  }
  return unique.length;
}

// Handle merged nodes: try common button labels within merged text
async function auditMerged(screenName, mergedText, knownLabels, returnFn) {
  console.log(`\n=== ${screenName}: merged node "${mergedText.substring(0,60)}..." ===`);
  for (const label of knownLabels) {
    if (mergedText.includes(label)) {
      const r = await doTap(c, label);
      record(screenName, label, r);
      await sleep(800);
      if (returnFn) await returnFn();
      await sleep(500);
    }
  }
}

// ===== MAIN AUDIT =====
(async () => {
  console.log('=== STARTING 26-SCREEN AUDIT ===');
  c = await connectAndLogin();

  // ---- 1. HOME ----
  await goHome();
  await c.shot('a26_home.png');
  await auditAllNodes('home', goHome);
  // Also try merged quick actions
  const semHome = await c.semFull();
  const mergedHome = semHome.find(s => s.text && s.text.includes('Verify Students') && s.h > 200);
  if (mergedHome) {
    await auditMerged('home', mergedHome.text, ['Verify Students', 'Product Gallery', 'Recognition'], goHome);
  }

  // ---- 2. CLASSES ----
  await goClasses();
  await c.shot('a26_classes.png');
  await auditAllNodes('classes', goClasses);
  const semClasses = await c.semFull();
  const mergedClasses = semClasses.find(s => s.text && s.text.includes('Open Class') && s.h > 200);
  if (mergedClasses) {
    await auditMerged('classes', mergedClasses.text, ['Open Class', 'Add Student', 'Student List', 'Take Attendance', 'Verify Data', 'Review Proof', 'Proof PDF'], goClasses);
  }

  // ---- 3. CLASSDETAIL ----
  await goClassDetail();
  await c.shot('a26_classdetail.png');
  await auditAllNodes('classdetail', goClassDetail);

  // ---- 4. DATAHOME ----
  await goData();
  await c.shot('a26_datahome.png');
  await auditAllNodes('datahome', goData);

  // ---- 5. STUDENTS (from Datahome, tap Students card) ----
  // Students card is at x=16,y=387,w=358,h=76 with text "Students\n95"
  await doTap(c, 'Students');
  await sleep(2000);
  await c.shot('a26_students.png');
  await auditAllNodes('students', () => { goData(); doTap(c, 'Students'); });

  // ---- 6. STUDENT (tap a student row) ----
  // Try tapping first student row
  const semStudents = await c.semFull();
  const studentRow = semStudents.find(s => s.text && /SHAKYA|student|PRIYANSHU/i.test(s.text) && s.h <= 200);
  if (studentRow) {
    await doTapByNode(c, studentRow);
    await sleep(2000);
    await c.shot('a26_student.png');
    await auditAllNodes('student', () => { goData(); doTap(c, 'Students'); doTapByNode(c, studentRow); });
  } else {
    console.log('  No student row found, skipping student screen');
  }

  // ---- 7. ATTENDANCE ----
  await goAttendance();
  await c.shot('a26_attendance.png');
  await auditAllNodes('attendance', goAttendance);

  // ---- 8. ATTDETAIL (tap a student row on attendance) ----
  const semAtt = await c.semFull();
  const attRow = semAtt.find(s => s.h <= 200 && s.text && s.text.length > 0 && s.y > 600 && s.y < 950);
  if (attRow) {
    await doTapByNode(c, attRow);
    await sleep(2000);
    await c.shot('a26_attdetail.png');
    await auditAllNodes('attdetail', goAttendance);
  }

  // ---- 9. VERIFY ----
  await goHome();
  await doTap(c, 'Verify Students');
  await sleep(2000);
  await c.shot('a26_verify.png');
  await auditAllNodes('verify', goHome);

  // ---- 10. PROOF ----
  await goClasses();
  await doTap(c, 'Review Proof');
  await sleep(2000);
  await c.shot('a26_proof.png');
  await auditAllNodes('proof', goClasses);

  // ---- 11. REPRINT ----
  await goMore();
  await doTap(c, 'Reprint Requests');
  await sleep(2000);
  await c.shot('a26_reprint.png');
  await auditAllNodes('reprint', goMore);

  // ---- 12. CORRECTIONS ----
  await goMore();
  await doTap(c, 'Corrections');
  await sleep(2000);
  await c.shot('a26_corrections.png');
  await auditAllNodes('corrections', goMore);

  // ---- 13. TIMETABLE ----
  await goMore();
  await doTap(c, 'Timetable');
  await sleep(2000);
  await c.shot('a26_timetable.png');
  await auditAllNodes('timetable', goMore);

  // ---- 14. REPORTS ----
  await goMore();
  await doTap(c, 'Reports');
  await sleep(2000);
  await c.shot('a26_reports.png');
  await auditAllNodes('reports', goMore);

  // ---- 15. SUPPORT ----
  await goMore();
  await doTap(c, 'Support');
  await sleep(2000);
  await c.shot('a26_support.png');
  await auditAllNodes('support', goMore);

  // ---- 16. NOTIFICATIONS (off-screen, need scroll) ----
  await goMore();
  // Scroll down to find Notifications
  const semMore = await c.semFull();
  const notifNode = semMore.find(s => s.text && s.text.includes('Notifications'));
  if (notifNode) {
    await doTapByNode(c, notifNode);
    await sleep(2000);
    await c.shot('a26_notifications.png');
    await auditAllNodes('notifications', goMore);
  } else {
    console.log('  Notifications not found on More screen');
  }

  // ---- 17. PRODUCTS ----
  await goMore();
  await doTap(c, 'Product Gallery');
  await sleep(2000);
  await c.shot('a26_products.png');
  await auditAllNodes('products', goMore);

  // ---- 18. PRODUCT (tap a product on products screen) ----
  const semProducts = await c.semFull();
  const productNode = semProducts.find(s => s.text && s.text.length > 0 && s.text.length < 50 && s.h <= 200 && s.y > 200);
  if (productNode) {
    await doTapByNode(c, productNode);
    await sleep(2000);
    await c.shot('a26_product.png');
    await auditAllNodes('product', () => { goMore(); doTap(c, 'Product Gallery'); doTapByNode(c, productNode); });
  }

  // ---- 19. SOCIAL ----
  await goMore();
  await doTap(c, 'Social & Recognition');
  await sleep(2000);
  await c.shot('a26_social.png');
  await auditAllNodes('social', goMore);

  // ---- 20. MORE ----
  await goMore();
  await c.shot('a26_more.png');
  await auditAllNodes('more', goMore);

  // ---- 21. ADDS STUDENT (from Classes merged node) ----
  await goClasses();
  await doTap(c, 'Add Student');
  await sleep(2000);
  await c.shot('a26_addstudent.png');
  await auditAllNodes('addstudent', goClasses);

  // ---- 22. CARDS ----
  await goMore();
  await doTap(c, 'Receive cards');
  await sleep(2000);
  await c.shot('a26_cards.png');
  await auditAllNodes('cards', goMore);

  // ---- 23. PROFILE ----
  // Try tapping the profile header on More screen
  await goMore();
  const semMore2 = await c.semFull();
  const profileHeader = semMore2.find(s => s.text && s.text.includes('Rajesh Kumar') && s.h <= 200);
  if (profileHeader) {
    await doTapByNode(c, profileHeader);
    await sleep(2000);
    await c.shot('a26_profile.png');
    await auditAllNodes('profile', goMore);
  } else {
    console.log('  Profile header not found, trying from Home');
    await goHome();
    // Profile might not be directly accessible; mark as NOT_REACHED
  }

  // ---- 24. EDITPROFILE ----
  // From profile, tap Edit profile
  // Will be attempted if profile screen is reached

  // ---- 25. REPRINTDETAIL ----
  // From reprint, tap a request
  await goMore();
  await doTap(c, 'Reprint Requests');
  await sleep(2000);
  const semReprint = await c.semFull();
  const reprintReq = semReprint.find(s => s.text && s.text.length > 0 && s.text.length < 60 && s.h <= 200 && s.y > 200);
  if (reprintReq) {
    await doTapByNode(c, reprintReq);
    await sleep(2000);
    await c.shot('a26_reprintdetail.png');
    await auditAllNodes('reprintdetail', () => { goMore(); doTap(c, 'Reprint Requests'); doTapByNode(c, reprintReq); });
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
    await auditAllNodes('corrdetail', () => { goMore(); doTap(c, 'Corrections'); doTapByNode(c, corrReq); });
  }

  // Save results
  fs.writeFileSync(RESULTS_FILE, JSON.stringify(RESULTS, null, 2));
  console.log('\n=== AUDIT COMPLETE ===');
  console.log('Total taps recorded:', RESULTS.length);
  const dead = RESULTS.filter(r => r.dead_tap).length;
  const withApi = RESULTS.filter(r => r.net_calls_after_tap.length > 0).length;
  const nav = RESULTS.filter(r => r.screen_changed && !r.dead_tap && r.net_calls_after_tap.length === 0).length;
  console.log('Dead taps:', dead, '| With API:', withApi, '| Nav only:', nav);
  process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
