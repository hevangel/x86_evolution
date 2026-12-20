# AGENTS.md

This repository is the static x86 evolution site. The page, the catalog, and the checked-in scripts are the whole product.

- Keep claims in `data/catalog.json`. Do not invent page numbers, pin counts, or dates. A citation needs a real document, a locator, and a URL that was checked.
- Every generation says something about all three layers, pins, instructions, and architecture: a change's `kind`, its `also` list (with an `alsoBrief` for that layer), or an `absent` note that says in words that the layer did not change.
- Every change answers the same six questions (`what`, `problem`, `how`, `benefit`, `cost`, `statusWhy`) and has a one-line `brief`, a `status` from `legend`, at least one thread from `threads`, and a citation.
- Ids are URL fragments and DOM ids. Use lowercase letters, digits, and hyphens, and keep each one unique across generations and changes.
- Do not commit Intel or AMD manuals. `pdf/` is gitignored. `node scripts/fetch-pdfs.mjs` saves each manual as `pdf/<document id>.pdf`. The page uses that file when it is present and otherwise loads the catalog URL.
- User-facing wording lives in `data/catalog.json`. That includes the leads of the Threads, Glossary, and Sources views, the empty states, and the reader panel notes, all under `ui`. `assets/site.js` may contain control labels, icon and diagram geometry, and the one message for when the catalog itself fails to load.
- Serve the site with `node scripts/serve.mjs`. Opening `index.html` as a file will not load the catalog.
- After a catalog or page change, run `node --test scripts/check-catalog.test.mjs`. It checks the rules above, and that every `ui` string the page asks for exists and that none is unused.
