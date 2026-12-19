import test from "node:test";
import assert from "node:assert/strict";
import { EFFECTS, normalizeEffect, rainColumns } from "../js/lib/backdrop.js";

test("normalizeEffect acepta conocidos y cae a aurora", () => {
  for (const effect of EFFECTS) assert.equal(normalizeEffect(effect), effect);
  assert.equal(normalizeEffect("rain"), "rain");
  assert.equal(normalizeEffect("nope"), "aurora");
  assert.equal(normalizeEffect(null), "aurora");
});

test("rainColumns escala con el ancho y nunca da 0", () => {
  assert.equal(rainColumns(1920), 60);
  assert.equal(rainColumns(1280), 40);
  assert.equal(rainColumns(10), 1);
  assert.equal(rainColumns(0), 1);
});
