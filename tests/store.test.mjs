import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../js/lib/store.js";

function fakeStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
  };
}

test("guarda y recupera JSON", () => {
  const store = createStore(fakeStorage());
  store.set("k", { a: 1 });
  assert.deepEqual(store.get("k"), { a: 1 });
});

test("devuelve fallback si la clave no existe", () => {
  const store = createStore(fakeStorage());
  assert.equal(store.get("nope", "def"), "def");
});

test("tolera storage roto o JSON inválido", () => {
  const broken = {
    getItem() { throw new Error("boom"); },
    setItem() { throw new Error("boom"); },
  };
  const store = createStore(broken);
  assert.equal(store.get("k", "def"), "def");
  assert.equal(store.set("k", 1), false);

  const bad = fakeStorage();
  bad.setItem("k", "{no-json");
  assert.equal(createStore(bad).get("k", "def"), "def");
});

test("remove borra la clave", () => {
  const store = createStore(fakeStorage());
  store.set("k", 1);
  store.remove("k");
  assert.equal(store.get("k"), null);
});
