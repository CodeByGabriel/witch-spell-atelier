// In-memory store of completed strokes with stable sequential ids (s1, s2, ...).
// Returns fresh copies so callers can never mutate stored data.

function clonePoints(points) {
  return points.map((point) => ({
    x: point.x,
    y: point.y,
    pressure: point.pressure,
    t: point.t
  }));
}

export function createStrokeStore() {
  let strokes = [];
  let nextId = 1;

  function addStroke(stroke) {
    const points = clonePoints(stroke.points || []);
    const startedAt = points.length ? points[0].t : performance.now();
    const endedAt = points.length ? points[points.length - 1].t : startedAt;
    const stored = {
      id: `s${nextId}`,
      points,
      startedAt,
      endedAt
    };
    nextId += 1;
    strokes.push(stored);
    return stored;
  }

  function undo() {
    return strokes.pop() || null;
  }

  function removeStrokes(ids) {
    const set = new Set(ids);
    const before = strokes.length;
    strokes = strokes.filter((stroke) => !set.has(stroke.id));
    return before - strokes.length;
  }

  function clear() {
    strokes = [];
    nextId = 1;
  }

  function count() {
    return strokes.length;
  }

  function getStrokes() {
    return strokes.map((stroke) => ({
      id: stroke.id,
      points: clonePoints(stroke.points),
      startedAt: stroke.startedAt,
      endedAt: stroke.endedAt
    }));
  }

  return { addStroke, undo, removeStrokes, clear, count, getStrokes };
}
