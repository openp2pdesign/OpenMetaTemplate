// UI SPIKE ONLY (branch ui-spike-alt): does Bootstrap's JavaScript still work, whatever CSS is loaded (Bootstrap's or
// Tabler's)? Not in suite.json.
//   tests/run spike_bsjs.js <out dir>
// On the project page (the project of spike_daisyui.js snapshot, or a new one): tabs (data-bs-toggle="tab"), the
// tooltip on a tab (tab_tooltips.js, $.fn.tooltip), Modal.show of the notes editor and data-bs-dismiss, the chat dock
// as an offcanvas below 992px (data-bs-toggle/dismiss="offcanvas") and as a column from 992px. Screenshots of each.
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');
const helpers = require('omp/helpers.js');
const { base, adminUser } = helpers;
const outDir = process.argv[2];
if (!outDir) { console.error('usage: spike_bsjs.js <out dir>'); process.exit(2); }
fs.mkdirSync(outDir, { recursive: true });
let failures = 0; const report = {};
const check = (what, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) failures++;
  report[what] = (ok ? 'PASS ' : 'FAIL ') + JSON.stringify(got) + (ok ? '' : ' (expected ' + JSON.stringify(want) + ')');
  console.log(what + ': ' + report[what]);
};
const makePage = (width, height) => async b => {
  const p = await (await b.newContext({ viewport: { width, height } })).newPage();
  p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  p.on('console', m => { if (m.type() === 'error' && !/Permissions policy violation: unload/.test(m.text())) p.errors.push('console: ' + m.text()); });
  return p;
};
const visible = (p, sel) => p.$eval(sel, e => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e);
  return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && r.right > 0 && r.left < innerWidth; }).catch(() => false);
const shot = (p, name) => p.screenshot({ path: path.join(outDir, name + '.png') });

(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const a = await helpers.login(b, adminUser, makePage(1400, 1000));
  const idFile = path.join(outDir, '..', 'spike-project-id');
  let pid = fs.existsSync(idFile) ? fs.readFileSync(idFile, 'utf8').trim() : null;
  if (!pid) {
    pid = await a.evaluate(() => new Promise(r => Meteor.call('createProject', (e, x) => r(x))));
    await a.evaluate(id => new Promise(r => Meteor.call('tplEditNotes', id, { from: null, to: 'Spike notes' }, () => r())), pid);
    fs.writeFileSync(idFile, pid);
  }
  await a.goto(base + '/projects/' + pid); await a.waitForSelector('a[href="#view-notes"]', { timeout: 20000 }); await a.waitForTimeout(1500);

  // Tabs
  const tabs = await a.$$eval('a[data-bs-toggle="tab"]', es => es.map(e => e.getAttribute('href')));
  await a.click('a[href="#view-notes"]'); await a.waitForTimeout(500);
  check('tabs: Notes pane shown after click', await visible(a, '#view-notes'), true);
  check('tabs: Notes link active', await a.$eval('a[href="#view-notes"]', e => e.classList.contains('active')), true);
  const other = tabs.find(h => h !== '#view-notes');
  check('tabs: other pane hidden', await visible(a, other), false);
  await a.click(`a[href="${other}"]`); await a.waitForTimeout(500);
  check('tabs: back to the first pane', [await visible(a, other), await visible(a, '#view-notes')], [true, false]);
  await shot(a, 'tabs');

  // Tooltip on a tab (the <li> holds the title, tab_tooltips.js)
  await a.hover(`li:has(> a[href="#view-notes"])`); await a.waitForTimeout(700);
  const tip = await a.$eval('.tooltip.show', e => e.innerText.trim()).catch(() => null);
  check('tooltip: shown on hover of a tab', !!tip, true);
  check('tooltip: visible (opacity > 0)', await a.$eval('.tooltip.show', e => Number(getComputedStyle(e).opacity) > 0).catch(() => false), true);
  await shot(a, 'tooltip');
  await a.mouse.move(5, 500); await a.waitForTimeout(500);

  // Modal.show (notes editor) and data-bs-dismiss
  await a.click('a[href="#view-notes"]'); await a.waitForSelector('#view-notes .tpl-notes-edit', { state: 'visible' });
  await a.click('#view-notes .tpl-notes-edit'); await a.waitForTimeout(1200);
  check('modal: shown (.show, visible)', await visible(a, '.tpl-notes-edit-modal.show .modal-dialog'), true);
  check('modal: backdrop present and visible', await a.$eval('.modal-backdrop', e => Number(getComputedStyle(e).opacity) > 0).catch(() => false), true);
  check('modal: body.modal-open', await a.$eval('body', e => e.classList.contains('modal-open')), true);
  await shot(a, 'modal');
  await a.click('.tpl-notes-edit-modal [data-bs-dismiss="modal"]'); await a.waitForTimeout(1000);
  check('modal: closed by data-bs-dismiss', [await visible(a, '.tpl-notes-edit-modal .modal-dialog'), await a.$$eval('.modal-backdrop', es => es.length)], [false, 0]);

  // Chat dock from 992px: a column beside the page
  check('chat dock (1400px): shown as a column', await visible(a, '#omp-chat-dock'), true);
  check('chat dock (1400px): toggle hidden', await visible(a, '.omp-chat-toggle'), false);
  // Opaque (Bootstrap: white; Tabler: its body background, a light grey); transparent was the bug of a layered Bootstrap
  check('chat dock (1400px): opaque background', await a.$eval('#omp-chat-dock', e => { const c = getComputedStyle(e).backgroundColor; return c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent' && !/\/ 0\)$|, 0\)$/.test(c); }), true);
  check('desktop: no page errors', a.errors, []);

  // Chat dock below 992px: an offcanvas
  const m = await helpers.login(b, adminUser, makePage(800, 900));
  await m.goto(base + '/projects/' + pid); await m.waitForSelector('.omp-chat-toggle', { timeout: 20000 }); await m.waitForTimeout(1500);
  check('offcanvas (800px): closed at first', await visible(m, '#omp-chat-dock'), false);
  await m.click('.omp-chat-toggle'); await m.waitForTimeout(800);
  check('offcanvas (800px): opened by the toggle', [await visible(m, '#omp-chat-dock.show'), await m.$$eval('.offcanvas-backdrop.show', es => es.length)], [true, 1]);
  await shot(m, 'offcanvas');
  await m.click('#omp-chat-dock [data-bs-dismiss="offcanvas"]'); await m.waitForTimeout(800);
  check('offcanvas (800px): closed by data-bs-dismiss', await visible(m, '#omp-chat-dock'), false);
  check('mobile: no page errors', m.errors, []);

  await b.close();
  fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(report, null, 1));
  console.log(failures ? failures + ' FAILED' : 'ALL PASS');
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
