# AGENTS.md

This repository is the static x86 evolution site. The page, the catalog, and the checked-in scripts are the whole product.

- Keep claims in `data/catalog.json`. Do not invent page numbers, pin counts, or dates. A citation needs a real document, a locator, and a URL that was checked.
- Do not commit Intel or AMD manuals. `pdf/` is gitignored. `node scripts/fetch-pdfs.mjs` saves each manual as `pdf/<document id>.pdf`. The page uses that file when it is present and otherwise loads the catalog URL.
- User-facing wording lives in `data/catalog.json`. `assets/site.js` may contain control labels and diagram geometry.
- Serve the site with `node scripts/serve.mjs`. Opening `index.html` as a file will not load the catalog.
- After a catalog or page change, run `node --test scripts/check-catalog.test.mjs`.
