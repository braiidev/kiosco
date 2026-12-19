import test from "node:test";
import assert from "node:assert/strict";
import { wrap, moveFocus, pageFor } from "../js/lib/nav.js";

test("wrap soporta negativos", () => {
  assert.equal(wrap(-1, 9), 8);
  assert.equal(wrap(9, 9), 0);
  assert.equal(wrap(12, 9), 3);
});

test("moveFocus izquierda/derecha con wrap", () => {
  assert.equal(moveFocus(0, 9, "ArrowRight"), 1);
  assert.equal(moveFocus(8, 9, "ArrowRight"), 0);
  assert.equal(moveFocus(0, 9, "ArrowLeft"), 8);
});

test("moveFocus arriba/abajo según columnas", () => {
  assert.equal(moveFocus(0, 9, "ArrowDown", 4), 4);
  assert.equal(moveFocus(8, 9, "ArrowDown", 4), 3);
  assert.equal(moveFocus(0, 9, "ArrowUp", 4), 5);
});

test("moveFocus sin items o tecla desconocida", () => {
  assert.equal(moveFocus(0, 0, "ArrowRight"), 0);
  assert.equal(moveFocus(3, 9, "Enter"), 3);
});

test("pageFor agrupa por página", () => {
  assert.equal(pageFor(0, 8), 0);
  assert.equal(pageFor(7, 8), 0);
  assert.equal(pageFor(8, 8), 1);
  assert.equal(pageFor(17, 8), 2);
});
