// Renders the ink strokes on the glyph canvas, the activation glow, and the
// optional debug overlays (ring fit, stroke ids, candidate boxes).

import { CONFIG } from "../config.js";
import { centerOfBounds } from "../utils/geometry.js";

export function drawSingleStroke(ctx, stroke, { color, lineWidth, alpha }) {
  const points = stroke.points || [];
  if (points.length < 1) return;
  ctx.save();
  ctx.globalAlpha = alpha ?? 1;
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
  ctx.stroke();
  ctx.restore();
}

export function drawStrokes(ctx, strokes, previewStroke, config = CONFIG) {
  for (const stroke of strokes) {
    drawSingleStroke(ctx, stroke, { color: config.renderer.inkColor, lineWidth: 3.2, alpha: 1 });
  }
  if (previewStroke && previewStroke.points.length > 1) {
    drawSingleStroke(ctx, previewStroke, { color: config.renderer.inkColor, lineWidth: 3.2, alpha: 0.7 });
  }
}

export function drawGlowingStroke(ctx, stroke, timestamp, fade = 1) {
  const points = stroke.points || [];
  if (points.length < 1) return;
  const pulse = 0.5 + 0.5 * Math.sin(timestamp * 0.004);
  const layers = [
    { width: 12, blur: 24, alpha: 0.25 },
    { width: 5, blur: 12, alpha: 0.5 }
  ];
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (const layer of layers) {
    ctx.strokeStyle = `rgba(255, 226, 150, ${layer.alpha * fade * (0.6 + 0.4 * pulse)})`;
    ctx.shadowColor = "rgba(255, 214, 130, 0.9)";
    ctx.shadowBlur = layer.blur;
    ctx.lineWidth = layer.width;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawEraserCursor(ctx, cursor) {
  if (!cursor) return;
  ctx.save();
  ctx.strokeStyle = "rgba(36, 27, 22, 0.5)";
  ctx.fillStyle = "rgba(220, 112, 95, 0.12)";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.arc(cursor.x, cursor.y, cursor.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawRingDebug(ctx, ring) {
  if (!ring || !ring.found) return;
  ctx.save();
  ctx.strokeStyle = "rgba(43, 122, 214, 0.8)";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.arc(ring.center.x, ring.center.y, ring.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "rgba(43, 122, 214, 0.9)";
  ctx.beginPath();
  ctx.arc(ring.center.x, ring.center.y, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawStrokeIdDebug(ctx, strokes) {
  ctx.save();
  ctx.font = "12px monospace";
  ctx.fillStyle = "rgba(36, 27, 22, 0.85)";
  for (const stroke of strokes) {
    const p = stroke.points[0];
    if (!p) continue;
    ctx.fillText(stroke.id, p.x + 4, p.y - 4);
  }
  ctx.restore();
}

export function drawCandidateDebug(ctx, candidates) {
  ctx.save();
  ctx.strokeStyle = "rgba(176, 47, 120, 0.7)";
  ctx.fillStyle = "rgba(176, 47, 120, 0.9)";
  ctx.font = "11px monospace";
  ctx.lineWidth = 1;
  for (const candidate of candidates) {
    const b = candidate.bounds;
    ctx.strokeRect(b.minX, b.minY, b.width, b.height);
    const c = centerOfBounds(b);
    ctx.fillText(candidate.candidateId, c.x, b.minY - 4);
  }
  ctx.restore();
}
