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
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on("pageerror", (error) => console.log(`pageerror: ${error}`));

  const reset = async () => {
    await page.goto(`${base}/index.html`);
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
  const openEditor = async () => {
    await page.getByRole("button", { name: "Editar accesos", exact: true }).click();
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

  // C · Esc sube un nivel: editor → ajustes → cerrado.
  await reset();
  await openSettings();
  await openShortcutsTab();
  await openEditor();
  await page.keyboard.press("Escape");
  s = await active();
  check("Esc desde el editor vuelve a Ajustes", !s.overlayHidden && s.overlayTitle === "Ajustes", `overlay="${s.overlayTitle}" hidden=${s.overlayHidden}`);
  await page.keyboard.press("Escape");
  s = await active();
  check("Esc desde Ajustes cierra el overlay", s.overlayHidden, `hidden=${s.overlayHidden}`);

  // D · Esc sube un nivel: picker → editor → ajustes.
  await reset();
  await openSettings();
  await openShortcutsTab();
  await openEditor();
  await page.locator(".editor-row .btn--icon").first().click();
  s = await active();
  check("el picker de iconos abre encima del editor", !s.overlayHidden && s.overlayTitle === "Elegir icono", `overlay="${s.overlayTitle}"`);
  await page.keyboard.press("Escape");
  s = await active();
  check("Esc desde el picker vuelve al editor", !s.overlayHidden && s.overlayTitle === "Editar accesos", `overlay="${s.overlayTitle}" hidden=${s.overlayHidden}`);
  await page.keyboard.press("Escape");
  s = await active();
  check("Esc desde el editor vuelve a Ajustes", !s.overlayHidden && s.overlayTitle === "Ajustes", `overlay="${s.overlayTitle}" hidden=${s.overlayHidden}`);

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
  check("Notas enfoca el textarea al abrir", s.tag === "TEXTAREA", `foco en ${s.tag}.${s.cls}`);

  // H · Flechas dentro de Ajustes: tabs, contenido y vuelta.
  await reset();
  await openSettings();
  await page.locator(".tab").first().focus();
  await page.keyboard.press("ArrowRight");
  s = await active();
  const contentText = await page.locator(".settings-content").innerText();
  check("→ en tabs cambia a la tab siguiente", s.cls.includes("tab") && s.text.includes("Accesos"), `foco ${s.cls} "${s.text}"`);
  check("la tab activa renderiza su contenido", contentText.includes("Editar accesos"), contentText.replace(/\n/g, " ").slice(0, 40));

  await page.keyboard.press("ArrowDown");
  s = await active();
  const panelScroll = await page.evaluate(() => document.querySelector("#overlay .panel").scrollTop);
  const inContent = await page.evaluate(() => Boolean(document.activeElement?.closest(".settings-content")));
  check("↓ desde tabs entra al contenido sin scrollear", inContent && panelScroll === 0, `foco ${s.tag} · scrollTop=${panelScroll}`);

  await page.keyboard.press("ArrowUp");
  s = await active();
  check("↑ desde el contenido vuelve a las tabs", s.cls.includes("tab"), `foco ${s.tag}.${s.cls}`);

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
} finally {
  await browser?.close();
  server.kill();
}

console.log(failures ? `UX FAIL (${failures})` : "UX PASS");
process.exit(failures ? 1 : 0);
