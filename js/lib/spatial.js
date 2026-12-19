const HORIZONTAL = new Set(["ArrowLeft", "ArrowRight"]);

function center(rect) {
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

function verticalOverlap(a, b) {
  return a.top < b.top + b.height && b.top < a.top + a.height;
}

// Devuelve el índice del elemento más cercano en la dirección pedida, o -1.
// Horizontal: se queda en la fila (exige solapamiento vertical).
// Vertical: manda la fila más cercana; el desvío horizontal desempata.
export function nearestInDirection(rects, index, key) {
  const cur = rects[index];
  if (!cur || rects.length < 2) return -1;

  const c = center(cur);
  const horizontal = HORIZONTAL.has(key);
  const sign = key === "ArrowRight" || key === "ArrowDown" ? 1 : -1;
  let best = -1;
  let bestScore = Infinity;

  for (let i = 0; i < rects.length; i++) {
    if (i === index) continue;
    const rect = rects[i];
    const p = center(rect);
    const main = horizontal ? (p.x - c.x) * sign : (p.y - c.y) * sign;
    if (main <= 0) continue;
    if (horizontal && !verticalOverlap(cur, rect)) continue;
    const cross = horizontal ? Math.abs(p.y - c.y) : Math.abs(p.x - c.x);
    const score = horizontal ? main + cross * 100 : main * 100 + cross;
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  }
  return best;
}
