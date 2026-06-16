// Wind: pale curved streaks with turbulence; low stability adds curl.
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

const GLOW = [184, 232, 215];
const CORE = [228, 250, 235];

export function drawWindEffect(spellIR, ring, ctx, state, env) {
  const { dt, emission } = env;
  const plane = portalPlane(spellIR, ring);
  const dir = screenDirection(spellIR);
  const speed = (1.8 + spellIR.force * 3.2) * spellIR.effectScale;
  const curlAmount = (1 - spellIR.stability) * 0.05 + 0.005;
  const lineWidth = (2.2 + spellIR.force * 3) * spellIR.effectScale;
  const target = scaledParticleCount(80 + spellIR.force * 100, spellIR, emission);

  emitToTarget(state, target, () => {
    const base = manifestationSpawn(spellIR, ring, plane, dir, speed);
    return { ...base, px: base.x, py: base.y, age: 0, life: randomBetween(40, 78) * (0.7 + spellIR.range * 0.9) };
  });

  for (const p of state.particles) {
    applyManifestation(p, spellIR, ring, dt);
    const curl = randomBetween(-curlAmount, curlAmount);
    const nvx = p.vx + curl * p.vy * dt;
    const nvy = p.vy - curl * p.vx * dt;
    p.vx = nvx;
    p.vy = nvy;
    p.px = p.x;
    p.py = p.y;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.age += dt;
  }

  for (const p of state.particles) {
    const alpha = particleAlpha(p) * emission;
    drawStreak(ctx, p.px, p.py, p.x, p.y, lineWidth * 2.6, GLOW, alpha * 0.22);
    drawStreak(ctx, p.px, p.py, p.x, p.y, lineWidth, CORE, alpha * 0.85);
  }
}
