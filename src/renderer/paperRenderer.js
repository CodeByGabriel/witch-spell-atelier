// Draws the paper background and the optional ring guides (concentric layer
// circles + radial spokes) on the glyph canvas.

import { CONFIG } from "../config.js";

export function drawPaper(ctx, width, height, config = CONFIG) {
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, config.renderer.paperTop);
  gradient.addColorStop(0.55, config.renderer.paperMid);
  gradient.addColorStop(1, config.renderer.paperBottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
}

export function drawGuides(ctx, width, height, config = CONFIG) {
  const cx = width / 2;
  const cy = height / 2;
  const baseRadius = Math.min(width, height) * 0.42;
  const { layers } = config;
  const rings = [layers.centerMax, layers.middleMax, layers.outerMax, 1].map((r) => r * baseRadius);

  ctx.save();
  ctx.strokeStyle = config.renderer.guideColor;
  ctx.lineWidth = 1;

  ctx.setLineDash([8, 10]);
  for (const radius of rings) {
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.setLineDash([5, 16]);
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(angle) * baseRadius, cy + Math.sin(angle) * baseRadius);
    ctx.stroke();
  }
  ctx.restore();
}
