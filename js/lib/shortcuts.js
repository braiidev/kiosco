export function normalizeShortcuts(raw) {
  if (!Array.isArray(raw)) return null;
  const list = raw.filter((it) => it && typeof it === "object" && it.id && it.label);
  return list.length ? list : null;
}

function tailStart(list, pinned) {
  const i = list.findIndex((it) => pinned.includes(it.id));
  return i === -1 ? list.length : i;
}

export function isSafeUrl(value) {
  try {
    const url = new URL(String(value ?? ""));
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function addShortcut(list, item, pinned = []) {
  if (!item?.id || !String(item.label ?? "").trim()) return list;
  if (list.some((it) => it.id === item.id)) return list;
  if (item.type === "url" && !isSafeUrl(item.url)) return list;
  const at = tailStart(list, pinned);
  const clean = { ...item, label: String(item.label).trim() };
  return [...list.slice(0, at), clean, ...list.slice(at)];
}

export function removeShortcut(list, id, pinned = []) {
  if (pinned.includes(id)) return list;
  return list.filter((it) => it.id !== id);
}

export function moveShortcut(list, id, dir, pinned = []) {
  const i = list.findIndex((it) => it.id === id);
  const limit = tailStart(list, pinned);
  if (i === -1 || i >= limit) return list;
  const j = i + dir;
  if (j < 0 || j >= limit) return list;
  const next = [...list];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

export function updateShortcut(list, id, patch) {
  if (patch?.url !== undefined && !isSafeUrl(patch.url)) return list;
  return list.map((it) => (it.id === id ? { ...it, ...patch, id } : it));
}
