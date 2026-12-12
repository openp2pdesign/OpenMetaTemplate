// UI SPIKE ONLY (branch ui-spike-daisyui), step 3: the login page, with Bootstrap and after its rebuild with daisyUI
// and no Bootstrap. Not in suite.json.
//   tests/run spike_login.js <out dir>
// Screenshots (desktop 1400x1000, mobile 390x844, mobile with the menu open), the mobile menu (closed, opens,
// shows the sign-in link), a wrong password (an error is shown), a real sign-in (reaches /me), page errors.
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');
const helpers = require('omp/helpers.js');
const { base, adminUser, password } = helpers;
const outDir = process.argv[2];
if (!outDir) { console.error('usage: spike_login.js <out dir>'); process.exit(2); }
fs.mkdirSync(outDir, { recursive: true });
let failures = 0; const report = {};
const check = (what, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) failures++;
  report[what] = (ok ? 'PASS ' : 'FAIL ') + JSON.stringify(got) + (ok ? '' : ' (expected ' + JSON.stringify(want) + ')');
  console.log(what + ': ' + report[what]);
};
async function page(b, width, height) {
  const p = await (await b.newContext({ viewport: { width, height } })).newPage();
  p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  p.on('console', m => { if (m.type() === 'error' && !/Permissions policy violation: unload/.test(m.text())) p.errors.push('console: ' + m.text()); });
  await p.goto(base + '/login'); await p.waitForSelector('#at-field-username_and_email'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(1200);
  return p;
}
// The mobile menu's toggle: Bootstrap's .navbar-toggler, or the rebuilt page's [data-omp-nav-toggle]
const TOGGLE = '[data-omp-nav-toggle], .navbar-toggler';
const signInLinkVisible = p => p.evaluate(() => [...document.querySelectorAll('nav a[href="/login"]')].some(a => a.offsetParent !== null && getComputedStyle(a).visibility !== 'hidden'));

(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const d = await page(b, 1400, 1000);
  await d.screenshot({ path: path.join(outDir, 'login-desktop.png'), fullPage: true });
  check('desktop: sign-in link in the navbar visible', await signInLinkVisible(d), true);
  check('desktop: menu toggle hidden', await d.$eval(TOGGLE, e => getComputedStyle(e).display === 'none' || e.offsetParent === null).catch(() => 'no toggle'), true);
  // Wrong password: the form shows an error
  await d.fill('#at-field-username_and_email', adminUser); await d.fill('#at-field-password', 'wrong-' + password);
  await d.click('#at-btn'); await d.waitForTimeout(1500);
  const errorText = await d.$eval('.at-error', e => e.innerText.trim()).catch(() => '');
  check('desktop: wrong password shows an error', errorText.length > 0, true);
  await d.screenshot({ path: path.join(outDir, 'login-desktop-error.png'), fullPage: true });
  // Real sign-in
  await d.fill('#at-field-password', password); await d.click('#at-btn');
  const reached = await d.waitForURL('**/me', { timeout: 15000 }).then(() => true, () => false);
  check('desktop: sign-in reaches /me', reached, true);
  check('desktop: no page errors', d.errors, []);

  const m = await page(b, 390, 844);
  await m.screenshot({ path: path.join(outDir, 'login-mobile.png'), fullPage: true });
  check('mobile: menu closed, sign-in link hidden', await signInLinkVisible(m), false);
  await m.click(TOGGLE); await m.waitForTimeout(600);
  check('mobile: toggle opens the menu, sign-in link visible', await signInLinkVisible(m), true);
  await m.screenshot({ path: path.join(outDir, 'login-mobile-menu.png'), fullPage: true });
  check('mobile: no page errors', m.errors, []);
  await b.close();
  fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(report, null, 1));
  console.log(failures ? failures + ' FAILED' : 'ALL PASS');
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
