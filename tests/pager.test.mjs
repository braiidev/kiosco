import test from "node:test";
import assert from "node:assert/strict";
import { pageCount, pageSlice } from "../js/lib/pager.js";

test("pageCount redondea hacia arriba con mínimo 1", () => {
  assert.equal(pageCount(0, 8), 1);
  assert.equal(pageCount(8, 8), 1);
  assert.equal(pageCount(9, 8), 2);
  assert.equal(pageCount(17, 8), 3);
});

test("pageSlice devuelve la página pedida", () => {
  const items = Array.from({ length: 9 }, (_, i) => i);
  assert.deepEqual(pageSlice(items, 0, 8), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(pageSlice(items, 1, 8), [8]);
});

test("pageSlice clampa páginas fuera de rango", () => {
  const items = Array.from({ length: 9 }, (_, i) => i);
  assert.deepEqual(pageSlice(items, 9, 8), [8]);
  assert.deepEqual(pageSlice(items, -1, 8), [0, 1, 2, 3, 4, 5, 6, 7]);
});
