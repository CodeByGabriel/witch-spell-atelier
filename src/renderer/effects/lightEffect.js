// Light: fast golden trailed streaks rendered in three glowing layers.
import {
  portalPlane,
  screenDirection,
  scaledParticleCount,
  manifestationSpawn,
  applyManifestation,
  emitToTarget,
  particleAlpha,
  drawStreak,
  randomBetween
} from "./effectUtils.js";

const GOLD = [255, 248, 188];

export function drawLightEffect(spellIR, ring, ctx, state, env) {
  const { dt, emission } = env;
  const plane = portalPlane(spellIR, ring);
  const dir = screenDirection(spellIR);
  const speed = (2.4 + spellIR.force * 3.6) * spellIR.effectScale;
  const lineWidth = (1.4 + spellIR.force * 2.2) * spellIR.effectScale;
  const target = scaledParticleCount(46 + spellIR.force * 70, spellIR, emission);

  emitToTarget(state, target, () => {
    const base = manifestationSpawn(spellIR, ring, plane, dir, speed);
    return { ...base, px: base.x, py: base.y, age: 0, life: randomBetween(34, 70) * (0.7 + spellIR.range * 1.1) };
  });

  for (const p of state.particles) {
    applyManifestation(p, spellIR, ring, dt);
    p.px = p.x;
    p.py = p.y;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.age += dt;
  }

  for (const p of state.particles) {
    const alpha = particleAlpha(p) * emission;
    drawStreak(ctx, p.px, p.py, p.x, p.y, lineWidth * 6, GOLD, alpha * 0.12);
    drawStreak(ctx, p.px, p.py, p.x, p.y, lineWidth * 2.6, GOLD, alpha * 0.26);
    drawStreak(ctx, p.px, p.py, p.x, p.y, lineWidth * 0.8, [255, 255, 230], alpha * 0.5);
  }
}
