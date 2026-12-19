export function normalizeHistory(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((e) => e && typeof e.q === "string" && e.q.trim())
    .map((e) => ({
      q: e.q.trim(),
      engine: String(e.engine ?? "google"),
      at: Number(e.at) || 0,
    }));
}

export function addEntry(list, entry, max = 8) {
  const q = String(entry?.q ?? "").trim();
  if (!q) return list;
  const engine = String(entry?.engine ?? "google");
  const rest = list.filter((e) => e.q.toLowerCase() !== q.toLowerCase());
  return [{ q, engine, at: Number(entry?.at) || Date.now() }, ...rest].slice(0, max);
}

export function removeEntry(list, q) {
  const target = String(q ?? "").toLowerCase();
  return list.filter((e) => e.q.toLowerCase() !== target);
}
