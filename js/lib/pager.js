export function pageCount(total, per) {
  return Math.max(1, Math.ceil(total / per));
}

export function pageSlice(items, page, per) {
  const count = pageCount(items.length, per);
  const p = Math.min(Math.max(0, page), count - 1);
  return items.slice(p * per, p * per + per);
}
