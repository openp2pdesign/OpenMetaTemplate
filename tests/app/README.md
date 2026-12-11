# The template's tests against the running app

Scripts run by the platform's test suite (OpenMetaPlatform's `tests/`, see its `README.md`) with this product in the slot and the app running. Not app code (Meteor ignores `tests/` folders), and not unit tests: don't name them `*.test.js` (those are run by the platform's `bin/check-product`, without the app).

From the platform's repo, once `meteor npm ci` has run in `tests/`:

```
tests/run notes.js              # this product's script
tests/checkpoint.sh baseline    # all, the platform's and this product's
```

- `notes.js [out.json]`: the Notes tab and its editor modal; `tplEditNotes` as owner, invited user, admin, stranger and anonymous (versions, `users[]`); bad arguments; a save from a stale copy (conflict); two editors at once in the UI (typing kept, conflict shown with both texts, "Save mine instead"); clearing the notes; the brand (its logo from `/product/`); the translated tab title; the setting `tplNotesHint` (admin only, shown in the tab, removed when empty). Ends with `ALL PASS`.
- `suite.json`: what the platform's `checkpoint.sh` runs (`scripts`: `run`, `timeout`; `trace` for a script that records a file to compare with a reference run) and this product's settings fields (`settings`, checked by the platform's `settings.js`).

When you make your own product from the template, keep `suite.json` in step with your `settingsFields`, and add a script per method of yours: who may call it (owner, invited, admin, stranger, anonymous) and what it writes. The scripts `require('omp/helpers.js')` (users, login, the MongoDB driver: the platform's `tests/omp/`) and `playwright-core`; `tests/run` puts both on `NODE_PATH`.
