import test from "node:test";
import assert from "node:assert/strict";
import {
  buildUrl, engineById, isValidTemplate, normalizeEngines, addEngine,
  removeEngine, moveEngine, updateEngine, cycleEngine,
} from "../js/lib/search.js";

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

const engines = [
  { id: "google", label: "Google", template: google },
  { id: "youtube", label: "YouTube", template: "https://youtube.com/results?search_query={q}" },
];

test("isValidTemplate exige {q} y http(s)", () => {
  assert.equal(isValidTemplate(google), true);
  assert.equal(isValidTemplate("https://x.com"), false);
  assert.equal(isValidTemplate("ftp://x.com/{q}"), false);
  assert.equal(isValidTemplate(null), false);
});

test("normalizeEngines filtra inválidos y devuelve null si no sirve", () => {
  assert.equal(normalizeEngines(null), null);
  assert.equal(normalizeEngines([]), null);
  assert.deepEqual(
    normalizeEngines([engines[0], { id: "x", label: "X", template: "nope" }, null]),
    [engines[0]],
  );
});

test("addEngine valida, genera id del nombre y evita duplicados", () => {
  const next = addEngine([], { label: "  Brave Search ", template: "https://search.brave.com/search?q={q}" });
  assert.deepEqual(next.map((e) => e.id), ["brave-search"]);
  assert.equal(addEngine(next, { label: "brave search", template: "https://x.com/?q={q}" }), next);
  assert.equal(addEngine(next, { label: "", template: google }), next);
  assert.equal(addEngine(next, { label: "X", template: "https://x.com" }), next);
});

test("removeEngine nunca deja la lista vacía", () => {
  const one = [engines[0]];
  assert.equal(removeEngine(one, "google"), one);
  assert.deepEqual(removeEngine(engines, "google").map((e) => e.id), ["youtube"]);
});

test("moveEngine respeta los bordes", () => {
  assert.deepEqual(moveEngine(engines, "youtube", -1).map((e) => e.id), ["youtube", "google"]);
  assert.equal(moveEngine(engines, "google", -1), engines);
  assert.equal(moveEngine(engines, "youtube", 1), engines);
});

test("updateEngine rechaza templates inválidos", () => {
  assert.equal(updateEngine(engines, "google", { template: "sin-q" }), engines);
  const next = updateEngine(engines, "google", { label: "G", template: "https://g.com/?q={q}" });
  assert.equal(next[0].label, "G");
  assert.equal(next[0].id, "google");
  assert.equal(next[1], engines[1]);
});

test("cycleEngine cicla circular e ignora ids desconocidos", () => {
  assert.equal(cycleEngine(engines, "google", 1), "youtube");
  assert.equal(cycleEngine(engines, "youtube", 1), "google");
  assert.equal(cycleEngine(engines, "youtube", -1), "google");
  assert.equal(cycleEngine(engines, "nope", 1), "google");
  assert.equal(cycleEngine([], "x", 1), null);
});
