import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeTodo, addTodo, toggleTodo, removeTodo, updateTodo, filterTodo, todoCounts, removeDone,
} from "../js/lib/todo.js";

test("normalizeTodo sanea datos de storage", () => {
  assert.deepEqual(normalizeTodo(null), []);
  assert.deepEqual(normalizeTodo("x"), []);
  assert.deepEqual(
    normalizeTodo([
      { id: "a", text: "  comprar  ", done: 1 },
      { id: "b", text: "   ", done: false },
      null,
      { text: "sin id" },
    ]),
    [
      { id: "a", text: "comprar", done: true },
      { id: "sin id", text: "sin id", done: false },
    ],
  );
});

test("addTodo agrega sin duplicados ni vacíos y no muta", () => {
  const base = [];
  const uno = addTodo(base, "  Probar kiosco ", "1");
  assert.deepEqual(uno, [{ id: "1", text: "Probar kiosco", done: false }]);
  assert.deepEqual(base, []);

  assert.equal(addTodo(uno, "   ", "2"), uno);
  assert.equal(addTodo(uno, "probar KIOSCO", "3"), uno);
});

test("toggleTodo cambia solo el id pedido", () => {
  const list = [
    { id: "1", text: "a", done: false },
    { id: "2", text: "b", done: false },
  ];
  const next = toggleTodo(list, "2");
  assert.deepEqual(next, [
    { id: "1", text: "a", done: false },
    { id: "2", text: "b", done: true },
  ]);
  assert.equal(list[1].done, false);
});

test("removeTodo borra por id", () => {
  const list = [
    { id: "1", text: "a", done: false },
    { id: "2", text: "b", done: true },
  ];
  assert.deepEqual(removeTodo(list, "1"), [{ id: "2", text: "b", done: true }]);
});

test("updateTodo cambia el texto y rechaza vacíos o duplicados", () => {
  const list = [
    { id: "1", text: "a", done: false },
    { id: "2", text: "b", done: true },
  ];
  const next = updateTodo(list, "1", "  A editada ");
  assert.deepEqual(next, [
    { id: "1", text: "A editada", done: false },
    { id: "2", text: "b", done: true },
  ]);
  assert.equal(list[0].text, "a");
  assert.equal(updateTodo(list, "1", "   "), list);
  assert.equal(updateTodo(list, "1", "b"), list);
  assert.deepEqual(updateTodo(list, "9", "c"), list);
});

test("filterTodo filtra all/pending/done", () => {
  const list = [
    { id: "1", text: "a", done: false },
    { id: "2", text: "b", done: true },
  ];
  assert.equal(filterTodo(list, "all").length, 2);
  assert.deepEqual(filterTodo(list, "pending"), [list[0]]);
  assert.deepEqual(filterTodo(list, "done"), [list[1]]);
  assert.equal(filterTodo(list, "otro").length, 2);
});

test("todoCounts y removeDone no mutan", () => {
  const list = [
    { id: "1", text: "a", done: false },
    { id: "2", text: "b", done: true },
    { id: "3", text: "c", done: true },
  ];
  assert.deepEqual(todoCounts(list), { all: 3, pending: 1, done: 2 });
  assert.deepEqual(removeDone(list), [list[0]]);
  assert.equal(list.length, 3);
});
