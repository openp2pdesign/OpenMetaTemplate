// UI SPIKE ONLY (branch ui-spike-daisyui). Compares two `spike_daisyui.js snapshot` folders: the computed styles
// of every element of each page (by its path), and, with the platform's pixel-diff.js, the screenshots.
//   tests/run spike_compare.js <before dir> <after dir> [<noise dir>]
// <noise dir>: a second snapshot taken without any change after <before dir>: its differences with <before dir> are
// run-to-run noise (animations, the chat dock) and are listed apart.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const [before, after, noise] = process.argv.slice(2);
if (!before || !after) { console.error('usage: spike_compare.js <before dir> <after dir> [<noise dir>]'); process.exit(2); }
// Element paths without random ids (Bootstrap's tooltips: #tooltip75126)
const load = d => Object.fromEntries(Object.entries(JSON.parse(fs.readFileSync(path.join(d, 'styles.json'), 'utf8')))
  .map(([page, els]) => [page, Object.fromEntries(Object.entries(els).map(([k, v]) => [k.replace(/#tooltip\d+/g, '#tooltip*'), v]))]));
const A = load(before), B = load(after), N = noise ? load(noise) : null;
const diffs = (X, Y, page) => {
  const out = [];
  for (const k of Object.keys(X[page] || {})) {
    if (!(Y[page] || {})[k]) { out.push({ el: k, prop: '(element missing)', from: '', to: '' }); continue; }
    for (const p of Object.keys(X[page][k])) if (X[page][k][p] !== Y[page][k][p]) out.push({ el: k, prop: p, from: X[page][k][p], to: Y[page][k][p] });
  }
  for (const k of Object.keys(Y[page] || {})) if (!(X[page] || {})[k]) out.push({ el: k, prop: '(element added)', from: '', to: '' });
  return out;
};
const report = {};
for (const page of Object.keys(A)) {
  const d = diffs(A, B, page);
  const n = N ? new Set(diffs(A, N, page).map(x => x.el + ' ' + x.prop)) : new Set();
  const real = d.filter(x => !n.has(x.el + ' ' + x.prop));
  const byProp = {};
  for (const x of real) (byProp[x.prop] ||= []).push(x);
  report[page] = { elements: Object.keys(A[page]).length, differences: real.length, noise: d.length - real.length, byProp: Object.fromEntries(Object.entries(byProp).map(([p, xs]) => [p, { count: xs.length, examples: xs.slice(0, 4).map(x => `${x.el.split('>').slice(-3).join('>')}: ${x.from} -> ${x.to}`) }])) };
  console.log(`${page.padEnd(14)} ${String(report[page].elements).padStart(4)} elements, ${real.length} computed-style differences${N ? ` (+${d.length - real.length} also in the noise run)` : ''}`);
  for (const [p, v] of Object.entries(report[page].byProp).sort((a, b) => b[1].count - a[1].count).slice(0, 8)) console.log(`    ${p} x${v.count}: ${v.examples.slice(0, 2).join(' | ')}`);
}
fs.writeFileSync(path.join(after, 'compare.json'), JSON.stringify(report, null, 1));
// Pixels: the platform's pixel-diff.js (tests/run puts tests/ on NODE_PATH; it is next to tests/run)
const run = path.join(process.env.NODE_PATH.split(':').pop(), 'run');
console.log('pixels:');
console.log(execFileSync(run, ['pixel-diff.js', before, after, path.join(after, 'diff')], { encoding: 'utf8' }).trim().split('\n').map(l => '    ' + l).join('\n'));
if (noise) console.log('pixels, noise run:\n' + execFileSync(run, ['pixel-diff.js', before, noise, path.join(noise, 'diff')], { encoding: 'utf8' }).trim().split('\n').map(l => '    ' + l).join('\n'));
