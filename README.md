# Kiosco Web

Launcher de escritorio pensado para correr a pantalla completa en un monitor (modo kiosco):
accesos directos, reloj/fecha, clima con pronóstico, buscador multi-motor, notas y to-do.
Sin dependencias y sin build: HTML + CSS + JS módulos.

## Correr

Necesita servirse por HTTP (son ES modules; `file://` no funciona):

```bash
npm start          # python3 -m http.server 8080
# o
python3 -m http.server 8080
```

Abrir http://localhost:8080.

## Atajos

| Tecla | Acción |
|---|---|
| `← → ↑ ↓` | Navegar el rail / celdas de un editor |
| `Enter` | Abrir el item enfocado |
| `Esc` | Subir un nivel: campo → panel → rail |
| `/` | Enfocar el buscador (`↑/↓` cambia motor, `Enter` busca) |
| `E` | Editar accesos (Ajustes > Accesos) |
| `G` | Ajustes (`1–5` cambia de pestaña) |
| `S` | Editar buscadores (Ajustes > Búsqueda) |
| `W` | Abrir clima (`Enter` refresca) |
| `F` | Pantalla completa (único toggle: `Esc` no sale) |

Flechas: en el rail mueven las tarjetas (con wrap entre páginas); dentro de un panel mueven entre
controles (`←/→` se queda en la fila, `↑/↓` va a la fila más cercana); en Ajustes `1–5` o `↑/↓`
cambia de sección, `Enter` entra al primer control y `Esc` vuelve a la sección (otro `Esc` cierra;
el eje se adapta si el menú pasa a horizontal).
En To-do: `↑/↓` mover, `Enter` marcar, `E` editar, `X`/`Supr` borrar.

## Config

- Defaults en `config.js` (accesos, motores, temas, layout, clima, fondos).
- `index.html?lite=1`: override de sesión que apaga fondo animado, glass, animaciones y glows (diagnóstico de rendimiento).
- Cambios desde la UI se guardan como override en `localStorage` (`kiosco.*`).
- Cada panel de Ajustes tiene "Restablecer" para volver a los defaults.

## Tests

```bash
npm test        # node --test tests/*.test.mjs
npm run smoke   # estructura del shell + styleguide
npm run style   # tokens: sin hex/radius/font-size mágicos fuera de :root
npm run ux      # navegador real (Playwright): foco, Esc por niveles, flechas, ajustes
```

## Archivos

- `index.html` / `css/styles.css` / `js/app.js` + `js/lib/*` (lógica pura testeable).
- `config.js` · `styleguide.html` (muestrario de UI) · `AUDIT.md` · `TODO.md` (roadmap y átomos).
- `sw.js` + `manifest.webmanifest`: PWA offline. Al cambiar el shell, subir `VERSION` en `sw.js`.
