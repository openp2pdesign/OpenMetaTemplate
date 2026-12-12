// UI SPIKE ONLY (branch ui-spike-alt), step 8: what Bootstrap 6 (alpha) changes for the classes and JS behaviours counted
// by bootstrap-inventory.mjs. Every class used is looked up in v6's compiled CSS (present or gone); each is then put in
// one category from the official migration guide (site/src/content/docs/guides/migration.mdx at tag v6.0.0-alpha.2).
// Bootstrap 6 is installed only in a scratch folder, never as a dependency of this repo.
//   node ui/spike/bs6/bs6-impact.mjs <bootstrap-inventory.json> <v6 bootstrap.css> <out.json>
import fs from 'node:fs';

const [invFile, v6File, outFile] = process.argv.slice(2);
if (!invFile || !v6File || !outFile) { console.error('usage: bs6-impact.mjs <inventory.json> <v6 bootstrap.css> <out.json>'); process.exit(2); }
const css = fs.readFileSync(v6File, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const v6 = new Set();
for (const m of css.matchAll(/([^{}]+)\{/g)) {
    if (m[1].trim().startsWith('@')) continue;
    for (const c of m[1].matchAll(/\.(-?[a-zA-Z_0-9][\w-]*(?:\\:[\w-]+)?)/g)) v6.add(c[1].replace(/\\/g, ''));
}
const THEME = '(primary|secondary|success|danger|warning|info|light|dark)';
// [category, test, what changes (from the migration guide)]; the first match wins. "gone" rules apply to classes
// absent from v6's CSS, "kept" rules to classes still there.
const GONE = [
    ['responsive infix -> prefix', c => /-(sm|md|lg|xl|xxl)(-|$)/.test(c), 'col-lg-12 -> lg:col-12, text-md-end -> md:text-end, d-lg-none -> lg:d-none, navbar-expand-md -> md:navbar-expand'],
    ['modal -> dialog', c => /^modal/.test(c), '<dialog class="dialog">, .modal-dialog/.modal-content removed, .modal-* -> .dialog-*'],
    ['button variants -> theme', c => new RegExp(`^btn-(outline-)?${THEME}$`).test(c), '.btn-primary -> .btn-solid.theme-primary, .btn-outline-x -> .btn-outline.theme-x'],
    ['alert variants -> theme', c => new RegExp(`^alert-${THEME}$`).test(c), '.alert-info -> .alert.theme-info'],
    ['colour utilities -> fg-*/theme', c => /^text-/.test(c), '.text-danger -> .fg-danger, .text-body-secondary -> .fg-2, .text-bg-x -> .bg-x.fg-contrast-x'],
    ['dropdown -> menu', c => /^drop(down|up|start|end)/.test(c), '.dropdown-menu -> .menu, .dropdown-item -> .menu-item, data-bs-toggle="menu"'],
    ['navbar collapse -> drawer', c => c === 'navbar-collapse', 'the collapsible region becomes <dialog class="drawer">'],
    ['helper removed', c => c === 'clearfix', '.clearfix -> .d-flow-root'],
];
const KEPT = [
    ['grid: gap instead of gutters', c => c === 'row' || /^col(-\d+)?$/.test(c) || c === 'container', 'rows use CSS gap, no negative margins or column padding; lg/xl/2xl breakpoints move (992->1024, 1200->1280px)'],
    ['spacing scale remapped', c => /^(m|p)[tbsexy]?-[2-5]$|^gap-[2-5]$/.test(c), 'same name, new value: 2 = .375rem (was .5), 3 = .5rem (was 1), 4 = .75rem (was 1.5), 5 = 1rem (was 3)'],
    ['badge: theme instead of bg-*', c => c === 'badge' || new RegExp(`^bg-${THEME}$`).test(c), 'badge default is grey with inherited text; .badge.bg-x -> .badge.theme-x'],
    ['radius scale remapped', c => c === 'rounded', '.rounded .375rem -> .5rem'],
    ['form label weight', c => c === 'col-form-label', 'font-weight 500 by default (was inherit)'],
    ['no longer needed', c => c === 'fade', 'tab panes, alerts, tooltips animate without .fade (harmless)'],
    ['navbar collapse -> drawer', c => c === 'collapse' || /^navbar-toggler/.test(c), 'the toggler targets a drawer (data-bs-toggle="drawer")'],
];
const inv = JSON.parse(fs.readFileSync(invFile, 'utf8'));
const out = { v6Classes: v6.size, byCategory: {}, byTree: {}, classes: {} };
let total = 0;
for (const [tree, t] of Object.entries(inv.trees)) {
    for (const [c, x] of Object.entries(t.classes)) {
        const present = v6.has(c);
        const rule = (present ? KEPT : GONE).find(([, test]) => test(c));
        const cat = rule ? (present ? 'kept, changed: ' : 'gone: ') + rule[0] : present ? 'kept, unchanged' : 'gone: other';
        out.classes[c] ||= { category: cat, present, uses: 0, change: rule ? rule[2] : '' };
        out.classes[c].uses += x.uses;
        const b = out.byCategory[cat] ||= { uses: 0, classes: new Set(), change: rule ? rule[2] : '' };
        b.uses += x.uses; b.classes.add(c);
        const tr = out.byTree[tree] ||= { uses: 0, gone: 0, keptChanged: 0, unchanged: 0 };
        tr.uses += x.uses; total += x.uses;
        if (!present) tr.gone += x.uses; else if (rule) tr.keptChanged += x.uses; else tr.unchanged += x.uses;
    }
}
for (const b of Object.values(out.byCategory)) b.classes = [...b.classes];
out.total = total;
// JS behaviours (from the inventory) and what v6 does to each (migration guide, JavaScript and Components sections)
const JS = {
    'Modal.show': 'the platform\'s wrapper (client/lib/modal.js) calls $.fn.modal: rewrite it on Dialog (showModal); callers can stay if the API is kept, but each modal template\'s markup changes',
    'Modal.hide': 'as Modal.show',
    'data-bs-dismiss=modal': 'attribute value -> "dialog"',
    'data-bs-toggle=tab': 'unchanged; Tab now throws without a .nav / [role=tablist] ancestor; panes fade without .fade',
    '$.fn.tooltip': 'jQuery interface removed: Tooltip.getOrCreateInstance(el)',
    '$.fn.modal': 'jQuery interface removed: Dialog API',
    '$.fn.tab': 'jQuery interface removed: Tab.getOrCreateInstance(el)',
    'data-bs-target': 'unchanged',
    'shown.bs.offcanvas': 'offcanvas -> drawer: shown.bs.drawer',
    'hidden.bs.offcanvas': 'offcanvas -> drawer: hidden.bs.drawer',
    'shown.bs.modal': 'shown.bs.dialog',
    'hidden.bs.modal': 'hidden.bs.dialog',
    'data-bs-toggle=offcanvas': '-> "drawer", element becomes <dialog class="drawer">',
    'data-bs-dismiss=offcanvas': '-> "drawer"',
    'data-bs-toggle=dropdown': '-> "menu"',
    'data-bs-toggle=collapse': 'navbar: -> drawer',
    'data-bs-toggle=tooltip': 'unchanged',
    'shown.bs.tab': 'fires after the incoming pane finishes its transition',
};
out.js = {};
for (const t of Object.values(inv.trees)) for (const [k, n] of Object.entries(t.behaviours || {})) (out.js[k] ||= { count: 0, change: JS[k] || '?' }).count += n;
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
console.log(`classes: ${Object.keys(out.classes).length} distinct, ${total} uses; v6 CSS has ${v6.size} classes`);
for (const [k, b] of Object.entries(out.byCategory).sort((a, b) => b[1].uses - a[1].uses)) console.log(`${String(b.uses).padStart(5)}  ${k} (${b.classes.length} classes)`);
console.log('per tree (uses: gone / kept but changed / unchanged):');
for (const [k, t] of Object.entries(out.byTree)) console.log(`  ${k}: ${t.uses}: ${t.gone} / ${t.keptChanged} / ${t.unchanged}`);
console.log('JS:'); for (const [k, v] of Object.entries(out.js).sort((a, b) => b[1].count - a[1].count)) console.log(`${String(v.count).padStart(5)}  ${k}: ${v.change}`);
