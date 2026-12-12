const { chromium } = require('playwright-core');
const fs = require('fs');
const helpers = require('omp/helpers.js');
const { base } = helpers;
const SHOTS = process.env.SHOTS || require('path').join(__dirname, 'shots');
const { pid } = JSON.parse(fs.readFileSync(require('path').join(__dirname, 'state.json')));
async function page(b, vp) {
  const p = await (await b.newContext({ viewport: vp || { width: 1400, height: 1000 } })).newPage();
  p.errors = []; p.on('pageerror', e => p.errors.push(e.message)); p.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !/unload is not allowed/.test(m.text())) p.errors.push('console ' + m.type() + ': ' + m.text()); });
  return p;
}
async function open(b, user, vp) {
  const p = await helpers.login(b, user, (bb) => page(bb, vp));
  await p.goto(base + '/projects/' + pid); await p.waitForSelector('a[href="#view-annotate-trial"]', { timeout: 30000 });
  await p.click('a[href="#view-annotate-trial"]'); await p.waitForTimeout(2000);
  await p.evaluate(() => document.querySelector('.tpl-at').scrollIntoView());
  await p.waitForTimeout(500);
  return p;
}
const shot = (p, name, opts) => p.screenshot(Object.assign({ path: SHOTS + '/' + name + '.png' }, opts || {}));
// Drops a pin with annotate's tool at the centre (or fx, fy) of an element, types text, posts it
async function pin(p, selector, text, fx = 0.5, fy = 0.5) {
  await p.evaluate(() => window.tplAnnotateTrial.Annotate.setTool('pin'));
  const box = await (await p.$(selector)).boundingBox();
  await p.mouse.click(box.x + box.width * fx, box.y + box.height * fy);
  await p.waitForSelector('#__an_compose textarea', { timeout: 5000 });
  await p.fill('#__an_compose textarea', text);
}
const comments = p => p.evaluate(() => window.tplAnnotateTrial.Annotate.comments());
const pins = p => p.evaluate(() => Array.from(document.querySelectorAll('#__an_pins > *')).map(e => { const r = e.getBoundingClientRect(); return { id: e.getAttribute('data-id'), cls: e.className.baseVal || e.className, x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height), w: Math.round(r.width), vis: getComputedStyle(e).display }; }));
const centre = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }; }, sel);
module.exports = { chromium, fs, helpers, base, SHOTS, pid, page, open, shot, pin, comments, pins, centre };
