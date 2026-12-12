// Re-render and redraw: where the pins go. Delete of another user's comment. Phone. Styling.
const L = require('./lib.js');
const { MongoClient } = L.helpers.mongodb();
(async () => {
  const db = (await MongoClient.connect(L.helpers.mongoUrl)).db();
  const b = await L.chromium.launch({ channel: 'chrome' });
  const A = await L.open(b, 'tester1'), B = await L.open(b, 'userb');
  const out = {};
  const docs = await db.collection('tplAnnotations').find().toArray();
  const byText = t => docs.find(d => d.text === t)._id;
  const toolsId = byText('Pin on the Tools node, by A'), cardCId = byText('Third pin by A'), cardAId = byText('B drafting a pin');
  // Where each open pin is, against the centre of what it was dropped on (pins are numbered by creation order)
  const where = async (label) => {
    await A.waitForTimeout(700);
    const pins = await A.evaluate(() => { const cs = window.tplAnnotateTrial.Annotate.comments(); return Array.from(document.querySelectorAll('#__an_pins .an-pin')).map(e => { const r = e.getBoundingClientRect(); return { n: e.textContent.trim(), x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }; }); });
    const t = { tools: await L.centre(A, '.tpl-at-node rect:not(:nth-child(99))'), };
    const centres = await A.evaluate(() => {
      const c = s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }; };
      const tools = Array.from(document.querySelectorAll('.tpl-at-node')).find(g => g.textContent === 'Tools');
      const tr = tools.querySelector('rect').getBoundingClientRect();
      return { cardA: c('#tpl-at-card-a'), cardC: c('#tpl-at-card-c'), toolsNode: { x: Math.round(tr.x + tr.width / 2), y: Math.round(tr.y + tr.height / 2) } };
    });
    out[label] = { pins, centres };
  };
  await where('0 before');
  await A.click('.tpl-at-update'); await where('1 Blaze update in place');
  await A.click('.tpl-at-replace'); await where('2 Blaze replace nodes');
  await A.click('.tpl-at-reorder'); await where('3 Blaze reverse cards');
  await A.screenshot({ path: L.SHOTS + '/08-after-blaze-reverse.png' });
  await A.click('.tpl-at-redraw'); await where('4 SVG redraw');
  await A.click('.tpl-at-move'); await where('5 SVG nodes moved');
  await A.screenshot({ path: L.SHOTS + '/09-after-svg-move.png' });
  await A.click('.tpl-at-ids'); await where('6 SVG ids off');
  // A pin dropped on an SVG node while the node ids are off, then the nodes redrawn in another order
  await L.pin(A, '.tpl-at-node:nth-child(1) rect', 'Pin on the first SVG node, ids off'); await A.click('#__an_compose .an-primary'); await A.waitForTimeout(1500);
  out.idsOffPinSelector = (await db.collection('tplAnnotations').findOne({ text: 'Pin on the first SVG node, ids off' })).geom.selector;
  await A.click('.tpl-at-shuffle'); await where('7 SVG reverse order (ids off)');
  // An element that goes away: hide card C (as when an item is deleted)
  await A.evaluate(() => document.getElementById('tpl-at-card-c').remove()); await where('8 card C removed');
  await A.screenshot({ path: L.SHOTS + '/10-anchor-missing.png' });
  out.missingMarkers = await A.evaluate(() => Array.from(document.querySelectorAll('[class*="missing"], .an-unanchored')).map(e => e.className + ' ' + e.textContent.trim().slice(0, 60)));
  // B deletes A's comment through annotate's own trash button (local mode offers it on every comment)
  await B.evaluate(id => window.tplAnnotateTrial.Annotate.focus(id), toolsId); await B.waitForTimeout(600);
  await B.click('#__an_list .an-card.an-active [title^="Delete"] >> visible=true').catch(e => out.deleteClickError = e.message.split('\n')[0]);
  await B.waitForTimeout(800); await B.screenshot({ path: L.SHOTS + '/11-delete-other-B.png' });
  await B.waitForTimeout(7000);  // annotate holds the delete for its undo window
  out.deleteOther = { inDb: !!(await db.collection('tplAnnotations').findOne({ _id: toolsId })), inB: (await L.comments(B)).some(c => c.id === toolsId), Blog: (await B.evaluate(() => window.tplAnnotateTrial.tpl.log.get())).filter(l => !/skipped/.test(l)).slice(-6), skippedRetries: (await B.evaluate(() => window.tplAnnotateTrial.tpl.log.get())).filter(l => /skipped/.test(l)).length };
  // Styling: the CSS variables on #__an_host (the platform's font, no orange cue)
  await A.evaluate(() => { const h = document.getElementById('__an_host'); h.style.setProperty('--an-font', getComputedStyle(document.body).fontFamily); });
  await A.evaluate(() => window.tplAnnotateTrial.Annotate.open()); await A.waitForTimeout(800);
  out.style = await A.evaluate(() => ({ panelFont: getComputedStyle(document.getElementById('__an_panel')).fontFamily, bodyFont: getComputedStyle(document.body).fontFamily,
    zIndexBar: getComputedStyle(document.getElementById('__an_root')).zIndex, pulse: document.querySelectorAll('.an-pulse').length }));
  await A.screenshot({ path: L.SHOTS + '/12-panel-platform-font-A.png' });
  out.errors = { A: A.errors, B: B.errors };
  // Phone
  const P = await L.open(b, 'userb', { width: 390, height: 844 });
  await P.screenshot({ path: L.SHOTS + '/13-phone.png' });
  await P.evaluate(() => window.tplAnnotateTrial.Annotate.open()); await P.waitForTimeout(800);
  await P.screenshot({ path: L.SHOTS + '/14-phone-panel.png' });
  await P.evaluate(() => window.tplAnnotateTrial.Annotate.close()); await P.waitForTimeout(500);
  await P.evaluate(() => window.tplAnnotateTrial.Annotate.setTool('pin'));
  const box = await (await P.$('#tpl-at-card-a')).boundingBox();
  await P.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.5); await P.waitForTimeout(800);
  await P.screenshot({ path: L.SHOTS + '/15-phone-composer.png' });
  out.phone = await P.evaluate(() => ({ bar: (r => [r.x, r.y, r.width, r.height].map(Math.round))(document.getElementById('__an_bar').getBoundingClientRect()), composer: (r => [r.x, r.y, r.width, r.height].map(Math.round))(document.getElementById('__an_compose').getBoundingClientRect()), scrollW: document.documentElement.scrollWidth }));
  out.phoneErrors = P.errors;
  console.log(JSON.stringify(out, null, 1));
  await b.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
