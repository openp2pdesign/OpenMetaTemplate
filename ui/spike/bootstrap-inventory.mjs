// UI SPIKE ONLY (branch ui-spike-daisyui). Read-only inventory of Bootstrap in source trees: its JavaScript
// behaviours (data-bs-* attributes, jQuery plugin calls, bootstrap.* calls, .bs. events, the platform's
// Modal.show/hide) counted per file; the modal templates and which hold forms; Bootstrap's CSS classes (the list is
// read from bootstrap.css itself) by use and by number of templates, grouped as component, grid, utility or state.
//
//   node ui/spike/bootstrap-inventory.mjs <bootstrap.css> <out.json> <label>=<dir> [<label>=<dir> ...]
//
// Scans .html and .js files (not node_modules, .git, .meteor, public, tests). Class names are found in class="..."
// attributes (templates, and HTML built in JS strings), in Blaze's compiled templates (class: "..."), and in
// addClass/removeClass/toggleClass/classList calls. Mustache tags are dropped but the text between them is kept
// ({{#if x}}active{{/if}} counts "active"); a class assembled from pieces (btn-{{type}}) is counted as dynamic.
import fs from 'node:fs';
import path from 'node:path';

const [cssFile, outFile, ...trees] = process.argv.slice(2);
if (!cssFile || !outFile || !trees.length) { console.error('usage: bootstrap-inventory.mjs <bootstrap.css> <out.json> <label>=<dir>...'); process.exit(2); }

// Bootstrap's classes, from its stylesheet
const css = fs.readFileSync(cssFile, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const bsClasses = new Set();
for (const m of css.matchAll(/([^{}]+)\{/g)) {
    if (m[1].trim().startsWith('@')) continue;
    for (const c of m[1].matchAll(/\.(-?[a-zA-Z_][\w-]*(?:\\:[\w-]+)?)/g)) bsClasses.add(c[1].replace(/\\/g, ''));
}

const STATE = new Set(['active', 'show', 'fade', 'disabled', 'collapsed', 'showing', 'hiding', 'collapsing', 'is-valid', 'is-invalid', 'was-validated']);
const UTILITY = /^(d|m[tbsexy]?|p[tbsexy]?|g[xy]?|text|bg|flex|justify-content|align-(items|self|content|baseline|top|middle|bottom|text-top|text-bottom)|w|h|mw|mh|vw|vh|min-vw|min-vh|border|rounded|shadow|position|top|bottom|start|end|translate-middle|float|fw|fs|fst|lh|gap|row-gap|column-gap|overflow|opacity|z|user-select|pe|link|icon-link|object-fit|order|focus-ring|font-monospace|lead|display|small|mark|visible|invisible|clearfix|visually-hidden|text-truncate|vstack|hstack|vr|ratio|sticky|fixed|h[1-6]|stretched-link|align)(-|$)/;
const GRID = /^(container|row|col(?!-form-label)|offset|row-cols|g|gx|gy)(-|$)/;
const category = c => STATE.has(c) ? 'state' : GRID.test(c) ? 'grid' : UTILITY.test(c) ? 'utility' : 'component';
// The component a class belongs to (btn-primary -> btn, form-control -> form, nav-link -> nav, navbar-brand -> navbar)
const component = c => {
    const known = ['navbar', 'nav', 'btn-group', 'btn-toolbar', 'btn-close', 'btn', 'card', 'modal', 'dropdown', 'form', 'input-group', 'table', 'alert', 'badge', 'list-group', 'pagination', 'page', 'tooltip', 'popover', 'toast', 'offcanvas', 'accordion', 'breadcrumb', 'progress', 'spinner', 'collapse', 'tab', 'img', 'figure', 'placeholder', 'carousel', 'valid', 'invalid', 'blockquote', 'list', 'col-form-label', 'caption', 'initialism', 'dropup', 'dropend', 'dropstart', 'checkbox', 'radio'];
    return known.find(k => c === k || c.startsWith(k + '-')) || c;
};

// JavaScript behaviours: [kind, regexp]
const BEHAVIOURS = [
    ['data-bs-toggle', /data-bs-toggle\s*=\s*["']?([a-z]+)/g],
    ['data-bs-dismiss', /data-bs-dismiss\s*=\s*["']?([a-z]+)/g],
    ['data-bs-target', /data-bs-target\b/g],
    ['data-bs-other', /data-bs-(?!toggle|dismiss|target)([a-z-]+)/g],
    ['jquery-plugin', /\.(modal|tooltip|popover|dropdown|collapse|tab|toast|offcanvas|carousel|scrollspy)\(\s*(?:['"]([a-zA-Z]+)['"]|(\{)|(\)))?/g],
    ['bootstrap-api', /\bbootstrap\.([A-Z][a-zA-Z]*)/g],
    ['bs-event', /\b([a-z]+)\.bs\.([a-z]+)/g],
    ['Modal.show', /\bModal\.show\(\s*['"]([A-Za-z0-9_]+)['"]/g],
    ['Modal.hide', /\bModal\.hide\(/g]
];

const walk = (dir, out = []) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        if (['node_modules', '.git', '.meteor', 'public', 'tests', '.npm'].includes(e.name)) continue;
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p, out); else if (/\.(html|js)$/.test(e.name)) out.push(p);
    }
    return out;
};

const result = { bootstrapClassesInCss: bsClasses.size, trees: {} };
for (const spec of trees) {
    const [label, dir] = spec.split('=');
    const files = walk(dir);
    const t = { dir, files: files.length, templates: 0, behaviours: {}, behaviourFiles: {}, modalShowTargets: {}, modalTemplates: [], classes: {}, dynamicClassFragments: {}, filesWithBootstrapClasses: 0 };
    const unitsWithClasses = new Set();
    for (const f of files) {
        const rel = path.relative(dir, f);
        const src = fs.readFileSync(f, 'utf8');
        // Templates in this file (a compiled Atmosphere template: Template.__checkName("..."))
        const names = [...src.matchAll(/<template\s+name=["']([^"']+)["']/g), ...src.matchAll(/Template\.__checkName\(["']([^"']+)["']\)/g)].map(m => m[1]);
        t.templates += names.length;
        // Behaviours
        for (const [kind, re] of BEHAVIOURS) {
            for (const m of src.matchAll(re)) {
                let key = kind;
                if (kind === 'data-bs-toggle' || kind === 'data-bs-dismiss') key += '=' + m[1];
                if (kind === 'data-bs-other') key += ':' + m[1];
                if (kind === 'jquery-plugin') key = '$.fn.' + m[1];
                if (kind === 'bootstrap-api') key = 'bootstrap.' + m[1];
                if (kind === 'bs-event') key = m[1] + '.bs.' + m[2];
                if (kind === 'Modal.show') t.modalShowTargets[m[1]] = (t.modalShowTargets[m[1]] || 0) + 1;
                t.behaviours[key] = (t.behaviours[key] || 0) + 1;
                (t.behaviourFiles[rel] ||= {})[key] = (t.behaviourFiles[rel][key] || 0) + 1;
            }
        }
        // Modal templates: a template whose markup has class "modal"; does it hold a form?
        for (const m of src.matchAll(/<template\s+name=["']([^"']+)["']>([\s\S]*?)<\/template>/g)) {
            if (/class=["'][^"']*\bmodal\b/.test(m[2])) {
                t.modalTemplates.push({ name: m[1], file: rel, form: /<form\b|<input\b|<textarea\b|<select\b/.test(m[2]) });
            }
        }
        // Classes, per unit: each <template> block of an .html file, or the whole file (JS, compiled templates)
        const units = [];
        if (f.endsWith('.html') && names.length) {
            for (const m of src.matchAll(/<template\s+name=["']([^"']+)["']>([\s\S]*?)<\/template>/g)) units.push([rel + '#' + m[1], m[2]]);
        } else units.push([rel, src]);
        let any = false;
        for (const [unit, text] of units) {
            const lists = [];
            for (const m of text.matchAll(/class\s*=\s*"([^"]*)"/g)) lists.push(m[1]);
            for (const m of text.matchAll(/class\s*=\s*'([^']*)'/g)) lists.push(m[1]);
            for (const m of text.matchAll(/\bclass:\s*"([^"]*)"/g)) lists.push(m[1]);
            for (const m of text.matchAll(/(?:addClass|removeClass|toggleClass|classList\.(?:add|remove|toggle))\(\s*['"]([^'"]+)['"]/g)) lists.push(m[1]);
            for (const list of lists) {
                for (const d of [...list.matchAll(/([a-z][\w-]*-)\{\{/g)].map(m => m[1])) t.dynamicClassFragments[d] = (t.dynamicClassFragments[d] || 0) + 1;
                for (const c of list.replace(/\{\{[^}]*\}\}/g, ' ').split(/\s+/)) {
                    if (!c || !bsClasses.has(c)) continue;
                    any = true;
                    const e = (t.classes[c] ||= { uses: 0, files: new Set(), units: new Set(), category: category(c), component: component(c) });
                    e.uses++; e.files.add(rel); e.units.add(unit); unitsWithClasses.add(unit);
                }
            }
        }
        if (any) t.filesWithBootstrapClasses++;
    }
    // Templates (or JS files) per class
    for (const e of Object.values(t.classes)) { e.templates = e.units.size; e.files = e.files.size; delete e.units; }
    t.templatesWithBootstrapClasses = unitsWithClasses.size;
    // Summaries
    const sum = (pred) => Object.values(t.classes).filter(pred).reduce((n, e) => n + e.uses, 0);
    t.summary = {
        distinctBootstrapClasses: Object.keys(t.classes).length,
        uses: sum(() => true),
        byCategory: Object.fromEntries(['component', 'grid', 'utility', 'state'].map(k => [k, { classes: Object.values(t.classes).filter(e => e.category === k).length, uses: sum(e => e.category === k) }])),
        components: Object.entries(Object.values(t.classes).filter(e => e.category === 'component').reduce((acc, e) => { (acc[e.component] ||= { uses: 0 }); acc[e.component].uses += e.uses; acc[e.component].templates = Math.max(acc[e.component].templates || 0, e.templates); return acc; }, {})).sort((a, b) => b[1].uses - a[1].uses).map(([k, v]) => ({ component: k, uses: v.uses, templatesOfMostUsedClass: v.templates })),
        behaviourFiles: Object.keys(t.behaviourFiles).length,
        modalTemplates: t.modalTemplates.length,
        modalTemplatesWithForms: t.modalTemplates.filter(m => m.form).length
    };
    result.trees[label] = t;
    console.log(`${label}: ${files.length} files, ${t.templates} templates, ${t.filesWithBootstrapClasses} files / ${t.templatesWithBootstrapClasses} templates (or JS files) with Bootstrap classes, ${t.summary.distinctBootstrapClasses} distinct classes, ${t.summary.uses} uses; ${t.summary.behaviourFiles} files with Bootstrap JS behaviours; ${t.summary.modalTemplates} modal templates (${t.summary.modalTemplatesWithForms} with form fields)`);
}
fs.writeFileSync(outFile, JSON.stringify(result, null, 1));
