// Spike 6, step 6: what unprefixed Tailwind and Bootstrap classes do in a product's template (ZzStudent)
const { chromium } = require('playwright-core');
const { base } = require('omp/helpers.js');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' }); const p = await (await b.newContext({ viewport: { width: 1200, height: 900 } })).newPage();
  await p.goto(base + '/'); await p.waitForFunction(() => window.Package && Package.templating && Package.templating.Template.ZzStudent);
  const out = await p.evaluate(() => {
    const host = document.createElement('div'); host.id = 'zz-host'; host.style.cssText = 'position:relative;z-index:9999;background:#fff;padding:8px';
    document.body.prepend(host);
    Package.blaze.Blaze.render(Package.templating.Template.ZzStudent, host);
    const pick = (id, props) => { const s = getComputedStyle(document.getElementById(id)); return Object.fromEntries(props.map(k => [k, s[k]])); };
    const box = ['display', 'gap', 'padding', 'color', 'borderRadius'];
    const btn = ['backgroundColor', 'color', 'padding', 'borderTopWidth', 'borderRadius', 'fontSize'];
    return { 'plain Tailwind, outside': pick('s-plain', box), 'plain Tailwind, inside .zz-ui': pick('s-plain-in', box), 'prefixed, inside .zz-ui': pick('s-right', box),
      'Bootstrap btn, outside': pick('s-bs-out', btn), 'Bootstrap btn, inside .zz-ui': pick('s-bs-in', btn), 'daisyUI zz:btn': pick('s-daisy', btn) };
  });
  for (const [k, v] of Object.entries(out)) console.log(k.padEnd(32), JSON.stringify(v));
  await p.locator('#zz-host').screenshot({ path: process.env.OUT + '/student-classes.png' });
  await b.close();
})();
