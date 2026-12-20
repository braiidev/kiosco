# Kiosco Web — launcher de escritorio

## Qué es
Una sola pantalla estática (HTML/CSS/JS, sin build) que corre a pantalla completa en un monitor:
rail de accesos paginado en horizontal (slide, sin scroll vertical), barra superior con reloj/fecha/clima,
barra de búsqueda multi-motor, carpeta Apps (Notas, To-do, Clima y otros) y ajustes en pestañas.
Tema cyberpunk oscuro configurable. Todo persiste en localStorage.

## Árbol de piezas + conexiones

```
MOL: launcher kiosco 1920x1080, slide horizontal, editable, config-driven
│
├── SHELL ── index.html + css/styles.css (tokens en custom properties)
│   ├── topbar ────── reloj · fecha · clima · ⚙ ajustes
│   ├── search ────── input + dropdown de motores
│   ├── rail ──────── páginas horizontales de tarjetas (columnas × filas)
│   └── overlay ───── carpeta Apps · Notas · To-do · editor · ajustes
│
├── WIDGETS ── js/
│   ├── clock ─────── tick 1 s ──► #clock, #date
│   ├── weather ───── Open-Meteo ─► cache localStorage ─► #weather
│   ├── search ────── motor activo ─► template {q} ─► window.location
│   ├── notes ─────── textarea ⇄ store
│   ├── todo ──────── lista ⇄ store
│   ├── editor ────── agregar/quitar/mover/editar accesos ─► store
│   ├── settings ──── tabs: Apariencia · Accesos · Búsqueda · Widgets ─► store
│   └── nav ───────── flechas/Enter/Esc ─► focus + página + abrir tarjeta
│
├── LIB pura (testeable con node:test) ── js/lib/
│   ├── format.js ─── hora/fecha es-AR
│   ├── nav.js ────── nextIndex(actual, largo, tecla)
│   ├── pager.js ──── pageCount(items, perPage) + pageSlice(items, página)
│   ├── store.js ──── get/set con fallback si no hay localStorage
│   ├── todo.js ───── normalize/toggle/remove
│   ├── shortcuts.js  add/remove/move/update sobre la lista
│   ├── search.js ─── buildUrl(template, q) + encode + motor por id
│   └── settings.js ─ merge(defaults, overrides) + reset
│
├── CONFIG ── config.js (defaults) + localStorage (overrides)
│   └── { shortcuts:[{icon,label,type:url|panel|folder,url|panel|children}],
│         searchEngines:[{id,label,icon,template}], defaultEngine,
│         layout:{columns,rows}, theme:{accent,accent2,bg,fontScale,overlayOpacity},
│         location:{city,lat,lon} }
│
└── TESTS ── tests/
    ├── *.test.mjs ── node:test (sin dependencias)
    └── smoke.sh ──── ids del shell + node --check
```

Conexiones: `config.js → rail (defaults) → editor/settings → store (override)`;
tarjeta `type:url → window.location`, `panel → overlay`, `folder → overlay Apps`;
búsqueda `motor activo → search.js → template {q}`;
`pager.js → rail` (páginas); `nav.js → rail + overlay` (foco).
Tema: `config.theme → CSS custom properties → styles.css`.

Estilo: tokens en `css/styles.css` + muestrario en `styleguide.html`.

## Decisiones y supuestos
- Rail dinámico: páginas horizontales (slide) de `layout.columns × layout.rows`; crece agregando páginas, nunca scrollea vertical. Dots + flechas indican páginas.
- Cola fija: Apps y Añadir atajo siempre últimos; no se mueven ni se borran (si la página se llena pasan juntos a la última).
- "Añadir" contextual: en el rail agrega un marcador; dentro de Apps agrega una app a la carpeta (mismo editor, tipo por defecto según contexto).
- Tema: cyberpunk oscuro por defecto, todo por CSS custom properties desde `config.theme`; editable en Ajustes y persistido.
- Tipografía: tamaños base × `theme.fontScale` (config); no se cambia la familia.
- Overlays: opacidad/blur desde `theme.overlayOpacity`.
- Ajustes: engranaje (o tecla `G`) abre overlay con tabs Apariencia/Accesos/Búsqueda/Widgets; persiste en localStorage con botón reset.
- Carpeta Apps: Notas, To-do y Clima; extensible desde config (`type:"folder"` con children).
- Accesos iniciales: YouTube, Google, Drive, Gmail, Calendar, WhatsApp, Telegram, Apps + Añadir atajo.
- Motores: Google por defecto; DuckDuckGo, YouTube, Wikipedia, GitHub y Drive como `{q}` templates.
- Iconos: emoji. `[supuesto]` — cero dependencias, varía según SO.
- Clima: Open-Meteo (sin API key) + caché 15 min + último dato si no hay red.
- Fullscreen con `F` (el browser exige gesto del usuario).
- Repo propio en `Dev/_kiosco_web` (el repo de `~` ignora `Dev/`): commits locales del proyecto, sin tocar el home.

## Presupuesto
- **Átomos**: 9 · **Tiempo**: 1 sesión (4–6 h) · **Dependencias**: 0
- **Riesgos**: clima sin red → caché o “—”; emojis distintos por SO; fullscreen bloqueado sin gesto; overrides viejos en localStorage tras cambiar defaults (se resuelve con reset); muchos items por página rompen el layout si columns/rows no están acotados.
- **NO incluye**: backend, auth, sync entre dispositivos, PWA/service worker, auto-start kiosko, soporte real de control remoto TV.

## Átomos (1 commit = 1 criterio = 1 comando)
| # | Átomo | Criterio | Comando | PASS |
|---|-------|----------|---------|------|
| ✅ A1 | Shell + rail paginado + config | shell con ids, sintaxis y pager correctos | `node --test tests/pager.test.mjs && bash tests/smoke.sh` | PASS: 3/3 tests · SMOKE PASS |
| ✅ A2 | Reloj + fecha | hora local HH:MM y fecha es-AR formateadas | `node --test tests/format.test.mjs && bash tests/smoke.sh` | PASS: 3/3 format · SMOKE PASS |
| ✅ A3 | Clima + caché | parseo, WMO, frescura, edad y ubicación config/IP | `node --test tests/weather.test.mjs && bash tests/smoke.sh` | PASS: 6/6 weather · SMOKE PASS |
| ✅ A4 | Carpeta Apps + Notas | folder abre overlay y Notas guarda texto | `node --test tests/store.test.mjs && bash tests/smoke.sh` | PASS: 4/4 store · SMOKE PASS |
| ✅ A5 | To-do | CRUD + toggle + filtro sin duplicados | `node --test tests/todo.test.mjs && bash tests/smoke.sh` | PASS: 5/5 todo · SMOKE PASS |
| ✅ A6 | Navegación + fullscreen | índice de foco, cambio de página y wrap | `node --test tests/nav.test.mjs && bash tests/smoke.sh` | PASS: 5/5 nav · SMOKE PASS |
| ✅ A7 | Edición de accesos | agregar/quitar/mover/editar persistido | `node --test tests/shortcuts.test.mjs && bash tests/smoke.sh` | PASS: 5/5 shortcuts · SMOKE PASS |
| ✅ A8 | Búsqueda multi-motor | URL correcta con escape y motor persistido | `node --test tests/search.test.mjs && bash tests/smoke.sh` | PASS: 3/3 search · SMOKE PASS |
| ✅ A9 | Ajustes con tabs | merge de overrides, reset y persistencia | `node --test tests/settings.test.mjs && bash tests/smoke.sh` | PASS: 3/3 settings · SMOKE PASS |
| ✅ A10 | Iconos CDN + editor inline | deducción por nombre, picker filtrable y edición inline | `node --test tests/icons.test.mjs && bash tests/smoke.sh` | PASS: 7/7 icons · SMOKE PASS |
| ✅ A11 | Búsqueda por teclado + gestión | ↑/↓ cicla, Esc sale del input y motores editables | `node --test tests/search.test.mjs && bash tests/smoke.sh` | PASS: 10/10 search · SMOKE PASS |
| ✅ A12 | Clima configurable | W, tab Clima, refresco 10m–1d, timeout 10 s | `node --test tests/settings.test.mjs tests/weather.test.mjs && bash tests/smoke.sh` | PASS: 9/9 · SMOKE PASS |
| ✅ A13 | Clima: ciudad + conversor | geocoding de ciudad y unidad °C/°F | `node --test tests/weather.test.mjs && bash tests/smoke.sh` | PASS: 9/9 weather · SMOKE PASS |
| ✅ A14 | Pronóstico 12 h / 5 días | parseo hourly/daily, ventana y recorte | `node --test tests/weather.test.mjs && bash tests/smoke.sh` | PASS: 12/12 weather · SMOKE PASS |
| ✅ A15 | Gramática de teclado | flechas en editores, Enter activa, Esc por niveles, tabs 1–5 | `node --test tests/nav.test.mjs && bash tests/smoke.sh` | PASS: 7/7 nav · SMOKE PASS |
| ✅ A16 | Tokens de diseño | escala única y CSS migrado sin valores mágicos | `bash tests/style.sh && bash tests/smoke.sh` | PASS: STYLE PASS · SMOKE PASS |
| ✅ A17 | Componentes + styleguide | .btn/.field/.panel unificados y muestrario | `bash tests/style.sh && bash tests/smoke.sh` | PASS: STYLE PASS · SMOKE PASS |
| ✅ A18 | Themes | 6 presets + custom aplicados por tokens | `node --test tests/settings.test.mjs && bash tests/style.sh && bash tests/smoke.sh` | PASS: 3/3 settings · STYLE PASS · SMOKE PASS |
| ✅ A19 | Fondos animados | aurora, cortina, lluvia, grid y scanlines configurables | `node --test tests/backdrop.test.mjs && bash tests/style.sh && bash tests/smoke.sh` | PASS: 2/2 backdrop · STYLE PASS · SMOKE PASS |
| ✅ A20 | Historial de búsquedas | dedupe por query, tope y badge de motor | `node --test tests/history.test.mjs && bash tests/smoke.sh` | PASS: 3/3 history · SMOKE PASS |
| ✅ A21 | Fixes de auditoría (críticos) | URL http(s), race clima, default background, template inválido | `node --test tests/shortcuts.test.mjs && bash tests/style.sh && bash tests/smoke.sh` | PASS: 7/7 shortcuts · STYLE PASS · SMOKE PASS |
| ✅ A22 | Fixes de auditoría (medios) | foco Esc, historial limpiable, timezone, responsive, README, aria | `node --test tests/history.test.mjs tests/weather.test.mjs && bash tests/style.sh && bash tests/smoke.sh` | PASS: 16/16 · STYLE PASS · SMOKE PASS |
| ✅ A23 | Menores de auditoría | favicon+metas, historial en H (X/L), toggles Widgets | `node --test tests/settings.test.mjs tests/history.test.mjs && bash tests/style.sh && bash tests/smoke.sh` | PASS: 8/8 · STYLE PASS · SMOKE PASS |
| ✅ A24 | Menores + optimizaciones | título clima, lluvia DPR/throttle, rail sin re-render, reloj por minuto | `bash tests/style.sh && bash tests/smoke.sh` | PASS: STYLE PASS · SMOKE PASS |
| ✅ A25 | Picker: previews + paginación | iconos con fade al cargar y "Mostrar más" con contador | `bash tests/style.sh && bash tests/smoke.sh` | PASS: STYLE PASS · SMOKE PASS |
| ✅ A26 | Núcleo de overlay: pila + foco | diálogo modal, Tab atrapado, Esc por niveles, foco al disparador | `node --test tests/nav.test.mjs && bash tests/smoke.sh && npm run ux` | PASS: 8/8 nav · SMOKE PASS · UX PASS |
| ✅ A27 | Gramática de flechas por nivel | ←/→ en tabs y grupos, ↑/↓ entre controles, rail solo con foco | `node --test tests/spatial.test.mjs tests/nav.test.mjs && bash tests/smoke.sh && npm run ux` | PASS: 13/13 · SMOKE PASS · UX PASS |
| ✅ A28 | Rediseño de Ajustes | nav lateral, secciones, switches, sliders con valor, foco preservado | `bash tests/style.sh && bash tests/smoke.sh && npm run ux` | PASS: STYLE PASS · SMOKE PASS · UX PASS |
| ✅ A29 | Paneles de apps | To-do editable, Historial listbox + ×/limpiar, Clima busy/error, × de cierre | `node --test tests/todo.test.mjs && bash tests/style.sh && bash tests/smoke.sh && npm run ux` | PASS: 6/6 todo · STYLE PASS · SMOKE PASS · UX PASS |
| ✅ A30 | Fixes UX: Ajustes estable + columna | altura fija entre secciones, ↓ no salta de columna, X en To-do, loader del clima | `node --test tests/todo.test.mjs && bash tests/style.sh && bash tests/smoke.sh && npm run ux` | PASS: 6/6 todo · STYLE PASS · SMOKE PASS · UX PASS |
| ✅ A31 | Navegación unificada de Ajustes | 1–5 siempre, Enter entra a col2, Esc vuelve a col1 | `node --test tests/spatial.test.mjs tests/nav.test.mjs && bash tests/smoke.sh && npm run ux` | PASS: 13/13 · SMOKE PASS · UX PASS |
| ✅ A32 | Picker + Esc en To-do | loader shimmer, foco preservado, más con teclado, Enter seguro; Esc vuelve a filtros | `bash tests/style.sh && bash tests/smoke.sh && npm run ux` | PASS: STYLE PASS · SMOKE PASS · UX PASS |
| ✅ A33 | Iconos sin martillar el CDN | tests herméticos (route al CDN) + lazy/async en previews | `bash tests/style.sh && bash tests/smoke.sh && npm run ux` | PASS: STYLE PASS · SMOKE PASS · UX PASS |
| ✅ A34 | Iconos offline + limpieza + fullscreen | cache de SVG en storage, CSS muerto fuera, F único toggle | `node --test tests/iconcache.test.mjs && bash tests/style.sh && bash tests/smoke.sh && npm run ux` | PASS: 4/4 · STYLE PASS · SMOKE PASS · UX PASS |
| ✅ A35 | Modo lite por URL | `?lite=1` apaga fondo, glass, animaciones y glows | `bash tests/style.sh && bash tests/smoke.sh && npm run ux` | PASS: STYLE PASS · SMOKE PASS · UX PASS |
| ✅ A36 | PWA + service worker | manifest, shell precacheado, HTML network-first, runtime de iconos acotado, offline verificado | `bash tests/smoke.sh && bash tests/style.sh && npm run ux` | PASS: SMOKE PASS · STYLE PASS · UX PASS |
| ✅ A37 | Notas v2 + mini-md | notas múltiples, list/view/edit, md seguro, guardar/deshacer, migración | `node --test tests/notes.test.mjs tests/markdown.test.mjs && bash tests/style.sh && bash tests/smoke.sh && npm run ux` | PASS: 11/11 · STYLE PASS · SMOKE PASS · UX PASS |
| ✅ A38 | Notas: helper de formato | cheatsheet md dentro del editor (details nativo) | `bash tests/style.sh && bash tests/smoke.sh && npm run ux` | PASS: STYLE PASS · SMOKE PASS · UX PASS |
| ✅ A39 | To-do v2 | contadores por filtro, limpiar hechas, deshacer (Ctrl+Z) y empty states | `node --test tests/todo.test.mjs && bash tests/style.sh && bash tests/smoke.sh && npm run ux` | PASS: 7/7 todo · STYLE PASS · SMOKE PASS · UX PASS |

Regla: sin PASS no hay commit ni átomo siguiente.

## Próximos (en orden, menor a mayor)
1. ✅ Historial de búsquedas con badge de motor (A20).
2. ✅ Auditoría general → informe en `AUDIT.md` (hallazgos y prioridad sugerida ahí; fixes a resolver antes de seguir).
3. Manejo de pestañas desde el rail.
4. ✅ PWA + service worker para offline total (A36).
5. Sync de notas/to-do entre dispositivos.
6. Más apps en la carpeta (calculadora, radio, etc.).

## Bandeja de ideas (para mucho después)
- Clima: alertas derivadas (tormenta/lluvia/viento/extremos) y oficiales (SMN u otras fuentes; verificar API antes de implementar).
- Script de auto-start kiosko (`chromium --kiosk --noerrdialogs`).
- Soporte Android TV / control remoto (keymap D-pad).
- Drag & drop para reordenar accesos.

## OC
- OC-1 — URLs reales de accesos — costo 0 — aprobado: sí (set: YouTube, Google, Drive, Gmail, Calendar, WhatsApp, Telegram, Apps).
- OC-2 — Accesos editables (agregar/quitar/mover/editar) — +1 átomo (A7) — aprobado: sí.
- OC-3 — Barra de búsqueda multi-motor (Google default + dropdown) — +1 átomo (A8) — aprobado: sí.
- OC-4 — Rediseño launcher: rail slide horizontal, tema cyberpunk configurable, ajustes con tabs, carpeta Apps, cards definidas — +1 átomo (A9) y re-scope de A1/A4/A6 — aprobado: sí.
- OC-5 — Postergar A3 (clima) al final a pedido del usuario — costo 0 (reordenamiento) — aprobado: sí.
- OC-6 — Favicons reales con fallback, glifos SVG para apps internas y cards del rail más altas (fix de proporción) — costo 0 (sin átomo nuevo) — aprobado: sí.
- OC-7 — Filtro (Todas/Pendientes/Hechas) dentro de A5 — costo 0 (mismo átomo) — aprobado: sí.
- OC-8 — Iconos desde CDN (Iconify) con deducción por nombre + picker cacheado + edición inline (icono/nombre/url) — +1 átomo (A10) — aprobado: sí.
- OC-9 — Búsqueda: ciclo ↑/↓ dentro del input, Esc sale del input y gestión de motores (alta/baja/edición/orden) con `S` → Ajustes > Búsqueda — +1 átomo (A11) — aprobado: sí.
- OC-10 — Aclarar edición vs alta en paneles: captions "Añadir …", botón "Añadir" y títulos "Editar …" en campos inline — costo 0 — aprobado: sí.
- OC-11 — A3: ubicación por config o IP (`useIp`), buckets de edad del dato ("hace …") y Celsius por defecto — mismo átomo (A3) — aprobado: sí.
- OC-12 — Clima configurable: `W` abre el panel, `Enter` refresca, pestaña Clima propia, refresco 10 m–1 día (default 15 m), mostrar edad, ubicación por IP y timeout 10 s — +1 átomo (A12) — aprobado: sí.
- OC-13 — Clima: búsqueda de ciudad (geocoding Open-Meteo) y conversor °C/°F desde Ajustes > Clima — +1 átomo (A13) — aprobado: sí.
- OC-14 — Clima: pronóstico de próximas 12 h y 5 días en el panel (configurable) — +1 átomo (A14) — aprobado: sí. Alertas derivadas y oficiales (SMN u otras) quedan anotadas para después.
- OC-15 — Gramática de teclado normalizada: flechas en editores, Enter activa, Esc sube un nivel, dígitos 1–5 para tabs, foco restaurado y hints por overlay — +1 átomo (A15) — aprobado: sí.
- OC-16 — Sistema de diseño: tokens (color, tipografía, espacio, radio, icono) + migración del CSS + pulido (focus ring único, transiciones) y verificación `tests/style.sh` — +1 átomo (A16) — aprobado: sí.
- OC-17 — Componentes unificados (`.btn` con variantes, `.field`, `.panel` con tamaños) + `styleguide.html` como muestrario vivo — +1 átomo (A17) — aprobado: sí.
- OC-18 — Themes: 6 presets (cyber, midnight, ember, matrix, synthwave, paper) + custom desde Ajustes > Apariencia, con capas alpha derivadas por `color-mix` — +1 átomo (A18) — aprobado: sí.
- OC-19 — Fondos animados: aurora, cortina/barrido, lluvia digital (canvas), grid synthwave y scanlines, elegibles desde Apariencia; respetan `prefers-reduced-motion` — +1 átomo (A19) — aprobado: sí.
- OC-20 — Glassmorphism: blur en paneles/búsqueda/topbar y superficies translúcidas en tiles/minis, con tokens de glass ajustables desde `:root` — costo 0 (sin átomo nuevo) — aprobado: sí.
- OC-21 — Historial de búsquedas con badge de motor en la barra (máx. 8, dedupe por query) + roadmap reordenado: 3/5/6/7 a bandeja de ideas; próximos 2, PWA, sync y apps — +1 átomo (A20) — aprobado: sí.
- OC-22 — Fixes de auditoría: validación http(s) de URLs, race del clima, default de background, template inválido en UI, `type=search` y `<noscript>` — +1 átomo (A21) — aprobado: sí.
- OC-23 — Fixes de auditoría (medios): foco al salir de inputs de overlay, limpiar historial, timezone con hora de la API, responsive vertical, README/start, roles aria y columnas del picker únicas — +1 átomo (A22) — aprobado: sí.
- OC-24 — Menores: favicon SVG + metas, historial movido a vista `H` (con `X` borrar y `L` limpiar), toggles de widgets (clima/historial) y borrado de `mockup.html` — +1 átomo (A23) — aprobado: sí.
- OC-25 — Menores 11/12 + optimizaciones: título del clima, lluvia con DPR/throttle/pausa, rail sin re-render dentro de la página, reloj por minuto y catálogo en paralelo — +1 átomo (A24) — aprobado: sí.
- OC-26 — Picker de iconos: preview con `<img>` y fade al cargar (en vez de mask vacío) + paginación incremental ("Mostrar más" con contador) — +1 átomo (A25) — aprobado: sí.
- OC-27 — Playwright como devDependency + `tests/ux.mjs` (`npm run ux`) para verificar foco y teclado en un navegador real — costo 0 átomos (infra de tests) — aprobado: sí.
- OC-28 — Plan UX A26–A30: núcleo de overlay y foco, gramática de flechas por nivel, rediseño de Ajustes, paneles de apps y picker — +5 átomos (A26–A30) — aprobado: sí.
- OC-29 — Accesos: embeber la vista del editor (`E`) en Ajustes > Accesos y que `E` abra esa sección como `S` abre Búsqueda — costo 0 (mismo átomo A28) — aprobado: sí.
- OC-30 — Overflow y scrollbars propias del tema (sin barras nativas) + espaciado consistente en paneles — costo 0 (mismo átomo A28) — aprobado: sí.
- OC-31 — Ajustes con ancho/alto fijos entre secciones, navegación vertical que no abandona la columna 2, `X` además de `Supr` en To-do y loader del clima sin el texto "Actualizando…" — +1 átomo (A30) — aprobado: sí.
- OC-32 — Regla única de navegación en Ajustes: `1–5` selecciona sección siempre (salvo edición de texto), `Enter` entra al primer control de la columna 2 y `Esc` vuelve a la tab activa antes de cerrar — +1 átomo (A31) — aprobado: sí.
- OC-33 — Tests herméticos de iconos (interceptar `api.iconify.design`, evitar el 429 por volumen) + `loading=lazy`/`decoding=async` en las previews del picker — +1 átomo (A33) — aprobado: sí (pedido al reportar el 429).
- OC-34 — Cache local de SVG de iconos, limpieza de CSS muerto y fullscreen solo con `F` (`Esc` ignorado dentro de fullscreen) — +1 átomo (A34) — aprobado: sí.
- OC-35 — Modo lite por URL (`?lite=1`): fondo animado, glass, animaciones y glows apagados para diagnosticar rendimiento en el kiosco — +1 átomo (A35) — aprobado: sí.
- OC-36 — PWA: manifest + service worker híbrido acotado (shell precacheado, navegación network-first, assets stale-while-revalidate, runtime de Iconify con tope) y registro en app.js — +1 átomo (A36) — aprobado: sí.
- OC-37 — Notas v2: múltiples notas (título = primera línea), mini-markdown propio, flujo lista/ver/editar con guardar/deshacer y migración del textarea único — +1 átomo (A37) — aprobado: sí.
- OC-38 — Notas: helper de formato markdown en el editor (cheatsheet con `<details>` nativo) — +1 átomo (A38) — aprobado: sí.
- OC-39 — To-do v2: contadores por filtro, limpiar hechas con deshacer (`Ctrl+Z`) y empty states por filtro — +1 átomo (A39) — aprobado: sí.
