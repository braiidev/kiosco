import test from "node:test";
import assert from "node:assert/strict";
import { parseMarkdown, parseInline } from "../js/lib/markdown.js";

test("parseInline separa bold, italic y code", () => {
  assert.deepEqual(parseInline("a **b** *c* `d` e"), [
    { type: "text", text: "a " },
    { type: "bold", text: "b" },
    { type: "text", text: " " },
    { type: "italic", text: "c" },
    { type: "text", text: " " },
    { type: "code", text: "d" },
    { type: "text", text: " e" },
  ]);
});

test("parseInline deja el texto tal cual si no cierra", () => {
  assert.deepEqual(parseInline("**sin cerrar"), [{ type: "text", text: "**sin cerrar" }]);
  assert.deepEqual(parseInline(""), []);
});

test("encabezados, hr y párrafos", () => {
  assert.deepEqual(parseMarkdown("# A\n## B\n### C\n---\ntexto\nlinea"), [
    { type: "h", level: 1, text: "A" },
    { type: "h", level: 2, text: "B" },
    { type: "h", level: 3, text: "C" },
    { type: "hr" },
    { type: "p", text: "texto\nlinea" },
  ]);
});

test("listas con y sin checkbox", () => {
  assert.deepEqual(parseMarkdown("- uno\n- [x] dos\n- [ ] tres"), [
    {
      type: "ul",
      items: [
        { text: "uno", checked: null },
        { text: "dos", checked: true },
        { text: "tres", checked: false },
      ],
    },
  ]);
  assert.deepEqual(parseMarkdown("1. a\n2. b"), [{ type: "ol", items: ["a", "b"] }]);
});

test("quote y bloque de código", () => {
  assert.deepEqual(parseMarkdown("> hola\n> mundo"), [{ type: "quote", text: "hola\nmundo" }]);
  assert.deepEqual(parseMarkdown("```\nconst a = 1;\n```\nfín"), [
    { type: "code", text: "const a = 1;" },
    { type: "p", text: "fín" },
  ]);
});

test("vacío y texto suelto", () => {
  assert.deepEqual(parseMarkdown(""), []);
  assert.deepEqual(parseMarkdown("solo texto"), [{ type: "p", text: "solo texto" }]);
});
