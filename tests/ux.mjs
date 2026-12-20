// Verificación de UX en navegador real (Playwright).
// Uso: npm run ux
import { spawn } from "node:child_process";
import { chromium } from "playwright";

const port = 20000 + Math.floor(Math.random() * 20000);
const base = `http://127.0.0.1:${port}`;
let failures = 0;

function check(name, ok, detail = "") {
  console.log(`${ok ? "✔" : "✖"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

async function waitForServer(url, tries = 60) {
  for (let i = 0; i < tries; i++) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      /* todavía no levantó */
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("el servidor no respondió");
}

const server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], { stdio: "ignore" });
let browser;

try {
  await waitForServer(`${base}/index.html`);
  browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    serviceWorkers: "block",
  });
  const page = await context.newPage();
  page.on("pageerror", (error) => console.log(`pageerror: ${error}`));

  // Hermeticidad: los tests no pegan al CDN de iconos.
  const stubIcons = (target) => target.route("**/api.iconify.design/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith(".svg")) {
      return route.fulfill({
        contentType: "image/svg+xml",
        headers: { "access-control-allow-origin": "*" },
        body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="#abcdef"/></svg>',
      });
    }
    return route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ categories: {}, uncategorized: ["test-0", "test-1"] }),
    });
  });
  await stubIcons(page);

  const reset = async () => {
    await page.goto(`${base}/index.html`);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.waitForSelector(".tile");
  };
  const active = () => page.evaluate(() => {
    const a = document.activeElement;
    return {
      tag: a?.tagName ?? "",
      id: a?.id ?? "",
      cls: String(a?.className ?? ""),
      text: a?.textContent?.trim().slice(0, 40) ?? "",
      inOverlay: Boolean(a?.closest("#overlay")),
      overlayHidden: document.querySelector("#overlay").hidden,
      overlayTitle: document.querySelector("#overlay h2")?.textContent ?? "",
      hasDialog: Boolean(document.querySelector("#overlay [role='dialog'][aria-modal='true']")),
    };
  });
  const openSettings = async () => {
    await page.keyboard.press("g");
    await page.waitForSelector("#overlay .panel");
  };
  const openShortcutsTab = async () => {
    await page.locator(".tab", { hasText: "Accesos" }).click();
  };

  // A · Ajustes es un diálogo y el foco entra en él.
  await reset();
  await openSettings();
  let s = await active();
  check("Ajustes abre como diálogo modal", s.hasDialog, JSON.stringify({ title: s.overlayTitle, tag: s.tag }));
  check("el foco inicial queda dentro del overlay", s.inOverlay, `${s.tag}.${s.cls}`);

  // B · Tab no escapa del overlay.
  await reset();
  await openSettings();
  let escaped = null;
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press("Tab");
    const now = await active();
    if (!now.inOverlay && !now.overlayHidden) {
      escaped = `${now.tag}.${now.cls}`;
      break;
    }
  }
  check("Tab no escapa del overlay", !escaped, escaped ? `escapó a ${escaped}` : "40 tabs adentro");

  // C · Esc sube un nivel: nota → carpeta → cerrado.
  await reset();
  await page.locator(".tile", { hasText: "Apps" }).click();
  await page.getByRole("button", { name: "Notas" }).click();
  await page.keyboard.press("Escape"); // cierra el panel
  s = await active();
  check("Esc desde Notas vuelve a la carpeta", !s.overlayHidden && s.overlayTitle === "Apps", `overlay="${s.overlayTitle}" hidden=${s.overlayHidden}`);
  await page.keyboard.press("Escape");
  s = await active();
  check("Esc desde la carpeta cierra el overlay", s.overlayHidden, `hidden=${s.overlayHidden}`);

  // D · Esc sube un nivel: picker → ajustes.
  await reset();
  await openSettings();
  await openShortcutsTab();
  await page.locator(".editor-row .btn--icon").first().click();
  s = await active();
  check("el picker de iconos abre encima de Ajustes", !s.overlayHidden && s.overlayTitle === "Elegir icono", `overlay="${s.overlayTitle}"`);
  await page.keyboard.press("Escape");
  s = await active();
  check("Esc desde el picker vuelve a Ajustes", !s.overlayHidden && s.overlayTitle === "Ajustes", `overlay="${s.overlayTitle}" hidden=${s.overlayHidden}`);
  await page.keyboard.press("Escape"); // col2 → col1
  await page.keyboard.press("Escape"); // cierra
  s = await active();
  check("Esc desde Ajustes cierra el overlay", s.overlayHidden, `hidden=${s.overlayHidden}`);

  // E · Al cerrar, el foco vuelve al disparador.
  await reset();
  await page.locator("#gear").click();
  await page.waitForSelector("#overlay .panel");
  await page.keyboard.press("Escape");
  s = await active();
  check("al cerrar, el foco vuelve al engranaje", s.id === "gear", `foco en ${s.tag}#${s.id}.${s.cls}`);

  // F · Carpeta Apps enfoca su primer control al abrir.
  await reset();
  await page.locator(".tile", { hasText: "Apps" }).click();
  s = await active();
  check("la carpeta Apps enfoca un control al abrir", s.inOverlay, `foco en ${s.tag}.${s.cls} inOverlay=${s.inOverlay}`);

  // G · Notas enfoca el textarea al abrir.
  await reset();
  await page.locator(".tile", { hasText: "Apps" }).click();
  await page.getByRole("button", { name: "Notas" }).click();
  s = await active();
  check("Notas enfoca un control al abrir", s.inOverlay, `foco en ${s.tag}.${s.cls}`);

  // H · Flechas dentro de Ajustes: nav vertical, contenido y vuelta.
  await reset();
  await openSettings();
  await page.locator(".settings-nav .tab").first().focus();
  await page.keyboard.press("ArrowDown");
  s = await active();
  const contentText = await page.locator(".settings-content").innerText();
  check("↓ en tabs cambia a la sección siguiente", s.cls.includes("tab") && s.text.includes("Accesos"), `foco ${s.cls} "${s.text}"`);
  check("la tab activa renderiza su contenido", contentText.includes("Añadir atajo"), contentText.replace(/\n/g, " ").slice(0, 40));

  await page.keyboard.press("ArrowRight");
  s = await active();
  const panelScroll = await page.evaluate(() => document.querySelector("#overlay .panel").scrollTop);
  const inContent = await page.evaluate(() => Boolean(document.activeElement?.closest(".settings-content")));
  check("→ desde tabs entra al contenido sin scrollear", inContent && panelScroll === 0, `foco ${s.tag} · scrollTop=${panelScroll}`);

  await page.locator(".editor-row .btn--icon").first().focus();
  await page.keyboard.press("ArrowLeft");
  s = await active();
  check("← desde el contenido vuelve a las tabs", s.cls.includes("tab"), `foco ${s.tag}.${s.cls}`);

  // I · En el rail las flechas mueven tarjetas; fuera del rail no.
  await reset();
  await page.locator(".tile").first().focus();
  await page.keyboard.press("ArrowRight");
  s = await active();
  check("→ en el rail mueve a la tarjeta siguiente", s.cls.includes("tile") && s.text.includes("Google"), `foco "${s.text}"`);

  await page.locator("#gear").focus();
  await page.keyboard.press("ArrowRight");
  s = await active();
  check("→ fuera del rail no mueve las tarjetas", s.id === "gear", `foco ${s.tag}#${s.id}`);

  // J · Enter abre la tarjeta enfocada (aunque el índice interno no coincida).
  await reset();
  await page.locator(".tile", { hasText: "Apps" }).focus();
  await page.keyboard.press("Enter");
  s = await active();
  check("Enter abre la tarjeta enfocada", !s.overlayHidden && s.overlayTitle === "Apps", `overlay="${s.overlayTitle}"`);

  // K · A28: ARIA, nav persistente, controles con foco y Accesos embebido.
  await reset();
  await openSettings();
  const aria = await page.evaluate(() => {
    const tabs = [...document.querySelectorAll(".settings-nav [role='tab']")];
    const tabpanel = document.querySelector("[role='tabpanel']");
    return {
      tabs: tabs.length,
      selected: tabs.filter((t) => t.getAttribute("aria-selected") === "true").length,
      roving: tabs.filter((t) => t.tabIndex === 0).length,
      panel: Boolean(tabpanel),
      controls: tabs.every((t) => t.getAttribute("aria-controls") === tabpanel?.id),
    };
  });
  check("tabs ARIA con roving tabindex", aria.tabs === 5 && aria.selected === 1 && aria.roving === 1 && aria.panel && aria.controls, JSON.stringify(aria));

  await page.evaluate(() => { document.querySelector(".settings-nav").dataset.marker = "keep"; });
  await page.locator(".settings-nav .tab").first().focus();
  await page.keyboard.press("ArrowRight");
  const navKept = await page.evaluate(() => document.querySelector(".settings-nav")?.dataset.marker === "keep");
  check("cambiar de sección solo re-renderiza el contenido", navKept);

  await page.locator(".settings-nav .tab", { hasText: "Apariencia" }).click();
  const range = page.locator(".range-input").first();
  await range.focus();
  const before = await range.inputValue();
  await page.keyboard.press("ArrowRight");
  const sliderState = await page.evaluate(() => ({
    focused: document.activeElement?.classList.contains("range-input"),
    value: document.querySelector(".range-input")?.value,
    scale: document.documentElement.style.getPropertyValue("--font-scale"),
    output: document.querySelector(".slider-value")?.textContent,
  }));
  check("mover un slider conserva el foco y aplica el valor", sliderState.focused && sliderState.value !== before && sliderState.scale !== "", JSON.stringify(sliderState));

  await page.locator(".settings-nav .tab", { hasText: "Widgets" }).click();
  const sw = page.locator(".switch").first();
  await sw.focus();
  const checkedBefore = await sw.getAttribute("aria-checked");
  await page.keyboard.press("Enter");
  const switchState = await page.evaluate(() => ({
    focused: document.activeElement?.classList.contains("switch"),
    checked: document.querySelector(".switch")?.getAttribute("aria-checked"),
  }));
  check("el switch cambia con Enter sin perder el foco", switchState.focused && switchState.checked !== checkedBefore, `${checkedBefore}→${switchState.checked}`);
  await page.keyboard.press("Enter");

  await page.keyboard.press("Escape"); // col2 → col1
  await page.keyboard.press("Escape"); // cierra
  await page.keyboard.press("e");
  const eView = await page.evaluate(() => ({
    title: document.querySelector("#overlay h2")?.textContent,
    active: document.querySelector(".settings-nav .tab.on")?.textContent ?? "",
    editor: Boolean(document.querySelector(".settings-content .editor input[placeholder='Nombre']")),
  }));
  check("E abre Ajustes > Accesos con el editor embebido", eView.title === "Ajustes" && eView.active.includes("Accesos") && eView.editor, JSON.stringify(eView));

  const overflow = await page.evaluate(() => ({
    content: getComputedStyle(document.querySelector(".settings-content")).overflowY,
    panel: getComputedStyle(document.querySelector(".panel--settings")).overflow,
  }));
  check("el contenido scrollea y el panel no desborda", overflow.content === "auto" && overflow.panel === "hidden", JSON.stringify(overflow));

  // L · A29 To-do: Enter marca, E edita, Supr borra.
  await reset();
  await page.locator(".tile", { hasText: "Apps" }).click();
  await page.getByRole("button", { name: "To-do" }).click();
  const taskInput = page.locator(".todo-app input.field");
  await taskInput.fill("comprar pan");
  await taskInput.press("Enter");
  await page.locator(".todo-item").first().focus();
  await page.keyboard.press("Enter");
  const todoDone = await page.evaluate(() => document.querySelector(".todo-item")?.classList.contains("done"));
  check("To-do: Enter marca la tarea", todoDone);
  await page.keyboard.press("e");
  const editingInline = await page.evaluate(() => document.activeElement?.classList.contains("field--inline"));
  await page.keyboard.press("Control+a");
  await page.keyboard.type("comprar pan integral");
  await page.keyboard.press("Enter");
  const todoText = await page.locator(".todo-item .todo-text").first().innerText();
  check("To-do: E edita el texto", editingInline && todoText === "comprar pan integral", todoText);
  await page.locator(".todo-item").first().focus();
  await page.keyboard.press("x");
  const todoAfterX = await page.locator(".todo-item").count();
  await taskInput.fill("otra tarea");
  await taskInput.press("Enter");
  await page.locator(".todo-item").first().focus();
  await page.keyboard.press("Delete");
  const todoAfterSupr = await page.locator(".todo-item").count();
  check("To-do: X y Supr borran la tarea", todoAfterX === 0 && todoAfterSupr === 0, `x=${todoAfterX} supr=${todoAfterSupr}`);

  // L2 · A39 To-do v2: contadores, limpiar hechas y deshacer.
  await reset();
  await page.locator(".tile", { hasText: "Apps" }).click();
  await page.getByRole("button", { name: "To-do" }).click();
  const todoField = page.locator(".todo-app input.field");
  await todoField.fill("uno");
  await todoField.press("Enter");
  await todoField.fill("dos");
  await todoField.press("Enter");
  await page.locator(".todo-item").first().focus();
  await page.keyboard.press("Enter"); // marca la primera
  const counters = await page.evaluate(() => ({
    chips: [...document.querySelectorAll(".todo-filters button")].map((b) => b.textContent),
    summary: document.querySelector(".todo-summary")?.textContent,
    clear: !document.querySelector(".todo-head .btn--danger")?.hidden,
  }));
  check("To-do: contadores y limpiar hechas", counters.chips.join("|") === "Todas 2|Pendientes 1|Hechas 1" && counters.summary.includes("1 pendiente") && counters.clear, JSON.stringify(counters));

  await page.getByRole("button", { name: /Limpiar hechas/ }).click();
  const afterClear = await page.locator(".todo-item").count();
  const undoShown = await page.evaluate(() => ![...document.querySelectorAll(".todo-head button")].find((b) => b.textContent === "Deshacer")?.hidden);
  await page.locator(".todo-item").first().focus();
  await page.keyboard.press("Control+z");
  const afterUndo = await page.locator(".todo-item").count();
  check("To-do: limpiar hechas y deshacer", afterClear === 1 && undoShown && afterUndo === 2, `clear=${afterClear} undoShown=${undoShown} undo=${afterUndo}`);

  // M · A29 Historial: listbox, × por fila y limpiar.
  await reset();
  await page.evaluate(() => localStorage.setItem("kiosco.history", JSON.stringify([
    { q: "uno", engine: "google" }, { q: "dos", engine: "duckduckgo" },
  ])));
  await page.reload();
  await page.waitForSelector(".tile");
  await page.keyboard.press("h");
  await page.waitForSelector(".history-list");
  const hist = await page.evaluate(() => ({
    listbox: document.querySelector(".history-list")?.getAttribute("role"),
    options: [...document.querySelectorAll(".history-row")].map((r) => r.getAttribute("role")),
    active: document.querySelector(".history-list")?.getAttribute("aria-activedescendant"),
    xs: document.querySelectorAll(".history-x").length,
    clear: Boolean(document.querySelector(".history-actions button")),
  }));
  check("Historial: listbox, options, activo, × y limpiar", hist.listbox === "listbox" && hist.options.every((r) => r === "option") && hist.active === "history-opt-0" && hist.xs === 2 && hist.clear, JSON.stringify(hist));
  await page.keyboard.press("ArrowDown");
  const histActive = await page.evaluate(() => document.querySelector(".history-list")?.getAttribute("aria-activedescendant"));
  check("Historial: ↓ mueve el activo", histActive === "history-opt-1", histActive);
  await page.keyboard.press("x");
  const histLeft = await page.locator(".history-row").count();
  check("Historial: X borra la fila activa", histLeft === 1, String(histLeft));
  await page.locator(".history-actions button").click();
  const histEmpty = await page.locator(".history-row").count();
  check("Historial: el botón limpiar vacía la lista", histEmpty === 0, String(histEmpty));

  // N · A29 Clima: loader/✓ y error visible.
  await page.route("**/api.open-meteo.com/**", (route) => route.abort());
  await reset();
  await page.keyboard.press("w");
  await page.waitForSelector(".weather-app");
  await page.waitForTimeout(300); // que termine el fetch del boot
  const refreshBtn = page.locator(".weather-app button.btn--chip");
  await refreshBtn.click();
  await page.waitForFunction(() => document.querySelector(".weather-app button.btn--chip")?.textContent === "Refrescar");
  const weatherError = await page.evaluate(() => document.querySelector(".weather-status")?.textContent ?? "");
  check("Clima: error visible al fallar la actualización", /conexión|actualizar/i.test(weatherError), weatherError);
  await page.route("**/api.open-meteo.com/**", (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({
      current: { temperature_2m: 21, weather_code: 0, is_day: 1, time: "2026-12-19T12:00" },
      hourly: { time: [], temperature_2m: [], weather_code: [], precipitation_probability: [] },
      daily: { time: [], weather_code: [], temperature_2m_max: [], temperature_2m_min: [], precipitation_probability_max: [] },
    }),
  }));
  await refreshBtn.click();
  await page.waitForFunction(() => document.querySelector(".weather-app button.btn--chip")?.textContent === "✓");
  check("Clima: ✓ tras actualizar bien", true);
  await page.unroute("**/api.open-meteo.com/**");

  // O · A29 × de cierre.
  await reset();
  await page.keyboard.press("g");
  await page.waitForSelector(".panel-close");
  await page.locator(".panel-close").click();
  const closedByX = await page.evaluate(() => document.querySelector("#overlay").hidden);
  check("el × cierra el overlay", closedByX);

  // P · A30: Ajustes mantiene tamaño y la columna 2 se recorre entera.
  await reset();
  await openSettings();
  const sizes = [];
  for (const n of ["1", "2", "3", "4", "5"]) {
    await page.keyboard.press(n);
    const b = await page.locator(".panel--settings").boundingBox();
    sizes.push({ n, w: Math.round(b.width), h: Math.round(b.height) });
  }
  check("Ajustes mantiene ancho y alto entre secciones", sizes.every((x) => x.w === sizes[0].w && x.h === sizes[0].h), JSON.stringify(sizes));

  await page.keyboard.press("1");
  await page.locator(".settings-content select, .settings-content input, .settings-content button").first().focus();
  let leftColumn = false;
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press("ArrowDown");
    if (!(await page.evaluate(() => Boolean(document.activeElement?.closest(".settings-content"))))) {
      leftColumn = true;
      break;
    }
  }
  const atBottom = await page.evaluate(() => {
    const items = [...document.querySelectorAll(
      ".settings-content button, .settings-content input, .settings-content select, .settings-content textarea, .settings-content a[href], .settings-content [tabindex]:not([tabindex='-1'])",
    )].filter((n) => n.getClientRects().length);
    return items.indexOf(document.activeElement) === items.length - 1;
  });
  check("↓ recorre toda la columna 2 sin saltar a la columna 1", !leftColumn && atBottom, `leftColumn=${leftColumn} atBottom=${atBottom}`);

  // Q · A31: regla única de Ajustes (1–5, Enter entra, Esc vuelve).
  await reset();
  await openSettings();
  await page.locator(".settings-content select").first().focus();
  await page.keyboard.press("2");
  const tabState = await page.evaluate(() => ({
    on: document.querySelector(".settings-nav .tab.on")?.textContent,
    focused: document.activeElement?.classList.contains("tab"),
  }));
  check("1–5 cambia de sección aunque el foco esté en un select", tabState.on?.includes("Accesos") && tabState.focused, JSON.stringify(tabState));

  await page.locator(".settings-nav .tab", { hasText: "Búsqueda" }).focus();
  await page.keyboard.press("Enter");
  const entered = await page.evaluate(() => Boolean(document.activeElement?.closest(".settings-content")));
  check("Enter en una tab entra al primer control de la columna 2", entered);

  await page.keyboard.press("Escape");
  const backToTab = await page.evaluate(() =>
    document.activeElement?.classList.contains("tab")
    && document.activeElement === document.querySelector(".settings-nav .tab.on"));
  check("Esc desde la columna 2 vuelve a la tab activa", backToTab);

  // R · A32: Esc en To-do vuelve a filtros y después cierra.
  await reset();
  await page.locator(".tile", { hasText: "Apps" }).click();
  await page.getByRole("button", { name: "To-do" }).click();
  await page.locator(".todo-app input.field").fill("tarea esc");
  await page.locator(".todo-app input.field").press("Enter");
  await page.locator(".todo-item").first().focus();
  await page.keyboard.press("Escape");
  const todoEsc = await page.evaluate(() => ({
    inFilters: Boolean(document.activeElement?.closest(".todo-filters")),
    open: !document.querySelector("#overlay").hidden,
  }));
  await page.keyboard.press("Escape");
  const todoClosed = await page.evaluate(() => ({
    title: document.querySelector("#overlay h2")?.textContent,
    hidden: document.querySelector("#overlay").hidden,
  }));
  check("Esc en To-do vuelve a filtros y después a la carpeta", todoEsc.inFilters && todoEsc.open && !todoClosed.hidden && todoClosed.title === "Apps", JSON.stringify({ todoEsc, todoClosed }));

  // S · A32: picker con catálogo cacheado (sin red).
  await reset();
  await page.evaluate(() => localStorage.setItem("kiosco.iconCatalog", JSON.stringify({
    at: Date.now(), names: Array.from({ length: 200 }, (_, i) => `lucide:test-${i}`),
  })));
  await page.keyboard.press("e");
  await page.locator(".editor-row .btn--icon").first().click();
  await page.waitForFunction(() => document.querySelectorAll(".picker-item").length === 60);
  await page.locator(".picker input.field").focus();
  await page.keyboard.press("Enter");
  const pickerEnter = await page.evaluate(() => ({
    inGrid: document.activeElement?.classList.contains("picker-item"),
    open: !document.querySelector("#overlay").hidden,
  }));
  check("Picker: Enter en el filtro entra a la grilla sin elegir", pickerEnter.inGrid && pickerEnter.open, JSON.stringify(pickerEnter));

  await page.locator(".picker-item").nth(59).focus();
  await page.keyboard.press("ArrowDown");
  const moreFocused = await page.evaluate(() => document.activeElement?.textContent === "Mostrar más");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.querySelectorAll(".picker-item").length === 120);
  const afterMore = await page.evaluate(() => {
    const items = [...document.querySelectorAll(".picker-item")];
    return { focused: items.indexOf(document.activeElement), total: items.length };
  });
  check("Picker: ↓ alcanza Mostrar más y Enter carga más", moreFocused && afterMore.total === 120 && afterMore.focused === 60, JSON.stringify({ moreFocused, ...afterMore }));

  await page.keyboard.press("Enter");
  const pickerPicked = await page.evaluate(() => ({
    title: document.querySelector("#overlay h2")?.textContent,
    hidden: document.querySelector("#overlay").hidden,
  }));
  check("Picker: Enter en un icono elige y vuelve a Ajustes", !pickerPicked.hidden && pickerPicked.title === "Ajustes", JSON.stringify(pickerPicked));

  // T · A34: los iconos quedan cacheados en storage.
  await reset();
  await page.waitForFunction(() => Boolean(localStorage.getItem("kiosco.iconCache")), null, { timeout: 5000 }).catch(() => {});
  const cachedIcons = await page.evaluate(() => {
    try {
      return Object.keys(JSON.parse(localStorage.getItem("kiosco.iconCache"))).length;
    } catch {
      return 0;
    }
  });
  check("los iconos quedan cacheados en storage", cachedIcons > 0, `${cachedIcons} entradas`);

  // U · A35: modo lite por URL.
  await page.goto(`${base}/index.html?lite=1`);
  await page.waitForSelector(".tile");
  const lite = await page.evaluate(() => ({
    cls: document.documentElement.classList.contains("lite"),
    backdrop: document.querySelector("#backdrop").className,
    blur: getComputedStyle(document.querySelector(".search")).backdropFilter,
    shadow: getComputedStyle(document.querySelector(".time")).textShadow,
  }));
  check("?lite=1 apaga fondo, blur y glows", lite.cls && lite.backdrop === "backdrop" && lite.blur === "none" && lite.shadow === "none", JSON.stringify(lite));
  await page.keyboard.press("g");
  await page.waitForSelector(".settings-nav");
  check("?lite=1 no rompe la interacción", true);

  // V · A36: PWA offline con service worker.
  const pwaContext = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const pwa = await pwaContext.newPage();
  await stubIcons(pwa);
  await pwa.goto(`${base}/index.html`);
  await pwa.waitForSelector(".tile");
  await pwa.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await pwa.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 10000 });
  await pwaContext.setOffline(true);
  await pwa.reload();
  await pwa.waitForSelector(".tile");
  await pwa.keyboard.press("g");
  await pwa.waitForSelector(".settings-nav");
  check("offline: la app carga y abre Ajustes sin red", true);
  await pwaContext.setOffline(false);
  await pwaContext.close();

  // W · A37 Notas v2: crear, ver md, editar, guardar/deshacer, borrar.
  await reset();
  await page.locator(".tile", { hasText: "Apps" }).click();
  await page.getByRole("button", { name: "Notas" }).click();
  await page.keyboard.press("n");
  const helpRows = await page.locator(".md-help .md-help-row").count();
  await page.locator(".md-help summary").click();
  const helpOpen = await page.locator(".md-help").evaluate((n) => n.open);
  check("Notas: el editor trae ayuda de formato", helpRows === 10 && helpOpen, `rows=${helpRows} open=${helpOpen}`);
  const noteArea = page.locator(".notes-app textarea");
  await noteArea.fill("# Hola\n\n- [x] uno\n- dos\n\n**negrita** y `code`");
  await page.keyboard.press("Escape"); // editar → ver
  const md = await page.evaluate(() => ({
    h1: document.querySelector(".md .md-h1")?.textContent,
    checks: document.querySelectorAll(".md .md-check").length,
    checked: Boolean(document.querySelector(".md .md-box.on")),
    bold: document.querySelector(".md strong")?.textContent,
    code: document.querySelector(".md code")?.textContent,
    footer: [...document.querySelectorAll(".notes-foot button")].map((b) => b.textContent),
  }));
  check("Notas: Esc muestra el md renderizado", md.h1 === "Hola" && md.checks === 1 && md.checked && md.bold === "negrita" && md.code === "code", JSON.stringify(md));
  check("Notas: la vista con cambios ofrece guardar/deshacer", md.footer.includes("Guardar cambios") && md.footer.includes("Deshacer"), md.footer.join(","));

  await page.keyboard.press("Control+Enter"); // guardar
  await page.keyboard.press("Escape"); // ver → lista
  const noteRow = await page.evaluate(() => ({
    title: document.querySelector(".notes-row-title")?.textContent,
    preview: document.querySelector(".notes-row-preview")?.textContent,
  }));
  check("Notas: la lista muestra título (1ª línea) y preview", noteRow.title === "Hola" && noteRow.preview.includes("uno"), JSON.stringify(noteRow));

  await page.keyboard.press("Enter"); // abrir
  await page.keyboard.press("e"); // editar
  await noteArea.fill("# Hola\n\n- [x] uno\n- dos\n\n**negrita** y `code`\n\nEDITADO");
  await page.keyboard.press("Escape"); // ver con borrador
  const dirty = await page.evaluate(() => ({
    edited: [...document.querySelectorAll(".md p, .md li")].some((n) => n.textContent === "EDITADO"),
    buttons: [...document.querySelectorAll(".notes-foot button")].map((b) => b.textContent),
  }));
  check("Notas: Esc en edición deja ver el borrador", dirty.edited && dirty.buttons.includes("Deshacer"), JSON.stringify(dirty));
  await page.getByRole("button", { name: "Deshacer" }).click();
  const undone = await page.evaluate(() => [...document.querySelectorAll(".md p, .md li")].some((n) => n.textContent === "EDITADO"));
  check("Notas: Deshacer vuelve a lo guardado", !undone);

  await page.keyboard.press("e");
  await noteArea.fill("# Hola\n\n- [x] uno\n- dos\n\n**negrita** y `code`\n\nGUARDADO");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await page.keyboard.press("Escape"); // lista
  await page.keyboard.press("Enter"); // reabrir
  const reopened = await page.evaluate(() => [...document.querySelectorAll(".md p, .md li")].some((n) => n.textContent === "GUARDADO"));
  check("Notas: Guardar persiste y se reabre", reopened);

  await page.keyboard.press("Escape"); // ver → lista
  await page.keyboard.press("x");
  const confirmShown = await page.locator(".notes-confirm").count();
  await page.keyboard.press("Enter");
  const rowsLeft = await page.locator(".notes-row").count();
  check("Notas: X pide confirmación y borra", confirmShown === 1 && rowsLeft === 0, `confirm=${confirmShown} rows=${rowsLeft}`);
} finally {
  await browser?.close();
  server.kill();
}

console.log(failures ? `UX FAIL (${failures})` : "UX PASS");
process.exit(failures ? 1 : 0);
