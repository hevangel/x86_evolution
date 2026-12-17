# x86 evolution

A static page about how x86 changed from the Intel 8080 to the Intel and AMD chips shipping in December 2026.

Each generation records a change in the pins, the instruction set, or the machinery around them: why the change was made, and whether it is still ordinary, a compatibility scar, or a dead end. Intel and AMD are called out where they shipped different encodings, different pins, or different answers to the same problem. Diagrams cover segmented addressing, the register lineage, bus width, processor modes, SIMD width, pipeline depth, and the vendor splits.

Citations open the Intel or AMD publication in the right-hand panel. Historical Intel manuals are the Bitsavers scans of those editions. Current Intel SDM Volume 1 is Intel's own PDF. Current AMD64 architecture manuals open AMD's reader, and the panel loads the same revision from the x86docs archive so the browser can show a PDF. The manuals are not stored in this repository.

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
