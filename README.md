# OpenMetaTemplate

A minimal product for OpenMetaPlatform (the platform behind OpenMetaDesign):
projects with one extra field, `notes`, shown in a Notes view and edited in a
modal, and one setting, a hint shown above the notes, that admins set on the
Admin page. Start a new product from here.

Doctoral students: the platform's [student docs](https://github.com/openp2pdesign/OpenMetaPlatform/tree/master/docs/students)
take you from zero to your own product on your own server (quickstart,
protocol, porting guide, checklist). Fill in `BRIEF-TEMPLATE.md` (as
`BRIEF.md`) before you write code, and go through `CHECKLIST.md` before a
release.

## Make it yours

OpenMetaTemplate is a starting point: a product made from it gets its own
name, title and prefix.

- `product.json`: change `name` (lowercase, no spaces, e.g. `mytool`),
  `title` (shown to people, e.g. `My Tool`), `description` and `version`.
- `brand.js`: the same name, title and description, and your own logos in
  `public/`. Its `mark` (`---`) is only an example: replace it with your
  product's own mark (a symbol repeated three times, attached to the name
  with no space, as OpenMetaDesign's `÷÷÷`; shown before the name in the
  page title and the navbar) or delete it.
- The prefix: `Tpl` is this template's own prefix. Choose yours (e.g. `Myt`),
  set it as `prefix` in `product.json`, and replace `Tpl` / `tpl` everywhere:
  template names (`Tpl...`), CSS classes (`tpl-`), i18n keys (`tpl_`), the
  method (`tplEditNotes`) and the setting (`tplNotesHint`). `bin/use-product`
  refuses a product whose templates don't start with its prefix.

## Use

From the platform's repo, [OpenMetaPlatform](https://github.com/openp2pdesign/OpenMetaPlatform):

    bin/use-product <path or git URL of this repo>
    cd app && meteor npm install && meteor run
    bin/check-product        # from the platform's root: the contract checks

`bin/use-product` puts the product in `app/imports/product/`, the platform's
product slot, and copies its `public/` folder to `app/public/product/`. The
contract it follows is in the platform's `docs/platform/PRODUCT-CONTRACT.md`.

## Files

- `product.json`: name, title, version, the platform API version it is
  written for (`platform`, major.minor: the platform refuses to start with
  another one), the prefix of its template names (`prefix`) and its licence
  (`license`).
- `both.js`, `server.js`, `client.js`: each ends with
  `export default defineProduct({ ... })`, the product's declaration, checked
  by the platform at startup.
  - `both.js`: client and server: the brand, the project's `notes` field
    (`projectFields`), the setting `tplNotesHint` (`settingsFields`), the texts.
  - `server.js`: the method `tplEditNotes(projectId, { from, to })`
    (`updateProjectFields`, platform 0.4: editors only; saved only if the
    notes are still `from`, else a conflict; one version per edit, quick
    saves merged).
  - `client.js`: the templates, and `projectPage` (the Notes tab; its title is
    an i18n key).
- `brand.js`: title, description, example mark, logos and favicon.
- `public/`: files served at `/product/...` (the logos).
- `i18n/`: the product's texts (keys start with `tpl_`).
- `ui/`: the templates (names start with `Tpl`, CSS classes with `tpl-`).
- `BRIEF-TEMPLATE.md`, `CHECKLIST.md`, `.github/pull_request_template.md`:
  for the product you make from this one; `CLAUDE.md`: the rules, for AI
  assistants (and for you).

Not a Meteor package: a package can't import the app's code. A product with
npm dependencies of its own has its own `package.json` and
`package-lock.json`, installed in the platform's slot; this one has none.

It has no `tokens.json` either, so it takes the platform's defaults: plain
Bootstrap colours, with the platform's fonts (IBM Plex Sans for the text,
IBM Plex Mono for code, Dosis only for the brand name with its mark). A
product's colours and fonts go in `tokens.json`
(W3C Design Tokens format), see the platform's
`docs/platform/PRODUCT-CONTRACT.md`, section 5.

## Citation

See `CITATION.cff`, or the DOI (Zenodo, concept DOI
[10.5281/zenodo.25486868](https://doi.org/10.5281/zenodo.25486868), which
always points to the latest release).

## Licence

OpenMetaTemplate is MIT-licensed (see `LICENSE`): copy it, change it and
license your product as you like.

A product running on OpenMetaPlatform is served together with the platform,
which is licensed under the AGPL-3.0. Each product keeps its own licence, as
long as that licence is compatible with the AGPL-3.0 (MIT is). Say which one
it is in `product.json` (`"license"`): `bin/use-product` reports it, and warns
when it is missing.
