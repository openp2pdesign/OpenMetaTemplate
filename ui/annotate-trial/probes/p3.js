// Realtime: A pins, B sees; B replies, A sees; A resolves, B sees; drafts and open threads
const L = require('./lib.js');
const { MongoClient } = L.helpers.mongodb();
(async () => {
  const db = (await MongoClient.connect(L.helpers.mongoUrl)).db();
  await db.collection('tplAnnotations').deleteMany({});
  const b = await L.chromium.launch({ channel: 'chrome' });
  const A = await L.open(b, 'tester1'), B = await L.open(b, 'userb');
  const out = {};
  // 1. A: pin on card B, then pin on the SVG node "Tools"
  await L.pin(A, '#tpl-at-card-b', 'Pin on card B, by A');
  await A.click('#__an_compose .an-primary'); await A.waitForTimeout(1500);
  await L.pin(A, '#tpl-at-node-n3 rect', 'Pin on the Tools node, by A');
  await A.click('#__an_compose .an-primary'); await A.waitForTimeout(1500);
  out.dbAfterA = (await db.collection('tplAnnotations').find().toArray()).map(d => ({ id: d._id, author: d.author, sel: d.geom && d.geom.selector, x: +d.geom.x.toFixed(3), y: +d.geom.y.toFixed(3), color: d.color }));
  out.Bcomments = (await L.comments(B)).map(c => c.author + ': ' + c.text);
  out.Bpins = await L.pins(B);
  out.Apins = await L.pins(A);
  await L.shot(A, '03-two-pins-A'); await L.shot(B, '04-two-pins-B-no-reload');
  // 2. B opens the thread of pin 1 (click the pin) and replies
  const first = out.dbAfterA[0].id;
  await B.click('#__an_pins .an-pin >> nth=0'); await B.waitForTimeout(800);
  await L.shot(B, '05-thread-open-B');
  out.BpanelOpen = await B.evaluate(() => !!document.querySelector('#__an_panel.an-open, #__an_panel.an-show') || getComputedStyle(document.getElementById('__an_panel')).display);
  // A, meanwhile, opens the same thread and starts typing a reply (a draft)
  await A.click('#__an_pins .an-pin >> nth=0'); await A.waitForTimeout(800);
  await A.click('#__an_list .an-card.an-active button:has-text("Reply") >> visible=true'); await A.waitForTimeout(300);
  await A.fill('#__an_list .an-card.an-active .an-replybox textarea', 'A is typing a reply...');
  await B.click('#__an_list .an-card.an-active button:has-text("Reply") >> visible=true'); await B.waitForTimeout(300);
  await B.fill('#__an_list .an-card.an-active .an-replybox textarea', 'Reply by B');
  await B.click('#__an_list .an-card.an-active .an-replybox .an-primary'); await B.waitForTimeout(2000);
  out.dbReplies = (await db.collection('tplAnnotations').findOne({ _id: first })).replies.map(r => r.author + ': ' + r.text);
  out.Areplies = (await L.comments(A)).find(c => c.id === first).replies.map(r => r.author + ': ' + r.text);
  out.AdraftAfterRemoteReply = await A.evaluate(() => { return Array.from(document.querySelectorAll('#__an_list .an-replybox textarea')).map(t => ({ v: t.value, shown: t.offsetParent !== null })); });
  out.AactiveCardStill = await A.evaluate(() => !!document.querySelector('#__an_list .an-card.an-active'));
  await L.shot(A, '06-reply-arrives-A');
  // 3. A resolves the thread (public API, as the status menu does); B sees it
  await A.evaluate(id => window.tplAnnotateTrial.Annotate.setStatus(id, 'resolved'), first); await A.waitForTimeout(2000);
  out.dbStatus = (await db.collection('tplAnnotations').findOne({ _id: first })).status;
  out.Bstatus = (await L.comments(B)).find(c => c.id === first).status;
  out.BpinsAfterResolve = (await L.pins(B)).length;
  await L.shot(B, '07-resolved-B');
  // 4. B has the composer open (a new pin, not posted) when A adds a pin: does B get it?
  await L.pin(B, '#tpl-at-card-a', 'B drafting a pin');
  await L.pin(A, '#tpl-at-card-c', 'Third pin by A'); await A.click('#__an_compose .an-primary');
  await B.waitForTimeout(2000);
  out.BcountWhileComposing = (await L.comments(B)).length;
  out.BdraftStill = await B.evaluate(() => { const t = document.querySelector('#__an_compose textarea'); return t && t.value; });
  await B.click('#__an_compose .an-primary'); await B.waitForTimeout(2500);
  out.BcountAfterPosting = (await L.comments(B)).length;
  out.AcountAfter = (await L.comments(A)).length;
  out.Blog = await B.evaluate(() => window.tplAnnotateTrial.tpl.log.get());
  // 5. Delete: B tries to delete A's comment (annotate's local mode lets anyone)
  out.BcanSeeDelete = await B.evaluate(() => document.querySelectorAll('#__an_list [title*="Delete"]').length);
  out.errors = { A: A.errors, B: B.errors };
  console.log(JSON.stringify(out, null, 1));
  await b.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
