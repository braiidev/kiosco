import test from "node:test";
import assert from "node:assert/strict";
import { nearestInDirection } from "../js/lib/spatial.js";

const box = (left, top, width = 40, height = 40) => ({ left, top, width, height });

// Grilla 3 columnas × 2 filas.
const grid = [
  box(0, 0), box(50, 0), box(100, 0),
  box(0, 50), box(50, 50), box(100, 50),
];

test("grilla: se mueve a la celda vecina y se detiene en el borde", () => {
  assert.equal(nearestInDirection(grid, 0, "ArrowRight"), 1);
  assert.equal(nearestInDirection(grid, 0, "ArrowDown"), 3);
  assert.equal(nearestInDirection(grid, 4, "ArrowUp"), 1);
  assert.equal(nearestInDirection(grid, 4, "ArrowDown"), -1);
  assert.equal(nearestInDirection(grid, 0, "ArrowLeft"), -1);
});

test("vertical: la fila más cercana gana aunque el item de abajo esté alineado", () => {
  const rects = [
    box(0, 0),
    box(300, 20), // fila siguiente, lejos en horizontal
    box(0, 40),   // dos filas abajo, perfectamente alineado
  ];
  assert.equal(nearestInDirection(rects, 0, "ArrowDown"), 1);
});

test("horizontal: no salta de fila", () => {
  const rects = [
    box(0, 0),
    box(10, 20),  // más cerca en x, pero en otra fila
    box(150, 0),  // misma fila
  ];
  assert.equal(nearestInDirection(rects, 0, "ArrowRight"), 2);
});

test("filas irregulares: baja a la fila siguiente en la columna más cercana", () => {
  const rects = [
    box(0, 0), box(50, 0), box(100, 0),
    box(0, 50), box(50, 50), // la tercera columna no existe abajo
  ];
  assert.equal(nearestInDirection(rects, 2, "ArrowDown"), 4);
});

test("índice inválido, lista corta o sin candidatos", () => {
  assert.equal(nearestInDirection(grid, 9, "ArrowDown"), -1);
  assert.equal(nearestInDirection([box(0, 0)], 0, "ArrowDown"), -1);
  assert.equal(nearestInDirection(grid, 0, "Enter"), -1);
});
