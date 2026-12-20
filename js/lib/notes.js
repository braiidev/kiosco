export function normalizeNotes(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((n) => n && typeof n.text === "string")
    .map((n, i) => ({
      id: String(n.id ?? `n-${i}`),
      text: n.text,
      updatedAt: Number.isFinite(n.updatedAt) ? n.updatedAt : 0,
    }));
}

// Migra el textarea único viejo (string) a la primera nota.
export function migrateNotes(legacy, current) {
  const list = normalizeNotes(current);
  if (list.length) return list;
  if (typeof legacy === "string" && legacy.trim()) {
    return [{ id: "legacy", text: legacy, updatedAt: 0 }];
  }
  return [];
}

export function noteTitle(text) {
  const line = String(text ?? "").split("\n").find((l) => l.trim()) ?? "";
  const clean = line.trim()
    .replace(/^#{1,6}\s+/, "")
    .replace(/^[-*+>]\s+/, "")
    .replace(/^\d+[.)]\s+/, "");
  return clean.slice(0, 80) || "Sin título";
}

export function notePreview(text) {
  const lines = String(text ?? "").split("\n");
  const first = lines.findIndex((l) => l.trim());
  if (first === -1) return "";
  return lines.slice(first + 1)
    .map((l) => l
      .replace(/^\s*(?:[-*+]|\d+[.)])\s+/, "")
      .replace(/^\s*\[( |x|X)\]\s*/, "")
      .replace(/^\s*#+\s*/, "")
      .trim())
    .filter(Boolean)
    .join(" ")
    .replace(/[*_`]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 140);
}

export function addNote(list, text, id, now = Date.now()) {
  return [{ id: String(id), text: String(text ?? ""), updatedAt: now }, ...list];
}

export function updateNote(list, id, text, now = Date.now()) {
  return list.map((n) => (n.id === id ? { ...n, text: String(text ?? ""), updatedAt: now } : n));
}

export function removeNote(list, id) {
  return list.filter((n) => n.id !== id);
}
