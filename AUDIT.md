# Auditoría general — Kiosco Web

Fecha: 2026-12-19 · Método: revisión de `index.html`, `config.js`, `js/app.js`, `js/lib/*`, `css/styles.css`,
`tests/` + suite completa (65 tests) + `tests/style.sh` + `tests/smoke.sh`.
Checklist de referencia: a11y, performance, seguridad, UX/teclado, calidad de código, tests, offline/PWA.
(La búsqueda web no estaba disponible: sin saldo y fetch del checklist bloqueado.)

## Críticos

1. **URLs sin validar esquema** (`openItem`, `js/app.js`): se abre `item.url` con `window.open`.
   Un `javascript:...` cargado desde el editor podría ejecutarse. Fix: validar `http(s)` al agregar/editar
   (en `addShortcut`/`updateShortcut` o un `isSafeUrl`) y también al abrir.
2. **Race en `refreshWeather`**: `weatherBusy` se setea después de `await resolveLocation()`;
   dos llamadas simultáneas (botón + intervalo) pasan el guard y duplican el fetch. Fix: tomarlo al inicio
   con `try/finally` abarcando todo.
3. **`settings.background` no recibe el default**: el `mergeSettings` inicial sólo pasa
   `theme/layout/weather/location`. Sin override, `settings.background` queda `{}` en vez de
   `{ effect: "aurora" }` (funciona por el fallback de `normalizeEffect`, pero el default se pierde).

## Medios

4. **Template inválido deja la UI mintiendo** (editor de motores): `inlineEdit` escribe el valor en el
   botón y recién después `onSave` valida `{q}` y rechaza; el texto mostrado queda inválido hasta el
   próximo re-render. Fix: validar antes de editar o re-renderizar al rechazar.
5. **Sin responsive vertical**: todo es `vw`; en una ventana que no sea 16:9 los paneles altos
   (clima con 12 h + 5 días, ajustes) pueden desbordar. Fix: `clamp()`/`vmin` o `max-height + overflow` en `.panel`.
6. **`file://` no funciona**: son ES modules; hay que servir por http. No hay README ni `npm start`.
   Fix: documentar `python3 -m http.server` y/o script `start`.
7. **Historial sin limpiar**: no hay forma de borrar entradas (solo dedupe y tope 8). Fix: botón × por chip o reset en Ajustes.
8. **Esc en inputs de overlay**: hace blur y el foco cae al body (no vuelve al control del panel).
   Fix: recordar el control anterior y devolverle el foco.
9. **Timezone de `nextHours`**: compara hora local de la máquina con horas del lugar; si difieren
   (kiosco en otra TZ), la ventana de 12 h se corre. Fix: usar `current.time` de la API como referencia.

## Menores

10. Tarjetas del rail son `<article tabindex=0>` sin `role="button"` ni `aria-label` (`renderTile`).
11. `weatherEl.title` con la edad del dato queda viejo hasta el próximo render (el tick no lo actualiza).
12. Canvas de lluvia sin `devicePixelRatio` y sin throttle; con scanlines + glass puede pesar en equipos flojos.
13. Columnas del picker: `cols = 8` duplicado entre JS y CSS (`repeat(8, 1fr)`); puede desincronizarse.
14. Falta `meta name="color-scheme"`, favicon propio y descripción.
15. Pestaña **Widgets** de Ajustes es un placeholder ("En construcción…").
16. `mockup.html` quedó desactualizado respecto de la app real (puede confundir).

## Optimizaciones

- **Rail**: cada flecha re-renderiza la página completa (`replaceChildren`). Si la página no cambia,
  alcanza con mover la clase `.focused` y el foco. (Relacionado con el parpadeo ya resuelto por caché.)
- **Reloj**: `setInterval(1000)` actualiza aunque cambie solo el minuto; podría comparar `HH:MM`.
- **Catálogo de iconos**: descarga las colecciones completas; alternativa: search API cacheada por query.
- **Glass**: limitar `backdrop-filter` a superficies estáticas (ya aplicado) y evitar sumar blur a más elementos.

## Lo que está bien

- Sin dependencias; lógica pura separada del DOM y con 65 tests verdes.
- Render de texto con `textContent` (sin XSS en labels/queries); `noopener` en `window.open`.
- Tokens de diseño verificados por `style.sh`; temas completos; `prefers-reduced-motion` respetado.
- Cachés con TTL y fallback (clima, catálogo, motores, accesos); estado persistido y reseteable.
- Controles nativos (select/inputs/buttons) y gramática de teclado consistente.

## Prioridad sugerida

1. Validación de URLs (seguridad).
2. Race del clima + default de background (correctitud barata).
3. Template inválido en UI.
4. Responsive vertical (`clamp` + `max-height` en paneles).
5. README/start + limpiar historial.

## Contraste con Front-End Checklist + W3C (agregado)

Se bajó la checklist pública con `curl` (la búsqueda web del entorno no tenía saldo) y se validó el HTML
con la API del validador W3C:

- `index.html` y `styleguide.html`: **sin errores** tras corregir `aria-label` en `#history` (faltaba `role="group"`).
- Aplican y faltan: favicons multi-dispositivo, `<noscript>` fallback, manifest/PWA (ya en roadmap),
  `type="search"` en el buscador.
- No aplican (kiosk local, sin backend ni deploy público): SRI, CSP/HTTPS de servidor, SEO avanzado, i18n.

## UX / interacción (ronda 2)

Método: lectura completa de `js/app.js`, `js/lib/*` y `css/styles.css`, más verificación en navegador real
con Playwright (`tests/ux.mjs`, `npm run ux`). Numeración propia de esta ronda.

### Jerarquía y foco
1. El overlay no es un diálogo: `showOverlay` sólo reemplaza hijos; sin `role`/`aria-modal`, sin `inert`
   al fondo y sin trampa de Tab → el foco se escapa al rail/topbar/buscador.
2. Foco inicial inconsistente: Carpeta Apps y Notas no enfocan nada (sólo Clima y Ajustes).
3. Flechas sin nivel: el handler global mueve el rail aunque el foco esté en el engranaje o el clima;
   dentro de Ajustes no hay flechas → las tabs no responden ←/→ y ↑/↓ scrollea el panel debajo.
4. Sin pila de overlays: Ajustes → Editor → Esc cierra todo; Picker → Esc reabre el editor a mano.
5. `Enter` sólo abre si el foco está en `.tile`, pero las flechas mueven el rail siempre.
6. Wrap en el rail (`moveFocus`) vs clamp en grids (`nextCell`): misma tecla, distinto comportamiento.

### Ajustes
7. Tabs sin `tablist`/`tab`/`tabpanel`, sin roving tabindex ni ←/→.
8. `renderContent()` re-crea el tab entero en cada cambio: pierde foco, scroll y resultados de geocoding.
9. Lista uniforme de filas sin jerarquía: sin títulos de sección ni descripciones; booleanos como
   `<select Sí/No>`; sliders sin valor visible; colores sin nombre/preview; "Restablecer" mezclado.
10. `:focus-visible` sólo en `.btn/.tab/.mini/.picker-item`; el resto depende del browser.

### Picker
11. Al llegar el catálogo, `renderGrid()` reemplaza el DOM: el foco cae al body si ya estabas navegando.
    Sin estado "cargando".
12. "Mostrar más" no se alcanza con flechas desde el grid.
13. `Enter` en el filtro elige el primer match sin preview.
14. `Esc` pierde el estado del editor (re-render).

### Apps y buscador
15. To-do sin edición de texto y tab-order 2N; Historial con filas `<div>` clickeables sin semántica;
    Clima sin feedback de "actualizando"/error; sin botón × visible de cierre para mouse.
16. `closeOverlay` vuelve siempre al rail, no al control que abrió el overlay.
17. Buscador sin feedback si el template falla (`buildUrl` devuelve null en silencio).

## Resueltos (2026-12-19)

- **A21**: URLs http(s) (1), race del clima (2), default de background (3), template inválido (4),
  `type="search"`/`<noscript>` y `role` del historial.
- **A22**: responsive vertical (`max-height` en paneles) (5), README + `npm start` (6),
  limpiar historial (7), foco al salir de un input de overlay (8), timezone de `nextHours` (9),
  roles/aria de tarjetas (10), `cols` del picker único (13).
- **A23**: favicon propio + metas (14), tab Widgets con toggles y historial movido a vista `H`
  (`X` borra, `L` limpia, `H`/`Esc` cierra) (15), `mockup.html` borrado (16).
- **A24**: título del clima actualizado en el tick (11), lluvia con DPR/throttle/pausa (12) y
  optimizaciones: rail sin re-render dentro de la misma página, reloj solo al cambiar el minuto y
  catálogo en fetch paralelo. Se descartó el search-por-query del catálogo: para un kiosco es peor
  (más requests, no filtra offline) que la colección cacheada.
- **A26** (UX 1, 2, 4, 14, 16): pila de overlays con Esc por niveles, diálogo modal
  (`role`/`aria-modal`/`aria-labelledby`), fondo `inert`, trampa de Tab con `cycleIndex`, foco inicial
  por panel y restauración al disparador. Verificado en navegador real con Playwright (`npm run ux`).
- **A27** (UX 3, 5, 6): navegación espacial (`js/lib/spatial.js`) dentro de la capa superior:
  `←/→` se queda en la fila y `↑/↓` va a la fila más cercana; las tabs cambian con flechas y el
  contenido no scrollea debajo; las flechas del rail sólo actúan con foco en el rail; `Enter` abre
  la tarjeta enfocada (antes abría la del índice interno).
- **A28** (UX 7, 8, 9, 10): Ajustes en dos columnas con nav persistente y una sola columna de
  contenido re-renderizable; tabs ARIA con roving tabindex; secciones con jerarquía; switches,
  segmented y sliders con valor visible; scrollbars propias del tema y overflow contenido
  (panel fijo, columna scrolleable); el editor de accesos quedó embebido en Accesos (`E` abre esa
  sección, como `S` en Búsqueda).
- **A29** (UX 15): To-do con fila enfocable (`↑/↓` mover, `Enter` marcar, `E` editar, `Supr` borrar)
  y `updateTodo` testeado; Historial como listbox con `aria-activedescendant`, × por fila y botón
  Limpiar; Clima con loader `…`, `✓` y error visible (`aria-live`), `refreshWeather` devuelve estado;
  × de cierre en todos los paneles.
- **A30** (UX 3, 15): Ajustes con tamaño fijo (`64vw × 86vh`) entre secciones; dentro de la columna
  de contenido `↑/↓` quedan en esa columna (y atraviesan selects/ranges, que conservan `←/→` para
  editar); To-do borra con `X` o `Supr`; el clima muestra `...` mientras carga, sin el texto
  "Actualizando…".
- **A31** (UX 3): regla única en Ajustes: `1–5` selecciona sección salvo edición de texto, `Enter`
  en una tab entra al primer control de la columna 2 y `Esc` desde la columna 2 vuelve a la tab
  activa (el segundo `Esc` cierra).
- **A32** (UX 11, 12, 13): picker con loader shimmer, foco preservado al llegar el catálogo o cargar
  más, "Mostrar más" alcanzable con `↓`/`Enter` y `Enter` en el filtro entra a la grilla (elegir
  requiere `Enter` sobre el icono, con el nombre en la línea de conteo); `Esc` en To-do vuelve a
  los filtros.
- **A33**: tests de UX herméticos (interceptan `api.iconify.design`) tras el 429 del CDN, y previews
  del picker con `loading="lazy"`/`decoding="async"`.
- **A34**: cache de SVG de iconos en localStorage (offline y menos presión al CDN), CSS muerto
  removido (`.tabs`, `.settings-rows`, `.panel--lg`, `.panel--xl`, `.engine-template`) y fullscreen
  con Keyboard Lock: solo `F` togglea y `Esc` no hace nada dentro.
- **A35**: `?lite=1` como override de sesión para diagnosticar rendimiento: fondo sin animar,
  sin `backdrop-filter`, sin transiciones y sin glows/sombras grandes.
- **A36**: PWA con manifest y service worker híbrido acotado (shell precacheado, navegación
  network-first, assets stale-while-revalidate, runtime de Iconify con tope de 80 y limpieza por
  versión); verificado en navegador real cortando la red y recargando.
- **A37**: Notas v2 con múltiples notas, título derivado de la primera línea, parser/renderer de
  mini-markdown seguro (sin `innerHTML`), flujo lista → ver → editar con guardar/deshacer y
  migración del texto viejo.
- **A38**: helper de formato en el editor de Notas: `<details>` nativo con la sintaxis md soportada
  (sin estado JS extra).
- **A39**: To-do con contadores por filtro, limpiar hechas, deshacer (`Ctrl+Z` o botón) y empty
  states por filtro.
