import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { FOODS } from "../src/data/foods";
const json = (path: string) =>
  JSON.parse(readFileSync(new URL("../" + path, import.meta.url), "utf8"));
const hash = (path: string) =>
  createHash("sha256")
    .update(readFileSync(new URL("../" + path, import.meta.url)))
    .digest("hex");
test("catalogue counts and source tiers never promote secondary KFC to mainland official", () => {
  assert.equal(FOODS.length, 2365);
  assert.equal(
    FOODS.filter((f) => f.source.kind === "government").length,
    2213,
  );
  assert.equal(
    FOODS.filter((f) => f.source.kind === "brand-official").length,
    126,
  );
  assert.equal(FOODS.filter((f) => f.source.kind === "secondary").length, 26);
  for (const food of FOODS.filter((f) => f.brand === "肯德基")) {
    assert.equal(food.region, "中国台湾");
    assert.equal(food.source.kind, "secondary");
    assert.match(food.name, /中国台湾/);
    assert.match(food.name, /第三方参考/);
    assert.match(food.note, /中国大陆/);
  }
  for (const food of FOODS.filter((f) => f.brand === "麦当劳")) {
    assert.equal(food.region, "中国大陆");
    assert.equal(food.kcalPer100g, null);
    assert.equal(food.servingGrams, null);
    assert.match(food.name, /中国大陆/);
  }
});
test("all government entries match source trace and immutable snapshot hash", () => {
  const manifest = json("data-sources/base/manifest.json");
  assert.equal(hash("src/data/base-foods.json"), manifest.output.sha256);
  assert.equal(hash(manifest.input.path), manifest.input.sha256);
  const traces = json("data-sources/base/provenance.json");
  const index = new Map(traces.map((row: any) => [row.id, row]));
  for (const food of FOODS.filter((f) => f.source.kind === "government")) {
    const row: any = index.get(food.id);
    assert.ok(row);
    assert.equal(food.kcalPer100g, row.outputKcalPer100g);
    assert.equal(food.kcalPer100g, Number(row.sourceValueVerbatim));
    assert.equal(row.sourceUnit, "kcal");
    assert.equal(row.sourceBasisField, "每100克含量");
    assert.equal(food.kcalPerServing, food.kcalPer100g);
    assert.equal(food.servingGrams, 100);
  }
});
test("all mainland McDonald specifications reconcile with the original official kJ values", () => {
  const raw = json("data-sources/brands/mcd-cn-raw.json");
  const audit = json("data-sources/brands/mcd-cn-energy-audit.json");
  assert.equal(audit.length, 137);
  assert.equal(audit.filter((r: any) => r.included).length, 126);
  for (const row of audit) {
    assert.equal(
      raw.ProductType[row.productTypeId].nutrition[1],
      row.rawEnergyKjPerServing,
    );
    const expected =
      Math.round((Number(row.rawEnergyKjPerServing) / 4.184) * 100) / 100;
    assert.equal(row.kcalPerServing, expected);
    if (row.included) {
      const food = FOODS.find((f) => f.id === row.id)!;
      assert.ok(food);
      assert.equal(food.kcalPerServing, expected);
      assert.equal(food.source.publishedAt, "2025-04");
    }
  }
});
test("secondary KFC audit matches preserved table cells and never invents edible bone-in mass", () => {
  const raw = json("data-sources/brands/kfc-tw-dailydietitian-extract.json");
  const audit = json("data-sources/brands/kfc-tw-energy-audit.json");
  for (const row of audit) {
    const table = raw.tables.find(
      (t: any) => t.sourceTableIndex === row.sourceTableIndex,
    );
    assert.equal(
      Number(table.energyRow[row.sourceColumnIndex]),
      row.importedKcalPerServing,
    );
    const food = FOODS.find((f) => f.id === row.id)!;
    assert.equal(food.kcalPerServing, row.importedKcalPerServing);
    assert.equal(food.servingGrams, row.importedServingGrams);
    if (row.weightCaveat) {
      assert.equal(food.kcalPer100g, null);
      assert.equal(food.servingGrams, null);
    } else {
      assert.equal(
        food.servingGrams,
        Number(table.weightRow[row.sourceColumnIndex]),
      );
      assert.equal(
        food.kcalPer100g,
        Math.round((food.kcalPerServing! / food.servingGrams!) * 10000) / 100,
      );
    }
  }
});
test("brand source artifacts retain their recorded hashes", () => {
  const manifest = json("data-sources/brands/manifest.json");
  assert.equal(hash("src/data/brand-foods.json"), manifest.outputSha256);
  for (const [path, digest] of Object.entries(manifest.evidenceSha256))
    assert.equal(hash(path), digest, path);
});
