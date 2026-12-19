import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeShortcuts, addShortcut, removeShortcut, moveShortcut, updateShortcut,
} from "../js/lib/shortcuts.js";

const base = [
  { id: "a", label: "A", type: "url", url: "https://a.com" },
  { id: "b", label: "B", type: "url", url: "https://b.com" },
  { id: "apps", label: "Apps", type: "folder" },
  { id: "add", label: "Añadir", type: "action" },
];
const pinned = ["apps", "add"];

test("normalizeShortcuts filtra basura y devuelve null si no sirve", () => {
  assert.equal(normalizeShortcuts(null), null);
  assert.equal(normalizeShortcuts([]), null);
  assert.deepEqual(
    normalizeShortcuts([{ id: "a", label: "A" }, null, { label: "sin id" }]),
    [{ id: "a", label: "A" }],
  );
});

test("addShortcut inserta antes de la cola fija y sin duplicados", () => {
  const next = addShortcut(base, { id: "c", label: "  C  ", type: "url" }, pinned);
  assert.deepEqual(next.map((it) => it.id), ["a", "b", "c", "apps", "add"]);
  assert.equal(next[2].label, "C");

  assert.equal(addShortcut(base, { id: "a", label: "otra" }, pinned), base);
  assert.equal(addShortcut(base, { id: "x", label: "   " }, pinned), base);
});

test("removeShortcut no puede borrar la cola fija", () => {
  assert.equal(removeShortcut(base, "apps", pinned), base);
  assert.deepEqual(removeShortcut(base, "a", pinned).map((it) => it.id), ["b", "apps", "add"]);
});

test("moveShortcut mueve solo dentro del área editable", () => {
  assert.deepEqual(moveShortcut(base, "b", -1, pinned).map((it) => it.id), ["b", "a", "apps", "add"]);
  assert.equal(moveShortcut(base, "a", -1, pinned), base);
  assert.equal(moveShortcut(base, "b", 1, pinned), base);
  assert.equal(moveShortcut(base, "apps", -1, pinned), base);
});

test("updateShortcut edita sin cambiar el id", () => {
  const next = updateShortcut(base, "a", { label: "A2", url: "https://a2.com" });
  assert.equal(next[0].id, "a");
  assert.equal(next[0].label, "A2");
  assert.equal(next[1], base[1]);
});
