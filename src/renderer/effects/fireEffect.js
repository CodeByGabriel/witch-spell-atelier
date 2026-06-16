// Fire: warm embers that flicker, rise and shrink as they cool.
import {
  portalPlane,
  screenDirection,
  scaledParticleCount,
  manifestationSpawn,
  applyManifestation,
  emitToTarget,
  particleAlpha,
  particleDepth,
  drawGlowOrb,
  randomBetween
} from "./effectUtils.js";

const RGB = [243, 128, 47];
const HOT = [255, 246, 188];

export function drawFireEffect(spellIR, ring, ctx, state, env) {
  const { dt, emission } = env;
  const plane = portalPlane(spellIR, ring);
  const dir = screenDirection(spellIR);
  const speed = (1.4 + spellIR.force * 3.4) * spellIR.effectScale;
  const flicker = (1 - spellIR.stability) * 1.6 + 0.35;
  const target = scaledParticleCount(120 + spellIR.force * 120, spellIR, emission);

  emitToTarget(state, target, () => {
    const base = manifestationSpawn(spellIR, ring, plane, dir, speed);
    return {
      ...base,
      radius: randomBetween(5, 11) * spellIR.effectScale,
      age: 0,
      life: randomBetween(30, 62) * (0.6 + spellIR.range * 0.8)
    };
  });

  for (const p of state.particles) {
    applyManifestation(p, spellIR, ring, dt);
    p.vx += randomBetween(-flicker, flicker) * 0.5 * dt;
    p.vy -= 0.04 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.age += dt;
  }

  for (const p of state.particles) {
    const radius = p.radius * (1 - particleDepth(p) * 0.45);
    drawGlowOrb(ctx, p.x, p.y, radius, RGB, particleAlpha(p) * emission, HOT);
  }
}
