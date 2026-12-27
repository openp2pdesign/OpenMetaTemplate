# OpenMetaTemplate

A minimal product for OpenMetaPlatform (the platform behind OpenMetaDesign):
projects with a list of notes, shown in a Notes view and edited in the Details
tab of the platform's panel, and one setting, a hint shown above the notes, that admins set on the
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
  project's field (`tplNotes`) and the setting (`tplNotesHint`). `bin/use-product`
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
  another one), the prefix of its template names (`prefix`), the layout of the
  project page (`layout`) and its licence (`license`).
- `both.js`, `server.js`, `client.js`: each ends with
  `export default defineProduct({ ... })`, the product's declaration, checked
  by the platform at startup.
  - `both.js`: client and server: the brand, the project's `tplNotes` field
    (`projectFields`; its schema is in `schemas.js`), the notes as items
    (`items`), the setting `tplNotesHint` (`settingsFields`), the texts.
  - `server.js`: the name of a note's chat, and what a note is called in the
    list of a project's actions (`actions`). The notes need no method.
  - `client.js`: the templates, and `projectPage`: the Notes tab, and the form
    of a note (`itemForms`). Titles and labels are i18n keys.
- `brand.js`: title, description, example mark, logos and favicon.
- `public/`: files served at `/product/...` (the logos).
- `i18n/`: the product's texts (keys start with `tpl_`).
- `ui/`: the templates (names start with `Tpl`, CSS classes with `tpl-`).
- `BRIEF-TEMPLATE.md`, `CHECKLIST.md`, `.github/pull_request_template.md`:
  for the product you make from this one; `CLAUDE.md`: the rules, for AI
  assistants (and for you).

## The project page: the platform's shell

`"layout": "shell"` in `product.json` gives the project page the platform's
shell: the views in a sidebar, the open view in the middle, and a panel with
Details, Chat and Pins (on a tablet a rail and a drawer, on a phone a bottom
bar and a sheet). You write the views and say what is edited; the platform
does the rest.

- **A view** is a tab in `client.js` (`projectPage.tabs`): `template`, `icon`,
  `order`, and three i18n keys: `title` (the tooltip), `label` (the short name
  in the sidebar, about ten letters) and `help` (what the Details tab says
  while nothing is selected). A project opens on the first one. The tab
  `view-notes` has the address `?view=notes`. The Overview, Discussions, JSON
  and Versions are the platform's.
- **Its look** comes from the shell: text, greys, lines, button sizes. Write a
  view with `omp:` classes on a root with the class `omp-ui` (as
  `ui/notes_tab.html`), or with Bootstrap's, and it follows. A drawing may
  read the shell's variables (`var(--omp-shell-ink-2)`).
- **Don't change** the shell from here: no CSS rule for `.omp-shell...`,
  `.omp-ui`, `.omp-edit-button` or `.omp-discuss-button`, no `--omp-...`
  variable set, no other use of the edit and discuss colours (the same in
  every product). Your colours and fonts go in `tokens.json`.

The whole list, and the variables: the platform's contract, section 4 ("The
shell"). Without `"layout"` you get the classic page with tabs, and no
`itemForms`.

## How the notes work

There is no form, no modal and no method to write. The product says what a note
is (`items` in `both.js`) and which of its fields are edited (`itemForms` in
`client.js`); its list (`ui/notes_tab.html`) has two kinds of button:

- `data-edit-item="notes" data-item-id="..."`: selects a note, which shows in
  the Details tab;
- `data-add-item="notes"`: a new note, there too.

The platform draws the form and does the rest: the others' changes show at
once; two people who change the same text get a choice; "X is editing this
now"; unsaved text stays between the tabs, and selecting something else asks
(Save, Discard or Stay); Delete asks for confirmation; each note has its own
chat; if someone deletes the note you are editing, your text stays and can be
saved as a new note. This needs `"layout": "shell"` in `product.json`. The
steps for your own items are in the platform's porting guide ("Editing your
items").

Version 0.4.0 of this template had one text per project (the field `notes`).
It is not converted: it stays in the database, and is not shown.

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
