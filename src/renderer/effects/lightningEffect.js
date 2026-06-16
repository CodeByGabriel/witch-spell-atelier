// Lightning: fast jagged bolts that flicker, with bright cores and sparks.
import {
  portalPlane,
  screenDirection,
  scaledParticleCount,
  manifestationSpawn,
  applyManifestation,
  emitToTarget,
  particleAlpha,
  randomBetween
} from "./effectUtils.js";

function jaggedBolt(ctx, x0, y0, x1, y1, segs, jitter, color, width, alpha) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const px = -dy / len;
  const py = dx / len;
  ctx.strokeStyle = `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${alpha})`;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  for (let i = 1; i < segs; i += 1) {
    const t = i / segs;
    const off = randomBetween(-jitter, jitter);
    ctx.lineTo(x0 + dx * t + px * off, y0 + dy * t + py * off);
  }
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

export function drawLightningEffect(spellIR, ring, ctx, state, env) {
  const { dt, emission } = env;
  const plane = portalPlane(spellIR, ring);
  const dir = screenDirection(spellIR);
  const speed = (2.6 + spellIR.force * 4) * spellIR.effectScale;
  const jolt = (1 - spellIR.stability) * 2 + 0.6;
  const width = (1.6 + spellIR.force * 2.4) * spellIR.effectScale;
  const target = scaledParticleCount(48 + spellIR.force * 64, spellIR, emission);

  emitToTarget(state, target, () => {
    const base = manifestationSpawn(spellIR, ring, plane, dir, speed);
    return { ...base, age: 0, life: randomBetween(20, 44) * (0.7 + spellIR.range * 1.1) };
  });

  for (const p of state.particles) {
    applyManifestation(p, spellIR, ring, dt);
    p.vx += randomBetween(-jolt, jolt) * dt;
    p.vy += randomBetween(-jolt, jolt) * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.age += dt;
  }

  for (const p of state.particles) {
    const alpha = particleAlpha(p) * emission * randomBetween(0.55, 1);
    const tailX = p.x - p.vx * 4;
    const tailY = p.y - p.vy * 4;
    const jitter = width * 2.2;
    jaggedBolt(ctx, tailX, tailY, p.x, p.y, 4, jitter, [120, 160, 255], width * 3, alpha * 0.25);
    jaggedBolt(ctx, tailX, tailY, p.x, p.y, 4, jitter, [225, 235, 255], width, alpha * 0.9);
  }
}
