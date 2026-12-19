import test from "node:test";
import assert from "node:assert/strict";
import { iconKey, svgDataUrl, cachePut } from "../js/lib/iconcache.js";

test("iconKey distingue nombre y color", () => {
  assert.equal(iconKey("lucide:sun"), "lucide:sun");
  assert.equal(iconKey("lucide:sun", "#fff"), "lucide:sun|#fff");
  assert.equal(iconKey(null, null), "");
});

test("svgDataUrl escapa el SVG", () => {
  const url = svgDataUrl('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
  assert.ok(url.startsWith("data:image/svg+xml,"));
  assert.ok(!url.includes('"'));
  assert.equal(decodeURIComponent(url.slice("data:image/svg+xml,".length)), '<svg xmlns="http://www.w3.org/2000/svg"></svg>');
});

test("cachePut ignora basura y no muta", () => {
  const base = { a: "<svg>a</svg>" };
  assert.equal(cachePut(base, "b", "no es svg"), base);
  assert.equal(cachePut(base, "", "<svg>b</svg>"), base);
  assert.deepEqual(base, { a: "<svg>a</svg>" });
});

test("cachePut mueve al final y recorta al máximo", () => {
  let cache = {};
  for (const k of ["a", "b", "c"]) cache = cachePut(cache, k, `<svg>${k}</svg>`, 3);
  cache = cachePut(cache, "a", "<svg>a2</svg>", 3);
  assert.deepEqual(Object.keys(cache), ["b", "c", "a"]);
  assert.equal(cache.a, "<svg>a2</svg>");

  cache = cachePut(cache, "d", "<svg>d</svg>", 3);
  assert.deepEqual(Object.keys(cache), ["c", "a", "d"]);
});
