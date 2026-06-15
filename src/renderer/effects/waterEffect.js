// Water: heavier blue droplets that arc along the direction and fall with
// gravity. spread -> wider stream; stability -> less wobble.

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

export function drawWaterEffect(spellIR, ring, ctx, state, env) {
  const { dt, emission } = env;
  const plane = portalPlane(spellIR, ring);
  const dir = screenDirection(spellIR);
  const speed = (1 + spellIR.force * 2.6) * spellIR.effectScale;
  const wobble = (1 - spellIR.stability) * 1.2;
  const gravityPull = spellIR.gravity * 0.12;
  const target = scaledParticleCount(110 + spellIR.force * 90, spellIR, emission);

  emitToTarget(state, target, () => {
    const origin = randomPortalPoint(plane);
    return {
      x: origin.x,
      y: origin.y,
      vx: dir.x * speed + randomBetween(-wobble, wobble) * (1 + spellIR.spread),
      vy: dir.y * speed + randomBetween(-wobble, wobble),
      radius: randomBetween(4, 9) * spellIR.effectScale,
      age: 0,
      life: randomBetween(46, 86) * (0.7 + spellIR.range * 0.7)
    };
  });

  for (const p of state.particles) {
    p.vy += gravityPull * dt;
    p.vx += randomBetween(-wobble, wobble) * 0.25 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.age += dt;
  }

  for (const p of state.particles) {
    const depth = particleDepth(p);
    const alpha = particleAlpha(p) * emission;
    const radius = p.radius * (1 - depth * 0.3);
    const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
    gradient.addColorStop(0, `rgba(186, 232, 252, ${0.85 * alpha})`);
    gradient.addColorStop(0.55, `rgba(74, 158, 232, ${0.6 * alpha})`);
    gradient.addColorStop(1, "rgba(8, 64, 156, 0)");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}
