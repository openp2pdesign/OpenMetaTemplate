// Spike 6, step 2: edit a template in the slot while a page is open; time until the generated CSS has the class and
// until the page shows it, and whether the page reloaded. Modes: add | fail
const { chromium } = require('playwright-core');
const fs = require('fs'), path = require('path');
const { base } = require('omp/helpers.js');
const slot = process.env.SLOT, mode = process.argv[2] || 'add';
const tplFile = path.join(slot, 'ui/spike/tpl_spike.html');
const gen = path.join(slot, '../../client/lib/ui/ui.gen.css');
const entry = path.join(slot, 'ui/tailwind.css');
const wait = async (fn, ms = 30000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = await fn(); if (v) return Date.now(); await new Promise(r => setTimeout(r, 25)); } return null; };
(async () => {
  const b = await chromium.launch({ channel: 'chrome' }); const p = await (await b.newContext()).newPage();
  await p.goto(base + '/'); await p.waitForSelector('body');
  await p.evaluate(() => { window.__marker = 1; });
  if (mode === 'add') {
    const hex = Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0');
    const cls = `tpl:bg-[#${hex}]`, rgb = 'rgb(' + [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16)).join(', ') + ')';
    await p.evaluate(c => { const d = document.createElement('div'); d.className = 'tpl-ui'; d.innerHTML = `<span id="probe" class="${c}">x</span>`; document.body.appendChild(d); }, cls);
    const before = await p.$eval('#probe', e => getComputedStyle(e).backgroundColor);
    const orig = fs.readFileSync(tplFile, 'utf8');
    const t0 = Date.now();
    fs.writeFileSync(tplFile, orig.replace('</template>', `    <span class="${cls}"></span>\n</template>`));
    const tGen = await wait(() => fs.readFileSync(gen, 'utf8').includes(`#${hex}`));
    // A changed .html makes Meteor reload the page: then put the probe back (as a template would render it again)
    let reloaded = false;
    const tPage = await wait(async () => { try {
      const st = await p.evaluate(({ c, want }) => {
        let again = false;
        if (window.__marker !== 1) { window.__marker = 1; again = true; }
        if (!document.getElementById('probe')) { const d = document.createElement('div'); d.className = 'tpl-ui'; d.innerHTML = `<span id="probe" class="${c}">x</span>`; document.body.appendChild(d); }
        return { again, ok: getComputedStyle(document.getElementById('probe')).backgroundColor === want };
      }, { c: cls, want: rgb });
      if (st.again) reloaded = true; return st.ok; } catch (e) { return false; } });
    fs.writeFileSync(tplFile, orig);
    const tGone = await wait(() => !fs.readFileSync(gen, 'utf8').includes(`#${hex}`));
    console.log(JSON.stringify({ cls, before, generatedCssMs: tGen && tGen - t0, pageStyledMs: tPage && tPage - t0, pageReloaded: reloaded, removedFromCssAfterRevertMs: tGone && tGone - t0 - (tPage - t0) }));
    if (!tGen || !tPage) process.exitCode = 1;
  } else {
    const orig = fs.readFileSync(entry, 'utf8');
    const t0 = Date.now();
    fs.writeFileSync(entry, orig + '\n.tpl-broken { @apply tpl:no-such-utility; }\n');
    const banner = () => p.evaluate(() => getComputedStyle(document.body, '::before').content).catch(() => '');
    const tBanner = await wait(async () => /UI CSS not rebuilt/.test(await banner()));
    const text = await banner();
    await p.screenshot({ path: path.join(process.env.OUT, 'watcher-failure-banner.png') });
    fs.writeFileSync(entry, orig);
    const tClear = await wait(async () => !/UI CSS not rebuilt/.test(await banner()));
    console.log(JSON.stringify({ bannerMs: tBanner && tBanner - t0, banner: text, clearedAfterFixMs: tClear && tClear - t0 }));
    if (!tBanner || !tClear) process.exitCode = 1;
  }
  await b.close();
})();
