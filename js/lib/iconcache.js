export const ICON_CACHE_KEY = "kiosco.iconCache";
export const ICON_CACHE_MAX = 200;

export function iconKey(name, color) {
  const n = String(name ?? "");
  const c = color ? String(color) : "";
  return c ? `${n}|${c}` : n;
}

export function svgDataUrl(svg) {
  return `data:image/svg+xml,${encodeURIComponent(String(svg ?? ""))}`;
}

// Inserta/mueve la clave al final (LRU) y recorta a `max`. No muta la entrada.
export function cachePut(cache, key, svg, max = ICON_CACHE_MAX) {
  if (!key || typeof svg !== "string" || !svg.includes("<svg")) return cache ?? {};
  const next = { ...(cache ?? {}) };
  delete next[key];
  next[key] = svg;
  const keys = Object.keys(next);
  for (const k of keys.slice(0, Math.max(0, keys.length - max))) delete next[k];
  return next;
}
