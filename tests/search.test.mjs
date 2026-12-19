import test from "node:test";
import assert from "node:assert/strict";
import { buildUrl, engineById } from "../js/lib/search.js";

const google = "https://www.google.com/search?q={q}";

test("buildUrl reemplaza y escapa la query", () => {
  assert.equal(buildUrl(google, "hola mundo"), "https://www.google.com/search?q=hola%20mundo");
  assert.equal(
    buildUrl(google, "búsqueda & café?"),
    "https://www.google.com/search?q=b%C3%BAsqueda%20%26%20caf%C3%A9%3F",
  );
});

test("buildUrl ignora vacíos y templates sin {q}", () => {
  assert.equal(buildUrl(google, "   "), null);
  assert.equal(buildUrl(google, ""), null);
  assert.equal(buildUrl("https://x.com", "algo"), null);
  assert.equal(buildUrl(null, "algo"), null);
});

test("engineById resuelve por id, fallback y primero", () => {
  const engines = [
    { id: "google", template: google },
    { id: "youtube", template: "https://youtube.com/results?search_query={q}" },
  ];
  assert.equal(engineById(engines, "youtube", "google").id, "youtube");
  assert.equal(engineById(engines, "nope", "google").id, "google");
  assert.equal(engineById(engines, "nope", "nope2").id, "google");
  assert.equal(engineById([], "x", "y"), null);
});
