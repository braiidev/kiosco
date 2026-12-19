import { config } from "../config.js";
import { pageCount, pageSlice } from "./lib/pager.js";
import { formatTime, formatDate } from "./lib/format.js";
import { createStore } from "./lib/store.js";
import { normalizeTodo, addTodo, toggleTodo, removeTodo, filterTodo } from "./lib/todo.js";
import { moveFocus, pageFor } from "./lib/nav.js";
import { buildUrl, engineById } from "./lib/search.js";
import {
  normalizeShortcuts, addShortcut, removeShortcut, moveShortcut, updateShortcut,
} from "./lib/shortcuts.js";
import { mergeSettings, cssVars } from "./lib/settings.js";

const rail = document.querySelector("#rail");
const dots = document.querySelector("#dots");
const overlay = document.querySelector("#overlay");
const clock = document.querySelector("#clock");
const dateEl = document.querySelector("#date");
const engineSelect = document.querySelector("#engine");
const searchInput = document.querySelector("#search-input");
const gear = document.querySelector("#gear");
const pinned = config.pinned ?? [];
const store = createStore();
let shortcuts = normalizeShortcuts(store.get("kiosco.shortcuts")) ?? config.shortcuts;
let settings = mergeSettings(
  { theme: config.theme, layout: config.layout },
  store.get("kiosco.settings", {}),
);
let perPage = settings.layout.columns * settings.layout.rows;
let page = 0;
let focus = 0;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

const GLYPHS = {
  apps: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/></svg>',
  add: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  notes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19h4L19 9l-4-4L5 15v4Z"/><path d="M13 7l4 4"/></svg>',
  todo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4 7l2 2 3-4M4 15l2 2 3-4"/><path d="M13 8h7M13 16h7"/></svg>',
  weather: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="9" cy="9" r="3"/><path d="M9 3v1M3 9h1M5 5l.7.7M13 5l-.7.7"/><path d="M8 19h9a3 3 0 0 0 0-6 4 4 0 0 0-7.6 1"/></svg>',
};

function faviconUrl(item) {
  if (item.favicon) return item.favicon;
  if (item.type !== "url") return null;
  try {
    return new URL(item.url).origin + "/favicon.ico";
  } catch {
    return null;
  }
}

function iconNode(item) {
  if (item.glyph && GLYPHS[item.glyph]) {
    const span = el("span", "icon");
    span.innerHTML = GLYPHS[item.glyph];
    return span;
  }
  const url = faviconUrl(item);
  if (url) {
    const img = el("img", "favicon");
    img.src = url;
    img.alt = "";
    img.addEventListener("error", () => img.replaceWith(el("span", "icon", item.icon ?? "•")), { once: true });
    return img;
  }
  return el("span", "icon", item.icon ?? "•");
}

/* ---------- overlay ---------- */

function closeOverlay() {
  overlay.hidden = true;
  overlay.replaceChildren();
  focusTile();
}

function panel(title, body) {
  const box = el("section", "panel");
  box.append(el("h2", null, title), body);
  return box;
}

function showOverlay(node) {
  overlay.replaceChildren(node);
  overlay.hidden = false;
}

const panels = {
  notes() {
    const area = el("textarea", "notes-area");
    area.placeholder = "Escribí acá…";
    area.value = store.get("kiosco.notes", "");
    area.addEventListener("input", () => store.set("kiosco.notes", area.value));
    return area;
  },
  todo() {
    const wrap = el("div", "todo-app");
    const filters = el("div", "todo-filters");
    const input = el("input", "todo-input");
    input.placeholder = "Nueva tarea…";
    const list = el("ul", "todo-list");

    let items = normalizeTodo(store.get("kiosco.todo", []));
    let filter = "all";

    const save = () => store.set("kiosco.todo", items);
    const newId = () => globalThis.crypto?.randomUUID?.() ?? String(Date.now());

    function renderList() {
      const frag = document.createDocumentFragment();
      for (const it of filterTodo(items, filter)) {
        const li = el("li", "todo-item" + (it.done ? " done" : ""));
        const box = el("button", "todo-box", it.done ? "✓" : "○");
        const text = el("span", "todo-text", it.text);
        const del = el("button", "todo-del", "×");
        box.type = del.type = "button";
        box.addEventListener("click", () => {
          items = toggleTodo(items, it.id);
          save();
          renderList();
        });
        del.addEventListener("click", () => {
          items = removeTodo(items, it.id);
          save();
          renderList();
        });
        li.append(box, text, del);
        frag.append(li);
      }
      list.replaceChildren(frag);
    }

    for (const [id, label] of [["all", "Todas"], ["pending", "Pendientes"], ["done", "Hechas"]]) {
      const chip = el("button", "chip" + (id === filter ? " on" : ""), label);
      chip.type = "button";
      chip.dataset.filter = id;
      chip.addEventListener("click", () => {
        filter = id;
        for (const c of filters.children) c.classList.toggle("on", c.dataset.filter === filter);
        renderList();
      });
      filters.append(chip);
    }

    input.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      items = addTodo(items, input.value, newId());
      input.value = "";
      save();
      renderList();
    });

    renderList();
    wrap.append(filters, input, list);
    return wrap;
  },
};

function openPanel(item) {
  const build = panels[item.panel];
  const body = build ? build() : el("p", "pending", "En construcción…");
  showOverlay(panel(item.label, body));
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
  showOverlay(panel(folder.label, grid));
}

function openEditor() {
  const wrap = el("div", "editor");
  const list = el("div", "editor-list");
  const form = el("form", "editor-form");
  const label = el("input", "todo-input");
  const url = el("input", "todo-input");
  const submit = el("button", "chip on", "Agregar");
  const reset = el("button", "chip", "Restablecer");
  let editingId = null;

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

  function startEdit(item) {
    editingId = item.id;
    label.value = item.label;
    url.value = item.url ?? "";
    submit.textContent = "Guardar";
    label.focus();
  }

  function cancelEdit() {
    editingId = null;
    label.value = "";
    url.value = "";
    submit.textContent = "Agregar";
  }

  function renderList() {
    const frag = document.createDocumentFragment();
    for (const item of shortcuts) {
      const isPinned = pinned.includes(item.id);
      const row = el("div", "editor-row" + (isPinned ? " pinned" : ""));
      row.append(
        iconNode(item),
        el("span", "editor-name", item.label),
        el("span", "editor-url", item.url ?? item.type),
      );

      if (isPinned) {
        row.append(el("span", "editor-pin", "fijo"));
      } else {
        const up = el("button", "mini-btn", "←");
        const down = el("button", "mini-btn", "→");
        const edit = el("button", "mini-btn", "✎");
        const del = el("button", "mini-btn danger", "×");
        for (const b of [up, down, edit, del]) b.type = "button";
        up.addEventListener("click", () => { shortcuts = moveShortcut(shortcuts, item.id, -1, pinned); saveShortcuts(); });
        down.addEventListener("click", () => { shortcuts = moveShortcut(shortcuts, item.id, 1, pinned); saveShortcuts(); });
        edit.addEventListener("click", () => startEdit(item));
        del.addEventListener("click", () => { shortcuts = removeShortcut(shortcuts, item.id, pinned); saveShortcuts(); });
        row.append(up, down, edit, del);
      }
      frag.append(row);
    }
    list.replaceChildren(frag);
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = label.value.trim();
    if (!name) return;
    const target = url.value.trim();

    if (editingId) {
      const patch = { label: name };
      if (target) patch.url = target;
      shortcuts = updateShortcut(shortcuts, editingId, patch);
      cancelEdit();
    } else {
      if (!target) return;
      shortcuts = addShortcut(shortcuts, {
        id: "s-" + Date.now(), label: name, icon: "↗", type: "url", url: target,
      }, pinned);
    }
    saveShortcuts();
  });

  reset.addEventListener("click", () => {
    store.remove("kiosco.shortcuts");
    shortcuts = config.shortcuts;
    cancelEdit();
    saveShortcuts();
  });

  form.append(label, url, submit, reset);
  renderList();
  wrap.append(list, form);

  const box = panel("Editar accesos", wrap);
  box.classList.add("wide");
  showOverlay(box);
}

/* ---------- ajustes ---------- */

function applySettings() {
  const root = document.documentElement;
  for (const [cssVar, value] of Object.entries(cssVars(settings.theme))) {
    root.style.setProperty(cssVar, value);
  }
  perPage = settings.layout.columns * settings.layout.rows;
  page = pageFor(focus, perPage);
  rail.style.gridTemplateColumns = `repeat(${settings.layout.columns}, 1fr)`;
  rail.style.gridTemplateRows = `repeat(${settings.layout.rows}, 1fr)`;
}

function saveSettings() {
  store.set("kiosco.settings", { theme: settings.theme, layout: settings.layout });
  applySettings();
  render();
}

function settingRow(label, control) {
  const row = el("div", "settings-row");
  row.append(el("span", null, label), control);
  return row;
}

function rangeControl(min, max, step, value, onInput) {
  const input = el("input", "range-input");
  input.type = "range";
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.value = String(value);
  input.addEventListener("input", () => onInput(Number(input.value)));
  return input;
}

function numberSelect(from, to, value, onChange) {
  const sel = el("select", "todo-input slim");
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
  ["widgets", "Widgets"],
];

function openSettings(tab = "appearance") {
  const box = el("section", "panel wide");
  const tabs = el("div", "tabs");
  const content = el("div", "settings-content");

  const builders = {
    appearance() {
      const wrap = el("div", "settings-rows");

      const accent = el("input", "color-input");
      accent.type = "color";
      accent.value = settings.theme.accent;
      accent.addEventListener("input", () => {
        settings.theme.accent = accent.value;
        saveSettings();
      });

      wrap.append(
        settingRow("Acento", accent),
        settingRow("Escala tipográfica", rangeControl(0.8, 1.4, 0.05, settings.theme.fontScale, (v) => {
          settings.theme.fontScale = v;
          saveSettings();
        })),
        settingRow("Transparencia de overlays", rangeControl(0.3, 1, 0.05, settings.theme.overlayOpacity, (v) => {
          settings.theme.overlayOpacity = v;
          saveSettings();
        })),
        settingRow("Columnas", numberSelect(2, 6, settings.layout.columns, (v) => {
          settings.layout.columns = v;
          saveSettings();
        })),
        settingRow("Filas", numberSelect(1, 3, settings.layout.rows, (v) => {
          settings.layout.rows = v;
          saveSettings();
        })),
      );

      const reset = el("button", "chip danger", "Restablecer ajustes");
      reset.type = "button";
      reset.addEventListener("click", () => {
        store.remove("kiosco.settings");
        settings = mergeSettings({ theme: config.theme, layout: config.layout }, {});
        focus = 0;
        page = 0;
        applySettings();
        render();
        renderContent();
      });
      wrap.append(reset);
      return wrap;
    },

    shortcuts() {
      const wrap = el("div", "settings-actions");
      const edit = el("button", "chip on", "Editar accesos");
      const reset = el("button", "chip", "Restablecer accesos");
      edit.type = reset.type = "button";
      edit.addEventListener("click", () => openEditor());
      reset.addEventListener("click", () => {
        store.remove("kiosco.shortcuts");
        shortcuts = config.shortcuts;
        focus = 0;
        page = 0;
        render();
      });
      wrap.append(edit, reset);
      return wrap;
    },

    search() {
      const wrap = el("div", "settings-rows");
      const sel = el("select", "todo-input slim");
      for (const eng of config.searchEngines) {
        const opt = document.createElement("option");
        opt.value = eng.id;
        opt.textContent = eng.label;
        sel.append(opt);
      }
      sel.value = engineSelect.value;
      sel.addEventListener("change", () => {
        engineSelect.value = sel.value;
        store.set("kiosco.engine", sel.value);
      });
      wrap.append(settingRow("Motor por defecto", sel));

      for (const eng of config.searchEngines) {
        const row = el("div", "settings-row");
        row.append(el("span", null, eng.label), el("span", "engine-template", eng.template));
        wrap.append(row);
      }
      return wrap;
    },

    widgets() {
      return el("p", "pending", "En construcción…");
    },
  };

  function renderTabs() {
    tabs.replaceChildren(...TABS.map(([id, label]) => {
      const b = el("button", "tab" + (id === tab ? " on" : ""), label);
      b.type = "button";
      b.addEventListener("click", () => {
        tab = id;
        renderTabs();
        renderContent();
      });
      return b;
    }));
  }

  function renderContent() {
    content.replaceChildren(builders[tab]?.() ?? el("p", "pending", "En construcción…"));
  }

  renderTabs();
  renderContent();
  box.append(el("h2", null, "Ajustes"), tabs, content);
  showOverlay(box);
}

function openItem(item) {
  if (item.type === "url") {
    if (item.url) window.location.href = item.url;
  } else if (item.type === "folder") {
    openFolder(item);
  } else if (item.type === "panel") {
    openPanel(item);
  } else if (item.type === "action" && item.action === "add") {
    openEditor();
  }
}

overlay.addEventListener("click", (e) => {
  if (e.target === overlay) closeOverlay();
});

gear.addEventListener("click", () => openSettings());

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    closeOverlay();
    return;
  }
  if (!overlay.hidden) return;

  if (e.key === "f" || e.key === "F") {
    toggleFullscreen();
    return;
  }

  if (e.key === "e" || e.key === "E") {
    openEditor();
    return;
  }

  if (e.key === "g" || e.key === "G") {
    openSettings();
    return;
  }

  if (e.key === "/" && !e.target.matches("input, textarea, select")) {
    e.preventDefault();
    searchInput.focus();
    return;
  }

  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) {
    if (e.target.matches("input, textarea")) return;
    e.preventDefault();
    focus = moveFocus(focus, shortcuts.length, e.key, settings.layout.columns);
    page = pageFor(focus, perPage);
    render();
    return;
  }

  if (e.key === "Enter" && document.activeElement?.classList.contains("tile")) {
    openItem(shortcuts[focus]);
  }
});

/* ---------- rail ---------- */

function renderTile(item) {
  const tile = el("article", "tile");
  if (item.type === "action") tile.classList.add("add");
  tile.tabIndex = 0;
  tile.append(iconNode(item), el("span", "label", item.label));
  tile.addEventListener("click", () => openItem(item));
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

function toggleFullscreen() {
  if (document.fullscreenElement) {
    document.exitFullscreen();
  } else {
    const req = document.documentElement.requestFullscreen?.();
    if (req) req.catch(() => {});
  }
}

function initSearch() {
  for (const eng of config.searchEngines) {
    const opt = document.createElement("option");
    opt.value = eng.id;
    opt.textContent = eng.label;
    engineSelect.append(opt);
  }

  const saved = engineById(
    config.searchEngines,
    store.get("kiosco.engine", config.defaultEngine),
    config.defaultEngine,
  );
  if (saved) engineSelect.value = saved.id;

  engineSelect.addEventListener("change", () => store.set("kiosco.engine", engineSelect.value));

  searchInput.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    const engine = engineById(config.searchEngines, engineSelect.value, config.defaultEngine);
    const url = engine ? buildUrl(engine.template, searchInput.value) : null;
    if (url) window.location.href = url;
  });
}

/* ---------- reloj ---------- */

function tick() {
  const now = new Date();
  clock.textContent = formatTime(now);
  dateEl.textContent = formatDate(now);
}

tick();
setInterval(tick, 1000);

initSearch();
applySettings();
render();
