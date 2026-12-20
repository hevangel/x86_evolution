import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), "utf8");
const catalog = JSON.parse(read("../data/catalog.json"));
const statuses = new Set(catalog.legend.map((item) => item.id));
const layers = new Set(catalog.layers.map((layer) => layer.id));
const threads = new Set(catalog.threads.map((thread) => thread.id));
const eras = new Set(catalog.eras.map((era) => era.id));
const changes = catalog.chips.flatMap((chip) => chip.changes.map((change) => ({ chip, change })));
const slug = (value) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

test("catalog has documents, diagrams, and generations", () => {
  assert.ok(Object.keys(catalog.documents).length >= 8);
  assert.ok(Object.keys(catalog.diagrams).length >= 6);
  assert.ok(catalog.chips.length >= 30);
  assert.equal(layers.size, 3);
  assert.ok(catalog.intro && catalog.footer);
  assert.match(catalog.updated, /^\d{4}-\d{2}-\d{2}$/);
});

test("the supporting sections are complete", () => {
  assert.deepEqual([...statuses].sort(), ["current", "enduring", "mixed", "niche", "retired"]);
  for (const item of catalog.legend) assert.ok(item.label && item.text, item.id);
  for (const layer of catalog.layers) assert.ok(layer.label && layer.title && layer.question && layer.text, layer.id);
  assert.deepEqual(catalog.questions.map((question) => question.id).sort(), ["benefit", "cost", "how", "problem", "status", "what"]);
  for (const question of catalog.questions) assert.ok(question.label, question.id);
  assert.ok(catalog.guide.length >= 3);
  for (const item of catalog.guide) assert.ok(item.title && item.text);
  for (const era of catalog.eras) {
    assert.ok(era.label && era.years && era.blurb, era.id);
    assert.ok(catalog.chips.some((chip) => chip.era === era.id), `era ${era.id} has no generation`);
  }
  for (const thread of catalog.threads) assert.ok(thread.label && thread.title && thread.blurb, thread.id);
  const slugs = new Set();
  for (const entry of catalog.glossary) {
    assert.ok(entry.term && entry.text, entry.term);
    assert.ok(!slugs.has(slug(entry.term)), `duplicate glossary term ${entry.term}`);
    slugs.add(slug(entry.term));
  }
});

test("every generation is in order, names its era, and covers all three layers", () => {
  const ids = new Set();
  let year = 0;
  for (const chip of catalog.chips) {
    assert.ok(!ids.has(chip.id), `duplicate generation ${chip.id}`);
    ids.add(chip.id);
    assert.match(chip.id, /^[a-z0-9]+$/, `${chip.id} is used as a URL fragment and a DOM id`);
    assert.ok(chip.name && chip.line && chip.covers && chip.summary, `${chip.id} is missing a field`);
    assert.ok(["intel", "amd", "both"].includes(chip.vendor), `${chip.id} vendor`);
    assert.ok(Number.isInteger(chip.year) && chip.year >= year, `${chip.id} is out of chronological order`);
    year = chip.year;
    assert.ok(eras.has(chip.era), `${chip.id} era`);
    assert.ok(chip.changes.length >= 1, `${chip.id} has no changes`);
    for (const layer of layers) {
      const covered = chip.changes.some((change) => change.kind === layer || change.also?.includes(layer));
      assert.ok(covered || chip.absent?.[layer], `${chip.id} says nothing about the ${layer} layer`);
      assert.ok(!(covered && chip.absent?.[layer]), `${chip.id} has both a change and an absent note for ${layer}`);
    }
    for (const [layer, note] of Object.entries(chip.absent || {})) {
      assert.ok(layers.has(layer), `${chip.id} absent ${layer}`);
      assert.ok(note.trim(), `${chip.id} has an empty absent note for ${layer}`);
    }
  }
});

test("every change answers the six questions, belongs to a thread, and cites a known document", () => {
  const ids = new Set();
  for (const { chip, change } of changes) {
    assert.ok(!ids.has(change.id), `duplicate change ${change.id}`);
    ids.add(change.id);
    assert.match(change.id, /^[a-z0-9-]+$/, `${change.id} is used as a URL fragment and a DOM id`);
    assert.ok(layers.has(change.kind), `${change.id} kind`);
    for (const also of change.also || []) {
      assert.ok(layers.has(also) && also !== change.kind, `${change.id} also ${also}`);
      assert.ok(change.alsoBrief?.[also]?.trim(), `${change.id} has no summary for the ${also} layer`);
    }
    assert.ok(statuses.has(change.status), `${change.id} status`);
    for (const key of ["title", "brief", "what", "problem", "how", "benefit", "cost", "statusWhy"]) {
      assert.ok(change[key]?.trim(), `${change.id} is missing ${key}`);
    }
    assert.ok(change.threads.length >= 1, `${change.id} belongs to no thread`);
    for (const thread of change.threads) assert.ok(threads.has(thread), `${change.id} thread ${thread}`);
    assert.ok(change.cites?.length >= 1, `${change.id} has no citation`);
    for (const cite of change.cites) {
      assert.ok(catalog.documents[cite.doc], `${change.id} -> ${cite.doc}`);
      assert.ok(cite.locator?.trim(), `${change.id} cites ${cite.doc} without a locator`);
    }
    if (change.diagram) assert.ok(catalog.diagrams[change.diagram], `${change.id} diagram ${change.diagram}`);
    if (change.versus) assert.ok(change.versus.intel && change.versus.amd, `${change.id} versus`);
  }
  const used = new Set(changes.flatMap(({ change }) => change.threads));
  for (const thread of threads) assert.ok(used.has(thread), `thread ${thread} has no changes`);
});

test("diagram links point at real changes", () => {
  const changeIds = new Set(changes.map(({ change }) => change.id));
  for (const row of catalog.diagrams.splitfork?.rows || []) {
    if (row.change) assert.ok(changeIds.has(row.change), row.change);
  }
});

test("every document is a complete https source that something cites", () => {
  const cited = new Set(changes.flatMap(({ change }) => change.cites.map((cite) => cite.doc)));
  for (const [id, doc] of Object.entries(catalog.documents)) {
    assert.match(doc.official, /^https:\/\//, id);
    if (doc.pdf) assert.match(doc.pdf, /^https:\/\//, id);
    assert.ok(doc.title && doc.publisher && doc.date && doc.note, `document ${id} is missing a field`);
    assert.ok(cited.has(id), `document ${id} is not cited by any change`);
  }
});

test("the page asks only for UI strings that exist, and every UI string is used", () => {
  const script = read("../assets/site.js");
  const used = new Set([...script.matchAll(/\bui\("(\w+)"\)/g)].map((match) => match[1]));
  for (const [, key] of script.matchAll(/\["(?:threads|glossary|sources)", "(\w+)"\]/g)) used.add(key);
  assert.ok(used.size >= 10);
  for (const key of used) assert.ok(catalog.ui[key], `the page asks for ui.${key}, which the catalog does not have`);
  for (const key of Object.keys(catalog.ui)) assert.ok(used.has(key), `ui.${key} is in the catalog but the page never shows it`);
});
