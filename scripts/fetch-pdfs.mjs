import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const root = path.resolve(import.meta.dirname, "..");
const catalog = JSON.parse(fs.readFileSync(path.join(root, "data/catalog.json"), "utf8"));
const dir = path.join(root, "pdf");
fs.mkdirSync(dir, { recursive: true });

const ua = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function isPdf(file) {
  const fd = fs.openSync(file, "r");
  const buf = Buffer.alloc(5);
  const n = fs.readSync(fd, buf, 0, 5, 0);
  fs.closeSync(fd);
  return n === 5 && buf.toString() === "%PDF-";
}

for (const [id, doc] of Object.entries(catalog.documents)) {
  if (!doc.pdf) continue;
  const dest = path.join(dir, `${id}.pdf`);
  if (fs.existsSync(dest) && fs.statSync(dest).size > 1000 && isPdf(dest)) {
    console.log(`keep ${id} ${fs.statSync(dest).size}`);
    continue;
  }
  const partial = `${dest}.partial`;
  console.log(`get ${id} ${doc.pdf}`);
  const res = await fetch(doc.pdf, { headers: { "User-Agent": ua }, redirect: "follow" });
  if (!res.ok) {
    console.log(`FAILED ${id} ${res.status}`);
    process.exitCode = 1;
    continue;
  }
  await pipeline(Readable.fromWeb(res.body), fs.createWriteStream(partial));
  if (!isPdf(partial)) {
    fs.rmSync(partial, { force: true });
    console.log(`FAILED ${id} not a pdf`);
    process.exitCode = 1;
    continue;
  }
  fs.renameSync(partial, dest);
  console.log(`saved ${id} ${fs.statSync(dest).size}`);
}

if (process.exitCode) console.log("FAILED");
else console.log("DONE");
