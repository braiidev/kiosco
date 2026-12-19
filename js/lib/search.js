export function buildUrl(template, query) {
  const q = String(query ?? "").trim();
  if (!q || typeof template !== "string" || !template.includes("{q}")) return null;
  return template.replace("{q}", encodeURIComponent(q));
}

export function engineById(engines, id, fallbackId) {
  return engines.find((e) => e.id === id)
    ?? engines.find((e) => e.id === fallbackId)
    ?? engines[0]
    ?? null;
}
