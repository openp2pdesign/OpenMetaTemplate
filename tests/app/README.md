# The template's tests against the running app

Scripts run by the platform's test suite (OpenMetaPlatform's `tests/`, see its `README.md`) with this product in the slot and the app running. Not app code (Meteor ignores `tests/` folders), and not unit tests: don't name them `*.test.js` (those are run by the platform's `bin/check-product`, without the app).

From the platform's repo, once `meteor npm ci` has run in `tests/`:

```
tests/run notes.js              # this product's script
tests/checkpoint.sh baseline    # all, the platform's and this product's
```

- `notes.js [out.json]`: the notes, with two users at once. `addItem`, `updateItem` and `removeItem` as owner, invited user, admin, stranger and anonymous (versions, bad arguments, an old copy); creating and editing in the Details tab, no modal; unsaved text (the tabs, the views, Save, Discard, Stay); "X is editing this now", the others' changes, a conflict with both choices; deleting with the confirmation; a note deleted by another user while one edits it, and at the moment one saves it; the note's own chat; the brand and the setting `tplNotesHint`; the pages at 1440, 1024 and 390px. Screenshots `notes-*.png`. Under a minute. Ends with `ALL PASS`.
- `suite.json`: what the platform's `checkpoint.sh` runs (`scripts`: `run`, `timeout`; `trace` for a script that records a file to compare with a reference run) and this product's settings fields (`settings`, checked by the platform's `settings.js`).

When you make your own product from the template, keep `suite.json` in step with your `settingsFields`, and add a script for your items and for each method of yours: who may call it (owner, invited, admin, stranger, anonymous) and what it writes. The scripts `require('omp/helpers.js')` (users, login, the MongoDB driver: the platform's `tests/omp/`) and `playwright-core`; `tests/run` puts both on `NODE_PATH`.
