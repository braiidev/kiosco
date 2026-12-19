import { slugify } from "./icons.js";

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

export function isValidTemplate(template) {
  return typeof template === "string"
    && template.includes("{q}")
    && /^https?:\/\//.test(template.trim());
}

export function normalizeEngines(raw) {
  if (!Array.isArray(raw)) return null;
  const list = raw.filter((e) => e && e.id && e.label && isValidTemplate(e.template));
  return list.length ? list : null;
}

export function addEngine(list, { label, template }) {
  const name = String(label ?? "").trim();
  const tpl = String(template ?? "").trim();
  if (!name || !isValidTemplate(tpl)) return list;
  const id = slugify(name);
  if (!id || list.some((e) => e.id === id)) return list;
  return [...list, { id, label: name, template: tpl }];
}

export function removeEngine(list, id) {
  if (list.length <= 1) return list;
  return list.filter((e) => e.id !== id);
}

export function moveEngine(list, id, dir) {
  const i = list.findIndex((e) => e.id === id);
  if (i === -1) return list;
  const j = i + dir;
  if (j < 0 || j >= list.length) return list;
  const next = [...list];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

export function updateEngine(list, id, patch) {
  if (patch?.template !== undefined && !isValidTemplate(patch.template)) return list;
  return list.map((e) => (e.id === id ? { ...e, ...patch, id: e.id } : e));
}

export function cycleEngine(engines, currentId, dir = 1) {
  if (!engines.length) return null;
  const i = engines.findIndex((e) => e.id === currentId);
  const next = i === -1 ? 0 : (i + dir + engines.length) % engines.length;
  return engines[next].id;
}
