# annotate.js trial (spike, branch `annotate-trial`)

How [annotate.js](https://github.com/reviewjs/annotate) (`@reviewjs/annotate`, site <https://reviewjs.github.io/annotate>) behaves inside OpenMetaPlatform (Meteor 3.6.2, Blaze, plain Bootstrap 5), whether it can be made realtime, and what we should take from it for pins built on the platform's discussions.

**Recommendation: borrow the pattern, don't use the library.** It works on a Blaze page and can be made realtime, but only by working around it. Its pins anchor to CSS selectors, not to our items, and a remote update wipes a reply the user is typing. Its UI is a whole review product (toolbar, panel, export/import, five drawing tools) that sits on top of the platform's chat dock and brings its own look. Section 5 lists what to copy.

Date: 2026-12-13. annotate.js 1.6.0 from npm (GitHub `main` at `b3cdf77` has unreleased changes, noted where they matter).

## What was run, what was only read

**Run**:
- **Setup.** A throwaway platform clone (local `master` at `d91c368`, plain Bootstrap, clean `git status`) with the `simple-chat` submodule initialised from the local checkout. This branch of the template went into its slot with `bin/use-product --copy`. `bin/check-product` passed. `meteor run --port 3100` ran on a fresh dev database.
- **Probes.** Playwright probes (`probes/`, using the platform's `tests/omp` helpers and the installed Chrome) drove two browser contexts, `tester1` and `userb`, on one project:
  - dropping pins, posting them, replying, resolving, deleting;
  - Blaze re-renders and SVG redraws;
  - a phone-size viewport (390×844).
- **What was measured.** The database (`tplAnnotations`) and both pages were read after every step. Screenshots are in `screens/`.

**Read only**:
- the repo's `LICENSE` and `package.json`, the type definitions (`annotate.d.ts`), `README.md` and `docs/backlog/wire-protocol.md`;
- the source of `annotate.js` (1.6.0 and `main`): storage, remote sync, polling, anchoring (`pickAnchor`, `cssPath`, `preciseAnchor` on `main`), rendering, the public API, CSS.

**Not run**:
- the HTTP "wire protocol" backend (`data-api`), which was assessed from the spec and code only;
- GitHub `main`'s unreleased anchoring change;
- real phones (only Chrome's phone-size viewport).

## 1. The library

| | |
|---|---|
| Licence | MIT ("Copyright (c) 2026 annotate.js contributors"); author in `package.json`: Akash Goswami. Compatible with the template (MIT) and the platform (AGPL-3.0). |
| Size | `annotate.js` 197 KB unminified (1.6.0 on npm; 208 KB on `main`), about 56 KB gzipped; the npm package is 456 KB unpacked (10 files, two builds: UMD/CommonJS `annotate.js` and ESM `annotate.mjs`, plus `.d.ts`). Not minified. |
| Dependencies | none at runtime (devDependencies only: Playwright, `serve`). Vanilla JS. |
| Loading | UMD: as a `<script>` it starts itself (`data-*` attributes or `window.AnnotateConfig`); as a module (`import Annotate from '@reviewjs/annotate'`, what we did in Meteor) it waits for `Annotate.init(config)`. One instance per page (a global singleton); `destroy()` removes everything. |

**Options** (`init`): `project` (storage namespace), `page` (page key, default `location.pathname`), `accent`, `theme` (`auto`/`light`/`dark`), `position`, `blocks` (selector for "section note" targets), `startOpen`, `note`, `shareEmail`, `spa`, `postUrl` (POST the JSON export), and for a backend: `api`, `reviewId`, `inviteParam`, `pollInterval` (default 20 s, minimum 500 ms), `pageWatch`, `credentials`, `auth { getToken, getReviewer, onUnauthorized }`.

**Methods**: `init`, `destroy`, `open`, `close`, `toggle`, `enable`, `disable`, `setTool(cursor|highlight|rect|circle|pen|pin)`, `refresh`, `comments()`, `focus(id)`, `toast`, `export`, `import` (file picker), `submit`, `setStatus(id, status)`, `assign(id, assignee)`, `syncState`, `clear`.

**Events**: only `annotate:sync` (backend queue state) and `annotate:auth` (the signed-in reviewer), on `window`. **No event for a comment created, changed or deleted.**

**Storage**: two choices, no plug-in point.
- **Local** (default): one JSON blob per project in `localStorage["annotate:<project>"]`. It holds every page's comments and is re-read on `refresh()`.
- **Remote**: the "annotate wire protocol v1" over HTTP: `GET/PUT/DELETE {api}/v1/annotate/reviews/{reviewId}/comments[/{id}]`, `POST …/replies`, `POST …/session`, with ETags, idempotency keys and a persisted queue. The client **polls** (no push); localStorage stays its cache.
- **Visibility.** In that protocol a "reviewer" sees only their own comments; only "authors" see everyone's.

**Data format** (record schema 2, one record per comment; replies embedded):

```
{ schema: 2, id: "c…", page: "<project>:<page>", url, type: "pin"|"highlight"|"shape"|"pen"|"note"|"block",
  author, authorId, text, color: "#hex",
  anchor: { exact, prefix, suffix } | null,                 // text highlights only
  geom: { kind: "pin", selector, x, y, vw, vh } | …,        // x, y: fractions (0–1) of the anchor element's box
  visibility: "shared"|"private",
  status: "open"|"in_progress"|"resolved"|"wont_fix", resolved, resolvedBy, resolvedAt,
  assignee: { id, name } | null, assignedAt,
  replies: [{ id, author, authorId, text, createdAt, editedAt }],
  createdAt, updatedAt, editedAt }
```

## 2. On a Blaze page

The test tab (`ui/annotate_trial.*`, tab "annotate.js trial (spike)") has:
- three Bootstrap cards with ids (`#tpl-at-card-a`…);
- an SVG of five nodes and links, drawn like the project canvas;
- buttons that:
  - re-render the cards with Blaze (text in place; new nodes with the same ids; reversed order);
  - redraw the SVG the way a D3 join does (remove everything, append again; move the nodes; another order; node ids on/off). D3 itself was not added, so these redraws are plain DOM.

**Works:**
- **Drop a pin**: pin tool, click, a composer ("Pin comment", Cancel/Comment, ⌘↵), the numbered pin. The name comes from `localStorage["an-author"]`, which the bridge sets to the username, so it never asks. (screens 02, 03)
- **Threads.** A thread is a card in the **comments panel**, the only thread UI; clicking a pin opens the panel on its card. Each card has Reply, Resolve, a status menu (Open / In progress / Resolved / Won't fix), Edit, History, a link and delete. The panel has Open / Resolved / All filters, search and sort. Resolved pins disappear from the page under the "Open" filter. (screens 04, 06)
- **Blaze re-renders**: pins on the cards followed every re-render (text updated, nodes replaced, cards reversed). annotate.js watches the whole document with a `MutationObserver` (debounced 150 ms to 1 s) and resolves each selector again. (screen 07)

**How a pin anchors.**
- **Where it is stored.** A pin stores a **CSS selector** and **x/y as fractions** of that element's box.
- **Which element** (1.6.0 `pickAnchor`): the nearest ancestor that has an id, a semantic tag or a container class, *and* is larger than 80×40 px; otherwise `body`.
- **The selector** (`cssPath`): `#id` if the element has one, otherwise a chain of `tag:nth-of-type(n)` from the nearest ancestor with an id (or `body`).

**Hurts:**
- **SVG nodes are not anchors.**
  - Our node (96×36) is under 40 px high, so both SVG pins were stored against `#tpl-at-svg`, the whole drawing, with node ids on or off.
  - When the nodes moved, the pin stayed where the node used to be: "Tools" moved from (533, 606) to (573, 686) on screen and the pin stayed at (533, 606) (screen 07).
  - A D3 redraw that keeps positions looks fine only because the pin is at the same fraction of the SVG.
  - GitHub `main` (not released) anchors to "the smallest element that contains" the point (`preciseAnchor`: an id, or a precise tag, at least 16×12 px). That would pick an SVG `g` with an id, but it is still a selector, not an item.
- **Selectors are not item ids.** Without element ids the selector is a `nth-of-type` path, which points at another element after a reorder. Every anchor depends on ids in our DOM that nobody has promised to keep.
- **An anchor that goes away** (card C removed, as when an item is deleted) becomes an **orange** numbered marker stacked at the top-left of the page, over the platform's logo (screen 08). The colour is hard-coded `#f59e0b`.
- **It takes over the whole page, not just our tab:**
  - the pin tool works on the navbar and the platform's own content;
  - the "section note" (+) button appears on the platform's headings ("Data Views", screen 01);
  - its keyboard shortcuts (V, H, R, C, D, P, A, O, ?) listen on the whole document;
  - Bootstrap tabs render every tab pane, so it starts with the project page, whichever tab is shown.

## 3. Realtime through a Meteor collection

The library offers no storage hook, so the bridge (`ui/annotate_trial.js`) works around it:

- **annotate.js → server.** `Storage.prototype.setItem` is patched while the tab is open. When annotate.js writes its blob, the bridge compares each comment with the server's version (text, status, geom, reply ids) and calls `tplAnnotationSave` or `tplAnnotationRemove`.
- **Server → annotate.js.** An autorun on the `tplAnnotations` publication writes the server's comments into the blob and calls `Annotate.refresh()`.
- **Server** (`annotations_server.js`):
  - **checks**: every argument is `check()`ed; `requireProjectReader` runs first, since commenting is like the platform's discussions; documents are looked up by `_id` and `projectId`;
  - **stamps**: the author comes from the user, not from the client; the pin colour is fixed;
  - **replies** are merged by id, so concurrent replies are kept;
  - **who may do what**: only the author edits the text or pin and deletes; any reader changes the status;
  - **publication**: through `publishProjectDocuments`. No allow rules, so client writes are denied.

Two windows, two users (`p3.js`, `p4.js`):

| Check | Result |
|---|---|
| Pin added in A appears in B without reload | **works**: within about 1 s (screen 03) |
| Reply in B appears in A | **works**; stored once, author `userb` |
| Resolve in A (status menu, or `Annotate.setStatus`) | **works**: stored, B's pin disappears under "Open" (screen 06) |
| A update while B's composer is open (a new pin being written) | annotate.js **ignores** `refresh()` while its composer is open or a shape is being drawn. The bridge retries every second; B gets the update once the pin is posted, and B's draft is kept. **Workaround needed** (retry loop). |
| A remote update while a **reply** is being typed in an open thread | **draft lost**: `refresh()` re-renders the panel, the reply box closes and its text is gone; the card stays active (screen 05). annotate.js keeps drafts only for its own background poll (`backgroundLoad`), which is private. **No workaround from outside** short of patching the library. |
| B deletes A's comment | annotate.js's local mode offers delete on **every** comment. The pin vanishes with an "Undo" toast; the server refuses (`not-authorized`), the bridge rewrites it, and it is back after the undo window (screen 09). The UI lies for about 5 s. |
| Load / add / update / remove from outside while running | **No API for it.** Read: `comments()`. Change: `setStatus`, `assign`, `clear` (all of this page's comments), `import` (opens a file picker). To load, `refresh()` re-reads localStorage, so outside code must write annotate's private blob format to its private key. Add, edit, reply, delete: none. |
| Its own backend (`api`) | Read only: HTTP plus polling (≥ 500 ms) instead of DDP. Meteor `WebApp` routes would have to implement the protocol (sessions, ETags, idempotency, tombstones, the 409/410 rules) and turn the bearer token back into a Meteor user. Its "reviewer sees only their own comments" rule is the opposite of our shared threads (everyone would have to be an "author"). |

The bridge works in the probes, but it relies on a patched `Storage.prototype.setItem` and on an undocumented storage format, and it loses reply drafts. That is not something to ship.

## 4. Look and feel

- **How it styles itself.**
  - One global `<style id="__an_style">` (31 KB) in `<head>`. Everything is scoped under `#__an_*` ids and `.an-*` classes, with design tokens as CSS variables on `#__an_host` (`--an-font`, `--an-surface`, `--an-fg`, `--an-btn-bg`…).
  - Inline styles for positions and pin colours.
  - **No shadow DOM.** The UI host is a `div` appended to `body`.
  - Four `!important` rules, one of them the orange Download cue.
  - Two global side effects: a `body.an-drawing` class while drawing, and the document-wide keyboard shortcuts.
  - It did not restyle Bootstrap or the platform: no shadow DOM means none was needed, but nothing protects either side.
- **Next to Bootstrap.**
  - Its own Figma-like look (Inter, rounded white panels, large shadows) differs from Bootstrap's. With `--an-font` set from the page it uses IBM Plex Sans (screen 10).
  - The toolbar (right edge, z-index 2147483xxx) sits **over the platform's chat dock** and its Send button (screen 01). The comments panel covers the dock.
  - With our bridge the panel footer still says "Saved in this browser. Download to send your comments", which is wrong here.
- **Phone (390×844).** It works:
  - the toolbar is a vertical strip on the right, over the cards and the chat button (screen 11);
  - the panel is a bottom sheet (screen 12);
  - the composer fits (screen 13);
  - no horizontal scroll.
- **Fixed pin colour.**
  - A new pin starts in `localStorage["an-color"]`, which the bridge sets, and the server stores one fixed colour whatever the client sends.
  - But the colour picker stays in the toolbar.
- **Orange cannot be kept out by configuration.**
  - Hard-coded `#f59e0b` in: the first swatch ("Amber"); the pulsing Download button; the "anchor missing" marker (screen 08); the viewport-mismatch badge.
  - Removing it means overriding `#__an_*` rules from our CSS, against the platform's rule that product CSS uses only the product's prefix, or forking.

## 5. For our plan (pins on the platform's discussions)

Our plan: a pin stores an item id plus an optional x/y; its thread is a discussion.

**Reuse as code: nothing.**
- The anchoring is selector-based, which is wrong for items.
- The storage is localStorage, with no hook.
- The UI is a whole review product: toolbar, five tools, export/import, a panel that duplicates our discussions.
- One page-wide instance takes over the platform's page and sits over the chat dock.
- A re-render loses reply drafts.
- Forking 4,000 lines to cut all that is more work than writing the part we need.

**Borrow the pattern:**
- **Data model.**
  - The pin: anchor + fractional x/y (0–1) of the anchor's box, so it survives resizes and re-layouts. For us: `{ itemId, x?, y? }`, with x/y fractions of the item's box or of the canvas.
  - The status lifecycle: `open | in_progress | resolved | wont_fix`, with `resolvedBy` / `resolvedAt`.
  - Replies merged by id, never replaced wholesale (we did that on the server here; discussions should do the same).
  - Client-generated ids for idempotent writes.
- **Behaviour.**
  - Re-anchor on DOM changes: a debounced `MutationObserver` plus `ResizeObserver`, positions recomputed from the anchor every time. For us: re-place pins after Blaze and D3 redraws, looking the item up by id (`[data-item-id=…]`), never by DOM path.
  - A visible "anchor missing" state when the item is gone (in our colours, inside the canvas).
  - Keep drafts on remote updates (which annotate.js does only in its private background path); in Blaze, keep the reply box out of the reactive re-render.
  - Pins hidden when resolved under the "Open" filter.
- **UI ideas.**
  - The numbered pin with a teardrop shape.
  - The composer at the click point, with ⌘↵ to post and Esc to cancel.
  - Clicking a pin focuses its thread, and a thread links back to its pin (`#an=<id>`).
  - Open / Resolved / All filters on the thread list.
  - The phone layout as a bottom sheet.
- **Write ourselves.**
  - The pin layer inside the canvas (SVG pins in the D3 drawing, so they move with the nodes).
  - The thread UI on the platform's discussions (Blaze, Bootstrap, our colours).
  - The methods (item check, project permission, discussion creation).
  - Realtime through the platform's publications.

**Verdict: drop the library, borrow the pattern.**

## Files on this branch

- `package.json`, `package-lock.json`: the only dependency, `@reviewjs/annotate` 1.6.0 (pinned). `node_modules/` is now in `.gitignore`.
- `collections/annotations.js`, `annotations_server.js` (imported by `server.js`): the `tplAnnotations` collection, the `tplAnnotationSave` and `tplAnnotationRemove` methods, and the `tplAnnotations` publication.
- `ui/annotate_trial.html|js|css` (imported by `client.js`, tab `view-annotate-trial`): the test page and the bridge.
- `ui/annotate-trial/probes/`: the Playwright probes.
  - Order: `p1.js` signs up `tester1` (admin on a fresh database) and `userb`, and makes the project; `p3.js` checks realtime; `p4.js` checks redraws, delete, styling and the phone.
  - Run with `PLATFORM=<platform checkout> ui/annotate-trial/probes/run.sh ui/annotate-trial/probes/p1.js` against `meteor run --port 3100`.
  - They are exploratory: not in `tests/app/suite.json`.
- `ui/annotate-trial/screens/`: the screenshots cited above.
