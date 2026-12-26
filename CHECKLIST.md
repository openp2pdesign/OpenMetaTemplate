# Checklist

<!-- Tick each item before a release, before you put the product on a server,
     and before you propose it for the platform's list. Say how you checked:
     *ran* (a command, a test, a click-through) or *read* (the code only).
     Each item explained: https://github.com/openp2pdesign/OpenMetaPlatform/blob/master/docs/students/CHECKLIST.md -->

- [ ] 1. **Contract version**: `product.json`'s `platform` is the platform's current version; I read the platform's CHANGELOG.
- [ ] 2. **Tests**: `bin/check-product` passes (the platform repo, this product in the slot); the pure logic has `tests/*.test.js`; with the app running, the platform's `tests/checkpoint.sh` passes (it runs your `tests/app/suite.json` too); the app runs with no errors, every view and action tried.
- [ ] 3. **Permissions and visibility**: tried as owner, invited user, user not invited, logged out, admin. Every write goes through `editProject` (or `requireProjectEditor` first); every publication through `publishProjectDocuments`; lookups by `_id` and `projectId`.
- [ ] 4. **Brand mark and tokens**: my own name, title, description, logos and mark (not the template's `---`); the mark shows in my fonts; `tokens.json` (if any) matches `brand.js`. No CSS of mine restyles the platform's shell, and my views look right on a desktop, a tablet and a phone.
- [ ] 5. **Fonts and licences**: fonts self-hosted with their licences; `license` in `product.json` and `LICENSE`; third-party files listed with their licences.
- [ ] 6. **No secrets, no `.env`**: none in the repo or its history; no participants' data.
- [ ] 7. **Docker build**: `docker compose build meteor` in the platform repo builds with this product.
- [ ] 8. **Docs**: README (what it is, platform version, how to run, licences, citation), `BRIEF.md`, `CHANGELOG.md`, a git tag matching `version`.
