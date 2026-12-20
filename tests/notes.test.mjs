import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeNotes, migrateNotes, noteTitle, notePreview, addNote, updateNote, removeNote,
} from "../js/lib/notes.js";

test("normalizeNotes filtra basura", () => {
  assert.deepEqual(normalizeNotes(null), []);
  assert.deepEqual(normalizeNotes("x"), []);
  assert.deepEqual(
    normalizeNotes([{ id: "a", text: "hola", updatedAt: 5 }, { text: "sin id" }, null, { id: "c" }]),
    [
      { id: "a", text: "hola", updatedAt: 5 },
      { id: "n-1", text: "sin id", updatedAt: 0 },
    ],
  );
});

test("migrateNotes convierte el textarea viejo a la primera nota", () => {
  assert.deepEqual(migrateNotes("hola", null), [{ id: "legacy", text: "hola", updatedAt: 0 }]);
  assert.deepEqual(migrateNotes("   ", null), []);
  const existing = [{ id: "a", text: "x", updatedAt: 1 }];
  assert.deepEqual(migrateNotes("hola", existing), existing);
});

test("noteTitle usa la primera línea y limpia marcadores", () => {
  assert.equal(noteTitle("# Comprar\nresto"), "Comprar");
  assert.equal(noteTitle("- item"), "item");
  assert.equal(noteTitle("1. paso"), "paso");
  assert.equal(noteTitle("\n\n  hola  \n"), "hola");
  assert.equal(noteTitle(""), "Sin título");
  assert.equal(noteTitle("x".repeat(200)).length, 80);
});

test("notePreview une el resto en una línea y limpia marcadores", () => {
  assert.equal(notePreview("# T\nuno\n\ndos"), "uno dos");
  assert.equal(notePreview("solo título"), "");
  assert.equal(notePreview("# T\n- [x] uno\n**dos**"), "uno dos");
});

test("add/update/remove no mutan la lista", () => {
  const base = [{ id: "a", text: "x", updatedAt: 1 }];
  const added = addNote(base, "nueva", "b", 2);
  assert.deepEqual(added, [{ id: "b", text: "nueva", updatedAt: 2 }, ...base]);
  assert.equal(base.length, 1);

  const updated = updateNote(added, "a", "y", 3);
  assert.deepEqual(updated[1], { id: "a", text: "y", updatedAt: 3 });
  assert.equal(updated[0].text, "nueva");

  assert.deepEqual(removeNote(updated, "b"), [{ id: "a", text: "y", updatedAt: 3 }]);
  assert.equal(updated.length, 2);
});
