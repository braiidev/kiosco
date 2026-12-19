import test from "node:test";
import assert from "node:assert/strict";
import { mergeSettings, cssVars } from "../js/lib/settings.js";

test("mergeSettings mantiene defaults y aplica overrides por sección", () => {
  const defaults = { theme: { accent: "#0ff", fontScale: 1 }, layout: { columns: 4, rows: 2 } };
  assert.deepEqual(mergeSettings(defaults, {}), defaults);
  assert.deepEqual(
    mergeSettings(defaults, { theme: { accent: "#f0f" }, layout: { columns: 5 } }),
    { theme: { accent: "#f0f", fontScale: 1 }, layout: { columns: 5, rows: 2 } },
  );
});

test("mergeSettings tolera null/undefined", () => {
  assert.deepEqual(mergeSettings(null, null), { theme: {}, layout: {} });
  const d = { theme: { accent: "#0ff" }, layout: { columns: 4 } };
  assert.deepEqual(mergeSettings(d, null), d);
  assert.deepEqual(mergeSettings(null, { theme: { accent: "#abc" } }).theme.accent, "#abc");
});

test("cssVars mapea solo claves conocidas", () => {
  assert.deepEqual(cssVars({ accent: "#0ff", fontScale: 1.2, desconocida: "x" }), {
    "--accent": "#0ff",
    "--font-scale": "1.2",
  });
  assert.deepEqual(cssVars(), {});
});
