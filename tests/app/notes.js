// The template product (../OpenMetaTemplate): its Notes tab, editor modal and tplEditNotes method, with the platform's
// permission rules; its brand files (public/) and its setting (tplNotesHint). Registers an owner, an invited user and a stranger; tester1 is the admin.
// Usage: (platform) tests/run notes.js [out.json]   (app running with the template product in the slot, e.g. BASE=http://localhost:3100)
const { chromium } = require('playwright-core');
const fs = require('fs');
const helpers = require('omp/helpers.js');
const { base, mongoUrl, productDir, adminUser, screenshotsDir, mongodb } = helpers;
const { MongoClient } = mongodb();
const out = process.argv[2];
let failures = 0; const report = {};
const check = (what, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) failures++;
  report[what] = (ok ? 'PASS ' : 'FAIL ') + JSON.stringify(got) + (ok ? '' : ' (expected ' + JSON.stringify(want) + ')');
  console.log(what + ': ' + report[what]);
};
async function page(b) {
  const p = await (await b.newContext({ viewport: { width: 1400, height: 1000 } })).newPage();
  p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  return p;
}
const register = (b, name) => helpers.register(b, name, page);
const login = (b, user) => helpers.login(b, user, page);
const callIn = (p, name, ...args) => p.evaluate(([n, a]) => new Promise(res => Meteor.apply(n, a, (e, x) =>
  res(e ? { error: e.error } : { result: x === undefined ? null : x }))), [name, args]);
const verdict = r => r.error === 'not-authorized' ? 'DENIED' : r.error !== undefined ? 'ERROR ' + r.error : 'ALLOWED';

(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const db = (await MongoClient.connect(mongoUrl)).db();
  const project = id => db.collection('projects').findOne({ _id: id });
  // Platform 0.4: the versions are in their own collection
  const versions = id => db.collection('projectVersions').find({ projectId: id }).sort({ number: 1 }).toArray();
  const t = Date.now().toString(36), nameO = 'notesown' + t, nameI = 'notesinv' + t, nameS = 'notesstr' + t;
  const O = await register(b, nameO), I = await register(b, nameI), S = await register(b, nameS);
  const admin = await login(b, adminUser);
  const anon = await page(b); await anon.goto(base + '/'); await anon.waitForTimeout(2500);

  const pid = (await callIn(O, 'createProject')).result;
  await callIn(O, 'updateInvitedUsersToProject', pid, [nameI]);
  let pr = await project(pid);
  // (collection2 drops empty strings: a new project has no notes field)
  check('new project: no notes yet', 'notes' in pr, false);
  check('new project: no OMD fields', ['processes', 'flows', 'contradictions', 'community', 'designers', 'activitiesCount'].filter(k => k in pr), []);

  // The method, as each user
  for (const [label, p, want] of [['owner', O, 'ALLOWED'], ['invited', I, 'ALLOWED'], ['admin', admin, 'ALLOWED'], ['stranger', S, 'DENIED'], ['anonymous', anon, 'DENIED']]) {
    const before = await project(pid);
    const text = 'notes by ' + label;
    const vBefore = await versions(pid);
    check('tplEditNotes as ' + label, verdict(await callIn(p, 'tplEditNotes', pid, { from: before.notes || null, to: text })), want);
    const after = await project(pid);
    const vAfter = await versions(pid);
    if (want === 'ALLOWED') {
      check(label + ': notes stored', after.notes, text);
      check(label + ': one version more, numbered', [vAfter.length - vBefore.length, vAfter[vAfter.length - 1].number, after.versionsCount], [1, vAfter.length, vAfter.length]);
      check(label + ': the version is the change', vAfter[vAfter.length - 1].fields, { notes: { from: before.notes || null, to: text } });
      const me = await p.evaluate(() => Meteor.userId());
      check(label + ': in the project users', after.users.some(u => u.userId === me || u.id === me || u === me), true);
    } else {
      check(label + ': project unchanged', JSON.stringify(after) === JSON.stringify(before), true);
    }
  }
  // Bad arguments; notes through the platform's generic field editor
  check('tplEditNotes with an object', verdict(await callIn(O, 'tplEditNotes', pid, { $set: { title: 'x' } })), 'ERROR 400');
  check('tplEditNotes with a plain string (before 0.4)', verdict(await callIn(O, 'tplEditNotes', pid, 'x')), 'ERROR 400');
  check('tplEditNotes too long (schema max)', verdict(await callIn(O, 'tplEditNotes', pid, { from: 'notes by admin', to: 'x'.repeat(10001) })), 'ERROR invalid');
  check('tplEditNotes unknown project (owner)', verdict(await callIn(O, 'tplEditNotes', 'noSuchProject' + t, { from: null, to: 'x' })), 'DENIED');
  // The per-field check: notes saved from a stale copy are a conflict, nothing is saved
  {
    const r = (await callIn(I, 'tplEditNotes', pid, { from: 'stale notes', to: 'from a stale copy' })).result;
    check('tplEditNotes from a stale copy: conflict with the current notes and who saved them', [r.status, r.conflicts.notes.current, r.conflicts.notes.by, (await project(pid)).notes], ['conflict', 'notes by admin', adminUser, 'notes by admin']);
  }
  check('editProjectField notes', verdict(await callIn(O, 'editProjectField', pid, 'notes', 'x')), 'ERROR invalid-field');

  // The UI: the Notes tab, its editor modal, for the invited user and the stranger
  const ui = async (label, p, text) => {
    await p.goto(base + '/projects/' + pid); await p.waitForSelector('a[href="#view-notes"]', { timeout: 20000 }); await p.waitForTimeout(1500);
    const tabs = await p.$$eval('ul.nav-tabs a', a => a.map(x => x.getAttribute('href')));
    await p.click('a[href="#view-notes"]'); await p.waitForSelector('#view-notes .tpl-notes-edit', { state: 'visible' });
    await p.click('#view-notes .tpl-notes-edit'); await p.waitForSelector('.tpl-notes-edit-modal.show .tpl-notes-input');
    const shownInModal = await p.inputValue('.tpl-notes-input');
    await p.fill('.tpl-notes-input', text); await p.click('.tpl-notes-save'); await p.waitForTimeout(2000);
    return { tabs, shownInModal, modalOpen: !!(await p.$('.tpl-notes-edit-modal.show')), error: (await p.$eval('.tpl-notes-error', e => e.innerText).catch(() => '')).trim(),
      tabText: await p.$eval('#view-notes', e => e.innerText.replace(/\s+/g, ' ').trim()), errors: p.errors };
  };
  const ri = await ui('invited', I, 'line 1\nline 2 by invited');
  check('UI tabs', ri.tabs, ['#view-notes', '#view-discussions', '#view-jsoncode', '#view-versions']);
  check('UI invited: modal shows the notes', ri.shownInModal, 'notes by admin');
  check('UI invited: saved, modal closed, tab updated', [ri.modalOpen, ri.error, ri.tabText], [false, '', 'Notes Edit the notes line 1 line 2 by invited']);
  check('UI invited: notes stored', (await project(pid)).notes, 'line 1\nline 2 by invited');
  // Since project-visibility a stranger can't see the project: no Notes tab, nothing to edit (before, the modal
  // opened and refused the save)
  await S.goto(base + '/projects/' + pid); await S.waitForTimeout(4000);
  check('UI stranger: no project, no Notes tab', await S.$('a[href="#view-notes"]').then(e => !!e), false);
  check('UI stranger: the project is not on the client', await S.evaluate(id => !!require('/lib/collections/projects.js').Projects.findOne(id), pid), false);
  check('UI stranger: notes unchanged', (await project(pid)).notes, 'line 1\nline 2 by invited');
  check('UI page errors', ri.errors, []);
  // Two editors open at once (owner and invited): the invited user saves; the owner, still typing, keeps their text
  // (the editor is a copy), then saves: a conflict showing both texts; "Save mine instead" stores the owner's
  {
    const open = async p => {
      await p.goto(base + '/projects/' + pid); await p.waitForSelector('a[href="#view-notes"]', { timeout: 20000 }); await p.waitForTimeout(1500);
      await p.click('a[href="#view-notes"]'); await p.waitForSelector('#view-notes .tpl-notes-edit', { state: 'visible' });
      await p.click('#view-notes .tpl-notes-edit'); await p.waitForSelector('.tpl-notes-edit-modal.show .tpl-notes-input');
    };
    await open(O); await open(I);
    await O.fill('.tpl-notes-input', 'owner is typing');
    await I.fill('.tpl-notes-input', 'invited saved first'); await I.click('.tpl-notes-save'); await I.waitForTimeout(1500);
    check('UI two editors: the owner\'s typing is not replaced by the other save', await O.inputValue('.tpl-notes-input'), 'owner is typing');
    await O.click('.tpl-notes-save'); await O.waitForSelector('.tpl-notes-conflict', { timeout: 5000 }).catch(() => {});
    const shown = await O.evaluate(() => ({
      alert: !!document.querySelector('.tpl-notes-conflict'), theirs: (document.querySelector('.tpl-notes-theirs') || {}).innerText,
      by: ((document.querySelector('.tpl-notes-conflict strong') || {}).innerText || '').trim(), mine: document.querySelector('.tpl-notes-input').value,
      open: !!document.querySelector('.tpl-notes-edit-modal.show') }));
    check('UI conflict: shown, with their text, who, and mine still in the box', shown, { alert: true, theirs: 'invited saved first', by: nameI, mine: 'owner is typing', open: true });
    check('UI conflict: nothing of the owner saved', (await project(pid)).notes, 'invited saved first');
    await O.screenshot({ path: screenshotsDir + '/notes-conflict.png' });
    await O.click('.tpl-notes-use-mine'); await O.waitForTimeout(1500);
    check('UI conflict: "Save mine instead" stores the owner\'s text and closes', [(await project(pid)).notes, !!(await O.$('.tpl-notes-edit-modal.show'))], ['owner is typing', false]);
    check('UI two editors: page errors', O.errors.concat(I.errors), []);
  }
  await S.screenshot({ path: screenshotsDir + '/notes-stranger.png' });
  // The brand: title, logo, theme colour; the product's texts
  // The page title is the brand's mark (if any) followed by its title (brand-mark): read both from the product's brand.js
  const brandSrc = require('fs').readFileSync(require('path').join(productDir, 'brand.js'), 'utf8');
  const field = k => { const m = brandSrc.match(new RegExp('\\n\\s*' + k + ":\\s*'([^']*)'")); return m ? m[1] : ''; };
  check('brand: title (mark + title)', await I.title(), field('mark') + field('title'));
  check('brand: navbar logo is the product\'s, from its public/', (await I.$eval('nav img[src="/product/logo-small.svg"]', e => e.naturalWidth > 0).catch(() => false)), true);
  // The tab's tooltip is an i18n key's text (platform-api: tab titles are i18n keys)
  await I.hover('a[href="#view-notes"]'); await I.waitForTimeout(800);
  check('tab title translated (its tooltip)', await I.$eval('.tooltip', e => e.innerText).catch(() => null), 'The notes of this project');
  // The product's setting (settingsFields, public): set by the admin, shown in the Notes tab to everyone
  {
    const hint = 'Write down decisions ' + t;
    check('updateSettings tplNotesHint as admin', verdict(await callIn(admin, 'updateSettings', { tplNotesHint: hint })), 'ALLOWED');
    check('updateSettings tplNotesHint as owner', verdict(await callIn(O, 'updateSettings', { tplNotesHint: 'x' })), 'DENIED');
    await I.goto(base + '/projects/' + pid); await I.waitForSelector('a[href="#view-notes"]'); await I.waitForTimeout(1500);
    check('setting shown in the Notes tab', await I.$eval('#view-notes .tpl-notes-hint', e => e.innerText).catch(() => null), hint);
    // An empty value removes the field: no hint
    check('updateSettings empty tplNotesHint', verdict(await callIn(admin, 'updateSettings', { tplNotesHint: ' ' })), 'ALLOWED');
    check('empty: field removed', 'tplNotesHint' in await db.collection('settings').findOne(), false);
    await I.waitForTimeout(1000);
    check('empty: no hint in the Notes tab', await I.$('#view-notes .tpl-notes-hint').then(e => !!e), false);
  }

  // Clearing the notes: the field is removed, the edit is a version
  {
    const before = (await versions(pid)).length;
    check('tplEditNotes empty', verdict(await callIn(O, 'tplEditNotes', pid, { from: (await project(pid)).notes, to: '  ' })), 'ALLOWED');
    const after = await project(pid);
    // The owner saved the notes a few seconds ago ("Save mine instead"), and that is still the last version: within
    // 60 s the same user's edits of the same field merge into one version (platform 0.4), which now ends empty
    const vs = await versions(pid), last = vs[vs.length - 1];
    check('empty: notes removed, merged into the owner\'s last version', ['notes' in after, vs.length - before, last.updatedAtBy, last.fields.notes], [false, 0, nameO, { from: 'invited saved first', to: null }]);
  }
  check('deleteProject by the owner', verdict(await callIn(O, 'deleteProject', pid)), 'ALLOWED');
  check('project gone', await project(pid), null);
  check('its versions gone', (await versions(pid)).length, 0);
  console.log(failures ? failures + ' FAILURES' : 'ALL PASS');
  if (out) fs.writeFileSync(out, JSON.stringify(report, null, 1));
  await b.close(); process.exit(0);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
