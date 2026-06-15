// Decides whether a set of strokes topologically encloses an area — the real
// test for "the ring is sealed". We rasterize the ink, flood-fill the exterior
// from the border (4-neighbour), and ask whether a large, round, dry region
// survives in the middle.

import { boundsForStrokes, mean, stddev, clamp } from "../utils/geometry.js";

export function analyzeTopologicalClosure(strokes, config) {
  const empty = {
    closed: false,
    enclosedArea: 0,
    componentCount: 0,
    center: { x: 0, y: 0 },
    radius: 0,
    perfection: 0
  };
  if (!strokes.length) return empty;

  const ff = config.floodFill;
  const bounds = boundsForStrokes(strokes);
  const offsetX = bounds.minX - ff.paddingPx;
  const offsetY = bounds.minY - ff.paddingPx;
  const width = Math.max(4, Math.ceil(bounds.width) + ff.paddingPx * 2);
  const height = Math.max(4, Math.ceil(bounds.height) + ff.paddingPx * 2);
  const size = width * height;
  if (size > 6_000_000) return empty; // safety valve for pathological input

  const blocked = new Uint8Array(size);
  const idx = (x, y) => y * width + x;

  const stamp = (cx, cy) => {
    const gx = Math.round(cx - offsetX);
    const gy = Math.round(cy - offsetY);
    const r = ff.strokeRadiusPx;
    for (let y = gy - r; y <= gy + r; y += 1) {
      if (y < 0 || y >= height) continue;
      for (let x = gx - r; x <= gx + r; x += 1) {
        if (x < 0 || x >= width) continue;
        const dx = x - gx;
        const dy = y - gy;
        if (dx * dx + dy * dy <= r * r) blocked[idx(x, y)] = 1;
      }
    }
  };

  // Rasterize strokes by walking each segment at a fine sample step.
  for (const stroke of strokes) {
    const points = stroke.points || stroke;
    for (let i = 0; i < points.length; i += 1) {
      const a = points[i];
      stamp(a.x, a.y);
      const b = points[i + 1];
      if (!b) continue;
      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      const steps = Math.max(1, Math.ceil(dist / ff.sampleStepPx));
      for (let s = 1; s < steps; s += 1) {
        const t = s / steps;
        stamp(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
      }
    }
  }

  // Flood fill exterior water from the border (4-neighbour).
  const water = new Uint8Array(size);
  const queue = new Int32Array(size);
  let head = 0;
  let tail = 0;
  const enqueue = (i) => {
    water[i] = 1;
    queue[tail] = i;
    tail += 1;
  };
  for (let x = 0; x < width; x += 1) {
    if (!blocked[idx(x, 0)] && !water[idx(x, 0)]) enqueue(idx(x, 0));
    if (!blocked[idx(x, height - 1)] && !water[idx(x, height - 1)]) enqueue(idx(x, height - 1));
  }
  for (let y = 0; y < height; y += 1) {
    if (!blocked[idx(0, y)] && !water[idx(0, y)]) enqueue(idx(0, y));
    if (!blocked[idx(width - 1, y)] && !water[idx(width - 1, y)]) enqueue(idx(width - 1, y));
  }
  while (head < tail) {
    const i = queue[head];
    head += 1;
    const x = i % width;
    const y = (i - x) / width;
    if (x > 0) {
      const j = i - 1;
      if (!blocked[j] && !water[j]) enqueue(j);
    }
    if (x < width - 1) {
      const j = i + 1;
      if (!blocked[j] && !water[j]) enqueue(j);
    }
    if (y > 0) {
      const j = i - width;
      if (!blocked[j] && !water[j]) enqueue(j);
    }
    if (y < height - 1) {
      const j = i + width;
      if (!blocked[j] && !water[j]) enqueue(j);
    }
  }

  // Largest dry (enclosed) component.
  const visited = new Uint8Array(size);
  let largestArea = 0;
  let largestCells = null;
  let componentCount = 0;
  const compQueue = new Int32Array(size);
  for (let start = 0; start < size; start += 1) {
    if (blocked[start] || water[start] || visited[start]) continue;
    componentCount += 1;
    let qh = 0;
    let qt = 0;
    visited[start] = 1;
    compQueue[qt] = start;
    qt += 1;
    const cells = [];
    while (qh < qt) {
      const i = compQueue[qh];
      qh += 1;
      cells.push(i);
      const x = i % width;
      const y = (i - x) / width;
      const neighbours = [];
      if (x > 0) neighbours.push(i - 1);
      if (x < width - 1) neighbours.push(i + 1);
      if (y > 0) neighbours.push(i - width);
      if (y < height - 1) neighbours.push(i + width);
      for (const j of neighbours) {
        if (!blocked[j] && !water[j] && !visited[j]) {
          visited[j] = 1;
          compQueue[qt] = j;
          qt += 1;
        }
      }
    }
    if (cells.length > largestArea) {
      largestArea = cells.length;
      largestCells = cells;
    }
  }

  // Circularity / perfection from the water cells that touch ink (outer rim).
  const rimX = [];
  const rimY = [];
  for (let i = 0; i < size; i += 1) {
    if (!water[i]) continue;
    const x = i % width;
    const y = (i - x) / width;
    const touchesInk =
      (x > 0 && blocked[i - 1]) ||
      (x < width - 1 && blocked[i + 1]) ||
      (y > 0 && blocked[i - width]) ||
      (y < height - 1 && blocked[i + width]);
    if (touchesInk) {
      rimX.push(x);
      rimY.push(y);
    }
  }
  let perfection = 0;
  if (rimX.length > 8) {
    const cx = mean(rimX);
    const cy = mean(rimY);
    const distances = rimX.map((x, k) => Math.hypot(x - cx, rimY[k] - cy));
    const avg = mean(distances) || 1;
    const normalizedRmse = stddev(distances) / avg;
    perfection = clamp(1 - normalizedRmse / ff.maxNormalizedRmse);
  }

  const bboxArea = Math.max(1, bounds.width * bounds.height);
  const closed =
    largestArea >= ff.minEnclosedAreaPx &&
    largestArea >= bboxArea * ff.minEnclosedAreaRatio &&
    perfection >= ff.minPerfection;

  let center = { x: bounds.minX + bounds.width / 2, y: bounds.minY + bounds.height / 2 };
  if (largestCells && largestCells.length) {
    let sx = 0;
    let sy = 0;
    for (const i of largestCells) {
      const x = i % width;
      const y = (i - x) / width;
      sx += x;
      sy += y;
    }
    center = {
      x: sx / largestCells.length + offsetX,
      y: sy / largestCells.length + offsetY
    };
  }
  const radius = Math.sqrt(largestArea / Math.PI);

  return { closed, enclosedArea: largestArea, componentCount, center, radius, perfection };
}
