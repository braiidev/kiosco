import { config } from "../config.js";
import { pageCount, pageSlice } from "./lib/pager.js";
import { formatTime, formatDate } from "./lib/format.js";
import { createStore } from "./lib/store.js";
import { normalizeTodo, addTodo, toggleTodo, removeTodo, updateTodo, filterTodo, todoCounts, removeDone } from "./lib/todo.js";
import { moveFocus, pageFor, nextCell, cycleIndex } from "./lib/nav.js";
import { nearestInDirection } from "./lib/spatial.js";
import { buildUrl, engineById, cycleEngine, normalizeEngines, addEngine, removeEngine, moveEngine, updateEngine, isValidTemplate } from "./lib/search.js";
import {
  normalizeShortcuts, addShortcut, removeShortcut, moveShortcut, updateShortcut, isSafeUrl,
} from "./lib/shortcuts.js";
import { mergeSettings, cssVars, THEME_CSS_VARS } from "./lib/settings.js";
import { ICON_SETS, KNOWN_ICONS, guessIcon, iconUrl, filterCatalog } from "./lib/icons.js";
import { wmoInfo, parseWeather, isFresh, formatTemp, timeAgo, pickLocation, geocodeUrl, parseGeocoding, applyLocation, parseForecast, nextHours, forecastDays } from "./lib/weather.js";
import { normalizeEffect, rainColumns } from "./lib/backdrop.js";
import { normalizeHistory, addEntry, removeEntry } from "./lib/history.js";
import { ICON_CACHE_KEY, iconKey, svgDataUrl, cachePut } from "./lib/iconcache.js";
import { migrateNotes, noteTitle, notePreview, addNote, updateNote, removeNote } from "./lib/notes.js";
import { parseMarkdown, parseInline } from "./lib/markdown.js";

const rail = document.querySelector("#rail");
const dots = document.querySelector("#dots");
const overlay = document.querySelector("#overlay");
const clock = document.querySelector("#clock");
const dateEl = document.querySelector("#date");
const engineSelect = document.querySelector("#engine");
const searchInput = document.querySelector("#search-input");
const weatherEl = document.querySelector("#weather");
const backdrop = document.querySelector("#backdrop");
const gear = document.querySelector("#gear");
const pinned = config.pinned ?? [];
const LITE = new URLSearchParams(location.search).get("lite") === "1";
if (LITE) document.documentElement.classList.add("lite");
const store = createStore();
let shortcuts = normalizeShortcuts(store.get("kiosco.shortcuts")) ?? config.shortcuts;
let engines = normalizeEngines(store.get("kiosco.searchEngines")) ?? config.searchEngines;
let history = normalizeHistory(store.get("kiosco.history", []));
let settings = mergeSettings(
  {
    theme: config.theme,
    layout: config.layout,
    weather: config.weather,
    location: config.location,
    background: config.background,
    widgets: config.widgets,
  },
  store.get("kiosco.settings", {}),
);
let perPage = settings.layout.columns * settings.layout.rows;
let page = 0;
let focus = 0;
let iconCache = store.get(ICON_CACHE_KEY, {}) ?? {};
const iconPending = new Set();

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function inlineNode(text) {
  const frag = document.createDocumentFragment();
  for (const token of parseInline(text)) {
    if (token.type === "text") {
      frag.append(document.createTextNode(token.text));
      continue;
    }
    const node = document.createElement(token.type === "bold" ? "strong" : token.type === "italic" ? "em" : "code");
    node.textContent = token.text;
    frag.append(node);
  }
  return frag;
}

const MD_HELP = [
  ["# Título", "Título grande (## y ### más chicos)"],
  ["**texto**", "Negrita"],
  ["*texto*", "Itálica"],
  ["`texto`", "Código inline"],
  ["- item", "Lista"],
  ["1. item", "Lista numerada"],
  ["- [ ] / - [x]", "Pendiente / hecho"],
  ["> texto", "Cita"],
  ["```", "Bloque de código"],
  ["---", "Separador"],
];

function markdownHelp() {
  const box = el("details", "md-help");
  box.append(el("summary", null, "Formato markdown"));
  for (const [syntax, desc] of MD_HELP) {
    const row = el("div", "md-help-row");
    const code = document.createElement("code");
    code.textContent = syntax;
    row.append(code, el("span", null, desc));
    box.append(row);
  }
  return box;
}

function markdownNode(text) {
  const frag = document.createDocumentFragment();
  for (const block of parseMarkdown(text)) {
    if (block.type === "h") {
      const h = el(block.level === 1 ? "h3" : block.level === 2 ? "h4" : "h5", `md-h${block.level}`);
      h.append(inlineNode(block.text));
      frag.append(h);
    } else if (block.type === "p") {
      const p = el("p", "md-p");
      p.append(inlineNode(block.text));
      frag.append(p);
    } else if (block.type === "ul" || block.type === "ol") {
      const list = el(block.type === "ul" ? "ul" : "ol", block.type === "ul" ? "md-ul" : "md-ol");
      for (const item of block.items) {
        const li = el("li");
        if (typeof item === "object") {
          if (item.checked != null) {
            li.className = "md-check";
            li.append(el("span", "md-box" + (item.checked ? " on" : ""), item.checked ? "✓" : "○"));
          }
          li.append(inlineNode(item.text));
        } else {
          li.append(inlineNode(item));
        }
        list.append(li);
      }
      frag.append(list);
    } else if (block.type === "quote") {
      const quote = el("blockquote", "md-quote");
      quote.append(inlineNode(block.text));
      frag.append(quote);
    } else if (block.type === "code") {
      const pre = el("pre", "md-code");
      const code = document.createElement("code");
      code.textContent = block.text;
      pre.append(code);
      frag.append(pre);
    } else if (block.type === "hr") {
      frag.append(el("hr", "md-hr"));
    }
  }
  return frag;
}

const CATALOG_KEY = "kiosco.iconCatalog";
const CATALOG_TTL = 7 * 24 * 60 * 60 * 1000;
const PICKER_COLS = 8;

function iconByName(name) {
  const span = el("span", "icon");
  const url = iconUrl(name);
  if (!url) {
    span.textContent = "•";
    return span;
  }
  const cached = iconCache[iconKey(name)];
  span.style.setProperty("--icon-url", `url("${cached ? svgDataUrl(cached) : url}")`);
  span.title = name;
  if (!cached) warmIcon(name);
  return span;
}

function warmIcon(name) {
  if (iconPending.has(name)) return;
  iconPending.add(name);
  fetch(iconUrl(name))
    .then((res) => (res.ok ? res.text() : Promise.reject(new Error(String(res.status)))))
    .then((svg) => {
      iconCache = cachePut(iconCache, iconKey(name), svg);
      store.set(ICON_CACHE_KEY, iconCache);
    })
    .catch(() => {
      /* sin red o 429: queda la URL del CDN */
    })
    .finally(() => iconPending.delete(name));
}

function iconNode(item) {
  return iconByName(guessIcon(item));
}

function inlineEdit(node, value, onSave) {
  const input = el("input", "field field--inline");
  input.value = value ?? "";
  node.replaceWith(input);
  input.focus();
  input.select();

  let done = false;
  const finish = (save) => {
    if (done) return;
    done = true;
    const next = input.value.trim();
    input.replaceWith(node);
    node.focus?.();
    if (!save || !next || next === value) return;
    node.textContent = next;
    onSave(next);
  };

  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      finish(true);
    }
    if (e.key === "Escape") {
      e.stopPropagation();
      finish(false);
    }
  });
  input.addEventListener("blur", () => finish(true));
}

async function loadCatalog() {
  const cached = store.get(CATALOG_KEY);
  if (cached?.names?.length && Date.now() - cached.at < CATALOG_TTL) return cached.names;

  const results = await Promise.allSettled(ICON_SETS.map(async (prefix) => {
    const res = await fetch(`https://api.iconify.design/collection?prefix=${prefix}`);
    const data = await res.json();
    const list = Object.values(data.categories ?? {}).flat();
    return [...(data.uncategorized ?? []), ...list].map((name) => `${prefix}:${name}`);
  }));
  const names = results.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
  const unique = [...new Set(names)];
  if (unique.length) store.set(CATALOG_KEY, { at: Date.now(), names: unique });
  return unique.length ? unique : KNOWN_ICONS;
}

function openIconPicker(current, onPick) {
  const wrap = el("div", "picker");
  const filter = el("input", "field");
  filter.placeholder = "Filtrar iconos…";
  filter.setAttribute("aria-label", "Filtrar iconos");
  const status = el("div", "picker-status");
  status.setAttribute("role", "status");
  const spinner = el("span", "spinner");
  spinner.setAttribute("aria-hidden", "true");
  const statusText = el("span", null, "Cargando catálogo");
  status.append(spinner, statusText);
  const grid = el("div", "picker-grid");
  grid.style.gridTemplateColumns = `repeat(${PICKER_COLS}, 1fr)`;
  const count = el("p", "form-caption", "");
  const more = el("button", "btn btn--chip", "Mostrar más");
  more.type = "button";
  let names = KNOWN_ICONS;
  let matches = [];
  let limit = 60;

  const iconColor = encodeURIComponent(
    getComputedStyle(document.documentElement).getPropertyValue("--color-icon").trim() || "#cfcaf2",
  );

  function pickerIcon(name) {
    const img = el("img", "picker-icon");
    img.alt = "";
    img.loading = "lazy";
    img.decoding = "async";
    img.src = iconUrl(name) + `?color=${iconColor}`;
    img.addEventListener("load", () => img.classList.add("ready"), { once: true });
    return img;
  }

  function updateCaption(name) {
    if (!matches.length) {
      count.textContent = "";
      return;
    }
    const visible = Math.min(limit, matches.length);
    count.textContent = name ? `${name} · ${visible} de ${matches.length}` : `${visible} de ${matches.length}`;
  }

  function renderGrid() {
    const focused = document.activeElement?.classList.contains("picker-item")
      ? document.activeElement.title
      : null;
    matches = filterCatalog(names, filter.value);
    const visible = matches.slice(0, limit);
    grid.replaceChildren(...visible.map((name) => {
      const btn = el("button", "picker-item" + (name === current ? " on" : ""));
      btn.type = "button";
      btn.title = name;
      btn.append(pickerIcon(name));
      btn.addEventListener("click", () => onPick(name));
      return btn;
    }));
    if (!matches.length) grid.append(el("p", "pending", "Sin resultados"));
    more.hidden = matches.length <= limit;
    updateCaption(focused);
    if (focused) {
      const again = [...grid.querySelectorAll(".picker-item")].find((b) => b.title === focused);
      (again ?? grid.querySelector(".picker-item"))?.focus();
    }
  }

  filter.addEventListener("input", () => {
    limit = 60;
    renderGrid();
  });
  filter.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowDown" && e.key !== "Enter") return;
    e.preventDefault();
    grid.querySelector(".picker-item")?.focus();
  });
  more.addEventListener("click", () => {
    const before = Math.min(limit, matches.length);
    limit += 60;
    renderGrid();
    grid.querySelectorAll(".picker-item")[before]?.focus();
  });
  more.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowUp") return;
    e.preventDefault();
    [...grid.querySelectorAll(".picker-item")].at(-1)?.focus();
  });

  grid.addEventListener("focusin", (e) => {
    if (e.target.classList.contains("picker-item")) updateCaption(e.target.title);
  });

  grid.addEventListener("keydown", (e) => {
    if (!ARROW_KEYS.includes(e.key)) return;
    e.preventDefault();
    const items = [...grid.querySelectorAll(".picker-item")];
    const i = items.indexOf(e.target);
    if (i === -1) return;
    const lengths = [];
    for (let n = 0; n < items.length; n += PICKER_COLS) lengths.push(Math.min(PICKER_COLS, items.length - n));
    const next = nextCell(lengths, Math.floor(i / PICKER_COLS), i % PICKER_COLS, e.key);
    const target = items[next.r * PICKER_COLS + next.c];
    if (target && target !== e.target) target.focus();
    else if (e.key === "ArrowDown" && !more.hidden) more.focus();
  });

  wrap.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    e.stopPropagation();
    closeOverlay();
  });

  wrap.append(filter, status, grid, count, more);
  showOverlay(panel("Elegir icono", wrap, "↓ o Enter entrar · flechas mover · Enter elegir · Esc volver"));
  filter.focus();
  renderGrid();

  loadCatalog().then((list) => {
    names = list;
    if (list === KNOWN_ICONS) {
      spinner.remove();
      statusText.textContent = "Sin conexión · iconos básicos";
    } else {
      status.hidden = true;
    }
    renderGrid();
  });
}

/* ---------- overlay ---------- */

const FOCUSABLE = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(", ");
const overlayStack = [];
let overlayRestore = null;
let overlaySeq = 0;

function focusables(root) {
  return [...root.querySelectorAll(FOCUSABLE)].filter((n) => n.getClientRects().length > 0);
}

const ARROW_KEYS = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];

function moveSpatial(scope, from, key) {
  const items = focusables(scope);
  if (!items.length) return;
  const i = items.indexOf(from);
  if (i === -1) {
    items[key === "ArrowUp" || key === "ArrowLeft" ? items.length - 1 : 0].focus();
    return;
  }

  let next = -1;
  const local = from.closest?.("[data-nav]");
  if (local && scope.contains(local)) {
    const localItems = focusables(local);
    const li = localItems.indexOf(from);
    if (li !== -1) {
      const localNext = nearestInDirection(localItems.map((n) => n.getBoundingClientRect()), li, key);
      if (localNext !== -1) next = items.indexOf(localItems[localNext]);
      else if (key === "ArrowUp" || key === "ArrowDown") return;
    }
  }
  if (next === -1) {
    next = nearestInDirection(items.map((n) => n.getBoundingClientRect()), i, key);
  }
  if (next === -1 || next === i) return;
  const target = items[next];
  target.focus();
  if (target.classList.contains("tab")) target.click();
}

function focusInitial(root) {
  const target = root.querySelector("[data-autofocus]")
    ?? focusables(root).find((n) => !n.dataset.skipFocus)
    ?? root;
  target.focus?.({ preventScroll: true });
}

function restoreFocus(target) {
  if (target instanceof HTMLElement && target.isConnected && target !== document.body) {
    target.focus({ preventScroll: true });
  } else {
    focusTile();
  }
}

function setBackgroundInert(on) {
  for (const node of document.querySelectorAll("#topbar, .searchrow, .railwrap, .hints")) {
    node.inert = on;
  }
}

function showOverlay(node, { replace = false } = {}) {
  const current = overlay.firstElementChild;
  if (!current) overlayRestore = document.activeElement;
  else if (!replace) overlayStack.push({ node: current, restore: document.activeElement });

  overlay.replaceChildren(node);
  overlay.hidden = false;
  setBackgroundInert(true);

  const title = node.querySelector("h2");
  if (title) {
    if (!title.id) title.id = `overlay-title-${++overlaySeq}`;
    node.setAttribute("aria-labelledby", title.id);
  }
  node.setAttribute("role", "dialog");
  node.setAttribute("aria-modal", "true");
  if (!node.hasAttribute("tabindex")) node.tabIndex = -1;
  focusInitial(node);
}

function closeOverlay() {
  if (overlay.hidden) return;
  const prev = overlayStack.pop();
  if (prev) {
    overlay.replaceChildren(prev.node);
    restoreFocus(prev.restore);
    return;
  }
  overlay.hidden = true;
  overlay.replaceChildren();
  setBackgroundInert(false);
  const target = overlayRestore;
  overlayRestore = null;
  restoreFocus(target);
}

function closeButton() {
  const btn = el("button", "panel-close btn btn--icon", "×");
  btn.type = "button";
  btn.dataset.skipFocus = "true";
  btn.setAttribute("aria-label", "Cerrar");
  btn.addEventListener("click", () => closeOverlay());
  return btn;
}

function panel(title, body, hints = "Esc cerrar") {
  const box = el("section", "panel");
  const head = el("header", "panel-head");
  head.append(el("h2", null, title), closeButton());
  box.append(head, body);
  if (hints) box.append(el("p", "overlay-hints", hints));
  return box;
}

overlay.addEventListener("keydown", (e) => {
  if (e.key !== "Tab") return;
  const top = overlay.firstElementChild;
  if (!top) return;
  const items = focusables(top);
  if (!items.length) {
    e.preventDefault();
    top.focus();
    return;
  }
  const next = cycleIndex(items.indexOf(document.activeElement), items.length, e.shiftKey ? -1 : 1);
  e.preventDefault();
  items[next].focus();
});

const panels = {
  notes() {
    const wrap = el("div", "notes-app");
    const head = el("div", "notes-head");
    const titleEl = el("span", "notes-title");
    const body = el("div", "notes-body");
    const foot = el("div", "notes-foot");
    wrap.append(head, body, foot);

    const raw = store.get("kiosco.notes");
    let notes = migrateNotes(typeof raw === "string" ? raw : null, Array.isArray(raw) ? raw : null);
    if (typeof raw === "string") store.set("kiosco.notes", notes);

    let mode = "list"; // list | view | edit
    let index = 0;
    let activeId = notes[0]?.id ?? null;
    let draft = null;
    let confirmId = null;

    const activeNote = () => notes.find((n) => n.id === activeId) ?? null;
    const currentText = () => draft ?? activeNote()?.text ?? "";
    const persist = () => store.set("kiosco.notes", notes);
    const focusIfMounted = (node) => { if (node && wrap.isConnected) node.focus(); };
    const hints = (text) => el("span", "notes-hint", text);

    function newNote() {
      const id = `n-${Date.now()}`;
      notes = addNote(notes, "", id);
      activeId = id;
      index = 0;
      draft = "";
      mode = "edit";
      paint();
    }

    function openView(i) {
      const note = notes[i];
      if (!note) return;
      index = i;
      activeId = note.id;
      draft = null;
      mode = "view";
      paint();
    }

    function openEdit(i) {
      if (i != null) {
        const note = notes[i];
        if (!note) return;
        index = i;
        activeId = note.id;
      }
      if (!activeNote()) return;
      draft = draft ?? activeNote().text;
      mode = "edit";
      paint();
    }

    function saveDraft() {
      if (!activeNote() || draft == null) return;
      notes = updateNote(notes, activeId, draft);
      persist();
      draft = null;
      mode = "view";
      paint();
    }

    function undoDraft() {
      draft = null;
      paint();
    }

    function deleteNote(id) {
      notes = removeNote(notes, id);
      persist();
      index = Math.min(index, Math.max(0, notes.length - 1));
      activeId = notes[index]?.id ?? null;
      confirmId = null;
      paint();
    }

    function paint() {
      const note = activeNote();
      titleEl.textContent = mode === "list" ? `Notas (${notes.length})` : noteTitle(currentText());
      body.replaceChildren();
      foot.replaceChildren();

      if (mode === "list") {
        const list = el("div", "notes-list");
        list.setAttribute("role", "listbox");
        list.setAttribute("aria-label", "Notas");
        if (!notes.length) list.append(el("p", "pending", "Sin notas · N para crear"));
        notes.forEach((n, i) => {
          const row = el("button", "notes-row");
          row.type = "button";
          row.setAttribute("role", "option");
          row.setAttribute("aria-selected", String(i === index));
          row.append(
            el("span", "notes-row-title", noteTitle(n.text)),
            el("span", "notes-row-preview", notePreview(n.text) || "—"),
          );
          if (confirmId === n.id) row.append(el("span", "notes-confirm", "¿Borrar? Enter sí · Esc no"));
          row.addEventListener("focus", () => { index = i; });
          row.addEventListener("click", () => openView(i));
          list.append(row);
        });
        list.addEventListener("keydown", (e) => {
          if (confirmId) {
            if (e.key === "Enter") {
              e.preventDefault();
              deleteNote(confirmId);
            } else if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              confirmId = null;
              paint();
            }
            return;
          }
          if (e.key === "e" || e.key === "E") { e.preventDefault(); openEdit(index); }
          if (e.key === "x" || e.key === "X") { e.preventDefault(); confirmId = notes[index]?.id ?? null; paint(); }
        });
        body.append(list);

        const add = el("button", "btn btn--chip on", "Nueva nota");
        add.type = "button";
        add.addEventListener("click", newNote);
        foot.append(add, hints("↑↓ mover · Enter abrir · E editar · X borrar · N nueva · Esc cerrar"));
        focusIfMounted(list.querySelectorAll(".notes-row")[index] ?? add);
        return;
      }

      if (!note) {
        mode = "list";
        paint();
        return;
      }

      if (mode === "view") {
        const article = el("article", "md");
        article.dataset.arrows = "scroll";
        article.tabIndex = -1;
        article.append(markdownNode(currentText()));
        body.append(article);
        if (draft != null) {
          const saveBtn = el("button", "btn btn--chip on", "Guardar cambios");
          const undoBtn = el("button", "btn btn--chip", "Deshacer");
          saveBtn.type = undoBtn.type = "button";
          saveBtn.addEventListener("click", saveDraft);
          undoBtn.addEventListener("click", undoDraft);
          foot.append(saveBtn, undoBtn, hints("Ctrl+Enter guardar · Esc descartar"));
        } else {
          foot.append(hints("E editar · Esc volver"));
        }
        focusIfMounted(article);
        return;
      }

      const area = el("textarea", "field notes-area");
      area.placeholder = "Escribí en markdown…";
      area.value = currentText();
      area.addEventListener("input", () => {
        draft = area.value;
        titleEl.textContent = noteTitle(area.value);
      });
      area.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          mode = "view";
          paint();
        }
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          saveDraft();
        }
      });
      body.append(area, markdownHelp());
      foot.append(hints("Esc ver · Ctrl+Enter guardar"));
      focusIfMounted(area);
      area.setSelectionRange?.(area.value.length, area.value.length);
    }

    wrap.addEventListener("keydown", (e) => {
      if (mode === "list" && (e.key === "n" || e.key === "N")) {
        e.preventDefault();
        newNote();
        return;
      }
      if (e.key === "Escape" && mode === "view") {
        e.preventDefault();
        e.stopPropagation();
        draft = null;
        mode = "list";
        paint();
        return;
      }
      if (mode !== "view") return;
      if (e.key === "e" || e.key === "E") { e.preventDefault(); openEdit(); }
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && draft != null) { e.preventDefault(); saveDraft(); }
    });

    paint();
    return wrap;
  },
  todo() {
    const wrap = el("div", "todo-app");
    const filters = el("div", "todo-filters");
    const input = el("input", "field");
    input.placeholder = "Nueva tarea…";
    input.setAttribute("aria-label", "Nueva tarea");
    input.setAttribute("data-autofocus", "");
    const list = el("ul", "todo-list");
    list.setAttribute("role", "listbox");
    list.setAttribute("aria-label", "Tareas");
    const head = el("div", "todo-head");
    const summary = el("span", "todo-summary");
    const clearDone = el("button", "btn btn--chip btn--danger", "Limpiar hechas");
    const undoBtn = el("button", "btn btn--chip", "Deshacer");
    clearDone.type = undoBtn.type = "button";
    head.append(summary, clearDone, undoBtn);

    let items = normalizeTodo(store.get("kiosco.todo", []));
    let filter = "all";
    let cursor = 0;
    let lastAction = null;
    const FILTER_LABELS = { all: "Todas", pending: "Pendientes", done: "Hechas" };

    const save = () => store.set("kiosco.todo", items);
    const newId = () => globalThis.crypto?.randomUUID?.() ?? String(Date.now());
    const visible = () => filterTodo(items, filter);

    function renderList({ focus = false } = {}) {
      const shown = visible();
      const counts = todoCounts(items);
      cursor = Math.min(cursor, Math.max(0, shown.length - 1));
      const frag = document.createDocumentFragment();
      if (!shown.length) {
        frag.append(el("li", "todo-empty pending",
          filter === "pending" ? "Sin pendientes" : filter === "done" ? "Sin hechas" : "Sin tareas"));
      }

      shown.forEach((it, i) => {
        const li = el("li", "todo-item" + (it.done ? " done" : ""));
        li.tabIndex = i === cursor ? 0 : -1;
        li.setAttribute("role", "option");
        li.setAttribute("aria-selected", String(it.done));
        li.setAttribute("aria-label", `${it.text} (${it.done ? "hecha" : "pendiente"})`);

        const box = el("button", "todo-box", it.done ? "✓" : "○");
        box.type = "button";
        box.tabIndex = -1;
        box.setAttribute("aria-label", it.done ? "Marcar pendiente" : "Marcar hecha");
        const text = el("span", "todo-text", it.text);
        const del = el("button", "todo-del", "×");
        del.type = "button";
        del.tabIndex = -1;
        del.setAttribute("aria-label", "Borrar tarea");

        const apply = (next) => {
          cursor = i;
          items = next;
          save();
          renderList({ focus: true });
        };
        box.addEventListener("click", () => apply(toggleTodo(items, it.id)));
        del.addEventListener("click", () => {
          lastAction = items;
          apply(removeTodo(items, it.id));
        });

        li.addEventListener("focus", () => { cursor = i; });
        li.addEventListener("keydown", (e) => {
          if (e.target !== li) return;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            if (!shown.length) return;
            cursor = (cursor + (e.key === "ArrowDown" ? 1 : -1) + shown.length) % shown.length;
            renderList({ focus: true });
          } else if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            apply(toggleTodo(items, it.id));
          } else if (e.key === "e" || e.key === "E") {
            e.preventDefault();
            inlineEdit(text, it.text, (value) => {
              items = updateTodo(items, it.id, value);
              save();
              renderList({ focus: true });
            });
          } else if (e.key === "Delete" || e.key === "Backspace" || e.key === "x" || e.key === "X") {
            e.preventDefault();
            lastAction = items;
            apply(removeTodo(items, it.id));
          }
        });

        li.append(box, text, del);
        frag.append(li);
      });

      list.replaceChildren(frag);
      summary.textContent = counts.pending
        ? `${counts.pending} pendiente${counts.pending === 1 ? "" : "s"}`
        : "Todo listo";
      clearDone.hidden = counts.done === 0;
      undoBtn.hidden = !lastAction;
      for (const chip of filters.children) {
        chip.textContent = `${FILTER_LABELS[chip.dataset.filter]} ${counts[chip.dataset.filter]}`;
        chip.classList.toggle("on", chip.dataset.filter === filter);
      }
      if (focus) list.querySelector(".todo-item[tabindex='0']")?.focus();
    }

    for (const id of ["all", "pending", "done"]) {
      const chip = el("button", "btn btn--chip");
      chip.type = "button";
      chip.dataset.filter = id;
      chip.addEventListener("click", () => {
        filter = id;
        cursor = 0;
        renderList();
      });
      filters.append(chip);
    }

    function undo() {
      if (!lastAction) return;
      items = lastAction;
      lastAction = null;
      save();
      renderList();
    }

    clearDone.addEventListener("click", () => {
      lastAction = items;
      items = removeDone(items);
      save();
      renderList();
    });
    undoBtn.addEventListener("click", undo);
    wrap.addEventListener("keydown", (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "z") return;
      if (e.target.matches("input, textarea")) return;
      e.preventDefault();
      undo();
    });

    input.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      items = addTodo(items, input.value, newId());
      input.value = "";
      cursor = Math.max(0, visible().length - 1);
      save();
      renderList();
    });

    renderList();
    wrap.append(head, filters, input, list);
    return wrap;
  },
  weather() {
    const wrap = el("div", "weather-app");
    const now = el("div", "weather-now");
    const meta = el("p", "weather-meta");
    const age = el("p", "weather-age");
    const status = el("p", "weather-status");
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    const hoursRow = el("div", "weather-hours");
    const daysList = el("div", "weather-days");
    const refresh = el("button", "btn btn--chip", "Refrescar");
    refresh.type = "button";
    refresh.dataset.autofocus = "";

    function paint() {
      if (!weather) {
        now.textContent = "—";
        meta.textContent = "Sin datos";
        age.textContent = "";
        hoursRow.replaceChildren();
        daysList.replaceChildren();
        return;
      }
      const info = wmoInfo(weather.code, weather.isDay);
      now.replaceChildren(iconByName(info.icon), el("span", "weather-temp", formatTemp(weather.temp, settings.weather.unit)));
      meta.textContent = [
        info.label,
        weather.city,
        weather.feels != null ? `ST ${formatTemp(weather.feels, settings.weather.unit)}` : null,
        weather.humidity != null ? `${weather.humidity}% hum` : null,
        weather.wind != null ? `${Math.round(weather.wind)} km/h` : null,
      ].filter(Boolean).join(" · ");
      age.textContent = settings.weather.showAge ? timeAgo(weather.at, Date.now()) : "";

      const forecast = weather.forecast ?? { hourly: [], daily: [] };
      hoursRow.replaceChildren(...nextHours(forecast.hourly, weather.time, settings.weather.forecast?.hours ?? 12).map((h) => {
        const box = el("div", "weather-hour");
        box.append(
          el("span", "hour", h.time.slice(11, 16)),
          iconByName(wmoInfo(h.code ?? 3, true).icon),
          el("span", "temp", formatTemp(h.temp, settings.weather.unit)),
          el("span", "pop", h.pop != null ? `${h.pop}%` : ""),
        );
        return box;
      }));
      daysList.replaceChildren(...forecastDays(forecast.daily, settings.weather.forecast?.days ?? 5).map((d) => {
        const row = el("div", "weather-day");
        row.append(
          el("span", "day", formatDate(new Date(d.date + "T12:00"))),
          iconByName(wmoInfo(d.code ?? 3, true).icon),
          el("span", "temp", `${formatTemp(d.max, settings.weather.unit)} / ${formatTemp(d.min, settings.weather.unit)}`),
          el("span", "pop", d.pop != null ? `${d.pop}%` : ""),
        );
        return row;
      }));
    }

    let resetTimer = 0;
    refresh.addEventListener("click", async () => {
      if (refresh.disabled) return;
      refresh.disabled = true;
      refresh.textContent = "...";
      status.textContent = "";
      const result = await refreshWeather(true);
      refresh.disabled = false;
      clearTimeout(resetTimer);
      if (result === "ok") {
        refresh.textContent = "✓";
        status.textContent = "";
        paint();
        resetTimer = setTimeout(() => { refresh.textContent = "Refrescar"; }, 1200);
      } else {
        refresh.textContent = "Refrescar";
        status.textContent = result === "busy"
          ? "Actualización en curso"
          : navigator.onLine === false ? "Sin conexión" : "No se pudo actualizar";
      }
    });

    paint();
    wrap.append(now, meta, age, status, hoursRow, daysList, refresh);
    const ageTimer = setInterval(() => {
      if (!wrap.isConnected) { clearInterval(ageTimer); return; }
      paint();
    }, 60000);
    return wrap;
  },
};

const PANEL_HINTS = {
  weather: "Enter refrescar · Esc cerrar",
  notes: "",
  todo: "Enter agregar · Esc cerrar",
};

function openPanel(item) {
  const build = panels[item.panel];
  const body = build ? build() : el("p", "pending", "En construcción…");
  const box = panel(item.label, body, PANEL_HINTS[item.panel] ?? "Esc cerrar");
  if (item.panel === "notes") box.classList.add("panel--notes");
  showOverlay(box);
  overlay.querySelector("[data-autofocus]")?.focus();
}

function openFolder(folder) {
  const grid = el("div", "apps-grid");
  for (const child of folder.children) {
    const btn = el("button", "mini");
    btn.type = "button";
    btn.append(iconNode(child), el("span", "label", child.label));
    btn.addEventListener("click", () => openItem(child));
    grid.append(btn);
  }
  showOverlay(panel(folder.label, grid, "Tab apps · Enter abrir · Esc cerrar"));
}

function editorView() {
  const wrap = el("div", "editor");
  const list = el("div", "editor-list");
  const form = el("form", "editor-form");
  const label = el("input", "field");
  const url = el("input", "field");
  const submit = el("button", "btn btn--chip on", "Añadir");
  const reset = el("button", "btn btn--chip", "Restablecer");

  label.placeholder = "Nombre";
  url.placeholder = "https://…";
  submit.type = "submit";
  reset.type = "button";

  function saveShortcuts() {
    store.set("kiosco.shortcuts", shortcuts);
    focus = Math.min(focus, Math.max(0, shortcuts.length - 1));
    page = pageFor(focus, perPage);
    render();
    renderList();
  }

  function renderList() {
    const frag = document.createDocumentFragment();
    for (const item of shortcuts) {
      const isPinned = pinned.includes(item.id);
      const row = el("div", "editor-row nav-row" + (isPinned ? " pinned" : ""));

      const iconBtn = el("button", "btn btn--icon nav-item");
      iconBtn.type = "button";
      iconBtn.append(iconNode(item));
      if (!isPinned) {
        iconBtn.title = "Cambiar icono";
        iconBtn.addEventListener("click", () => openIconPicker(guessIcon(item), (name) => {
          shortcuts = updateShortcut(shortcuts, item.id, { icon: name });
          store.set("kiosco.shortcuts", shortcuts);
          render();
          wrap.dispatchEvent(new Event("kiosco:refresh"));
          closeOverlay();
        }));
      }

      const nameBtn = el("button", "editor-name nav-item", item.label);
      nameBtn.type = "button";
      nameBtn.title = "Editar nombre";
      if (!isPinned) nameBtn.addEventListener("click", () => inlineEdit(nameBtn, item.label, (value) => {
        shortcuts = updateShortcut(shortcuts, item.id, { label: value });
        store.set("kiosco.shortcuts", shortcuts);
        render();
      }));

      const urlBtn = el("button", "editor-url nav-item", item.url ?? item.type);
      urlBtn.type = "button";
      urlBtn.title = "Editar URL";
      if (!isPinned && item.type === "url") urlBtn.addEventListener("click", () => inlineEdit(urlBtn, item.url ?? "", (value) => {
        shortcuts = updateShortcut(shortcuts, item.id, { url: value });
        store.set("kiosco.shortcuts", shortcuts);
        render();
      }));

      row.append(iconBtn, nameBtn, urlBtn);

      if (isPinned) {
        row.append(el("span", "editor-pin", "fijo"));
      } else {
        const up = el("button", "btn btn--ghost nav-item", "←");
        const down = el("button", "btn btn--ghost nav-item", "→");
        const del = el("button", "btn btn--ghost btn--danger nav-item", "×");
        for (const b of [up, down, del]) b.type = "button";
        up.addEventListener("click", () => { shortcuts = moveShortcut(shortcuts, item.id, -1, pinned); saveShortcuts(); });
        down.addEventListener("click", () => { shortcuts = moveShortcut(shortcuts, item.id, 1, pinned); saveShortcuts(); });
        del.addEventListener("click", () => { shortcuts = removeShortcut(shortcuts, item.id, pinned); saveShortcuts(); });
        row.append(up, down, del);
      }
      frag.append(row);
    }
    list.replaceChildren(frag);
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = label.value.trim();
    const target = url.value.trim();
    if (!name || !target) return;
    shortcuts = addShortcut(shortcuts, {
      id: "s-" + Date.now(), label: name, type: "url", url: target,
    }, pinned);
    label.value = "";
    url.value = "";
    saveShortcuts();
  });

  reset.addEventListener("click", () => {
    store.remove("kiosco.shortcuts");
    shortcuts = config.shortcuts;
    focus = 0;
    page = 0;
    render();
    renderList();
  });

  form.append(label, url, submit);
  wrap.addEventListener("kiosco:refresh", renderList);
  renderList();
  wrap.append(list, el("p", "form-caption", "Añadir atajo"), form, reset);
  return wrap;
}

/* ---------- ajustes ---------- */

function applySettings() {
  const root = document.documentElement;
  const vars = cssVars(settings.theme);
  for (const cssVar of THEME_CSS_VARS) {
    if (vars[cssVar] == null) root.style.removeProperty(cssVar);
    else root.style.setProperty(cssVar, vars[cssVar]);
  }
  perPage = settings.layout.columns * settings.layout.rows;
  page = pageFor(focus, perPage);
  rail.style.gridTemplateColumns = `repeat(${settings.layout.columns}, 1fr)`;
  rail.style.gridTemplateRows = `repeat(${settings.layout.rows}, 1fr)`;
}

function saveSettings() {
  store.set("kiosco.settings", {
    theme: settings.theme,
    layout: settings.layout,
    weather: settings.weather,
    location: settings.location,
    background: settings.background,
    widgets: settings.widgets,
  });
  applySettings();
  render();
}

function applyWidgets() {
  weatherEl.hidden = !settings.widgets.weather;
}

function settingRow(label, control, hint) {
  const row = el("div", "settings-row");
  const text = el("div", "settings-label");
  text.append(el("span", "settings-name", label));
  if (hint) text.append(el("span", "settings-hint", hint));
  row.append(text, control);
  return row;
}

function settingsSection(title, ...children) {
  const sec = el("section", "settings-section");
  sec.append(el("h3", "settings-title", title));
  const group = el("div", "settings-group");
  group.append(...children);
  sec.append(group);
  return sec;
}

function switchControl(value, onChange) {
  const btn = el("button", "switch");
  btn.type = "button";
  btn.setAttribute("role", "switch");
  const paint = (v) => {
    btn.setAttribute("aria-checked", String(v));
    btn.classList.toggle("on", v);
  };
  paint(value);
  btn.addEventListener("click", () => {
    const next = btn.getAttribute("aria-checked") !== "true";
    paint(next);
    onChange(next);
  });
  return btn;
}

function segmentedControl(options, value, onChange) {
  const wrap = el("div", "segmented");
  for (const [val, label] of options) {
    const b = el("button", "segment" + (val === value ? " on" : ""), label);
    b.type = "button";
    b.addEventListener("click", () => {
      for (const c of wrap.children) c.classList.toggle("on", c === b);
      onChange(val);
    });
    wrap.append(b);
  }
  return wrap;
}

function rangeControl(min, max, step, value, onInput, format = String) {
  const wrap = el("div", "slider");
  const input = el("input", "range-input");
  input.type = "range";
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.value = String(value);
  const out = el("output", "slider-value", format(value));
  input.addEventListener("input", () => {
    const v = Number(input.value);
    out.textContent = format(v);
    onInput(v);
  });
  wrap.append(input, out);
  return wrap;
}

function numberSelect(from, to, value, onChange) {
  const sel = el("select", "field field--slim");
  for (let n = from; n <= to; n++) {
    const opt = document.createElement("option");
    opt.value = String(n);
    opt.textContent = String(n);
    sel.append(opt);
  }
  sel.value = String(value);
  sel.addEventListener("change", () => onChange(Number(sel.value)));
  return sel;
}

const TABS = [
  ["appearance", "Apariencia"],
  ["shortcuts", "Accesos"],
  ["search", "Búsqueda"],
  ["weather", "Clima"],
  ["widgets", "Widgets"],
];

function openSettings(tab = "appearance") {
  const box = el("section", "panel panel--settings");
  box.dataset.view = "settings";
  const replace = overlay.firstElementChild?.dataset.view === "settings";

  const head = el("header", "settings-head");
  head.append(el("h2", null, "Ajustes"), closeButton());
  const nav = el("nav", "settings-nav");
  nav.dataset.nav = "list";
  nav.setAttribute("role", "tablist");
  nav.setAttribute("aria-orientation", "vertical");
  nav.setAttribute("aria-label", "Secciones de ajustes");
  const content = el("div", "settings-content");
  content.id = "settings-content";
  content.dataset.nav = "content";
  content.setAttribute("role", "tabpanel");
  content.tabIndex = -1;
  const main = el("div", "settings-main");
  main.append(content, el("p", "overlay-hints", "1–5 o ↑↓ sección · Enter entra · Esc vuelve/cierra"));
  const body = el("div", "settings-body");
  body.append(nav, main);
  box.append(head, body);
  const tabButtons = new Map();

  const builders = {
    appearance() {
      const wrap = el("div", "settings-groups");

      const preset = el("select", "field field--slim");
      for (const [id, label] of [
        ["cyber", "Cyberpunk"], ["midnight", "Midnight"], ["ember", "Ember"],
        ["matrix", "Matrix"], ["synthwave", "Synthwave"], ["paper", "Paper"], ["custom", "Custom"],
      ]) {
        const opt = document.createElement("option");
        opt.value = id;
        opt.textContent = label;
        preset.append(opt);
      }
      preset.value = settings.theme.preset ?? "custom";
      preset.addEventListener("change", () => {
        const current = settings.theme;
        if (preset.value !== "custom" && config.themes[preset.value]) {
          settings.theme = {
            ...config.theme,
            ...config.themes[preset.value],
            preset: preset.value,
            fontScale: current.fontScale,
            overlayOpacity: current.overlayOpacity,
          };
        }
        saveSettings();
        selectTab("appearance");
      });

      const colorRow = (label, key) => {
        const input = el("input", "color-input");
        input.type = "color";
        input.value = settings.theme[key] ?? "#000000";
        const hex = el("code", "color-value", input.value);
        input.addEventListener("input", () => {
          settings.theme[key] = input.value;
          settings.theme.preset = "custom";
          preset.value = "custom";
          hex.textContent = input.value;
          saveSettings();
        });
        const controls = el("div", "color-control");
        controls.append(input, hex);
        return settingRow(label, controls);
      };

      const bg = el("select", "field field--slim");
      for (const [value, label] of [
        ["aurora", "Aurora"], ["sweep", "Cortina"], ["rain", "Lluvia digital"],
        ["grid", "Grid synthwave"], ["scanlines", "Scanlines"], ["none", "Ninguno"],
      ]) {
        const opt = document.createElement("option");
        opt.value = value;
        opt.textContent = label;
        bg.append(opt);
      }
      bg.value = normalizeEffect(settings.background.effect);
      bg.addEventListener("change", () => {
        settings.background.effect = bg.value;
        saveSettings();
        setBackdrop(bg.value);
      });

      wrap.append(
        settingsSection("Tema",
          settingRow("Tema", preset),
          settingRow("Fondo animado", bg),
        ),
        settingsSection("Colores",
          colorRow("Acento", "accent"),
          colorRow("Secundario", "accent2"),
          colorRow("Terciario", "accent3"),
          colorRow("Fondo", "bg"),
        ),
        settingsSection("Tipografía e interfaz",
          settingRow("Escala tipográfica", rangeControl(0.8, 1.4, 0.05, settings.theme.fontScale, (v) => {
            settings.theme.fontScale = v;
            saveSettings();
          }, (v) => `${v.toFixed(2)}×`)),
          settingRow("Transparencia de overlays", rangeControl(0.3, 1, 0.05, settings.theme.overlayOpacity, (v) => {
            settings.theme.overlayOpacity = v;
            saveSettings();
          }, (v) => `${Math.round(v * 100)}%`)),
        ),
        settingsSection("Layout",
          settingRow("Columnas", numberSelect(2, 6, settings.layout.columns, (v) => {
            settings.layout.columns = v;
            saveSettings();
          })),
          settingRow("Filas", numberSelect(1, 3, settings.layout.rows, (v) => {
            settings.layout.rows = v;
            saveSettings();
          })),
        ),
      );

      const reset = el("button", "btn btn--chip btn--danger", "Restablecer ajustes");
      reset.type = "button";
      reset.addEventListener("click", () => {
        store.remove("kiosco.settings");
        settings = mergeSettings({
          theme: config.theme,
          layout: config.layout,
          weather: config.weather,
          location: config.location,
          background: config.background,
          widgets: config.widgets,
        }, {});
        focus = 0;
        page = 0;
        applySettings();
        applyWidgets();
        setBackdrop(settings.background.effect);
        render();
        selectTab("appearance");
        tabButtons.get("appearance")?.focus();
      });
      const actions = el("div", "settings-actions");
      actions.append(reset);
      wrap.append(actions);
      return wrap;
    },

    shortcuts() {
      return editorView();
    },

    search() {
      const wrap = el("div", "settings-groups");
      const sel = el("select", "field field--slim");
      sel.addEventListener("change", () => {
        engineSelect.value = sel.value;
        store.set("kiosco.engine", sel.value);
      });

      const list = el("div", "editor-list");
      const renderEngines = () => {
        const frag = document.createDocumentFragment();
        for (const eng of engines) {
          const row = el("div", "editor-row nav-row");

          const name = el("button", "editor-name nav-item", eng.label);
          name.type = "button";
          name.title = "Editar nombre";
          name.addEventListener("click", () => inlineEdit(name, eng.label, (value) => {
            engines = updateEngine(engines, eng.id, { label: value });
            saveEngines();
          }));

          const tpl = el("button", "editor-url nav-item", eng.template);
          tpl.type = "button";
          tpl.title = "Editar template";
          tpl.addEventListener("click", () => inlineEdit(tpl, eng.template, (value) => {
            if (!isValidTemplate(value)) {
              renderEngines();
              return;
            }
            engines = updateEngine(engines, eng.id, { template: value });
            saveEngines();
          }));

          const up = el("button", "btn btn--ghost nav-item", "←");
          const down = el("button", "btn btn--ghost nav-item", "→");
          const del = el("button", "btn btn--ghost btn--danger nav-item", "×");
          for (const b of [up, down, del]) b.type = "button";
          del.disabled = engines.length <= 1;
          up.addEventListener("click", () => { engines = moveEngine(engines, eng.id, -1); saveEngines(); renderEngines(); });
          down.addEventListener("click", () => { engines = moveEngine(engines, eng.id, 1); saveEngines(); renderEngines(); });
          del.addEventListener("click", () => { engines = removeEngine(engines, eng.id); saveEngines(); renderEngines(); });

          row.append(name, tpl, up, down, del);
          frag.append(row);
        }
        list.replaceChildren(frag);

        sel.replaceChildren(...engines.map((eng) => {
          const opt = document.createElement("option");
          opt.value = eng.id;
          opt.textContent = eng.label;
          return opt;
        }));
        sel.value = engineSelect.value;
      };

      const form = el("form", "editor-form");
      const label = el("input", "field");
      label.placeholder = "Nombre";
      const tpl = el("input", "field");
      tpl.placeholder = "https://…/search?q={q}";
      const add = el("button", "btn btn--chip on", "Añadir");
      add.type = "submit";
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const next = addEngine(engines, { label: label.value, template: tpl.value });
        if (next === engines) return;
        engines = next;
        saveEngines();
        label.value = "";
        tpl.value = "";
        renderEngines();
      });
      form.append(label, tpl, add);

      const reset = el("button", "btn btn--chip", "Restablecer motores");
      reset.type = "button";
      reset.addEventListener("click", () => {
        store.remove("kiosco.searchEngines");
        engines = config.searchEngines;
        saveEngines();
        selectTab("search");
        tabButtons.get("search")?.focus();
      });

      wrap.append(
        settingsSection("Motor activo", settingRow("Motor", sel)),
        settingsSection("Motores", list),
        settingsSection("Añadir buscador", form),
      );
      const actions = el("div", "settings-actions");
      actions.append(reset);
      wrap.append(actions);
      renderEngines();
      return wrap;
    },

    weather() {
      const wrap = el("div", "settings-groups");

      const ttl = el("select", "field field--slim");
      for (const [min, text] of [[10, "10 min"], [15, "15 min"], [30, "30 min"], [60, "1 h"], [120, "2 h"], [1440, "1 día"]]) {
        const opt = document.createElement("option");
        opt.value = String(min);
        opt.textContent = text;
        ttl.append(opt);
      }
      ttl.value = String(settings.weather.ttlMin);
      ttl.addEventListener("change", () => {
        settings.weather.ttlMin = Number(ttl.value);
        saveSettings();
        applyWeatherSettings();
      });

      const age = switchControl(settings.weather.showAge, (v) => {
        settings.weather.showAge = v;
        saveSettings();
      });

      const unit = segmentedControl([["c", "°C"], ["f", "°F"]], settings.weather.unit ?? "c", (v) => {
        settings.weather.unit = v;
        saveSettings();
        renderWeather();
      });

      const cityInput = el("input", "field field--slim");
      cityInput.placeholder = "Buenos Aires";
      const cityBtn = el("button", "btn btn--chip", "Buscar");
      cityBtn.type = "button";
      const cityControls = el("span", "inline-controls");
      cityControls.append(cityInput, cityBtn);
      const cityRow = settingRow(
        "Ciudad",
        cityControls,
        `${settings.location.city} (${settings.location.lat}, ${settings.location.lon})`,
      );
      const geoResults = el("div", "geo-results");

      const searchCity = async () => {
        const url = geocodeUrl(cityInput.value);
        if (!url) return;
        geoResults.replaceChildren(el("p", "pending", "Buscando…"));
        try {
          const res = await fetchWithTimeout(url, 8000);
          const places = parseGeocoding(await res.json());
          if (!places.length) {
            geoResults.replaceChildren(el("p", "pending", "Sin resultados"));
            return;
          }
          geoResults.replaceChildren(...places.map((place) => {
            const btn = el("button", "btn btn--chip", [place.city, place.admin1, place.country].filter(Boolean).join(", "));
            btn.type = "button";
            btn.addEventListener("click", () => {
              settings.location = applyLocation(settings.location, place);
              store.remove("kiosco.geo");
              saveSettings();
              refreshWeather(true);
              selectTab("weather");
              tabButtons.get("weather")?.focus();
            });
            return btn;
          }));
        } catch {
          geoResults.replaceChildren(el("p", "pending", "Error de red"));
        }
      };
      cityBtn.addEventListener("click", searchCity);
      cityInput.addEventListener("keydown", (e) => {
        if (e.key !== "Enter") return;
        e.preventDefault();
        searchCity();
      });

      const ip = switchControl(settings.location.useIp, (v) => {
        settings.location.useIp = v;
        store.remove("kiosco.geo");
        saveSettings();
        refreshWeather(true);
      });

      wrap.append(
        settingsSection("Datos",
          settingRow("Refresco automático", ttl),
          settingRow("Mostrar edad del dato", age),
          settingRow("Unidad", unit),
        ),
        settingsSection("Ubicación",
          cityRow,
          geoResults,
          settingRow("Ubicación por IP", ip),
        ),
      );

      const reset = el("button", "btn btn--chip btn--danger", "Restablecer clima");
      reset.type = "button";
      reset.addEventListener("click", () => {
        settings.weather = { ...config.weather };
        settings.location = { ...config.location };
        store.remove("kiosco.geo");
        saveSettings();
        applyWeatherSettings();
        refreshWeather(true);
        selectTab("weather");
        tabButtons.get("weather")?.focus();
      });
      const actions = el("div", "settings-actions");
      actions.append(reset);
      wrap.append(actions);

      return wrap;
    },

    widgets() {
      const wrap = el("div", "settings-groups");
      const toggle = (label, hint, key) => settingRow(label, switchControl(settings.widgets[key], (v) => {
        settings.widgets[key] = v;
        saveSettings();
        applyWidgets();
      }), hint);
      wrap.append(settingsSection("Topbar y overlays",
        toggle("Clima en topbar", "Muestra el clima actual junto al reloj.", "weather"),
        toggle("Historial de búsquedas", "Habilita la vista H y el acceso al historial.", "history"),
      ));
      return wrap;
    },
  };

  TABS.forEach(([id, label], i) => {
    const b = el("button", "tab");
    b.type = "button";
    b.id = `settings-tab-${id}`;
    b.setAttribute("role", "tab");
    b.setAttribute("aria-controls", content.id);
    b.append(el("span", "tab-key", String(i + 1)), label);
    let viaEnter = false;
    b.addEventListener("keydown", (e) => { if (e.key === "Enter") viaEnter = true; });
    b.addEventListener("blur", () => { viaEnter = false; });
    b.addEventListener("click", () => {
      const enter = viaEnter;
      viaEnter = false;
      selectTab(id);
      if (enter) focusFirstInContent();
    });
    nav.append(b);
    tabButtons.set(id, b);
  });

  function focusFirstInContent() {
    const first = focusables(content)[0];
    if (first) first.focus();
    else content.focus();
  }

  function selectTab(id) {
    tab = id;
    for (const [tid, btn] of tabButtons) {
      const on = tid === id;
      btn.classList.toggle("on", on);
      btn.setAttribute("aria-selected", String(on));
      btn.tabIndex = on ? 0 : -1;
    }
    content.setAttribute("aria-labelledby", `settings-tab-${id}`);
    content.replaceChildren(builders[id]?.() ?? el("p", "pending", "En construcción…"));
    content.scrollTop = 0;
  }

  box.addEventListener("keydown", (e) => {
    if (e.target.matches("textarea, [contenteditable]")) return;
    if (e.target.matches("input") && !["range", "color", "checkbox", "radio"].includes(e.target.type)) return;
    const n = Number(e.key);
    if (!Number.isInteger(n) || n < 1 || n > TABS.length) return;
    e.preventDefault();
    selectTab(TABS[n - 1][0]);
    tabButtons.get(tab)?.focus();
  });

  selectTab(tab);
  showOverlay(box, { replace });
  tabButtons.get(tab)?.focus();
}

function openItem(item) {
  if (item.type === "url") {
    if (isSafeUrl(item.url)) window.open(item.url, "_blank", "noopener");
  } else if (item.type === "folder") {
    openFolder(item);
  } else if (item.type === "panel") {
    openPanel(item);
  } else if (item.type === "action" && item.action === "add") {
    openSettings("shortcuts");
  }
}

overlay.addEventListener("click", (e) => {
  if (e.target === overlay) closeOverlay();
});

gear.addEventListener("click", () => openSettings());
const openWeather = () => openPanel({ label: "Clima", panel: "weather" });
weatherEl.addEventListener("click", openWeather);
weatherEl.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" && e.key !== " ") return;
  e.preventDefault();
  openWeather();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && document.fullscreenElement) return;
  if (e.key === "Escape") {
    if (!overlay.hidden && document.activeElement?.closest?.(".settings-content")) {
      overlay.querySelector(".settings-nav .tab.on")?.focus();
      return;
    }
    if (!overlay.hidden && document.activeElement?.closest?.(".todo-list")) {
      (overlay.querySelector(".todo-filters .on") ?? overlay.querySelector(".todo-filters button"))?.focus();
      return;
    }
    if (e.target.matches?.("input, textarea, select, [contenteditable]")) {
      const field = e.target;
      const box = field.closest(".panel");
      field.blur();
      if (!overlay.hidden) {
        const next = [...(box ?? overlay).querySelectorAll("button, input, select, textarea")]
          .find((n) => n !== field && n.getClientRects().length);
        if (next) next.focus();
        else box?.focus();
      } else {
        focusTile();
      }
      return;
    }
    closeOverlay();
    return;
  }
  if (e.target.matches?.("input, textarea, select, [contenteditable]")) {
    const vertical = e.key === "ArrowUp" || e.key === "ArrowDown";
    if (!vertical || !e.target.closest?.(".settings-content") || e.target.matches("textarea, [contenteditable]")) return;
  }

  if (!overlay.hidden) {
    if (ARROW_KEYS.includes(e.key) && !e.defaultPrevented) {
      if (e.target.closest?.("[data-arrows='scroll']")) return;
      e.preventDefault();
      moveSpatial(overlay.firstElementChild, e.target, e.key);
    }
    return;
  }

  if (e.key === "f" || e.key === "F") {
    toggleFullscreen();
    return;
  }

  if (e.key === "e" || e.key === "E") {
    openSettings("shortcuts");
    return;
  }

  if (e.key === "g" || e.key === "G") {
    openSettings();
    return;
  }

  if (e.key === "s" || e.key === "S") {
    openSettings("search");
    return;
  }

  if (e.key === "w" || e.key === "W") {
    if (settings.widgets.weather) openPanel({ label: "Clima", panel: "weather" });
    return;
  }

  if (e.key === "h" || e.key === "H") {
    if (settings.widgets.history) openHistory();
    return;
  }

  if (e.key === "/") {
    e.preventDefault();
    searchInput.focus();
    return;
  }

  if (ARROW_KEYS.includes(e.key)) {
    const activeEl = document.activeElement;
    if (!activeEl?.closest(".rail") && activeEl !== document.body) return;
    e.preventDefault();
    const nextFocus = moveFocus(focus, shortcuts.length, e.key, settings.layout.columns);
    const nextPage = pageFor(nextFocus, perPage);
    focus = nextFocus;
    if (nextPage === page) {
      focusTile();
    } else {
      page = nextPage;
      render();
    }
  }
});

/* ---------- rail ---------- */

function renderTile(item) {
  const tile = el("article", "tile");
  if (item.type === "action") tile.classList.add("add");
  tile.tabIndex = 0;
  tile.setAttribute("role", "button");
  tile.setAttribute("aria-label", item.label);
  tile.append(iconNode(item), el("span", "label", item.label));
  tile.addEventListener("click", () => openItem(item));
  tile.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    openItem(item);
  });
  return tile;
}

function renderDots(pages) {
  const frag = document.createDocumentFragment();
  for (let i = 0; i < pages; i++) {
    const dot = el("span", "dot" + (i === page ? " on" : ""));
    frag.append(dot);
  }
  dots.replaceChildren(frag);
}

function focusTile() {
  const target = rail.children[focus - page * perPage];
  for (const tile of rail.children) tile.classList.remove("focused");
  if (!target) return;
  target.classList.add("focused");
  if (overlay.hidden) target.focus({ preventScroll: true });
}

function render() {
  const pages = pageCount(shortcuts.length, perPage);
  rail.replaceChildren(...pageSlice(shortcuts, page, perPage).map(renderTile));
  renderDots(pages);
  focusTile();
}

rail.addEventListener("focusin", (e) => {
  const i = [...rail.children].indexOf(e.target);
  if (i !== -1) focus = page * perPage + i;
});

async function toggleFullscreen() {
  if (document.fullscreenElement) {
    document.exitFullscreen?.().catch(() => {});
    return;
  }
  try {
    await document.documentElement.requestFullscreen?.();
    await navigator.keyboard?.lock?.(["Escape"]);
  } catch {
    /* sin soporte o sin gesto del usuario */
  }
}

document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement) navigator.keyboard?.unlock?.();
});

function renderEngineSelect() {
  const current = engineSelect.value || store.get("kiosco.engine", config.defaultEngine);
  engineSelect.replaceChildren(...engines.map((eng) => {
    const opt = document.createElement("option");
    opt.value = eng.id;
    opt.textContent = eng.label;
    return opt;
  }));
  const resolved = engineById(engines, current, config.defaultEngine);
  engineSelect.value = resolved ? resolved.id : "";
}

function saveEngines() {
  store.set("kiosco.searchEngines", engines);
  renderEngineSelect();
  if (!engines.some((e) => e.id === engineSelect.value) && engines[0]) {
    engineSelect.value = engines[0].id;
    store.set("kiosco.engine", engines[0].id);
  }
}

function openHistory() {
  const wrap = el("div", "history-view");
  const list = el("div", "history-list");
  list.tabIndex = 0;
  list.setAttribute("role", "listbox");
  list.setAttribute("aria-label", "Búsquedas recientes");
  const actions = el("div", "history-actions");
  const clear = el("button", "btn btn--chip", "Limpiar historial");
  clear.type = "button";
  actions.append(clear);
  let index = 0;

  function useEntry(entry) {
    searchInput.value = entry.q;
    if (engines.some((e) => e.id === entry.engine)) engineSelect.value = entry.engine;
    closeOverlay();
    searchInput.focus();
  }

  function renderList() {
    clear.disabled = !history.length;
    if (!history.length) {
      list.removeAttribute("aria-activedescendant");
      list.replaceChildren(el("p", "pending", "Sin búsquedas"));
      return;
    }
    index = Math.min(index, history.length - 1);
    list.setAttribute("aria-activedescendant", `history-opt-${index}`);
    list.replaceChildren(...history.map((entry, i) => {
      const row = el("div", "history-row" + (i === index ? " on" : ""));
      row.id = `history-opt-${i}`;
      row.setAttribute("role", "option");
      row.setAttribute("aria-selected", String(i === index));
      row.append(
        el("span", "history-engine", engineById(engines, entry.engine)?.label ?? entry.engine),
        el("span", "history-query", entry.q),
      );
      const del = el("button", "history-x", "×");
      del.type = "button";
      del.tabIndex = -1;
      del.setAttribute("aria-label", `Borrar búsqueda ${entry.q}`);
      del.addEventListener("click", (e) => {
        e.stopPropagation();
        history = removeEntry(history, entry.q);
        store.set("kiosco.history", history);
        renderList();
      });
      row.append(del);
      row.addEventListener("click", () => useEntry(entry));
      return row;
    }));
  }

  list.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!history.length) return;
      index = (index + (e.key === "ArrowDown" ? 1 : -1) + history.length) % history.length;
      renderList();
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      if (history[index]) useEntry(history[index]);
      return;
    }
    if (e.key === "x" || e.key === "X") {
      e.preventDefault();
      if (!history[index]) return;
      history = removeEntry(history, history[index].q);
      store.set("kiosco.history", history);
      renderList();
      return;
    }
    if (e.key === "l" || e.key === "L") {
      e.preventDefault();
      history = [];
      store.remove("kiosco.history");
      renderList();
      return;
    }
    if (e.key === "h" || e.key === "H") {
      e.preventDefault();
      closeOverlay();
    }
  });

  clear.addEventListener("click", () => {
    history = [];
    store.remove("kiosco.history");
    renderList();
  });

  renderList();
  wrap.append(list, actions);
  showOverlay(panel("Historial", wrap, "↑↓ mover · Enter buscar · X borrar · L limpiar · H/Esc cerrar"));
  list.focus();
}

function initSearch() {
  renderEngineSelect();
  const saved = engineById(
    engines,
    store.get("kiosco.engine", config.defaultEngine),
    config.defaultEngine,
  );
  if (saved) engineSelect.value = saved.id;

  engineSelect.addEventListener("change", () => store.set("kiosco.engine", engineSelect.value));

  searchInput.addEventListener("keydown", (e) => {
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const next = cycleEngine(engines, engineSelect.value, e.key === "ArrowDown" ? 1 : -1);
      if (!next) return;
      engineSelect.value = next;
      store.set("kiosco.engine", next);
      return;
    }
    if (e.key !== "Enter") return;
    const engine = engineById(engines, engineSelect.value, config.defaultEngine);
    const url = engine ? buildUrl(engine.template, searchInput.value) : null;
    if (!url) return;
    history = addEntry(history, { q: searchInput.value, engine: engine.id }, 8);
    store.set("kiosco.history", history);
    window.open(url, "_blank", "noopener");
  });
}

/* ---------- clima ---------- */

let weather = store.get("kiosco.weather", null);
let weatherBusy = false;
let weatherTtl = (settings.weather.ttlMin ?? 15) * 60 * 1000;
let weatherTimer = null;

async function fetchWithTimeout(url, ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function resolveLocation() {
  const base = { lat: settings.location.lat, lon: settings.location.lon, city: settings.location.city };
  if (!settings.location.useIp) return base;

  const cached = store.get("kiosco.geo", null);
  if (cached && Date.now() - cached.at < 24 * 60 * 60 * 1000) return cached;

  try {
    const res = await fetchWithTimeout("https://free.freeipapi.com/api/v1/json", 5000);
    const loc = { ...pickLocation(await res.json(), base), at: Date.now() };
    store.set("kiosco.geo", loc);
    return loc;
  } catch {
    return base;
  }
}

function renderWeather() {
  if (!weather) {
    weatherEl.replaceChildren(el("span", "temp", "—"));
    return;
  }
  const info = wmoInfo(weather.code, weather.isDay);
  weatherEl.replaceChildren(
    iconByName(info.icon),
    el("span", "temp", formatTemp(weather.temp, settings.weather.unit)),
    el("small", null, weather.city ?? ""),
  );
  weatherEl.title = `${info.label} · ${timeAgo(weather.at, Date.now())}`;
}

async function refreshWeather(force = false) {
  if (weatherBusy) return "busy";
  weatherBusy = true;
  try {
    const loc = await resolveLocation();
    const samePlace = weather?.lat === loc.lat && weather?.lon === loc.lon;
    if (!force && samePlace && isFresh(weather.at, Date.now(), weatherTtl)) return "fresh";

    const hours = settings.weather.forecast?.hours ?? 12;
    const days = settings.weather.forecast?.days ?? 5;
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${loc.lat}&longitude=${loc.lon}`
      + "&current=temperature_2m,apparent_temperature,weather_code,is_day,relative_humidity_2m,wind_speed_10m"
      + "&hourly=temperature_2m,weather_code,precipitation_probability"
      + "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max"
      + `&forecast_hours=${hours}&forecast_days=${days}`
      + "&timezone=auto";
    const res = await fetchWithTimeout(url, settings.weather.timeoutMs ?? 10000);
    const data = await res.json();
    const parsed = parseWeather(data);
    if (!parsed) return "error";
    weather = {
      ...parsed,
      forecast: parseForecast(data),
      city: loc.city,
      lat: loc.lat,
      lon: loc.lon,
      at: Date.now(),
    };
    store.set("kiosco.weather", weather);
    renderWeather();
    return "ok";
  } catch {
    /* conserva el último dato */
    return "error";
  } finally {
    weatherBusy = false;
  }
}

function applyWeatherSettings() {
  weatherTtl = (settings.weather.ttlMin ?? 15) * 60 * 1000;
  clearInterval(weatherTimer);
  weatherTimer = setInterval(() => refreshWeather(), weatherTtl);
}

/* ---------- fondo ---------- */

let rainStop = null;

function startRain(container) {
  const canvas = document.createElement("canvas");
  container.append(canvas);
  const ctx = canvas.getContext("2d");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const color = getComputedStyle(document.documentElement)
    .getPropertyValue("--color-primary").trim() || "#00f0ff";
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const frameMs = 1000 / 30;
  let raf = 0;
  let last = -Infinity;
  let drops = [];

  function size() {
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drops = Array.from({ length: rainColumns(window.innerWidth) }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      speed: 2 + Math.random() * 4,
      len: 8 + Math.random() * 18,
    }));
  }

  function draw(ts = 0) {
    raf = 0;
    if (ts - last >= frameMs) {
      last = ts;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      ctx.strokeStyle = color;
      ctx.globalAlpha = .35;
      ctx.lineWidth = 1.5;
      for (const d of drops) {
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x, d.y + d.len);
        ctx.stroke();
        d.y += d.speed;
        if (d.y > window.innerHeight) {
          d.y = -d.len;
          d.x = Math.random() * window.innerWidth;
        }
      }
    }
    if (!reduce && !document.hidden) raf = requestAnimationFrame(draw);
  }

  function onVisibility() {
    if (!document.hidden && !raf && !reduce) raf = requestAnimationFrame(draw);
  }

  size();
  window.addEventListener("resize", size);
  document.addEventListener("visibilitychange", onVisibility);
  draw();

  return () => {
    cancelAnimationFrame(raf);
    raf = 0;
    window.removeEventListener("resize", size);
    document.removeEventListener("visibilitychange", onVisibility);
    canvas.remove();
  };
}

function setBackdrop(effect) {
  rainStop?.();
  rainStop = null;
  backdrop.replaceChildren();
  backdrop.className = "backdrop";
  const valid = LITE ? "none" : normalizeEffect(effect);
  if (valid !== "none") backdrop.classList.add(`backdrop--${valid}`);
  if (valid === "rain") rainStop = startRain(backdrop);
}

/* ---------- reloj ---------- */

function tick() {
  const now = new Date();
  const time = formatTime(now);
  if (clock.textContent !== time) {
    clock.textContent = time;
    dateEl.textContent = formatDate(now);
    if (weather) {
      weatherEl.title = `${wmoInfo(weather.code, weather.isDay).label} · ${timeAgo(weather.at, Date.now())}`;
    }
  }
}

tick();
setInterval(tick, 1000);

initSearch();
applySettings();
applyWidgets();
setBackdrop(settings.background.effect);
render();

renderWeather();
refreshWeather();
applyWeatherSettings();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).catch(() => {
      /* file:// o navegador sin soporte */
    });
  });
}
