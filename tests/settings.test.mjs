import test from "node:test";
import assert from "node:assert/strict";
import { mergeSettings, cssVars, THEME_CSS_VARS } from "../js/lib/settings.js";

test("mergeSettings mantiene defaults y aplica overrides por sección", () => {
  const defaults = {
    theme: { accent: "#0ff", fontScale: 1 },
    layout: { columns: 4, rows: 2 },
    weather: { ttlMin: 15 },
    location: { city: "CABA", lat: -34.6 },
    background: { effect: "aurora" },
    widgets: { history: true },
  };
  assert.deepEqual(mergeSettings(defaults, {}), defaults);

  const merged = mergeSettings(defaults, {
    theme: { accent: "#f0f" },
    layout: { columns: 5 },
    weather: { ttlMin: 30 },
    location: { useIp: true },
    background: { effect: "rain" },
    widgets: { weather: false },
  });
  assert.deepEqual(merged.theme, { accent: "#f0f", fontScale: 1 });
  assert.deepEqual(merged.layout, { columns: 5, rows: 2 });
  assert.deepEqual(merged.weather, { ttlMin: 30 });
  assert.deepEqual(merged.location, { city: "CABA", lat: -34.6, useIp: true });
  assert.deepEqual(merged.background, { effect: "rain" });
  assert.deepEqual(merged.widgets, { history: true, weather: false });
});

test("mergeSettings tolera null/undefined", () => {
  assert.deepEqual(mergeSettings(null, null), {
    theme: {}, layout: {}, weather: {}, location: {}, background: {}, widgets: {},
  });
  const d = { theme: { accent: "#0ff" } };
  assert.deepEqual(mergeSettings(d, null).theme, d.theme);
  assert.equal(mergeSettings(null, { weather: { ttlMin: 10 } }).weather.ttlMin, 10);
});

test("THEME_CSS_VARS cubre todas las variables mapeadas y sin repetir", () => {
  assert.ok(THEME_CSS_VARS.includes("--color-primary"));
  assert.ok(THEME_CSS_VARS.includes("--surface-1"));
  assert.equal(new Set(THEME_CSS_VARS).size, THEME_CSS_VARS.length);
});

test("cssVars mapea solo claves conocidas", () => {
  assert.deepEqual(cssVars({ accent: "#0ff", fontScale: 1.2, desconocida: "x" }), {
    "--color-primary": "#0ff",
    "--font-scale": "1.2",
  });
  assert.deepEqual(cssVars({ accent3: "#abc", glowA: "#111", surface1: "#222", overlay: "1 2 3" }), {
    "--color-tertiary": "#abc",
    "--glow-a": "#111",
    "--surface-1": "#222",
    "--overlay-rgb": "1 2 3",
  });
  assert.deepEqual(cssVars(), {});
});
