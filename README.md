# x86 evolution

A static page about how x86 changed from the Intel 8080 to the Intel and AMD chips shipping in December 2026. The published page is [hevangel.github.io/x86_evolution](https://hevangel.github.io/x86_evolution/).

Each generation records a change in the pins, the instruction set, or the machinery around them: why the change was made, and whether it is still ordinary, a compatibility scar, or a dead end. Intel and AMD are called out where they shipped different encodings, different pins, or different answers to the same problem. Diagrams cover segmented addressing, the register lineage, bus width, processor modes, SIMD width, pipeline depth, and the vendor splits.

Citations open the Intel or AMD publication in the right-hand panel. Historical Intel manuals are the Bitsavers scans of those editions. Current Intel SDM Volume 1 and the AMD64 architecture manuals are loaded from the x86docs archive of those editions, because Intel's own file is sent as a download and AMD's reader is a web page. The manuals are not stored in this repository. A local `pdf/` directory is ignored by Git; when `pdf/<document id>.pdf` is present the page uses it, and otherwise it loads the catalog URL. `node scripts/fetch-pdfs.mjs` downloads the catalog manuals into that directory.

## Run locally

```sh
node scripts/serve.mjs
```

Open http://127.0.0.1:4174. Opening `index.html` as a file will not load the catalog. Set `PORT` to use another port.

```sh
node --test scripts/check-catalog.test.mjs
```

The page has a light and a dark theme. The choice is stored in this browser.

## Scope

Cards are generations, not every SKU. DX2, Celeron, Duron, Xeon, and Ryzen sit on the generation that introduced the idea. As of 17 December 2026 this guide stops at shipped parts: Intel Core Ultra 200S Plus on the desktop, Intel Core Ultra Series 3 (Panther Lake) in laptops, and AMD Ryzen 9000 including the 9950X3D2. It does not invent specifications for desktop products that were not yet shipping.
