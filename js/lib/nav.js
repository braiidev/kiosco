export function wrap(n, length) {
  return ((n % length) + length) % length;
}

export function moveFocus(index, length, key, columns = 1) {
  if (length <= 0) return 0;
  switch (key) {
    case "ArrowRight": return wrap(index + 1, length);
    case "ArrowLeft": return wrap(index - 1, length);
    case "ArrowDown": return wrap(index + columns, length);
    case "ArrowUp": return wrap(index - columns, length);
    default: return index;
  }
}

export function pageFor(index, perPage) {
  return Math.floor(index / perPage);
}
