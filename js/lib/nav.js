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

export function cycleIndex(index, length, dir = 1) {
  if (length <= 0) return -1;
  if (index < 0) return dir < 0 ? length - 1 : 0;
  return (index + dir + length) % length;
}

export function nextCell(rows, r, c, key) {
  const height = rows.length;
  if (!height) return { r: 0, c: 0 };
  const clamp = (v, n) => Math.min(Math.max(0, v), n - 1);

  let nr = clamp(r, height);
  let nc = clamp(c, rows[nr]);

  if (key === "ArrowRight") nc = clamp(nc + 1, rows[nr]);
  else if (key === "ArrowLeft") nc = clamp(nc - 1, rows[nr]);
  else if (key === "ArrowDown") nr = clamp(nr + 1, height);
  else if (key === "ArrowUp") nr = clamp(nr - 1, height);

  return { r: nr, c: clamp(nc, rows[nr]) };
}
