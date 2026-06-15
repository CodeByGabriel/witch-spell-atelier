// Light: fast golden trailed streaks that hold a tight lane. focus/stability
// keep the beam coherent; range/force drive length and speed.

import {
  portalPlane,
  randomPortalPoint,
  screenDirection,
  scaledParticleCount,
  emitToTarget,
  particleAlpha,
  randomBetween,
  clamp
} from "./effectUtils.js";

export function drawLightEffect(spellIR, ring, ctx, state, env) {
  const { dt, emission } = env;
  const plane = portalPlane(spellIR, ring);
  const dir = screenDirection(spellIR);
  const speed = (2.4 + spellIR.force * 3.6) * spellIR.effectScale;
  const lane = clamp(0.2 + spellIR.focus * 0.8); // higher = tighter beam
  const lineWidth = (1.4 + spellIR.force * 2.2) * spellIR.effectScale;
  const target = scaledParticleCount(40 + spellIR.force * 60, spellIR, emission);

  emitToTarget(state, target, () => {
    const origin = randomPortalPoint(plane);
    const side = randomBetween(-1, 1) * (1 - lane) * 2.4;
    return {
      x: origin.x,
      y: origin.y,
      px: origin.x,
      py: origin.y,
      vx: dir.x * speed - dir.y * side,
      vy: dir.y * speed + dir.x * side,
      age: 0,
      life: randomBetween(34, 70) * (0.7 + spellIR.range * 1.1)
    };
  });

  for (const p of state.particles) {
    // Pull velocity back toward the lane direction (cohesion).
    p.vx += (dir.x * speed - p.vx) * lane * 0.08 * dt;
    p.vy += (dir.y * speed - p.vy) * lane * 0.08 * dt;
    p.px = p.x;
    p.py = p.y;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.age += dt;
  }

  ctx.lineCap = "round";
  for (const p of state.particles) {
    const alpha = particleAlpha(p) * emission;
    const layers = [
      { w: lineWidth * 6, a: 0.12 },
      { w: lineWidth * 2.6, a: 0.26 },
      { w: lineWidth * 0.8, a: 0.4 }
    ];
    for (const layer of layers) {
      ctx.strokeStyle = `rgba(255, 248, 188, ${layer.a * alpha})`;
      ctx.lineWidth = layer.w;
      ctx.beginPath();
      ctx.moveTo(p.px, p.py);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
  }
}
