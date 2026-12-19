import test from "node:test";
import assert from "node:assert/strict";
import { pad2, formatTime, formatDate } from "../js/lib/format.js";

test("pad2 rellena a dos dígitos", () => {
  assert.equal(pad2(3), "03");
  assert.equal(pad2(21), "21");
});

test("formatTime usa HH:MM 24h", () => {
  assert.equal(formatTime(new Date(2026, 11, 18, 21, 47)), "21:47");
  assert.equal(formatTime(new Date(2026, 0, 2, 5, 3)), "05:03");
  assert.equal(formatTime(new Date(2026, 0, 2, 0, 0)), "00:00");
});

test("formatDate usa es-AR corto (dow d mon)", () => {
  assert.equal(formatDate(new Date(2026, 11, 18)), "vie 18 dic");
  assert.equal(formatDate(new Date(2026, 0, 4)), "dom 4 ene");
});
