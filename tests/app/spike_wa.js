// UI SPIKE ONLY (branch ui-spike-alt): Web Awesome 3 in Blaze, and the mockup's right panel. Not in suite.json.
//   tests/run spike_wa.js bench <out dir>   TplWa rendered on a project page: components load and take the theme;
//       attributes and properties after reactive re-renders; Blaze event maps on input, change, wa-show, wa-hide,
//       wa-tab-show; a form (FormData, Enter, required); a block destroyed and re-created; popups (select2 at its
//       default, select2 with dropdownParent, wa-select) over an open wa-dialog
//   tests/run spike_wa.js panel <out dir>   the right panel (SPIKE_PANEL: TplWaPanel, default, TplTablerPanel or
//       TplDaisyPanel: 340px, measured against the mockup like SPIKE_SKIN) for
//       two editors of one project: B edits the Notes field, A sees "B is editing this now" on it; B saves, A sees
//       the new notes. Screenshots of the panel (Details, editing, presence, Chat, Pins) and its density.
//       SPIKE_SKIN=1 (step 7, with TplTablerPanel under the platform's Bootstrap): the host gets the class tpl-bs-skin
//       (ui/spike/bs-skin/tpl_bs_skin.css) and the mockup's 340px width, and the panel is measured against the
//       mockup's values (lines "ref"). SPIKE_LABEL: the screenshots' prefix (default wa / tabler).
// Lines starting with "info" are observations (no PASS/FAIL).
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');
const helpers = require('omp/helpers.js');
const { base, adminUser } = helpers;
const [mode, outDir] = process.argv.slice(2);
const PANEL = process.env.SPIKE_PANEL || 'TplWaPanel';
const SKIN = !!process.env.SPIKE_SKIN;
const HOST_W = SKIN || PANEL === 'TplDaisyPanel' ? 340 : 380;
if (!['bench', 'panel'].includes(mode) || !outDir) { console.error('usage: spike_wa.js bench|panel <out dir>'); process.exit(2); }
fs.mkdirSync(outDir, { recursive: true });
let failures = 0; const report = {};
const check = (what, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) failures++;
  report[what] = (ok ? 'PASS ' : 'FAIL ') + JSON.stringify(got) + (ok ? '' : ' (expected ' + JSON.stringify(want) + ')');
  console.log(what + ': ' + report[what]);
};
const info = (what, got) => { report['info: ' + what] = got; console.log('info: ' + what + ': ' + JSON.stringify(got)); };
const makePage = (width, height) => async b => {
  const p = await (await b.newContext({ viewport: { width, height } })).newPage();
  p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  p.on('console', m => { if (m.type() === 'error' && !/Permissions policy violation: unload/.test(m.text())) p.errors.push('console: ' + m.text()); });
  return p;
};
const callIn = (p, ...args) => p.evaluate(a => new Promise((r, j) => Meteor.call(...a, (e, x) => e ? j(e.reason || e.error) : r(x))), args);
// Tracker's flush, then every Web Awesome element's update (Lit renders asynchronously)
const flushed = p => p.evaluate(async () => {
  Tracker.flush();
  await Promise.all([...document.querySelectorAll('*')].filter(e => e.localName.startsWith('wa-') && e.updateComplete).map(e => e.updateComplete));
  await new Promise(r => requestAnimationFrame(() => r()));
});
const log = p => p.$eval('#tpl-wa-log', e => e.textContent.trim().split('\n').filter(Boolean));
const setVar = (p, name, value) => p.evaluate(([n, v]) => window.tplWa[n].set(v), [name, value]);
async function projectPage(p) {
  const idFile = path.join(outDir, '..', 'spike-project-id');
  let pid = fs.existsSync(idFile) ? fs.readFileSync(idFile, 'utf8').trim() : null;
  if (!pid) { pid = await callIn(p, 'createProject'); fs.writeFileSync(idFile, pid); }
  await p.goto(base + '/projects/' + pid); await p.waitForSelector('a[href="#view-notes"]', { timeout: 20000 }); await p.waitForTimeout(1500);
  return pid;
}

async function bench(b) {
  const p = await helpers.login(b, adminUser, makePage(1400, 1000));
  const pid = await projectPage(p);
  await p.evaluate(() => {
    const host = document.createElement('div'); host.id = 'tpl-wa-host'; host.style.cssText = 'margin: 1rem 0';
    document.querySelector('.main').prepend(host);
    Blaze.render(Template.TplWa, host);
  });
  await flushed(p); await p.waitForTimeout(500);

  // Loading and theme
  const tags = ['wa-button', 'wa-badge', 'wa-tab-group', 'wa-tab', 'wa-tab-panel', 'wa-input', 'wa-select', 'wa-option', 'wa-drawer', 'wa-dialog', 'wa-tooltip', 'wa-popover', 'wa-textarea', 'wa-tag'];
  check('all components defined', await p.evaluate(t => t.filter(x => !customElements.get(x)), tags), []);
  check('elements upgraded (shadow root)', await p.$$eval('#tpl-wa wa-button, #tpl-wa wa-input, #tpl-wa wa-tab-group', es => es.every(e => !!e.shadowRoot)), true);
  const vars = await p.evaluate(() => { const s = getComputedStyle(document.documentElement); return ['--wa-color-brand-50', '--wa-color-red-50', '--wa-border-radius-m', '--wa-font-family-body'].map(v => s.getPropertyValue(v).trim()); });
  check('theme: brand = token accent, palette loaded (Web Awesome\'s nested @import), radius, font', [vars[0], !!vars[1], vars[2], vars[3].startsWith('"IBM Plex Sans"')], ['#0d6efd', true, '0.375rem', true]);
  const btnStyle = () => p.$eval('#tpl-wa-btn', e => { const s = getComputedStyle(e.shadowRoot.querySelector('[part~="base"]')); return { bg: s.backgroundColor, font: s.fontFamily.split(',')[0], radius: s.borderTopLeftRadius }; });
  const s0 = await btnStyle();
  check('button: brand background, IBM Plex Sans, radius from the tokens', [s0.bg, s0.font, s0.radius], ['rgb(13, 110, 253)', '"IBM Plex Sans"', '6px']);
  check('platform\'s page unchanged by the theme (body font, h1 size)', await p.evaluate(() => [getComputedStyle(document.body).fontFamily.split(',')[0], getComputedStyle(document.querySelector('h1, .h1') || document.body).fontWeight]), ['"IBM Plex Sans"', '700']);
  await p.screenshot({ path: path.join(outDir, 'wa-bench.png'), fullPage: false });

  // Attributes from helpers after a reactive re-render
  await p.click('#tpl-wa-btn'); await setVar(p, 'variant', 'danger'); await flushed(p);
  const s1 = await btnStyle();
  check('re-render: variant attribute -> property and look', [await p.$eval('#tpl-wa-btn', e => e.variant), s1.bg !== s0.bg], ['danger', true]);
  check('re-render: badge text and variant', await p.$eval('#tpl-wa-badge', e => [e.textContent.trim(), e.variant]), ['1', 'danger']);
  check('re-render: tooltip content', await p.$eval('#tpl-wa-tooltip', e => e.textContent.trim()), 'Clicked 1 times');
  await setVar(p, 'disabled', true); await flushed(p);
  await p.$eval('#tpl-wa-btn', e => e.click()); await flushed(p);
  check('re-render: disabled attribute -> property; a click does nothing', [await p.$eval('#tpl-wa-btn', e => e.disabled), await p.$eval('#tpl-wa-badge', e => e.textContent.trim())], [true, '1']);
  await setVar(p, 'disabled', false); await flushed(p);
  check('re-render: disabled removed', await p.$eval('#tpl-wa-btn', e => e.disabled), false);
  await setVar(p, 'inputLabel', 'Name'); await flushed(p);
  check('re-render: input label', await p.$eval('#tpl-wa-input', e => [e.label, e.shadowRoot.textContent.includes('Name')]), ['Name', true]);

  // Tabs: active from a helper, then from the user
  await setVar(p, 'activeTab', 'pins'); await flushed(p);
  check('tabs: active="pins" from the helper shows Pins', await p.$eval('#tpl-wa-tabs', e => [e.active, e.querySelector('wa-tab-panel[name="pins"]').active]), ['pins', true]);
  await p.click('#tpl-wa-tabs wa-tab[panel="chat"]'); await flushed(p);
  check('tabs: a click shows Chat, fires wa-tab-show (Blaze event map)', [await p.$eval('#tpl-wa-tabs', e => e.active), (await log(p)).includes('wa-tab-show chat')], ['chat', true]);
  await setVar(p, 'activeTab', 'pins'); await flushed(p);
  info('tabs: helper set again to the same value ("pins") after the user chose Chat: the tab shown', await p.$eval('#tpl-wa-tabs', e => e.active));
  await setVar(p, 'activeTab', 'details'); await flushed(p);
  check('tabs: helper changed to "details" shows Details', await p.$eval('#tpl-wa-tabs', e => e.active), 'details');

  // Input: events, value attribute vs property
  check('input: value attribute from the helper', await p.$eval('#tpl-wa-input', e => e.value), 'first');
  // The caret at the end, then type (a click puts it where it lands)
  await p.$eval('#tpl-wa-input', e => { const i = e.shadowRoot.querySelector('input'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); });
  await p.keyboard.type(' typed');
  await p.click('#tpl-wa-title', { position: { x: 5, y: 5 } }).catch(() => p.mouse.click(5, 300)); await flushed(p);
  const l1 = await log(p);
  check('input: Blaze event map sees "input" (per key) and "change" (on blur)', [l1.filter(x => x.startsWith('input tpl-wa-input')).length >= 6, l1.includes('change tpl-wa-input=first typed')], [true, true]);
  await setVar(p, 'inputValue', 'from the server'); await flushed(p);
  info('input: after the user typed, the helper changes value= ("from the server"): value shown', await p.$eval('#tpl-wa-input', e => e.value));
  await p.$eval('#tpl-wa-input', e => { e.value = 'set as a property'; }); await flushed(p);
  check('input: value set as a property is shown', await p.$eval('#tpl-wa-input', e => [e.value, e.shadowRoot.querySelector('input').value]), ['set as a property', 'set as a property']);

  // wa-select: change event
  await p.click('#tpl-wa-kind'); await p.waitForTimeout(400);
  await p.click('#tpl-wa-kind wa-option[value="interaction"]'); await flushed(p); await p.waitForTimeout(300);
  check('select: change seen by the event map', (await log(p)).includes('change tpl-wa-kind=interaction'), true);

  // Form: required blocks the submit, Enter submits, FormData has the form-associated elements
  const submits = async () => (await log(p)).filter(x => x.startsWith('submit '));
  await p.click('#tpl-wa-submit'); await flushed(p); await p.waitForTimeout(300);
  check('form: required and empty blocks the submit (wa-invalid fired)', [(await submits()).length, (await log(p)).includes('wa-invalid tpl-wa-required')], [0, true]);
  await p.click('#tpl-wa-required'); await p.keyboard.type('C1'); await p.keyboard.press('Enter'); await flushed(p); await p.waitForTimeout(300);
  const sub = await submits();
  check('form: Enter in a wa-input submits; FormData has wa-input and wa-select values', sub[0], 'submit {"title":"set as a property","kind":"interaction","code":"C1"}');
  await p.click('#tpl-wa-submit'); await flushed(p); await p.waitForTimeout(300);
  check('form: the submit wa-button submits', (await submits()).length, 2);

  // A block destroyed and re-created
  await setVar(p, 'showBlock', false); await flushed(p);
  check('block: destroyed', await p.$('#tpl-wa-block') === null, true);
  await setVar(p, 'blockValue', 'block again'); await setVar(p, 'showBlock', true); await flushed(p);
  check('block: re-created, upgraded, value from the helper', await p.$eval('#tpl-wa-block-input', e => [!!e.shadowRoot, e.value]), [true, 'block again']);
  await p.click('#tpl-wa-block-btn'); await flushed(p);
  check('block: event map works on the new elements', (await log(p)).includes('click tpl-wa-block-btn'), true);

  // Drawer: open by attribute from a helper, closed by the user, the helper again
  await setVar(p, 'drawerOpen', true); await flushed(p); await p.waitForTimeout(600);
  check('drawer: open attribute from a helper opens it; wa-show seen', [await p.$eval('#tpl-wa-drawer', e => e.open), (await log(p)).includes('wa-show drawer')], [true, true]);
  await p.screenshot({ path: path.join(outDir, 'wa-drawer.png') });
  await p.keyboard.press('Escape'); await p.waitForTimeout(600); await flushed(p);
  check('drawer: Escape closes it (wa-hide seen)', [await p.$eval('#tpl-wa-drawer', e => [e.open, e.hasAttribute('open')]), (await log(p)).includes('wa-hide drawer')], [[false, false], true]);
  await setVar(p, 'drawerOpen', true); await flushed(p); await p.waitForTimeout(400);
  info('drawer: helper still true (unchanged) after the user closed it: open?', await p.$eval('#tpl-wa-drawer', e => e.open));
  await p.click('#tpl-wa-drawer-btn'); await p.waitForTimeout(600);
  check('drawer: opened as a property from an event handler', await p.$eval('#tpl-wa-drawer', e => e.open), true);
  await p.keyboard.press('Escape'); await p.waitForTimeout(600);

  // Dialog with popups
  await p.click('#tpl-wa-dialog-btn'); await p.waitForTimeout(800); await flushed(p);
  check('dialog: opened, wa-show and wa-after-show seen', [await p.$eval('#tpl-wa-dialog', e => e.open), (await log(p)).filter(x => / dialog$/.test(x))], [true, ['wa-show dialog', 'wa-after-show dialog']]);
  check('dialog: in the top layer (a modal <dialog>)', await p.$eval('#tpl-wa-dialog', e => { const d = e.shadowRoot.querySelector('dialog'); return !!d && d.matches(':modal'); }), true);
  // A popup: open it, then click its option "target" with the mouse at the option's position, and check the value
  // optionSel: the option to click (a selector); valueSel: the element whose value is checked
  const tryPopup = async (open, optionSel, valueSel, want, shot) => {
    await open(); await p.waitForTimeout(600);
    const box = await p.evaluate(sel => { const o = document.querySelector(sel); if (!o) return null; const r = o.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width }; }, optionSel);
    let onTop = null;
    if (box && box.w > 0) onTop = await p.evaluate(([x, y, sel]) => { const t = document.elementFromPoint(x, y); const o = document.querySelector(sel); return !!t && (t === o || o.contains(t) || t.contains(o)); }, [box.x, box.y, optionSel]);
    await p.screenshot({ path: path.join(outDir, shot) });
    if (box && box.w > 0) await p.mouse.click(box.x, box.y);
    await p.waitForTimeout(500);
    const value = await p.$eval(valueSel, e => e.value);
    return { found: !!box, onTop, value, ok: value === want };
  };
  const s2body = await tryPopup(
    () => p.click('#tpl-wa-dialog #tpl-wa-s2-body + .select2 .select2-selection'),
    '.select2-container--open .select2-results__option:nth-child(2)', '#tpl-wa-s2-body', 'b', 'wa-dialog-select2-body.png');
  await p.keyboard.press('Escape').catch(() => {}); await p.waitForTimeout(300);
  info('Escape with the (invisible) select2 dropdown open: the dialog still open?', await p.$eval('#tpl-wa-dialog', e => e.open));
  info('popup: select2 at its default (dropdown at the end of body) over the open dialog', s2body);
  check('popup: select2 at its default can NOT be used over a wa-dialog (expected: below the top layer)', s2body.ok, false);
  if (!(await p.$eval('#tpl-wa-dialog', e => e.open))) { await p.click('#tpl-wa-dialog-btn'); await p.waitForTimeout(800); }
  const s2in = await tryPopup(
    () => p.click('#tpl-wa-dialog #tpl-wa-s2-inside + .select2 .select2-selection'),
    '#tpl-wa-s2-parent .select2-results__option:nth-child(3)', '#tpl-wa-s2-inside', 'c', 'wa-dialog-select2-inside.png');
  info('popup: select2 with dropdownParent inside the dialog', s2in);
  check('popup: select2 with dropdownParent inside the dialog works', s2in.ok, true);
  const was = await tryPopup(
    () => p.click('#tpl-wa-dialog-select'),
    '#tpl-wa-dialog-select wa-option[value="b"]', '#tpl-wa-dialog-select', 'b', 'wa-dialog-wa-select.png');
  info('popup: wa-select in the dialog', was);
  check('popup: wa-select in the dialog works', was.ok, true);
  await p.click('#tpl-wa-dialog [data-dialog="close"]'); await p.waitForTimeout(800); await flushed(p);
  check('dialog: closed by a footer button (property), wa-hide seen', [await p.$eval('#tpl-wa-dialog', e => e.open), (await log(p)).includes('wa-hide dialog')], [false, true]);
  info('select2 changes seen (jQuery events)', (await log(p)).filter(x => x.startsWith('select2')));
  await p.screenshot({ path: path.join(outDir, 'wa-bench-after.png') });
  check('no page errors', p.errors, []);
}

// The mockup's values, measured on the Bootstrap-class panel (TplTablerPanel): each line "ref <what>: got / want",
// counted in report.refSummary (match = equal, after rounding to 0.1px)
// The selectors of each panel (REF's "@key"s, and the steps of panel())
const SELS = {
  TplTablerPanel: { panel: '.tpl-tb-panel', tab: '.tpl-tb-tabs .nav-link', activeTab: '.tpl-tb-tabs .nav-link.active', tab2: '.tpl-tb-tabs .nav-item:nth-child(2) .nav-link',
    body: '.tab-content', label: '.datagrid-title', value: '.tpl-tb-value', edit: '#tpl-tb-panel-edit', mono: '.subheader .font-monospace, .font-monospace',
    save: '.tpl-tb-save', text: '.tpl-tb-field .datagrid-content', row: '.tpl-tb-field', tabName: n => `.tpl-tb-tabs a[href$="-${n}"]` },
  TplDaisyPanel: { panel: '#tpl-dz-panel', tab: '.tpl-dz-tabs [role="tab"]', activeTab: '.tpl-dz-tabs [aria-selected="true"]', tab2: '.tpl-dz-tabs [role="tab"]:nth-child(2)',
    body: '.tpl-dz-body', label: '.tpl-dz-label', value: '.tpl-dz-value', edit: '#tpl-dz-panel-edit', mono: '.tpl-dz-mono',
    save: '.tpl-dz-save', text: '.tpl-dz-value', row: '.tpl-dz-field', tabName: n => `.tpl-dz-tabs [data-tab="${n}"]` },
  TplWaPanel: { text: '.tpl-wa-field dd', label: '.tpl-wa-field dt', tab: 'wa-tab[panel="details"]', edit: '#tpl-wa-panel-edit', row: '.tpl-wa-field',
    save: '.tpl-wa-save', tabName: n => `wa-tab[panel="${n}"]` }
};
const P = SELS[PANEL];
const REF = {
  details: [
    ['panel width', '@panel', 'width', '340px'],
    ['panel left border', '@panel', 'border-left', '1px solid rgb(226, 232, 240)'],
    ['panel background', '@panel', 'background-color', 'rgb(255, 255, 255)'],
    ['tab font size', '@tab', 'font-size', '13px'],
    ['active tab colour', '@activeTab', 'color', 'rgb(29, 78, 216)'],
    ['active tab underline', '@activeTab', 'border-bottom', '2px solid rgb(37, 99, 235)'],
    ['inactive tab box', '@tab2', 'border-top-width', '0px'],
    ['body padding (top right bottom left)', '@body', 'padding', '16px'],
    ['field label size/weight', '@label', 'font', '12px 600'],
    ['field label colour', '@label', 'color', 'rgb(71, 85, 105)'],
    ['field value size/line height', '@value', 'font', '13px 18.85px'],
    ['field value border', '@value', 'border', '1px solid rgb(226, 232, 240)'],
    ['field value radius', '@value', 'border-radius', '6px'],
    ['field value padding', '@value', 'padding', '8px 10px'],
    ['edit button size', '@edit', 'box', '26x26'],
    ['edit button radius', '@edit', 'border-radius', '6px'],
    ['edit button border', '@edit', 'border', '1px solid rgb(253, 186, 116)'],
    ['edit button fill', '@edit', 'background-color', 'rgb(255, 247, 237)'],
    ['edit icon colour', '@edit i', 'color', 'rgb(194, 65, 12)'],
    ['edit icon size', '@edit i', 'font-size', '14px'],
    ['text font', '@value', 'font-family', '"IBM Plex Sans"'],
    ['code font and size', '@mono', 'monofont', '"IBM Plex Mono" 11-12px'],
  ],
  presence: [
    ['presence outline', '[data-field="notes"].omp-presence-editing', 'outline', '2px solid rgb(15, 118, 110)'],
    ['presence label size/weight', '.omp-presence-label', 'font', '11px 600'],
    ['presence label colours', '.omp-presence-label', 'colours', 'rgb(255, 255, 255) on rgb(15, 118, 110)'],
    ['presence label radius', '.omp-presence-label', 'border-radius', '4px'],
  ],
  editor: [
    ['button font', '@save', 'font', '13px 500'],
    ['button padding', '@save', 'padding', '6px 12px'],
    ['button radius', '@save', 'border-radius', '6px'],
    ['text box padding (as the value box)', 'form [data-field="notes"]', 'padding', '8px 10px'],
    ['text box font', 'form [data-field="notes"]', 'font', '13px 18.85px'],
  ]
};
async function reference(p, part) {
  const list = REF[part].map(([what, sel, prop, want]) => [what, sel.replace(/@(\w+)/g, (m, k) => P[k]), prop, want]);
  const rows = await p.evaluate(list => list.map(([what, sel, prop, want]) => {
    const e = document.querySelector('#tpl-panel-host ' + sel.split(', ').join(', #tpl-panel-host '));
    if (!e) return [what, null, want];
    const c = getComputedStyle(e); const r = e.getBoundingClientRect();
    const px = v => String(Math.round(parseFloat(v) * 100) / 100) + 'px';
    const side = k => { const v = [c[k + 'Top'], c[k + 'Right'], c[k + 'Bottom'], c[k + 'Left']].map(px); return v.every(x => x === v[0]) ? v[0] : v[0] === v[2] && v[1] === v[3] ? v[0] + ' ' + v[1] : v.join(' '); };
    const got = {
      'width': px(r.width), 'font': c.fontSize + ' ' + (/^\d+$/.test(c.fontWeight) && !/px$/.test(want.split(' ')[1] || '') ? c.fontWeight : px(c.lineHeight)),
      'padding': side('padding'), 'border-radius': c.borderTopLeftRadius,
      'border': c.borderTopWidth + ' ' + c.borderTopStyle + ' ' + c.borderTopColor,
      'border-left': c.borderLeftWidth + ' ' + c.borderLeftStyle + ' ' + c.borderLeftColor,
      'border-bottom': c.borderBottomWidth + ' ' + c.borderBottomStyle + ' ' + c.borderBottomColor,
      'outline': c.outlineWidth + ' ' + c.outlineStyle + ' ' + c.outlineColor,
      'box': Math.round(r.width) + 'x' + Math.round(r.height), 'font-family': c.fontFamily.split(',')[0],
      'monofont': c.fontFamily.split(',')[0] + ' ' + c.fontSize, 'colours': c.color + ' on ' + c.backgroundColor
    }[prop] ?? c.getPropertyValue(prop);
    return [what, got, want];
  }), list);
  report.ref = report.ref || {};
  for (const [what, got, want] of rows) {
    let ok = got === want;
    if (want === '"IBM Plex Mono" 11-12px' && got) { const s = parseFloat(got.split(' ').pop()); ok = got.startsWith('"IBM Plex Mono" ') && s >= 11 && s <= 12.5; }
    report.ref[what] = (ok ? 'match ' : 'differs ') + JSON.stringify(got) + (ok ? '' : ' (mockup ' + JSON.stringify(want) + ')');
    console.log('ref ' + what + ': ' + report.ref[what]);
  }
  const vals = Object.values(report.ref);
  report.refSummary = vals.filter(v => v.startsWith('match')).length + ' of ' + vals.length + ' match';
}

async function panel(b) {
  // A: the admin (owner of the project); B: a second editor, invited
  const A = await helpers.login(b, adminUser, makePage(1400, 1000));
  const pid = await projectPage(A);
  const nameB = 'spikewa2';
  let B;
  try { B = await helpers.login(b, nameB, makePage(1400, 1000)); } catch (e) { B = await helpers.register(b, nameB, makePage(1400, 1000)); }
  await callIn(A, 'updateInvitedUsersToProject', pid, [nameB]);
  await B.goto(base + '/projects/' + pid); await B.waitForSelector('a[href="#view-notes"]', { timeout: 20000 }); await B.waitForTimeout(1500);
  const mount = p => p.evaluate(([name, projectId, w, skin]) => {
    const host = document.createElement('div'); host.id = 'tpl-panel-host';
    host.style.cssText = `position: fixed; top: 70px; right: 0; bottom: 0; width: ${w}px; z-index: 1035; background: #fff; box-shadow: -4px 0 12px rgba(0,0,0,.08)`;
    if (skin) host.classList.add('tpl-bs-skin');
    document.body.appendChild(host);
    Blaze.renderWithData(Template[name], { projectId }, host);
  }, [PANEL, pid, HOST_W, SKIN]).then(() => null);
  await mount(A); await mount(B); await flushed(A); await flushed(B); await A.waitForTimeout(800);
  // The notes the screens show (from what A's panel shows now: { from, to })
  const NOTES = 'Lab safety first; posters in week 3.';
  const current = await A.$eval('#tpl-panel-host [data-field="notes"]', e => e.textContent.trim());
  if (current !== NOTES) check('notes set for the screens', (await callIn(A, 'tplEditNotes', pid, { from: current || null, to: NOTES })).status, 'ok');
  await A.waitForTimeout(800); await flushed(A); await flushed(B);
  const clip = { x: 1400 - HOST_W, y: 70, width: HOST_W, height: 560 };
  const prefix = process.env.SPIKE_LABEL || ({ TplWaPanel: 'wa', TplTablerPanel: 'tabler', TplDaisyPanel: 'daisyui' })[PANEL];
  await A.screenshot({ path: path.join(outDir, prefix + '-panel-details.png'), clip });

  // Density, measured
  const sel = { text: P.text, label: P.label, tab: P.tab, edit: P.edit, row: P.row };
  const density = await A.evaluate(s => {
    const m = q => { const e = document.querySelector('#tpl-panel-host ' + q); if (!e) return null; const r = e.getBoundingClientRect(); const c = getComputedStyle(e); return { h: Math.round(r.height * 10) / 10, font: c.fontSize, lh: c.lineHeight }; };
    return { text: m(s.text), label: m(s.label), tab: m(s.tab), edit: m(s.edit), row: m(s.row) };
  }, sel);
  info('density (A\'s panel, Details)', density);
  report.density = density;
  if (PANEL !== 'TplWaPanel') await reference(A, 'details');

  // B edits the notes: B's editor opens; A sees B's marker on the field
  await B.click('#tpl-panel-host ' + sel.edit); await B.waitForTimeout(300); await flushed(B);
  const field = PANEL === 'TplWaPanel' ? '#tpl-panel-host [data-field="notes"]' : '#tpl-panel-host [data-field="notes"]';
  await B.click('#tpl-panel-host form [data-field="notes"]'); await B.keyboard.press('End'); await B.keyboard.type(' (B)');
  await B.waitForTimeout(300);
  await B.screenshot({ path: path.join(outDir, prefix + '-panel-editing.png'), clip });
  const editDensity = await B.evaluate(saveSel => {
    const m = e => { if (!e) return null; const r = e.getBoundingClientRect(); const c = getComputedStyle(e); return { h: Math.round(r.height * 10) / 10, font: c.fontSize }; };
    const box = document.querySelector('#tpl-panel-host form [data-field="notes"]');
    // A wa-textarea's text is in its shadow root
    const inner = box && box.shadowRoot ? box.shadowRoot.querySelector('textarea') : box;
    return { textarea: m(box), textareaText: inner ? getComputedStyle(inner).fontSize : null, save: m(document.querySelector('#tpl-panel-host ' + saveSel)) };
  }, P.save);
  info('density (B\'s editor: 3-row text box, Save button)', editDensity);
  report.densityEditor = editDensity;
  const marked = await A.waitForFunction(f => { const e = document.querySelector(f); return e && e.classList.contains('omp-presence-editing') && document.querySelector('#tpl-panel-host .omp-presence-labels'); }, field, { timeout: 15000 }).then(() => true, () => false);
  check('presence: A sees B\'s outline on the Notes field and the label', [marked, await A.$eval('#tpl-panel-host .omp-presence-labels', e => e.textContent.trim()).catch(() => null)], [true, nameB + ' is editing this now']);
  await A.screenshot({ path: path.join(outDir, prefix + '-panel-presence.png'), clip });
  if (PANEL !== 'TplWaPanel') { await reference(A, 'presence'); await reference(B, 'editor'); }
  // The outline is drawn (the element has a visible outline in B's colour)
  info('presence: outline on A\'s field', await A.$eval(field, e => { const c = getComputedStyle(e); return { outline: c.outlineStyle + ' ' + c.outlineWidth + ' ' + c.outlineColor }; }).catch(() => null));

  // B saves; A's field shows the new notes, the marker goes
  await B.click('#tpl-panel-host ' + P.save); await B.waitForTimeout(1500); await flushed(A);
  check('save through formSession: A sees the new notes, B\'s editor closed', [await A.$eval(field, e => e.textContent.trim()), await B.$('#tpl-panel-host form') === null], [NOTES + ' (B)', true]);
  const gone = await A.waitForFunction(f => !document.querySelector(f).classList.contains('omp-presence-editing'), field, { timeout: 15000 }).then(() => true, () => false);
  check('presence: the marker goes after the save', gone, true);

  // The other tabs
  const tabSel = name => '#tpl-panel-host ' + P.tabName(name);
  await A.click(tabSel('chat')); await A.waitForTimeout(400);
  await A.screenshot({ path: path.join(outDir, prefix + '-panel-chat.png'), clip });
  await A.click(tabSel('pins')); await A.waitForTimeout(400);
  await A.screenshot({ path: path.join(outDir, prefix + '-panel-pins.png'), clip });
  check('no page errors (A, B)', [...A.errors, ...B.errors], []);
}

(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  try { await (mode === 'bench' ? bench(b) : panel(b)); } finally { await b.close(); }
  fs.writeFileSync(path.join(outDir, 'report-' + mode + (mode === 'panel' ? '-' + PANEL : '') + '.json'), JSON.stringify(report, null, 1));
  console.log(failures ? failures + ' FAILED' : 'ALL PASS');
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
