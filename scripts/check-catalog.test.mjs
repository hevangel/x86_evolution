import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const catalog = JSON.parse(fs.readFileSync(new URL("../data/catalog.json", import.meta.url), "utf8"));
const ages = new Set(["enduring", "mixed", "retired", "niche", "current"]);
const kinds = new Set(["pin", "instruction", "feature"]);

test("catalog has documents, diagrams, and chips", () => {
  assert.ok(Object.keys(catalog.documents).length >= 8);
  assert.ok(Object.keys(catalog.diagrams).length >= 6);
  assert.ok(catalog.chips.length >= 30);
});

test("every change cites a known document and a known diagram", () => {
  const ids = new Set();
  for (const chip of catalog.chips) {
    assert.ok(chip.id && chip.name && chip.year);
    assert.ok(chip.vendor === "intel" || chip.vendor === "amd");
    assert.ok(chip.changes.length >= 1);
    for (const change of chip.changes) {
      assert.ok(!ids.has(change.id), `duplicate ${change.id}`);
      ids.add(change.id);
      assert.ok(kinds.has(change.kind), change.id);
      assert.ok(ages.has(change.age), change.id);
      assert.ok(change.what && change.why && change.ageWhy);
      assert.ok(change.cites?.length >= 1, `${change.id} has no citation`);
      for (const cite of change.cites) {
        assert.ok(catalog.documents[cite.doc], `${change.id} -> ${cite.doc}`);
        assert.ok(cite.locator);
      }
      if (change.diagram) assert.ok(catalog.diagrams[change.diagram], change.diagram);
      if (change.versus) {
        assert.ok(change.versus.intel && change.versus.amd);
      }
    }
  }
});

test("diagram links point at real changes", () => {
  const changeIds = new Set(catalog.chips.flatMap((chip) => chip.changes.map((change) => change.id)));
  for (const row of catalog.diagrams.splitfork?.rows || []) {
    if (row.change) assert.ok(changeIds.has(row.change), row.change);
  }
});

test("embedded manuals are https URLs", () => {
  for (const doc of Object.values(catalog.documents)) {
    assert.match(doc.official, /^https:\/\//);
    if (doc.pdf) assert.match(doc.pdf, /^https:\/\//);
  }
});
