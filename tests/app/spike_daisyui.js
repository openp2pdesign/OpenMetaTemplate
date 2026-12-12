// UI SPIKE ONLY (branch ui-spike-daisyui): Tailwind 4 + daisyUI 5 in Blaze. Not in suite.json (not part of the
// checkpoint). Two modes:
//   tests/run spike_daisyui.js render <out dir>    renders TplSpike into the home page (Blaze.render: the template is
//       linked from no page) and checks its components, the theme from the tokens, the fonts, and that they stay
//       styled after reactive updates and after a block is destroyed and re-created
//   tests/run spike_daisyui.js snapshot <out dir>  screenshots and computed styles of the platform's own pages (home,
//       login, me, project page with the Notes tab, the notes editor modal), to compare with and without the spike CSS
// With the template product in the slot and the app running (e.g. BASE=http://localhost:3100).
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');
const helpers = require('omp/helpers.js');
const { base, adminUser } = helpers;
const [mode, outDir] = process.argv.slice(2);
// render: SPIKE_PREFIX (default "tpl:"; "" for daisyUI without prefix), SPIKE_TEMPLATE (default TplSpike), SPIKE_PAGE
// (default /)
const PFX = process.env.SPIKE_PREFIX === undefined ? 'tpl:' : process.env.SPIKE_PREFIX;
const SEL = PFX.replace(':', '\\:');
const TEMPLATE = process.env.SPIKE_TEMPLATE || 'TplSpike';
const PAGE = process.env.SPIKE_PAGE || '/';
if (!['render', 'snapshot'].includes(mode) || !outDir) { console.error('usage: spike_daisyui.js render|snapshot <out dir>'); process.exit(2); }
fs.mkdirSync(outDir, { recursive: true });
let failures = 0; const report = {};
const check = (what, got, want) => {
  const ok = typeof want === 'function' ? want(got) : JSON.stringify(got) === JSON.stringify(want); if (!ok) failures++;
  report[what] = (ok ? 'PASS ' : 'FAIL ') + JSON.stringify(got) + (ok || typeof want === 'function' ? '' : ' (expected ' + JSON.stringify(want) + ')');
  console.log(what + ': ' + report[what]);
};
async function page(b) {
  const p = await (await b.newContext({ viewport: { width: 1400, height: 1000 } })).newPage();
  p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  // (Chrome's "Permissions policy violation: unload" comes from the platform's page, with or without the spike)
  p.on('console', m => { if (m.type() === 'error' && !/Permissions policy violation: unload/.test(m.text())) p.errors.push('console: ' + m.text()); });
  return p;
}
// The admin (the first account gets the admin role: signed up on a fresh database)
async function admin(b) {
  try { return await helpers.login(b, adminUser, page); } catch (e) { return helpers.register(b, adminUser, page); }
}
// Computed styles of every visible element under a root, by a stable path
const PROPS = ['display', 'position', 'color', 'background-color', 'font-family', 'font-size', 'font-weight', 'line-height',
  'margin-top', 'margin-bottom', 'padding-top', 'padding-left', 'border-top-width', 'border-top-color', 'border-radius',
  'width', 'height', 'box-shadow', 'outline-style', 'text-decoration-line', 'overflow', 'visibility', 'opacity', 'z-index',
  'cursor', 'scrollbar-gutter', 'scrollbar-color', 'color-scheme', 'transition-property', 'animation-name'];
const styles = (p, selector = 'html') => p.evaluate(([sel, props]) => {
  const out = {};
  const walk = (el, key) => {
    const cs = getComputedStyle(el);
    out[key] = Object.fromEntries(props.map(k => [k, cs.getPropertyValue(k)]));
    [...el.children].forEach((c, i) => { if (!['SCRIPT', 'STYLE', 'LINK', 'META'].includes(c.tagName)) walk(c, key + '>' + c.tagName.toLowerCase() + (c.id ? '#' + c.id : '') + ':' + i); });
  };
  walk(document.querySelector(sel), sel);
  return out;
}, [selector, PROPS]);

async function render(b) {
  const p = await page(b);
  await p.goto(base + PAGE); await p.waitForFunction(name => window.Template && Template[name], TEMPLATE, { timeout: 30000 });
  await p.waitForTimeout(1000);
  const homeBefore = await styles(p);
  await p.evaluate(name => {
    const div = document.createElement('div'); div.id = 'tpl-spike-host'; div.style.margin = '96px 16px 16px'; // below the platform's fixed-top navbar
    document.body.prepend(div); Blaze.render(Template[name], div);
  }, TEMPLATE);
  await p.waitForSelector('#tpl-spike');
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: path.join(outDir, 'spike-1-rendered.png') });
  // Everything outside the spike is as before
  const homeAfter = await styles(p);
  // (the host div shifts the body's children indexes: compare by matching paths after the prepend)
  const shifted = k => k.replace(/^(html>body:\d+>)([a-z0-9#-]+):(\d+)/, (m, a, t, i) => a + t + ':' + (Number(i) + 1));
  const changed = Object.keys(homeBefore).filter(k => k.startsWith('html>body:') && k.split('>').length > 2)
    .filter(k => JSON.stringify(homeBefore[k]) !== JSON.stringify(homeAfter[shifted(k)]));
  const noHeight = o => JSON.stringify({ ...o, height: null });
  const htmlBody = ['html', Object.keys(homeBefore).find(k => /^html>body:\d+$/.test(k))]
    .filter(k => noHeight(homeBefore[k]) !== noHeight(homeAfter[k]))
    .map(k => k + ': ' + PROPS.filter(x => x !== 'height' && homeBefore[k][x] !== homeAfter[k][x]).join(','));
  check('home page: html and body unchanged by rendering the spike (but their height)', htmlBody, []);
  check('home page: elements outside the spike unchanged', changed.length, 0);

  // Blaze updates the DOM on Tracker's next flush: wait for it after an interaction
  const flushed = () => p.evaluate(() => new Promise(r => { Tracker.flush(); setTimeout(r, 50); }));
  const cs = (sel, props) => p.$eval(sel, (e, ps) => { const c = getComputedStyle(e); return Object.fromEntries(ps.map(k => [k, c.getPropertyValue(k)])); }, props);
  // Theme from the tokens: colours, radius, fonts
  check('btn-primary: colour = color.accent, text = color.on-accent', await cs('#tpl-spike-count', ['background-color', 'color']), { 'background-color': 'rgb(13, 110, 253)', color: 'rgb(255, 255, 255)' });
  check('CONFLICT probe: btn radius (Bootstrap reboot button{border-radius:0} is unlayered)', (await cs('#tpl-spike-count', ['border-top-left-radius']))['border-top-left-radius'], '6px');
  check('btn: daisyUI height (--size-field 0.25rem x 10 = 40px)', (await cs('#tpl-spike-count', ['height'])).height, '40px');
  check('badge-secondary: colour = color.muted', (await cs('#tpl-spike-count-badge', ['background-color']))['background-color'], 'rgb(108, 117, 125)');
  check('badge-accent: colour = color.chart-2, content colour by contrast', await cs('#tpl-spike-echo', ['background-color', 'color']), { 'background-color': 'rgb(25, 135, 84)', color: 'rgb(0, 0, 0)' });
  check('container: radius = radius.box (8px), border = surface.base-300', await cs('#tpl-spike', ['border-top-left-radius', 'border-top-color']), { 'border-top-left-radius': '8px', 'border-top-color': 'rgb(222, 226, 230)' });
  check('input: radius = radius.field', (await cs('#tpl-spike-input', ['border-top-left-radius']))['border-top-left-radius'], '6px');
  check('font: body = IBM Plex Sans', (await cs('#tpl-spike', ['font-family']))['font-family'], f => f.startsWith('"IBM Plex Sans"'));
  check('font: code = IBM Plex Mono', (await cs('#tpl-spike-block code', ['font-family']))['font-family'], f => f.startsWith('"IBM Plex Mono"'));
  check('font: button and input = IBM Plex Sans (not the browser\'s control font)', [(await cs('#tpl-spike-count', ['font-family']))['font-family'].split(',')[0], (await cs('#tpl-spike-input', ['font-family']))['font-family'].split(',')[0]], ['"IBM Plex Sans"', '"IBM Plex Sans"']);
  check('menu: no browser margin on the ul (scoped preflight)', (await cs('#tpl-spike-menu', ['margin-top']))['margin-top'], '0px');
  check('tabs and menu links: no underline (Bootstrap reboot a { text-decoration: underline })', await p.$$eval('#tpl-spike-tabs a, #tpl-spike-menu a', es => [...new Set(es.map(e => getComputedStyle(e).textDecorationLine))]), ['none']);
  check('code: not Bootstrap\'s pink (reboot code { color })', (await cs('#tpl-spike-block code', ['color'])).color !== 'rgb(214, 51, 132)', true);
  check('fonts loaded: IBM Plex Sans and Mono', await p.evaluate(() => [document.fonts.check('16px "IBM Plex Sans"'), document.fonts.check('16px "IBM Plex Mono"')]), [true, true]);

  // Reactive updates: counter, tabs, input
  for (let i = 0; i < 3; i++) { await p.click('#tpl-spike-count'); await flushed(); }
  check('button: counter re-rendered', await p.textContent('#tpl-spike-count-badge'), '3');
  const tabStyle = sel => cs(sel, ['background-color', 'color', 'border-top-left-radius']);
  const activeBefore = await tabStyle('#tpl-spike-tabs .' + SEL + 'tab-active');
  const inactiveBefore = await tabStyle('#tpl-spike-tabs [data-tab="two"]');
  check('tabs: active tab styled differently from the others', JSON.stringify(activeBefore) !== JSON.stringify(inactiveBefore), true);
  await p.click('#tpl-spike-tabs [data-tab="two"]'); await flushed(); await p.mouse.move(0, 900);
  check('tabs: active class moved, panel re-rendered', [await p.getAttribute('#tpl-spike-tabs [data-tab="two"]', 'class'), await p.textContent('#tpl-spike-tab-panel')], [PFX + 'tab ' + PFX + 'tab-active', 'Panel: Flows']);
  check('tabs: the newly active tab has the active style', await tabStyle('#tpl-spike-tabs [data-tab="two"]'), activeBefore);
  await p.fill('#tpl-spike-input', 'hello'); await flushed();
  check('input: echoed in a badge', await p.textContent('#tpl-spike-echo'), 'hello');
  await p.screenshot({ path: path.join(outDir, 'spike-2-reactive.png') });

  // Drawer and menu: open, a reactive change inside it, the drawer stays open
  const side = () => cs('.' + SEL + 'drawer-side', ['visibility', 'opacity', 'pointer-events']);
  check('drawer: closed at first', (await side()).visibility, 'hidden');
  await p.click('#tpl-spike-open'); await p.waitForTimeout(500);
  check('drawer: open', (await side()).visibility, 'visible');
  check('drawer: side panel at the top of the viewport', await p.$eval('#tpl-spike-menu', e => Math.round(e.getBoundingClientRect().top)), 0);
  check('menu: visible, styled (menu padding, base-200)', await cs('#tpl-spike-menu', ['background-color', 'display']), { 'background-color': 'rgb(248, 249, 250)', display: 'flex' });
  await p.screenshot({ path: path.join(outDir, 'spike-3-drawer.png') });
  await p.click('#tpl-spike-menu [data-tab="three"]'); await p.waitForTimeout(300);
  check('menu: click re-renders the active item and the tabs', [await p.getAttribute('#tpl-spike-menu [data-tab="three"]', 'class'), await p.textContent('#tpl-spike-tab-panel')], [PFX + 'menu-active', 'Panel: Contradictions']);
  check('drawer: still open after the reactive update', [await p.isChecked('#tpl-spike-drawer'), (await side()).visibility], [true, 'visible']);
  check('menu: active item styled (neutral background)', (await cs('#tpl-spike-menu [data-tab="three"]', ['background-color']))['background-color'], 'rgb(33, 37, 41)');
  await p.click('.' + SEL + 'drawer-overlay', { position: { x: 1300, y: 500 } }); await p.waitForTimeout(500);
  check('drawer: closed by the overlay', (await side()).visibility, 'hidden');

  // A block destroyed and re-created (new DOM nodes): still styled
  const oldInput = await p.$('#tpl-spike-input');
  await p.click('#tpl-spike-rerender'); await p.waitForFunction(() => document.querySelector('#tpl-spike-block')?.dataset.generation === '2');
  check('re-render: new DOM nodes', await p.evaluate(o => o.isConnected, oldInput), false);
  check('re-render: input keeps its value (from the ReactiveVar) and its style', [await p.inputValue('#tpl-spike-input'), (await cs('#tpl-spike-input', ['border-top-left-radius']))['border-top-left-radius']], ['hello', '6px']);
  check('re-render: badge styled', (await cs('#tpl-spike-echo', ['background-color']))['background-color'], 'rgb(25, 135, 84)');
  await p.screenshot({ path: path.join(outDir, 'spike-4-rerendered.png') });
  check('no page errors', p.errors, []);
}

async function snapshot(b) {
  const anon = await page(b);
  const shots = {};
  // SPIKE_INJECT=<css file>: added to each page last, before its screenshot (ui-spike-alt, step 7: the global restyle)
  const inject = process.env.SPIKE_INJECT ? fs.readFileSync(process.env.SPIKE_INJECT, 'utf8') : null;
  const take = async (p, name) => {
    if (inject) await p.addStyleTag({ content: inject });
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(1200);
    await p.screenshot({ path: path.join(outDir, name + '.png'), fullPage: true });
    shots[name] = await styles(p);
  };
  const a = await admin(b);
  // A project of the admin's with notes (made once, before any screenshot; its id kept next to the out dir, so every
  // run shows the same pages)
  const idFile = path.join(outDir, '..', 'spike-project-id');
  let pid = fs.existsSync(idFile) ? fs.readFileSync(idFile, 'utf8').trim() : null;
  if (!pid) {
    pid = await a.evaluate(() => new Promise(r => Meteor.call('createProject', (e, x) => r(x))));
    await a.evaluate(id => new Promise(r => Meteor.call('tplEditNotes', id, { from: null, to: 'Spike notes' }, () => r())), pid);
    fs.writeFileSync(idFile, pid);
  }
  await anon.goto(base + '/'); await anon.waitForTimeout(2500); await take(anon, 'home');
  await anon.goto(base + '/login'); await anon.waitForSelector('#at-field-username_and_email'); await take(anon, 'login');
  await a.goto(base + '/me'); await a.waitForTimeout(2500); await take(a, 'me');
  await a.goto(base + '/projects/' + pid); await a.waitForSelector('a[href="#view-notes"]', { timeout: 20000 });
  await a.click('a[href="#view-notes"]'); await a.waitForSelector('#view-notes .tpl-notes-edit', { state: 'visible' });
  await take(a, 'project-notes');
  await a.click('#view-notes .tpl-notes-edit'); await a.waitForSelector('.tpl-notes-edit-modal.show .tpl-notes-input'); await a.waitForTimeout(1500);
  await take(a, 'notes-modal');
  fs.writeFileSync(path.join(outDir, 'styles.json'), JSON.stringify(shots));
  check('no page errors', [...anon.errors, ...a.errors], []);
}

(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  try { await (mode === 'render' ? render(b) : snapshot(b)); } finally { await b.close(); }
  fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(report, null, 1));
  console.log(failures ? failures + ' FAILED' : 'ALL PASS');
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
