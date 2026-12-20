# x86 evolution

A static page about how x86 changed from the Intel 8080 to the Intel and AMD chips shipping in December 2026. The published page is [hevangel.github.io/x86_evolution](https://hevangel.github.io/x86_evolution/).

## What is on the page

Each generation is read through three layers: the pins, the instruction set, and the internal architecture. The panel at the top of every generation says what changed at each layer, or says in words that the layer did not change. Below it, each change is a card that answers the same six questions: what changed, the problem it solved, how it works, the benefit, the cost and trade-off, and the status today. Status is judged against the chips shipping on 17 December 2026: Enduring, Mixed, Obsoleted, Niche, or Too new to call.

- **Chronology**: 49 generations in ten eras, from the 8080 to Panther Lake. Where Intel and AMD shipped a different encoding, different pins, or a different answer to the same problem, the card shows both side by side.
- **Threads**: eleven ideas that run across the generations, such as addressing, the bus, vector math, the pipeline, and protection. A thread shows its changes in order, as the same full cards.
- **Glossary**: 71 terms. A dotted term in the text shows its definition on hover and opens the full entry on click.
- **Sources**: the 21 Intel and AMD publications behind the citations, each with the changes that cite it.

Filters narrow the page by layer, vendor, status, and search. "Only where Intel and AMD differ" keeps the cards that compare the two.

Citations open the Intel or AMD publication in the right-hand panel. Historical Intel manuals are the Bitsavers scans of those editions. Current Intel SDM volumes and the AMD64 architecture manuals are loaded from the x86docs archive of those editions, because Intel's own file is sent as a download and AMD's reader is a web page. The manuals are not stored in this repository. A local `pdf/` directory is ignored by Git; when `pdf/<document id>.pdf` is present the page uses it, and otherwise it loads the catalog URL. `node scripts/fetch-pdfs.mjs` downloads the catalog manuals into that directory.

## Run locally

```sh
node scripts/serve.mjs
```

Open http://127.0.0.1:4174. Opening `index.html` as a file will not load the catalog. Set `PORT` to use another port.

```sh
node --test scripts/check-catalog.test.mjs
```

The page has a light and a dark theme. The choice is stored in this browser. Press `/` to search.

## Links

`#<generation>` and `#<change>` open the chronology at that card, for example `#i8086` and `#k8-amd64`. `#threads/<thread>` opens one thread, for example `#threads/addressing`. `#glossary` and `#sources` open those views.

## Catalog

All content is in `data/catalog.json`: the generations and their changes, the eras, the threads, the glossary, the documents, the diagrams, and every sentence the page shows outside a card. [AGENTS.md](AGENTS.md) lists the rules a change to it has to follow, and the test script checks them.

## Scope

Cards are generations, not every SKU. DX2, Celeron, Duron, Xeon, and Ryzen sit on the generation that introduced the idea. As of 17 December 2026 this guide stops at shipped parts: Intel Core Ultra 200S Plus on the desktop, Intel Core Ultra Series 3 (Panther Lake) in laptops, and AMD Ryzen 9000 including the 9950X3D2. It does not invent specifications for desktop products that were not yet shipping.
