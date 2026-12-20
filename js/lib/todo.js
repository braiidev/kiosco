export function normalizeTodo(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((it) => it && typeof it.text === "string" && it.text.trim())
    .map((it) => ({
      id: String(it.id ?? it.text),
      text: it.text.trim(),
      done: Boolean(it.done),
    }));
}

export function addTodo(list, text, id) {
  const clean = String(text ?? "").trim();
  if (!clean) return list;
  if (list.some((it) => it.text.toLowerCase() === clean.toLowerCase())) return list;
  return [...list, { id, text: clean, done: false }];
}

export function toggleTodo(list, id) {
  return list.map((it) => (it.id === id ? { ...it, done: !it.done } : it));
}

export function updateTodo(list, id, text) {
  const clean = String(text ?? "").trim();
  if (!clean) return list;
  if (list.some((it) => it.id !== id && it.text.toLowerCase() === clean.toLowerCase())) return list;
  return list.map((it) => (it.id === id ? { ...it, text: clean } : it));
}

export function removeTodo(list, id) {
  return list.filter((it) => it.id !== id);
}

export function filterTodo(list, filter = "all") {
  if (filter === "pending") return list.filter((it) => !it.done);
  if (filter === "done") return list.filter((it) => it.done);
  return list;
}

export function todoCounts(list) {
  const done = list.filter((it) => it.done).length;
  return { all: list.length, pending: list.length - done, done };
}

export function removeDone(list) {
  return list.filter((it) => !it.done);
}
