const L = require('./lib.js');
(async () => {
  const b = await L.chromium.launch({ channel: 'chrome' });
  const A = await L.open(b, 'tester1');
  await L.pin(A, '#tpl-at-card-b', 'Pin on card B');
  await L.shot(A, '02-composer');
  console.log(await A.evaluate(() => document.getElementById('__an_compose').outerHTML.slice(0, 3000)));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
