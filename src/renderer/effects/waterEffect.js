// Water: blue droplets that arc and fall with gravity, wobbling as they go.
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

const RGB = [74, 158, 232];
const HOT = [198, 236, 255];

export function drawWaterEffect(spellIR, ring, ctx, state, env) {
  const { dt, emission } = env;
  const plane = portalPlane(spellIR, ring);
  const dir = screenDirection(spellIR);
  const speed = (1.1 + spellIR.force * 2.6) * spellIR.effectScale;
  const wobble = (1 - spellIR.stability) * 1.3;
  const gravity = spellIR.gravity * 0.12;
  const target = scaledParticleCount(110 + spellIR.force * 90, spellIR, emission);

  emitToTarget(state, target, () => {
    const base = manifestationSpawn(spellIR, ring, plane, dir, speed);
    return {
      ...base,
      radius: randomBetween(4, 9) * spellIR.effectScale,
      age: 0,
      life: randomBetween(46, 86) * (0.7 + spellIR.range * 0.7)
    };
  });

  for (const p of state.particles) {
    applyManifestation(p, spellIR, ring, dt);
    p.vy += gravity * dt;
    p.vx += randomBetween(-wobble, wobble) * 0.25 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.age += dt;
  }

  for (const p of state.particles) {
    const radius = p.radius * (1 - particleDepth(p) * 0.3);
    drawGlowOrb(ctx, p.x, p.y, radius, RGB, particleAlpha(p) * emission, HOT);
  }
}
