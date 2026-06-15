// Earth: slow, heavy brown squares that drift outward and settle. Heavier and
// slower than the other elements; spread widens the spray.

import {
  portalPlane,
  randomPortalPoint,
  screenDirection,
  scaledParticleCount,
  emitToTarget,
  particleAlpha,
  particleDepth,
  randomBetween
} from "./effectUtils.js";

export function drawEarthEffect(spellIR, ring, ctx, state, env) {
  const { dt, emission } = env;
  const plane = portalPlane(spellIR, ring);
  const dir = screenDirection(spellIR);
  const speed = (0.6 + spellIR.force * 1.8) * spellIR.effectScale;
  const spray = (0.4 + spellIR.spread) * speed;
  const target = scaledParticleCount(60 + spellIR.force * 70, spellIR, emission);

  emitToTarget(state, target, () => {
    const origin = randomPortalPoint(plane);
    return {
      x: origin.x,
      y: origin.y,
      vx: dir.x * speed + randomBetween(-spray, spray),
      vy: dir.y * speed + randomBetween(-spray, spray),
      size: randomBetween(4, 9) * spellIR.effectScale,
      spin: randomBetween(-0.1, 0.1),
      angle: randomBetween(0, Math.PI),
      age: 0,
      life: randomBetween(50, 92) * (0.7 + spellIR.range * 0.6)
    };
  });

  for (const p of state.particles) {
    p.vx *= 0.985;
    p.vy += spellIR.gravity * 0.16 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.angle += p.spin * dt;
    p.age += dt;
  }

  for (const p of state.particles) {
    const depth = particleDepth(p);
    const alpha = particleAlpha(p) * emission * (0.78 + 0.22 * (1 - depth));
    const size = p.size * (1 + depth * 0.2);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.fillStyle = `rgba(146, 104, 58, ${0.8 * alpha})`;
    ctx.fillRect(-size / 2, -size / 2, size, size);
    ctx.fillStyle = `rgba(99, 70, 38, ${0.5 * alpha})`;
    ctx.fillRect(-size / 2, -size / 2, size, size / 2);
    ctx.restore();
  }
}
