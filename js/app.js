import { config } from "../config.js";
import { pageCount, pageSlice } from "./lib/pager.js";
import { formatTime, formatDate } from "./lib/format.js";
import { createStore } from "./lib/store.js";

const rail = document.querySelector("#rail");
const dots = document.querySelector("#dots");
const overlay = document.querySelector("#overlay");
const clock = document.querySelector("#clock");
const dateEl = document.querySelector("#date");
const perPage = config.layout.columns * config.layout.rows;
const store = createStore();
const page = 0;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

/* ---------- overlay ---------- */

function closeOverlay() {
  overlay.hidden = true;
  overlay.replaceChildren();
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
    btn.append(el("span", "icon", child.icon), el("span", "label", child.label));
    btn.addEventListener("click", () => openItem(child));
    grid.append(btn);
  }
  showOverlay(panel(folder.label, grid));
}

function openItem(item) {
  if (item.type === "url") {
    window.location.href = item.url;
  } else if (item.type === "folder") {
    openFolder(item);
  } else if (item.type === "panel") {
    openPanel(item);
  }
}

overlay.addEventListener("click", (e) => {
  if (e.target === overlay) closeOverlay();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeOverlay();
});

/* ---------- rail ---------- */

function renderTile(item) {
  const tile = el("article", "tile");
  if (item.type === "action") tile.classList.add("add");
  tile.tabIndex = 0;
  tile.append(el("span", "icon", item.icon), el("span", "label", item.label));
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

function render() {
  const pages = pageCount(config.shortcuts.length, perPage);
  rail.replaceChildren(...pageSlice(config.shortcuts, page, perPage).map(renderTile));
  renderDots(pages);
}

rail.style.gridTemplateColumns = `repeat(${config.layout.columns}, 1fr)`;
rail.style.gridTemplateRows = `repeat(${config.layout.rows}, 1fr)`;

/* ---------- reloj ---------- */

function tick() {
  const now = new Date();
  clock.textContent = formatTime(now);
  dateEl.textContent = formatDate(now);
}

tick();
setInterval(tick, 1000);

render();
