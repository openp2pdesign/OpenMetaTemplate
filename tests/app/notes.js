// The template product: its notes (items of the project, edited in the shell's Details tab), its brand files (public/)
// and its setting (tplNotesHint). PASS/FAIL per case, ends with ALL PASS. The parts run at the same time, each with its
// own new users: A (the owner) and B (invited); tester1 is the admin.
// Usage: (platform) tests/run notes.js [out.json]   (the template in the slot, e.g. BASE=http://localhost:3100)
// - rules: addItem, updateItem and removeItem as owner, invited, admin, stranger and anonymous; versions; bad arguments;
// - create, edit: the form in Details, no modal; the others see it at once; unsaved text; Save, Discard, Stay;
// - conflict, "B is editing this now"; deleting, with the confirmation; a note deleted by B while A edits it;
// - the note's own chat; the brand and the setting; the pages at 1440, 1024 and 390px.
// Screenshots: notes-<width>-list.png, -edit.png, -conflict.png, and notes-1440-deleted.png, -confirm.png.
const fs = require('fs');
const path = require('path');
const T = require('omp/shell.js');
const { wait, until, call, field } = T;
const TITLE = field('title'), TEXT = field('text'), SAVE = '.omp-shell-form .omp-shell-actions [type=submit]', ADD = '[data-add-item=notes]', CHAT = '[data-panel-tab=chat]';

(async () => {
  const b = await T.launch(); const { check, end } = T.reporter(); const pageErrors = [];
  const client = await T.mongodb().MongoClient.connect(T.mongoUrl); const db = client.db();
  const notes = async pid => (await db.collection('projects').findOne({ _id: pid })).tplNotes || [];
  const versions = pid => db.collection('projectVersions').find({ projectId: pid }).sort({ number: 1 }).toArray();
  const shot = (p, name) => p.screenshot({ path: path.join(T.screenshotsDir, 'notes-' + name + '.png') });
  const verdict = (p, ...args) => p.evaluate(a => Meteor.callAsync(...a).then(r => r.status, e => e.error), args);
  const add = async (p, pid, title, text) => (await call(p, 'addItem', pid, 'notes', { title, text })).itemId;
  const row = id => `[data-item-id="${id}"]`;
  const listed = p => p.$$eval('.tpl-note-title', e => e.map(x => x.textContent.trim()));
  const heading = p => p.textContent('#omp-shell-form-title').then(t => t.trim(), () => null);
  const asked = p => p.isVisible('.omp-shell-ask');
  const openNotes = async p => { await p.click('[data-view=view-notes] >> visible=true'); await p.waitForSelector('.tpl-notes'); };
  const openNote = async (p, id) => { await p.click(row(id)); await p.waitForSelector(TITLE); await wait(300); };
  // Two users with the notes open
  const pair = async prefix => { const r = await T.pair(b, 'n' + prefix, pageErrors); await Promise.all([openNotes(r.A), openNotes(r.B)]); return r; };
  const close = (...pages) => Promise.all(pages.map(p => p.context().close()));

  const rules = async () => {
    const { A, B, nameA, pid } = await T.pair(b, 'nru', pageErrors);
    const [S, admin, anon] = await Promise.all([T.register(b, 'nst' + Date.now().toString(36)), T.login(b, T.adminUser), T.anonymous(b)]);
    check('a new project has no notes', !(await notes(pid)).length);
    for (const [who, p, want] of [['owner', A, 'ok'], ['invited', B, 'ok'], ['admin', admin, 'ok'], ['stranger', S, 'not-authorized'], ['anonymous', anon, 'not-authorized']]) {
      const id = await add(A, pid, 'For ' + who, 'text'), before = (await versions(pid)).length, title = { from: 'For ' + who, to: 'By ' + who };
      const got = [await verdict(p, 'addItem', pid, 'notes', { title: 'New by ' + who }), await verdict(p, 'updateItem', pid, 'notes', id, { title }), await verdict(p, 'removeItem', pid, 'notes', id)];
      const after = await versions(pid), left = await notes(pid);
      check(who + ': add, change and delete a note: ' + want, got.every(x => x === want), got);
      if (want === 'ok') check(who + ': stored, one version each', after.length === before + 3 && JSON.stringify(after.slice(-3).map(v => v.op)) === '["add","update","remove"]' && left.some(n => n.title === 'New by ' + who) && !left.some(n => n.id === id));
      else check(who + ': nothing changed', after.length === before && left.some(n => n.id === id && n.title === 'For ' + who));
    }
    const id = await add(A, pid, 'Tools', 'Two spades');
    check('a field that notes do not have', await verdict(A, 'updateItem', pid, 'notes', id, { colour: { from: null, to: 'red' } }) === 'invalid-field');
    check('a text longer than 10000 characters is refused', await verdict(A, 'updateItem', pid, 'notes', id, { text: { from: 'Two spades', to: 'x'.repeat(10001) } }) === 'invalid');
    await call(A, 'updateItem', pid, 'notes', id, { text: { from: 'Two spades', to: 'Two spades, a hose' } });
    const r = await call(B, 'updateItem', pid, 'notes', id, { text: { from: 'Two spades', to: 'Three' } });
    check('from an old copy: a conflict, with the text stored and who saved it; nothing saved', r.status === 'conflict' && r.conflicts.text.current === 'Two spades, a hose' && r.conflicts.text.by === nameA && (await notes(pid)).find(n => n.id === id).text === 'Two spades, a hose', r);
    const other = await call(B, 'createProject');
    check('a note is not reached through another project', await verdict(B, 'updateItem', other, 'notes', id, { text: { from: 'Two spades, a hose', to: 'x' } }) === 'not-found');
    // A project of version 0.4.0 of the template: its one text stays stored, and is not shown
    await db.collection('projects').updateOne({ _id: other }, { $set: { notes: 'the text of 0.4.0' } });
    check('a project with the old text: notes can be added; the text is still stored', await verdict(B, 'addItem', other, 'notes', { title: 'First' }) === 'ok' && (await db.collection('projects').findOne({ _id: other })).notes === 'the text of 0.4.0');
    await S.goto(T.base + '/projects/' + pid, T.DOM_READY); await wait(2500);
    check('a stranger sees no project and no notes', !(await S.$('.tpl-notes, [data-view=view-notes]')));
    await close(A, B, S, admin, anon);
  };

  const createAndEdit = async () => {
    const { A, B, pid } = await pair('ed');
    check('no notes yet', (await A.textContent('.tpl-notes-empty')) === 'No notes yet.');
    await A.click(ADD); await A.waitForSelector(TITLE);
    check('New note: the form in Details, not a modal, without a chat or a Delete button', !(await A.$('.modal')) && await heading(A) === 'New: Note' && !(await A.$('.omp-shell-form .omp-discuss-button, .omp-shell-delete')), await heading(A));
    await A.click(SAVE); await wait(400);
    check('an empty new note is not saved, the form stays', await T.isOpen(A) && !(await notes(pid)).length);
    await B.click(ADD); await B.waitForSelector(TITLE); await B.focus(TITLE); await wait(700);
    check('B writes another new note: no marker on A\'s', !(await T.markerOn(A, 'title')).outlined); await B.click('.omp-shell-cancel');
    check('Cancel: nothing is created', !(await notes(pid)).length);
    await A.fill(TITLE, 'Watering'); await A.fill(TEXT, 'Every evening\nin summer'); await A.click(SAVE);
    check('saved: B sees it at once, A\'s form closes', !!(await until(async () => (await listed(B)).includes('Watering') && !(await T.isOpen(A)))).after);
    const [note] = await notes(pid);
    check('stored with its lines', note.title === 'Watering' && note.text === 'Every evening\nin summer', note);
    // Selecting and editing
    await openNote(A, note.id);
    check('selecting a note shows it in Details, marked in the list', await heading(A) === 'Note: Watering' && await A.inputValue(TEXT) === 'Every evening\nin summer' && await A.getAttribute(row(note.id), 'aria-current') === 'true');
    await call(B, 'updateItem', pid, 'notes', note.id, { text: { from: note.text, to: 'Every morning' } });
    check('B changes the text: A\'s form and list follow', !!(await until(async () => await A.inputValue(TEXT) === 'Every morning' && (await A.textContent('.tpl-note p')) === 'Every morning')).after);
    await A.fill(TITLE, 'Watering rota'); await A.press(TITLE, 'Enter');
    check('Enter saves; B sees the new title', !!(await until(async () => (await listed(B)).includes('Watering rota') && !(await T.isOpen(A)))).after);
    check('only the title changed', (await notes(pid))[0].text === 'Every morning');
    // Unsaved text
    const second = await add(B, pid, 'Tools', 'Two spades'); await A.waitForSelector(row(second));
    await openNote(A, note.id); await A.fill(TEXT, 'Half a sent');
    for (const tab of ['chat', 'pins', 'details']) { await A.click(`[data-panel-tab=${tab}]`); await wait(200); }
    await A.click('[data-view=view-versions]'); await wait(400); await openNotes(A);
    check('unsaved text survives the other tabs and views; the note is still marked', await A.inputValue(TEXT) === 'Half a sent' && await A.getAttribute(row(note.id), 'aria-current') === 'true');
    await A.click(row(second)); await until(() => asked(A));
    check('another note, with unsaved text: it asks, and names it', await asked(A) && (await A.textContent('#omp-shell-ask-text')).includes('Note: Tools') && await heading(A) === 'Note: Watering rota');
    await A.click('.omp-shell-ask-stay'); check('Stay: the text is there', !!(await until(async () => !(await asked(A)))).after && await A.inputValue(TEXT) === 'Half a sent');
    await A.click(row(second)); await A.click('.omp-shell-ask-save');
    check('Save: stored, then the other note opens', !!(await until(async () => (await notes(pid))[0].text === 'Half a sent' && await heading(A) === 'Note: Tools')).after && await A.inputValue(TEXT) === 'Two spades');
    await A.fill(TEXT, 'Not kept'); await A.click(ADD); await A.click('.omp-shell-ask-discard'); await wait(300);
    check('Discard, for a new note: nothing saved, an empty form', await heading(A) === 'New: Note' && await A.inputValue(TEXT) === '' && (await notes(pid))[1].text === 'Two spades');
    await A.fill(TITLE, 'Seeds'); await A.click(row(note.id)); await until(() => asked(A)); await A.click('.omp-shell-ask-save');
    check('Save, from a new note: created, then the other opens', !!(await until(async () => (await notes(pid)).some(n => n.title === 'Seeds') && await heading(A) === 'Note: Watering rota')).after);
    await close(A, B);
  };

  const conflict = async () => {
    const { A, B, nameB, pid } = await pair('co'); const id = await add(A, pid, 'Watering', 'Every evening');
    await A.waitForSelector(row(id)); await B.waitForSelector(row(id)); await Promise.all([openNote(A, id), openNote(B, id)]);
    await B.focus(TEXT); await until(async () => (await T.markerOn(A, 'text')).outlined);
    check('"B is editing this now" on the text, not on the title', (await T.markerOn(A, 'text')).labels.includes(nameB + ' is editing this now') && !(await T.markerOn(A, 'title')).outlined);
    await A.fill(TEXT, 'A is typing'); await B.fill(TEXT, 'B saved first'); await B.click(SAVE);
    await A.waitForSelector('.omp-form-use-theirs', { timeout: 5000 }).catch(() => {});
    check('B saves while A types: A\'s text stays, B\'s is shown with a choice', await A.inputValue(TEXT) === 'A is typing' && await A.textContent('.omp-form-theirs') === 'B saved first');
    await A.click('.omp-form-keep-mine');
    // Both save at the same moment (A's connection is off when B saves)
    const clash = async (from, theirs, mine) => {
      await A.evaluate(() => Meteor.disconnect()); await call(B, 'updateItem', pid, 'notes', id, { text: { from, to: theirs } });
      await A.fill(TEXT, mine); await A.click(SAVE); await A.evaluate(() => Meteor.reconnect()); await A.waitForSelector('.omp-form-save-mine', { timeout: 8000 }).catch(() => {});
    };
    await clash('B saved first', 'B again', 'A at last');
    check('a conflict: both texts and who saved; nothing of A stored', (await A.textContent('.omp-form-notice .alert')).includes(nameB) && await A.textContent('.omp-form-theirs') === 'B again' && await A.textContent('.omp-form-mine') === 'A at last' && (await notes(pid))[0].text === 'B again');
    await A.click('.omp-form-save-mine'); check('"Save mine instead" stores A\'s', !!(await until(async () => (await notes(pid))[0].text === 'A at last')).after);
    await clash('A at last', 'B once more', 'A once more'); await A.click('.omp-form-take-theirs'); await wait(300);
    check('"Take theirs" puts B\'s in the form', await A.inputValue(TEXT) === 'B once more' && (await notes(pid))[0].text === 'B once more');
    await close(A, B);
  };

  const deleting = async () => {
    const { A, B, pid } = await pair('de'); const [one, two, three] = [await add(A, pid, 'One', '1'), await add(A, pid, 'Two', '2'), await add(A, pid, 'Three', '3')];
    await A.waitForSelector(row(three)); await B.waitForSelector(row(three));
    const alert = p => p.textContent('.omp-form-deleted').catch(() => null);
    // One's own
    await openNote(A, one); await A.click('.omp-shell-delete'); await A.waitForSelector('.omp-shell-confirm.show'); await wait(400); await shot(A, '1440-confirm');
    check('Delete asks in a modal, which names the note', (await A.textContent('#omp-shell-confirm-title')) === 'Note: One' && (await notes(pid)).length === 3);
    await A.click('.omp-shell-confirm .btn-secondary'); await A.waitForSelector('.omp-shell-confirm', { state: 'detached' });
    check('Cancel: the note and its form are still there', (await notes(pid)).length === 3 && await heading(A) === 'Note: One');
    await A.click('.omp-shell-delete'); await A.waitForSelector('.omp-shell-confirm.show'); await wait(400);
    await A.evaluate(() => { window.sawAlert = false; new MutationObserver(() => { if (document.querySelector('.omp-form-deleted')) window.sawAlert = true; }).observe(document.body, { childList: true, subtree: true }); });
    await A.click('.omp-shell-confirm-delete');
    check('deleted: gone for B too, the form closed', !!(await until(async () => JSON.stringify(await listed(B)) === '["Two","Three"]' && !(await T.isOpen(A)))).after);
    check('A is not told that someone else deleted it', !(await A.evaluate(() => window.sawAlert)));
    // By B, while A edits it
    await openNote(A, two); await A.fill(TEXT, 'A long thought of A'); await B.click(row(two)); await B.click('.omp-shell-delete'); await B.waitForSelector('.omp-shell-confirm.show'); await wait(400); await B.click('.omp-shell-confirm-delete');
    await A.waitForSelector('.omp-form-deleted', { timeout: 5000 }).catch(() => {}); await wait(300); await shot(A, '1440-deleted');
    check('B deletes the note A is editing: A is told, and the text is still there', /Someone else deleted this/.test(await alert(A)) && await A.inputValue(TEXT) === 'A long thought of A' && await A.isEnabled(TEXT), await alert(A));
    await A.click(row(three)); await until(() => asked(A)); check('selecting another note still asks', await asked(A)); await A.click('.omp-shell-ask-stay'); await wait(200);
    check('the button says "Save as new"', (await A.textContent(SAVE)).trim() === 'Save as new'); await A.click(SAVE);
    check('"Save as new": a new note with A\'s title and text; the deleted one stays deleted', !!(await until(async () => { const n = await notes(pid); return n.some(x => x.id !== two && x.title === 'Two' && x.text === 'A long thought of A') && !n.some(x => x.id === two) && !(await T.isOpen(A)); })).after);
    // Deleted at the moment A saves it
    await openNote(A, three); await A.fill(TEXT, 'Saved too late'); await A.evaluate(() => Meteor.disconnect()); await call(B, 'removeItem', pid, 'notes', three);
    await A.click(SAVE); await A.evaluate(() => Meteor.reconnect()); await A.waitForSelector('.omp-shell-save-new', { timeout: 8000 }).catch(() => {});
    check('B deletes it just before A saves: A is told, the text is still there', /Someone else/.test(await alert(A)) && await A.inputValue(TEXT) === 'Saved too late' && !(await notes(pid)).some(n => n.id === three));
    await A.click('.omp-shell-cancel'); await A.click('.omp-shell-ask-discard'); check('Cancel, then Discard, closes the form', !!(await until(async () => !(await T.isOpen(A)))).after);
    await close(A, B);
  };

  const chat = async () => {
    const { A, B, nameB, pid } = await pair('ch'); const id = await add(A, pid, 'Watering', 'Every evening'); await A.waitForSelector(row(id)); await openNote(A, id);
    const say = text => call(B, 'SimpleChat.newMessage', text, pid + '-' + id, nameB, null, nameB);
    await say('Mornings are better'); check('a message about the note: the dot is on', !!(await until(() => A.$(CHAT + ' .omp-shell-dot'))).after);
    await A.click('.omp-shell-form .omp-discuss-button'); await wait(500);
    check('the form\'s discuss button opens the note\'s own chat', await A.textContent('.omp-chat-panel .omp-chat-dock-title') === 'Note: Watering' && !!(await until(async () => (await A.textContent('.omp-chat-panel')).includes('Mornings are better'))).after);
    const d = (await until(() => db.collection('discussions').findOne({ projectId: pid, attachedTo: id }))).v;
    check('in the Discussions it has the note\'s title', d && d.attachedToDescription === 'Watering' && d.icon === 'fa fa-sticky-note', d && d.attachedToDescription);
    await A.click('[data-panel-tab=details]'); await A.click('.omp-shell-delete'); await A.waitForSelector('.omp-shell-confirm.show'); await wait(300);
    check('while Delete asks, the chat stays the note\'s', await A.textContent('.omp-chat-modal .omp-chat-dock-title') === 'Note: Watering'); await A.click('.omp-shell-confirm .btn-secondary');
    await close(A, B);
  };

  const brandAndSetting = async () => {
    const { A, B, pid } = await pair('se'); const admin = await T.login(b, T.adminUser);
    const source = fs.readFileSync(path.join(T.productDir, 'brand.js'), 'utf8');
    const brand = k => (source.match(new RegExp('\\n\\s*' + k + ":\\s*'([^']*)'")) || [])[1] || '';
    check('brand: the page title ends with the mark and the title', await A.title() === 'Notes · Community garden · ' + brand('mark') + brand('title'), await A.title());
    check('brand: the logo is the product\'s, from its public/', await A.$eval('img[src="/product/logo-small.svg"]', e => e.naturalWidth > 0).catch(() => false));
    check('the views; the notes\' tooltip is translated', JSON.stringify(await A.$$eval('.omp-shell-views a', e => e.map(x => x.getAttribute('data-view')))) === '["view-overview","view-notes","view-discussions","view-jsoncode","view-versions"]' && await A.getAttribute('[data-view=view-notes]', 'title') === 'The notes of this project');
    const settings = (p, hint) => p.evaluate(h => Meteor.callAsync('updateSettings', { tplNotesHint: h }).then(() => 'ok', e => e.error), hint), hint = 'Write down decisions ' + Date.now();
    const shown = p => p.textContent('.tpl-notes-hint', { timeout: 200 }).catch(() => null);
    check('the setting: the owner can\'t change it, the admin can', await settings(A, 'x') === 'not-authorized' && await settings(admin, hint) === 'ok');
    check('it shows above the notes, to everyone', !!(await until(async () => await shown(B) === hint)).after);
    await settings(admin, ' '); check('empty: the field and the hint go', !!(await until(async () => await shown(B) === null)).after && !('tplNotesHint' in await db.collection('settings').findOne()));
    check('the owner deletes the project: its notes and versions go', await A.evaluate(id => Meteor.callAsync('deleteProject', id).then(() => true, () => false), pid) && !(await db.collection('projects').findOne({ _id: pid })) && !(await versions(pid)).length);
    await close(A, B, admin);
  };

  const width = async (w, height, phone) => {
    const { A, B, pid } = await T.pair(b, 'nw' + w, pageErrors); let p = A;
    const ids = []; for (const [title, text] of [['Watering rota', 'Anna on Monday and Thursday, Ben on Tuesday.\nIn August everybody waters every evening.'], ['Tools to buy', 'Two spades, a hose of 20 m, gloves in three sizes.'], ['Open day', 'Saturday 12 June, from 10 to 16.']]) ids.push(await add(A, pid, title, text));
    if (phone) {
      const token = await A.evaluate(() => localStorage.getItem('Meteor.loginToken')); await close(A);
      p = await (await b.newContext({ viewport: { width: w, height }, isMobile: true, hasTouch: true })).newPage(); p.on('pageerror', e => pageErrors.push(String(e).slice(0, 200)));
      await p.goto(T.base + '/', T.DOM_READY); await T.loginWithToken(p, token); await T.openPage(p, pid);
    } else await p.setViewportSize({ width: w, height });
    await openNotes(p); await p.waitForSelector(row(ids[2])); await wait(300); await shot(p, w + '-list');
    check(w + ': the list, no sideways scroll', (await listed(p)).length === 3 && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await openNote(p, ids[0]); await p.fill(TEXT, 'Anna on Monday and Thursday, Ben on Wednesday.'); await wait(300); await shot(p, w + '-edit');
    const seen = await p.$$eval('.omp-shell-form button, .omp-shell-form input, .omp-shell-form textarea', e => e.map(x => x.getBoundingClientRect()).every(r => r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight));
    check(w + ': the note\'s form, its buttons included, is on the screen', seen);
    await p.evaluate(() => Meteor.disconnect()); await call(B, 'updateItem', pid, 'notes', ids[0], { text: { from: 'Anna on Monday and Thursday, Ben on Tuesday.\nIn August everybody waters every evening.', to: 'Anna on Monday, Ben on Friday.' } });
    await p.click(SAVE); await p.evaluate(() => Meteor.reconnect()); await p.waitForSelector('.omp-form-save-mine', { timeout: 8000 }).catch(() => {}); await p.$eval('.omp-form-save-mine', e => e.scrollIntoView({ block: 'nearest' })).catch(() => {}); await wait(400); await shot(p, w + '-conflict');
    check(w + ': a conflict, with the choice', await p.isVisible('.omp-form-save-mine')); await p.click('.omp-form-save-mine');
    check(w + ': "Save mine instead" stores it', !!(await until(async () => (await notes(pid))[0].text === 'Anna on Monday and Thursday, Ben on Wednesday.')).after);
    // Stored, but the page may not know yet: Cancel would ask
    await until(async () => !(await p.$('.omp-shell-unsaved')));
    await p.click('.omp-shell-cancel'); await wait(300); if (w < 1280) check(w + ': Cancel closes the panel too', !(await p.isVisible('#omp-shell-panel')));
    await close(p, B);
  };

  await Promise.all([rules(), createAndEdit(), conflict(), deleting(), chat(), brandAndSetting(), width(1440, 900, false), width(1024, 768, false), width(390, 844, true)]);
  check('no page errors', !pageErrors.length, pageErrors.slice(0, 5));
  await client.close(); await b.close(); process.exit(end(process.argv[2]));
})().catch(e => { console.error(e); console.log('ERROR'); process.exit(1); });
