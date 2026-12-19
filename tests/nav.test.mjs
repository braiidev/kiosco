import test from "node:test";
import assert from "node:assert/strict";
import { wrap, moveFocus, pageFor, cycleIndex, nextCell } from "../js/lib/nav.js";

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

test("cycleIndex cicla y resuelve el foco perdido", () => {
  assert.equal(cycleIndex(0, 3), 1);
  assert.equal(cycleIndex(2, 3), 0);
  assert.equal(cycleIndex(0, 3, -1), 2);
  assert.equal(cycleIndex(-1, 3), 0);
  assert.equal(cycleIndex(-1, 3, -1), 2);
  assert.equal(cycleIndex(5, 0), -1);
});

test("nextCell navega una matriz irregular con clamp", () => {
  const rows = [4, 4, 3];
  assert.deepEqual(nextCell(rows, 0, 0, "ArrowRight"), { r: 0, c: 1 });
  assert.deepEqual(nextCell(rows, 0, 3, "ArrowRight"), { r: 0, c: 3 });
  assert.deepEqual(nextCell(rows, 0, 0, "ArrowLeft"), { r: 0, c: 0 });
  assert.deepEqual(nextCell(rows, 0, 3, "ArrowDown"), { r: 1, c: 3 });
  assert.deepEqual(nextCell(rows, 1, 3, "ArrowDown"), { r: 2, c: 2 });
  assert.deepEqual(nextCell(rows, 2, 0, "ArrowUp"), { r: 1, c: 0 });
  assert.deepEqual(nextCell(rows, 0, 0, "ArrowUp"), { r: 0, c: 0 });
});

test("nextCell clampa entradas inválidas y teclas desconocidas", () => {
  const rows = [2, 3];
  assert.deepEqual(nextCell(rows, 9, 9, "ArrowRight"), { r: 1, c: 2 });
  assert.deepEqual(nextCell(rows, -1, -1, "ArrowLeft"), { r: 0, c: 0 });
  assert.deepEqual(nextCell(rows, 0, 1, "Enter"), { r: 0, c: 1 });
  assert.deepEqual(nextCell([], 0, 0, "ArrowDown"), { r: 0, c: 0 });
});
