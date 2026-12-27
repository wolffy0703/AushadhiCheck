"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { lookupBrand, listKnownBrands, VERSION } = require("../src/lib/saltDatabase.js");

test("brand lookup resolves exact and case-insensitive product names", () => {
  assert.equal(lookupBrand("Dolo 650").id, "dolo-650");
  assert.equal(lookupBrand("dOlO 650").id, "dolo-650");
  assert.equal(lookupBrand("PAN 40").id, "pan-40");
});

test("brand lookup accepts declared aliases and one-character spelling variants", () => {
  assert.equal(lookupBrand("Dolo650").id, "dolo-650");
  assert.equal(lookupBrand("Dolo 650 Tablet").id, "dolo-650");
  assert.equal(lookupBrand("Dollo 650").id, "dolo-650");
  assert.equal(lookupBrand("Telma H 40/12.5").id, "telma-h-40-12-5");
});

test("insufficient or ambiguous strengths remain unresolved", () => {
  assert.equal(lookupBrand("Dolo"), null);
  assert.equal(lookupBrand("Calpol"), null);
  assert.equal(lookupBrand("Telma-H"), null);
  assert.equal(lookupBrand("Pan-D"), null);
  assert.equal(lookupBrand(""), null);
  assert.equal(lookupBrand(null), null);
});

test("unknown brands do not fuzzy-match to a medicine", () => {
  assert.equal(lookupBrand("NotARealMedicine 500"), null);
  assert.equal(lookupBrand("Crocin 500"), null);
});

test("combination records retain each active salt and exact per-unit strength", () => {
  const combiflam = lookupBrand("Combiflam");
  assert.deepEqual(combiflam.ingredients.map(({ id, mgPerUnit }) => [id, mgPerUnit]), [["ibuprofen", 400], ["paracetamol", 325]]);
  const telmaH = lookupBrand("Telma H 40mg/12.5mg");
  assert.deepEqual(telmaH.ingredients.map(({ id, mgPerUnit }) => [id, mgPerUnit]), [["telmisartan", 40], ["hydrochlorothiazide", 12.5]]);
  const sumo = lookupBrand("Sumo");
  assert.deepEqual(sumo.ingredients.map(({ id, mgPerUnit }) => [id, mgPerUnit]), [["nimesulide", 100], ["paracetamol", 325]]);
});

test("brand list is versioned and returned as defensive copies", () => {
  assert.match(VERSION, /^\d{4}\.\d{2}\.\d{2}-\d+$/);
  const first = listKnownBrands();
  assert.ok(first.length >= 25);
  first[0].ingredients[0].mgPerUnit = 1;
  assert.equal(lookupBrand("Dolo 650").ingredients[0].mgPerUnit, 650);
});
