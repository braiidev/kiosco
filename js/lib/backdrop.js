export const EFFECTS = ["aurora", "sweep", "rain", "grid", "scanlines", "none"];

export function normalizeEffect(value) {
  return EFFECTS.includes(value) ? value : "aurora";
}

export function rainColumns(width, spacing = 32) {
  return Math.max(1, Math.floor(width / spacing));
}
