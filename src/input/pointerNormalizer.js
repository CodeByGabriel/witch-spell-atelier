// Turns raw pointer events into canvas-space points and decides which points
// are worth keeping (distance thinning).

import { distance } from "../utils/geometry.js";
import { CONFIG } from "../config.js";

export function canvasPointFromEvent(event, canvas) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / (rect.width || canvas.width);
  const scaleY = canvas.height / (rect.height || canvas.height);
  const x = (event.clientX - rect.left) * scaleX;
  const y = (event.clientY - rect.top) * scaleY;
  const rawPressure = event.pressure;
  const pressure =
    typeof rawPressure === "number" && rawPressure > 0
      ? rawPressure
      : CONFIG.input.pressureDefault;
  return { x, y, pressure, t: performance.now() };
}

export function shouldKeepPoint(points, point, minDistance) {
  if (!points.length) return true;
  const last = points[points.length - 1];
  return distance(last, point) >= minDistance;
}
