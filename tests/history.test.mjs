import test from "node:test";
import assert from "node:assert/strict";
import { normalizeHistory, addEntry, removeEntry } from "../js/lib/history.js";

test("normalizeHistory filtra basura", () => {
  assert.deepEqual(normalizeHistory(null), []);
  assert.deepEqual(normalizeHistory("x"), []);
  assert.deepEqual(
    normalizeHistory([
      { q: "  hola  ", engine: "google", at: 1 },
      { q: "   " },
      null,
      { q: "sin engine" },
    ]),
    [
      { q: "hola", engine: "google", at: 1 },
      { q: "sin engine", engine: "google", at: 0 },
    ],
  );
});

test("addEntry deduplica por query, actualiza motor y ordena último primero", () => {
  const list = addEntry([], { q: "kiosco", engine: "google", at: 1 });
  const next = addEntry(list, { q: "clima", engine: "youtube", at: 2 });
  assert.deepEqual(next.map((e) => e.q), ["clima", "kiosco"]);

  const dedup = addEntry(next, { q: "KIOSCO", engine: "wikipedia", at: 3 });
  assert.deepEqual(dedup.map((e) => e.q), ["KIOSCO", "clima"]);
  assert.equal(dedup[0].engine, "wikipedia");
});

test("addEntry ignora vacíos y respeta el máximo", () => {
  const list = [{ q: "a", engine: "google", at: 1 }];
  assert.equal(addEntry(list, { q: "  " }), list);

  let capped = [];
  for (let i = 0; i < 12; i++) capped = addEntry(capped, { q: `q${i}`, engine: "google" }, 5);
  assert.equal(capped.length, 5);
  assert.equal(capped[0].q, "q11");
});

test("removeEntry borra por query sin distinguir mayúsculas", () => {
  const list = [
    { q: "Kiosco", engine: "google", at: 2 },
    { q: "clima", engine: "youtube", at: 1 },
  ];
  assert.deepEqual(removeEntry(list, "kiosco").map((e) => e.q), ["clima"]);
  assert.deepEqual(removeEntry(list, "nada"), list);
});
