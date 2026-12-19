export function mergeSettings(defaults, overrides) {
  const d = defaults ?? {};
  const o = overrides ?? {};
  return {
    ...d,
    ...o,
    theme: { ...d.theme, ...o.theme },
    layout: { ...d.layout, ...o.layout },
    weather: { ...d.weather, ...o.weather },
    location: { ...d.location, ...o.location },
    background: { ...d.background, ...o.background },
    widgets: { ...d.widgets, ...o.widgets },
  };
}

const CSS_VAR_MAP = {
  accent: "--color-primary",
  accent2: "--color-secondary",
  accent3: "--color-tertiary",
  bg: "--color-bg",
  glowA: "--glow-a",
  glowB: "--glow-b",
  surface1: "--surface-1",
  surface2: "--surface-2",
  surface3: "--surface-3",
  surfaceBar: "--surface-bar",
  surfaceGlass: "--surface-glass",
  surfaceInput: "--surface-input",
  line: "--color-line",
  lineSoft: "--color-line-soft",
  text: "--color-text",
  soft: "--color-soft",
  icon: "--color-icon",
  muted: "--color-muted",
  faint: "--color-faint",
  dim: "--color-dim",
  dot: "--color-dot",
  hover: "--hover",
  surfaceFaint: "--surface-faint",
  overlay: "--overlay-rgb",
  fontScale: "--font-scale",
  overlayOpacity: "--overlay-opacity",
};

export const THEME_CSS_VARS = Object.values(CSS_VAR_MAP);

export function cssVars(theme = {}) {
  const vars = {};
  for (const [key, css] of Object.entries(CSS_VAR_MAP)) {
    if (theme[key] != null) vars[css] = String(theme[key]);
  }
  return vars;
}
