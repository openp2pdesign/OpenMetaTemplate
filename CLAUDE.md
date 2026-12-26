# Instructions for Claude Code (and other AI assistants)

This repo is a **product** for OpenMetaPlatform: a folder that the platform loads from its product slot, `app/imports/product/`. It started from OpenMetaTemplate. The platform is a separate repo; this repo holds only the product.

Read first: the platform's student docs, <https://github.com/openp2pdesign/OpenMetaPlatform/tree/master/docs/students> (quickstart, protocol, porting guide, checklist), and the product contract, `docs/platform/PRODUCT-CONTRACT.md` in the platform repo. This product's `README.md` and `BRIEF.md` say what it is.

## Rules

- **Blaze.** The UI is Blaze templates (`.html` + `.js`), imported explicitly by `client.js`. No React, Vue or other UI framework.
- **Don't change the platform.** No edit to any file outside this product, and no change to the platform's look or behaviour from the product (no CSS that restyles the platform's pages, no overriding its templates or methods). The shell is the platform's too: no CSS rule for `.omp-shell...`, `.omp-ui`, `.omp-edit-button` or `.omp-discuss-button`, no `--omp-...` variable set, and only the attributes, templates and variables that the contract names (section 4, "What a product must not change"). If the product needs something the platform lacks, say so and stop.
- **The prefix.** Every template, CSS class, method, setting and i18n key starts with the product's prefix (`prefix` in `product.json`; lowercase for CSS classes, i18n keys and methods).
- **Async on the server.** Meteor 3: `findOneAsync`, `insertAsync`, `updateAsync`, `removeAsync`, `countAsync`, `fetchAsync`, `Meteor.callAsync`, always awaited. No synchronous collection call on the server.
- **Writes through methods, with permission checks.** Every change to a project goes through the platform's item operations (`addItem`, `updateItem`..., `updateProjectFields`: per-field check, platform 0.4) or a Meteor method that calls one of them or `editProject` (they check that the user may edit the project and record the version), or calls `requireProjectEditor` first for the rare write that is not a version (`updateProjectAsync`). Items are edited with a form declared in `projectPage.itemForms` (the notes are the example); a form of the product's own uses `formSession`, or sends `{ from, to }` for the fields the user changed and shows conflicts. Publications of the product's collections go through `publishProjectDocuments`. Look documents up by `_id` **and** `projectId`. Never trust client input: `check()` every argument. Client-side writes are denied.
- **Import the platform only from `/imports/platform/api.js`.**
- **Dependencies.** Ask before adding or upgrading an npm package, and say why. Packages the platform has are peer dependencies. Keep `package-lock.json` in step with `package.json`.
- **Secrets.** Never commit `.env`, API keys, passwords, tokens or participants' data. Secret settings are `settingsFields` with `secret: true`, set on the Admin page.
- **Git.** Work on a branch, small commits. Never push, merge, tag or make a release without asking.
- **Say what you verified.** Report separately what you ran (and how) and what you only read in the code.

## Checking

From the platform repo, with this product in the slot: `bin/check-product` (no app needed; runs this product's `tests/**/*.test.js` too), then `meteor run` in `app/` and try the change in the browser; with the app running, the platform's `tests/run notes.js` or `tests/checkpoint.sh <label>` (this product's scripts are in `tests/app/`, listed in `tests/app/suite.json`: see its `README.md`). Before a release: `CHECKLIST.md`.
