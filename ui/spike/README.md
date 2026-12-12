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
