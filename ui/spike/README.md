# UI spike: Tailwind 4 + daisyUI 5 in Blaze (branch `ui-spike-daisyui`)

Throwaway spike, not for merging. Question: can Tailwind 4 + daisyUI 5 work in a product of OpenMetaPlatform
(Meteor 3.6.2, Blaze, Bootstrap 5 on every page) without changing the platform's look?
Run on 2026-12-12 with tailwindcss 4.3.5, @tailwindcss/cli 4.3.5, @tailwindcss/postcss 4.3.5, daisyui 5.8.3,
Meteor 3.6.2, Chrome (playwright-core, `channel: 'chrome'`), in a throwaway clone of the platform (master
d91c368) with this branch in its slot, on port 3100 (dev) and 3200 (`meteor run --production`).

## Files

| File | What |
|---|---|
| `tpl_spike.html`, `tpl_spike.js` | `TplSpike`: button, badge, tabs, input, drawer, menu, reactive state; linked from no page |
| `tpl_spike.input.css` | Tailwind entry: prefix `tpl`, no global preflight, daisyUI scoped to `.tpl-ui`, the island rule |
| `tpl_spike.gen.css` | Built by the Tailwind CLI (`npm run spike:css`), committed, imported by `client.js` (route b) |
| `tpl_spike.tokens.json` | The template's effective look as tokens (platform names + spike-only `surface`, `status`, `radius`) |
| `tokens-to-daisyui.mjs` → `tpl_spike.theme.css` | tokens.json → daisyUI light theme + `--font-sans` / `--font-mono` |
| `scope-preflight.mjs` → `tpl_spike.preflight.css` | Tailwind's preflight scoped to `.tpl-ui` (base layer) |
| `../../tests/app/spike_daisyui.js` | `render` (28+ checks) and `snapshot` (platform pages, for before/after); not in `suite.json` |

Rebuild: `node ui/spike/tokens-to-daisyui.mjs && node ui/spike/scope-preflight.mjs && npm run spike:css`.

## How it is scoped (and why)

- **One prefix for everything**: Tailwind `prefix(tpl)`, so utilities *and daisyUI components* are `tpl:flex`,
  `tpl:btn`, `tpl:tabs`. daisyUI's own `prefix` option is not usable: with Tailwind's prefix its classes
  (`tpl-btn`) are never generated, and it corrupts keyframes (`89.9999%` becomes `89.tpl-9999%`).
- **No global preflight**; daisyUI's base files that style `:root` are excluded (`rootcolor`, `rootscrollgutter`,
  `rootscrolllock`, `scrollbar`: page background, text colour, scrollbar gutter/colour, scroll lock) and the theme
  is on `.tpl-ui` (`root: ".tpl-ui"` of `daisyui/theme`; the main plugin's `root` option does not move the base
  styles). Left global: custom properties only (`--tpl-*`, `--fx-noise`, `--tw-*`).
- **Bootstrap wins over layered CSS.** Bootstrap is unlayered; Tailwind and daisyUI are in cascade layers (daisyUI
  5.8 even nests its own, `@layer daisyui.l1.l2.l3`). Unlayered rules beat layered ones whatever the specificity,
  so Bootstrap's reboot broke the components: square buttons (`button { border-radius: 0 }`), blue underlined tab
  and menu links (`a`), a `<label>` button top-aligned (`label { display: inline-block }`), pink `code`.
  Tried: (A) Tailwind's utilities unlayered: no effect, daisyUI's components keep their own layers;
  (B) Tailwind's `important` flag: breaks daisyUI (important declarations reverse the layer order:
  `btn-primary` text dark, the drawer does not open); (D, kept) one unlayered rule
  `:is(.tpl-ui, .tpl-ui *, ...):not(#tpl-x) { all: revert-layer }` that rolls Bootstrap back inside the island,
  plus Tailwind's preflight scoped to `.tpl-ui`.

## Results

**Route (b), the Tailwind CLI next to `meteor run`: works, no platform change.** `tpl_spike.gen.css` imported
from `client.js`; the CLI watches `tpl_spike.html` (`--watch=always`). Meteor accepts the output as it is
(`@layer`, `@property`, nested rules, `@supports`) in dev and production.

**Route (a), Meteor's PostCSS: works only with platform changes**, so not available to a product:
- `standard-minifier-css` loads the PostCSS config with `postcss-load-config` from the app's folder and the
  packages from `app/node_modules`: a config in the product is never found.
- With the documented config (`"postcss": { "plugins": { "@tailwindcss/postcss": {} } }` in `app/package.json`)
  PostCSS runs on every stylesheet, and the platform's own fails:
  `app/client/stylesheets/main.css:1:1: Can't resolve '../../../node_modules/pretty-checkbox/dist/pretty-checkbox.min.css' in '.../app/client/stylesheets'`
  (`=> Errors prevented startup: While minifying app stylesheet`).
- With an `app/postcss.config.js` that applies Tailwind only to `imports/product/` files, Meteor first bundled the
  config as server code: `Error: Cannot find module '@tailwindcss/postcss'` (`at module (postcss.config.js:3:18)`);
  with `postcss.config.js` in `app/.meteorignore` it works: the product's (lazy) CSS does go through PostCSS,
  all render checks pass, dev and production. Platform changes needed: 5 devDependencies in `app/package.json`
  (27 packages, +895 lines of lockfile), `app/postcss.config.js`, a line in `app/.meteorignore`.

**Blaze**: all checks pass (dev and production, both routes): components styled, theme colours, radius and
IBM Plex Sans/Mono from the tokens, the counter, tabs, input echo and menu re-render reactively, the drawer stays
open across a reactive update, and a block destroyed and re-created (`{{#if}}`) is styled again. daisyUI 5 is
CSS-only (no JS to re-initialise after a re-render). Blaze: class names must be written whole in templates
(`tpl:tab-{{x}}` is never generated); playwright checks must wait for Tracker's flush.

**Conflicts with Bootstrap on the platform's pages: none measured.** Home, login, me, project page with the Notes
tab, notes modal: computed styles of all 914 elements (30 properties each) identical with and without the spike
CSS; pixel differences at the level of run-to-run noise (two runs without changes differ as much: the chat dock
and the modal animation).

**Dev rebuild** (from the save to meteor run's `Client modified -- refreshing`, median of 5-6):

| Edit | Baseline (no spike) | Route (b) CLI | Route (a) PostCSS |
|---|---|---|---|
| `notes_tab.html` (not scanned by Tailwind) | 317 ms | 300 ms | 326 ms |
| `tpl_spike.html`, a new class | — | CSS written in 47 ms, refresh 308 ms (usually 1 refresh; once 2) | 350 ms |

**Production size** (`meteor run --production`; the product's CSS is imported from JS, so Meteor ships it inside
the JS bundle and injects a `<style>`: the merged stylesheet, 320,157 bytes, does not change):

| | Spike `<style>` | gzip | JS bundle |
|---|---|---|---|
| Baseline | — | — | 3,812,734 |
| Route (b) CLI (unminified file, minified by Meteor) | 32,070 | 6,733 | 3,850,125 (+37,391) |
| Route (a) PostCSS | 41,796 | 6,962 | 3,860,213 (+47,479) |

The CLI's `--minify` makes the file larger (42,167 bytes vs 41,059: it flattens nesting): commit it unminified.

## What hurts

- The island rule (`all: revert-layer` with an id-level selector) and a scoped preflight are needed for daisyUI to
  look right under Bootstrap; anything Bootstrap-styled placed inside `.tpl-ui` loses Bootstrap's styles.
- `tpl:` class names everywhere; Blaze class names cannot be assembled from pieces.
- The platform's token set is too small for a daisyUI theme: no surface, text, status colours or radius. Mapped
  from OMD's real `tokens.json`, the theme has no `base-200/300`, `base-content`, `neutral`, status colours.
- The platform's `install-product-deps` (`npm ci --omit=dev`, on every `meteor npm install` and `use-product`)
  wipes the product's devDependencies: the CLI must be reinstalled (`npm ci` in the product) after each, and the
  Docker build never has it, so the generated CSS must be committed and kept in step by hand.
- `@parcel/watcher` (the CLI's watcher) has an install script that npm 11 does not run; the prebuilt binary is
  used instead (worked on macOS arm64; Linux/Windows not tried).
- Tailwind 4 targets Safari 16.4+, Chrome 111+, Firefox 128+; `revert-layer` and CSS nesting need recent browsers.

---

# Spike 2: replacing Bootstrap (inventory, gradual path, login page without Bootstrap)

Same branch, same throwaway platform clone (master d91c368, under the session's scratchpad: not kept). No new
dependency. The platform's changes are saved as patches in `platform-patches/` (never applied to the platform repo).

## 1. Inventory (read only)

`bootstrap-inventory.mjs` (output: `bootstrap-inventory.json`) takes the class names from Bootstrap 5.3.9's CSS and
counts them per template (`<template>` block, or a whole JS file), and counts the JavaScript behaviours per file.

| Tree | Units with Bootstrap classes | Distinct classes | Uses | component / grid / utility / state (uses) | Files with Bootstrap JS | Modal templates |
|---|---|---|---|---|---|---|
| Platform (`app/client`) | 34 (of 43 templates + JS) | 88 | 457 | 255 / 120 / 61 / 21 | 25 | 10 (4 with own fields, 2 with useraccounts' form) |
| OpenMetaDesign | 30 | 47 | 582 | 197 / 280 / 65 / 40 | 19 | 3 (tabbed, with forms) |
| This template (main) | 2 | 27 | 39 | 25 / 0 / 13 / 1 | 3 | 1 (TplNotesEdit, a form) |
| simple-chat (platform package) | 3 | 5 | 7 | | | |
| useraccounts:bootstrap (Atmosphere) | 9 | 10 | 15 | alert, btn, form-control, container/row/col-md-6 | | |

**Most used components.** Platform: btn 72 uses in 17 templates, modal 69/10, nav 32/4, table 21/4, form 14/5,
badge 9/7, navbar, tab, input-group, dropdown, alert, collapse. OMD: grid (row 101 in 21 templates, col-lg-12
47/20), btn 44/16, nav 44/3, form 23/4, tab 22/3, modal 18/3, table 16/5.

**JavaScript behaviours.** Platform: `data-bs-dismiss="modal"` 23, `Modal.show` 10 (a plain grep finds 12),
`$.fn.modal` 7, tabs 4, `Modal.hide` 3, offcanvas (chat dock: toggle, dismiss, 5 event listeners), tooltips 2,
navbar collapse 1, dropdown 1 (I18nDropdown, commented out). OMD: `Modal.show` 27 (grep 31), tabs 20 + `$.fn.tab`
1, `Modal.hide` 7, tooltips 6 + 1, dismiss 3. Template: `Modal.show` 1, dismiss 2.

**Third-party pieces that depend on Bootstrap.**
- useraccounts:bootstrap: the sign-in, sign-up and password forms (Bootstrap 3 markup, not editable).
- PNotify 3: styling `fontawesome` extends `bootstrap3`, so notices are `alert alert-*`.
- datatables.net-bs5 (`dataTables.bootstrap5.css`, `client/lib/data_table`): Bootstrap markup and CSS.
- Bootstrap's JS needs `@popperjs/core`; the select2 wrapper sets `dropdownParent` because of Bootstrap's modal
  focus trap.
- Independent of Bootstrap: Tempus Dominus 6 (own CSS), pretty-checkbox, Font Awesome 4.6.3, tributejs, ECharts,
  highlight.js.
- The platform's own CSS reads 26 Bootstrap variables (`--bs-*`) in 2 files; OMD none.
- `!important`: Bootstrap 1,716; platform 8; simple-chat 14; OMD 11; select2 10; tempus-dominus 14;
  datatables-bs5 9.

## 2. Gradual path: Bootstrap in a cascade layer (run)

`platform-patches/01-bootstrap-in-a-layer.patch`: `copy-vendor-css.js` wraps Bootstrap's CSS in `@layer bootstrap`
and declares the order `@layer omp-important, theme, base, bootstrap, components, utilities;` (Tailwind's layers,
named the same, so a product's Tailwind layers fall in place around Bootstrap). Class names unchanged.

Checked with `tests/app/spike_daisyui.js snapshot` (home, login, me, project page with Notes tab, notes modal) and
`tests/app/spike_compare.js` (computed styles of every element, 30 properties, plus the platform's `pixel-diff.js`):

| Run | Computed-style differences | Pixels |
|---|---|---|
| Two runs, no change (noise) | 0 | 0 |
| Bootstrap layered, nothing else | chat dock (`.omp-chat-page`) background transparent | |
| + the platform's one `!important` that fights Bootstrap moved into `@layer omp-important` | **0 on all 5 pages** | 0, except notes modal: 147,632 pixels all off by 1 level under the backdrop; `--tolerance 1`: 14 pixels (0.001%) |

Why the one fix: a layered `!important` beats an unlayered `!important` (the order reverses for `!important`), so
Bootstrap's `.offcanvas-lg { background-color: transparent !important }` won over `chat_dock.css`. Of the
platform's 8 `!important` only this one is against a Bootstrap `!important`; OMD's 11 were not checked one by one.

**daisyUI next to Bootstrap, three ways** (`tests/app/spike_daisyui.js render`: 20+ checks on the daisyUI test page,
now also links in tabs/menus not underlined and `code` not Bootstrap's pink; plus `snapshot` + `spike_compare.js`
on the platform's pages):

| Variant | daisyUI page | Platform's pages |
|---|---|---|
| (2b) daisyUI **without prefix**, full Tailwind with preflight (`plain/`), Bootstrap in its layer, default order | renders | **broken**: changed pixels home 2.4%, login 10.4%, me 29.6%, project 12.9%, modal 29.8% (154 to 1,438 computed-style differences): preflight is above Bootstrap and resets margins/paddings, `h1`..`h6`, lists |
| (2b) same, with the layer order above | renders, but links in tabs and menus underlined and blue, `code` pink (Bootstrap's reboot, unreset) | **still broken**: home 0.4%, login 0.7%, me 20.4%, modal 13.2% |
| (2c) daisyUI **with the `tpl:` prefix**, scoped preflight in `@layer components` (above Bootstrap), **no `revert-layer`** (`layered/`) | **all checks pass** | **0 computed-style differences on all 5 pages**, pixels as the noise (14 pixels at tolerance 1) |
| route (b) island of spike 1 (`revert-layer`) with Bootstrap layered | fails: links underlined, `code` pink | — |

What breaks without the prefix (2b, measured by attributing each computed-style difference to an element and
property):
- **Class collisions.** 32 of the 110 Bootstrap classes used in the platform, OMD, the template, simple-chat and
  useraccounts are also daisyUI or Tailwind classes, with another meaning: `btn` (used in 40 templates),
  `btn-primary`, `btn-info`, `btn-warning`, `btn-secondary`, `btn-sm`, `modal` (14), `table`, `table-sm`, `badge`,
  `alert`, `alert-info`, `alert-warning`, `navbar`, `collapse`, `container`, `tab-content`, `col-2/4/10/12`,
  `mb-1/2/3`, `mt-1`, `ms-auto`, `gap-1`, `p-2`, `border`, `rounded`, `bg-secondary`, `text-center`. Measured:
  every Bootstrap button gets daisyUI's `.btn` (inline-flex, weight 600, padding, shadow) and `btn-warning` loses
  its yellow; badges in an `h1` go from 30px to 14px and lose their colours.
- **Preflight**: `display: block` on `img`, `svg` and `i` (Font Awesome icons drop to their own line), `option`
  padding; daisyUI's base on `:root` (colour, background, font, line-height, scrollbar colour, `color-scheme`).
- **Bootstrap's reboot** (`a` underline, `code` pink...) leaks into daisyUI components when preflight is below it.

So the **gradual path works only with a prefix** (or with no Bootstrap class names left): Bootstrap in a layer +
`tpl:` daisyUI + a scoped preflight in the layer above Bootstrap (2c) gave no measurable change to the platform and
a correct daisyUI page. It is simpler than spike 1's island (no `revert-layer`, no id-level rule) but needs the
platform's layer order declaration (one line, in the platform). Bootstrap-styled markup inside `.tpl-ui` still
gets preflight's reset.

## 3. The login page without Bootstrap (run)

`platform-patches/02-login-without-bootstrap.patch` (on top of the platform, not of 01) plus
`login/platform-ui.gen.css` copied to `app/client/lib/ui/ui.css`: Bootstrap's CSS no longer copied, its JS not
imported; `MasterLayout` and `Login` rebuilt (`login/platform/`); `login/platform-ui.input.css` is the platform's
stylesheet (Tailwind + daisyUI, no prefix, theme from the tokens on `:root`), 59,834 bytes unminified.

`tests/app/spike_login.js` (desktop 1400x1000 and mobile 390x844): sign-in link visible on desktop, menu toggle
hidden; wrong password shows the error; real sign-in reaches `/me`; on mobile the menu is closed and the toggle
opens it; no page errors. **All pass, before (with Bootstrap) and after (without).** Pixels changed against
Bootstrap: desktop 5.1%, with the error 10.6%, mobile 12.4%, mobile menu 11.6%: same layout, daisyUI's look
(input height and radius, button weight, red error box, smaller navbar text, the menu opens as a dropdown instead of
pushing the page down).

| Bootstrap gave | Solved with |
|---|---|
| `container` (max-widths per breakpoint, gutters) | plain CSS `.omp-container` (Tailwind's `container` has other breakpoints and no gutter) |
| `navbar navbar-expand-md fixed-top`, `navbar-nav`, `nav-link` | daisyUI `navbar`, `menu menu-horizontal` + Tailwind `fixed top-0 inset-x-0 z-30`, `hidden md:flex` |
| navbar `collapse` (Bootstrap JS) | daisyUI `dropdown` opened by focus: **no JS**; the items written once (`MasterLayoutNavItems`) and shown in both menus, so sign-out became a class (`.omp-signout`) instead of an id |
| `d-lg-none`, `d-none d-lg-inline`, `img-fluid`, `visually-hidden`, `rounded-circle` | Tailwind `lg:hidden`, `hidden lg:inline`, `max-w-full h-auto`, `sr-only`, `rounded-full` |
| `h1` size and weight (reboot) | Tailwind classes on the heading (`text-4xl font-bold`): with preflight, headings have no size |
| useraccounts' form (`form-group`, `control-label`, `form-control`, `btn btn-lg btn-block btn-default`, `alert alert-danger`, `hide`, `help-block`) | **`@apply` mapping** in the platform's CSS, scoped to `.at-form`: the package's markup cannot be changed (`useraccounts:unstyled` would be a new dependency) |
| `--bs-*` variables read by the platform's CSS (26 uses) | defined from the daisyUI theme on `:root` (a bridge: to remove as the CSS is converted) |
| navbar link colours (`--bs-navbar-color` from the tokens) | `.omp-nav-link` with the same tokens |

What daisyUI does **not** give, met on this page or seen on the others: a grid (Tailwind `grid`/`flex` utilities
instead: `row`/`col-*` are 400 uses in the platform and OMD), Bootstrap's container, heading sizes, form layout
(`form-group`, `col-form-label` + `text-md-end` horizontal forms: plain CSS or utilities). daisyUI's modal is a
`<dialog>` (or a checkbox) and opens with `showModal()`, its tabs are radio inputs or links with no JS, its
tooltip is CSS (`data-tip`), its drawer replaces the offcanvas, its toast is only a position: notices (PNotify)
need their own JS or keep PNotify with a mapping.

**The rest of the platform without Bootstrap** (screenshots taken, not fixed): `/me` is readable but unstyled
(DataTables bs5 without Bootstrap, buttons grey); the project page shows **all its tab panes at once**, no grid,
and the chat dock (offcanvas) laid out in the page; the notes modal **does not open** (no Bootstrap JS).

## 4. Estimate of the full replacement (from the counts above; not run)

| Work | Size | How |
|---|---|---|
| Templates to convert | platform 34 units / 457 class uses; OMD 30 / 582; template 2 / 39; simple-chat 3 / 7 | by hand, one template at a time; the 32 colliding classes make a half-converted template ambiguous, so a template is converted whole |
| Grid | ~400 `row`/`col-*` uses (OMD 280) | Tailwind `grid grid-cols-12` / `flex` utilities; or a small plain-CSS `row`/`col-*` kept for a while |
| Modals | `client/lib/modal.js` + 13 modal templates + 43 `Modal.show` / 10 `Modal.hide` / 26 `data-bs-dismiss` / 7 `$.fn.modal` | rewrite `Modal.show`/`hide` on `<dialog>` keeping the API (callers unchanged), and handle `data-bs-dismiss="modal"` with one delegated listener (attributes can stay); `shown/hidden.bs.modal` listeners (2) re-fired by the wrapper. Top layer: select2 and Tempus Dominus append their popups to `body`, which would be under an open `<dialog>`: their `dropdownParent`/container must be inside the dialog (not tried) |
| Tabs | 4 platform + 21 OMD | daisyUI `tabs` with a few lines of own JS (or radio tabs); OMD's `shown.bs.tab` (1) |
| Tooltips | 2 + 7 | daisyUI `tooltip` (CSS) |
| Chat dock offcanvas | 1 template, 5 event listeners | daisyUI `drawer` (checkbox), own JS for the events |
| Navbar collapse, dropdown | 2 | done on the login page (CSS only) |
| PNotify, DataTables, useraccounts | 3 libraries | `@apply` mapping as done for useraccounts (`.at-form`), for PNotify (`alert-*`) and DataTables (or DataTables' own default styling, a dependency change) |
| Tests | platform: 5 of 15 scripts, ~57 Bootstrap selectors; OMD's `tests/app`: ~156 | update selectors (`.modal.show` → `dialog[open]`...); `spike_login.js` shows the pattern: behaviour checks that pass before and after |

How the pixel-diff tests are reused: a full replacement changes the look on purpose, so pixel-diff against the
Bootstrap baseline only measures how much changed (5-12% on the login page). Useful instead: (1) behaviour checks
like `spike_login.js` run before and after; (2) `spike_compare.js` and pixel-diff as **regression** tests once
each converted page has a new baseline; (3) on the gradual path, pixel-diff and `spike_compare.js` against the
Bootstrap baseline as done in step 2 (0 differences is the bar).

**Platform changes** (all in the platform, none in the products):
- A **build step in the platform**: the Tailwind CLI as the platform's devDependency, with `@source` on the product
  slot (`imports/product/**/*.html`), so a product needs no build of its own and its devDependencies being wiped by
  `install-product-deps` no longer matters. Output in `client/lib/` (merged first, as Bootstrap is now). Each
  product switch must rebuild (the slot's classes change).
- **Generated CSS kept in step**: build it in `meteor run` (watch, as `copy-vendor-css` runs today) and in the
  Docker build (the build stage then needs devDependencies), or commit it and check in CI that a rebuild gives no
  diff.
- The layer order declaration (gradual path) and the `omp-important` layer for overrides of Bootstrap's
  `!important`.
- **Extended token set**: a full daisyUI theme needs base-100/200/300, base-content, primary/secondary/accent/
  neutral and each `-content`, info/success/warning/error and each `-content`, radius-box/field/selector,
  size-field/selector, border, depth, noise. The platform's tokens give primary, links, navbar, form button,
  fonts; `tokens-to-daisyui.mjs` derives or defaults the rest (spike 1: 12 of 26 values defaulted for OMD).

Order of magnitude: about 1,100 class uses in ~70 templates, ~150 JS call sites (most kept by rewriting
`modal.js` with the same API), 3 libraries mapped, ~210 test selectors, a platform build step. Every product
(OMD and others) converts its own templates at the same time as the platform, or keeps Bootstrap.

## 5. Recommendation

**Layer + gradual daisyUI, with the prefix** (2c): Bootstrap in `@layer bootstrap`, the layer order declared by the
platform, products using `tpl:`-prefixed daisyUI where they want it. Measured: no change to the existing pages, a
correct daisyUI page. It costs one platform patch (two files) and no product has to move.

Full replacement is feasible (the login page took the navbar, one `@apply` mapping and a container rule, with no
JS) but it is a coordinated rewrite of the platform and every product at once, because unprefixed daisyUI and
Bootstrap cannot share a page (32 colliding classes). If it is wanted, the gradual path is the first step anyway:
convert pages under the prefix, then drop Bootstrap and the prefix together.

Restyled Bootstrap (tokens into Bootstrap's own variables) remains the cheapest way to change the look without new
components; it does not give daisyUI's components.
