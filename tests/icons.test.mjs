import test from "node:test";
import assert from "node:assert/strict";
import {
  slugify, guessIcon, iconUrl, filterCatalog, KNOWN_ICONS,
} from "../js/lib/icons.js";

test("slugify normaliza acentos, espacios y símbolos", () => {
  assert.equal(slugify("YouTube"), "youtube");
  assert.equal(slugify("  Google Drive "), "google-drive");
  assert.equal(slugify("búsqueda & café"), "busqueda-cafe");
  assert.equal(slugify(null), "");
});

test("guessIcon deduce por hostname antes que por label", () => {
  assert.equal(guessIcon({ label: "algo", url: "https://www.youtube.com" }), "simple-icons:youtube");
  assert.equal(guessIcon({ label: "algo", url: "https://mail.google.com" }), "simple-icons:gmail");
  assert.equal(guessIcon({ label: "algo", url: "https://drive.google.com" }), "simple-icons:googledrive");
  assert.equal(guessIcon({ label: "algo", url: "https://calendar.google.com" }), "simple-icons:googlecalendar");
  assert.equal(guessIcon({ label: "algo", url: "https://web.whatsapp.com" }), "simple-icons:whatsapp");
});

test("guessIcon respeta un icono elegido a mano", () => {
  assert.equal(guessIcon({ label: "YouTube", icon: "lucide:play" }), "lucide:play");
});

test("guessIcon cae a lucide:globe si no conoce el nombre", () => {
  assert.equal(guessIcon({ label: "Mi sitio raro", url: "https://mi-sitio-raro.dev" }), "lucide:globe");
});

test("guessIcon usa alias de apps internas", () => {
  assert.equal(guessIcon({ label: "Notas" }), "lucide:notebook-pen");
  assert.equal(guessIcon({ label: "Añadir atajo" }), "lucide:plus");
});

test("iconUrl arma la URL de Iconify y valida nombres", () => {
  assert.equal(
    iconUrl("simple-icons:youtube"),
    "https://api.iconify.design/simple-icons/youtube.svg",
  );
  assert.equal(iconUrl("sin-set"), null);
  assert.equal(iconUrl(null), null);
});

test("filterCatalog filtra sin acentos ni mayúsculas", () => {
  const names = ["simple-icons:youtube", "lucide:notebook-pen", "lucide:list-checks"];
  assert.deepEqual(filterCatalog(names, "you"), ["simple-icons:youtube"]);
  assert.deepEqual(filterCatalog(names, "notas"), []);
  assert.deepEqual(filterCatalog(names, "Notebook"), ["lucide:notebook-pen"]);
  assert.equal(filterCatalog(names, "").length, 3);
  assert.ok(KNOWN_ICONS.includes("simple-icons:google"));
});
