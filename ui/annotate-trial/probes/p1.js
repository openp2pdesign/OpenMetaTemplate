const { chromium } = require('playwright-core');
const fs = require('fs');
const helpers = require('omp/helpers.js');
const { base } = helpers;
const SHOTS = process.env.SHOTS || require('path').join(__dirname, 'shots');
const STATE = require('path').join(__dirname, 'state.json');
async function page(b, vp) {
  const p = await (await b.newContext({ viewport: vp || { width: 1400, height: 1000 } })).newPage();
  p.errors = []; p.on('pageerror', e => p.errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') p.errors.push('console ' + m.type() + ': ' + m.text()); });
  return p;
}
const callIn = (p, name, ...args) => p.evaluate(([n, a]) => new Promise(res => Meteor.apply(n, a, (e, x) => res(e ? { error: e.error } : { result: x }))), [name, args]);
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const A = await helpers.register(b, 'tester1', page);
  const B = await helpers.register(b, 'userb', page);
  const pid = (await callIn(A, 'createProject')).result;
  console.log('project', pid, await callIn(A, 'updateInvitedUsersToProject', pid, ['userb']));
  fs.writeFileSync(STATE, JSON.stringify({ pid }));
  for (const [n, p] of [['A', A], ['B', B]]) {
    await p.goto(base + '/projects/' + pid); await p.waitForSelector('a[href="#view-annotate-trial"]', { timeout: 30000 });
    await p.click('a[href="#view-annotate-trial"]'); await p.waitForTimeout(2500);
    await p.screenshot({ path: SHOTS + '/01-start-' + n + '.png' });
  }
  const info = await A.evaluate(() => {
    const host = document.getElementById('__an_host');
    const all = Array.from(document.querySelectorAll('*'));
    return {
      host: !!host, hostParent: host && host.parentNode.tagName, shadow: all.filter(e => e.shadowRoot).map(e => e.tagName),
      styleTags: Array.from(document.querySelectorAll('style')).map(s => (s.id || '(no id)') + ' ' + s.textContent.length),
      anStyleHead: !!document.querySelector('head > style#__an_style'),
      inlineStyled: Array.from(host ? host.querySelectorAll('[style]') : []).length,
      hostKids: host ? Array.from(host.children).map(c => c.id || c.className) : [],
      ids: all.filter(e => e.id && e.id.startsWith('__an')).map(e => e.id),
      bodyClasses: document.body.className,
      tabActive: document.querySelector('#view-annotate-trial') && getComputedStyle(document.querySelector('#view-annotate-trial')).display,
      notesTabRendered: !!document.querySelector('#view-notes .tpl-notes'),
      log: window.tplAnnotateTrial && window.tplAnnotateTrial.tpl.log.get(),
      version: window.tplAnnotateTrial && window.tplAnnotateTrial.Annotate.version,
    };
  });
  console.log(JSON.stringify(info, null, 1));
  console.log('errors A', A.errors, 'B', B.errors);
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
