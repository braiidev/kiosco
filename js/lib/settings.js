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
  };
}

export function cssVars(theme = {}) {
  const map = {
    accent: "--color-primary",
    accent2: "--color-secondary",
    bg: "--color-bg",
    fontScale: "--font-scale",
    overlayOpacity: "--overlay-opacity",
  };
  const vars = {};
  for (const [key, css] of Object.entries(map)) {
    if (theme[key] != null) vars[css] = String(theme[key]);
  }
  return vars;
}
