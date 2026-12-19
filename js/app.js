import { config } from "../config.js";
import { pageCount, pageSlice } from "./lib/pager.js";
import { formatTime, formatDate } from "./lib/format.js";

const rail = document.querySelector("#rail");
const dots = document.querySelector("#dots");
const clock = document.querySelector("#clock");
const dateEl = document.querySelector("#date");
const perPage = config.layout.columns * config.layout.rows;
const page = 0;

function renderTile(item) {
  const el = document.createElement("article");
  el.className = "tile";
  if (item.type === "action") el.classList.add("add");
  el.tabIndex = 0;

  const icon = document.createElement("span");
  icon.className = "icon";
  icon.textContent = item.icon;

  const label = document.createElement("span");
  label.className = "label";
  label.textContent = item.label;

  el.append(icon, label);
  return el;
}

function renderDots(pages) {
  const frag = document.createDocumentFragment();
  for (let i = 0; i < pages; i++) {
    const dot = document.createElement("span");
    dot.className = "dot" + (i === page ? " on" : "");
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

function tick() {
  const now = new Date();
  clock.textContent = formatTime(now);
  dateEl.textContent = formatDate(now);
}

tick();
setInterval(tick, 1000);

render();
