// Fire: warm radial embers that stream along the spell direction and flicker.
// force -> speed + size; stability -> less jitter (high stability hovers).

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

export function drawFireEffect(spellIR, ring, ctx, state, env) {
  const { dt, emission } = env;
  const plane = portalPlane(spellIR, ring);
  const dir = screenDirection(spellIR);
  const speed = (1.2 + spellIR.force * 3.4) * spellIR.effectScale;
  const jitter = (1 - spellIR.stability) * 1.6 + 0.3;
  const target = scaledParticleCount(120 + spellIR.force * 110, spellIR, emission);

  emitToTarget(state, target, () => {
    const origin = randomPortalPoint(plane);
    return {
      x: origin.x,
      y: origin.y,
      vx: dir.x * speed + randomBetween(-jitter, jitter),
      vy: dir.y * speed + randomBetween(-jitter, jitter),
      radius: randomBetween(5, 11) * spellIR.effectScale,
      age: 0,
      life: randomBetween(32, 64) * (0.6 + spellIR.range * 0.8)
    };
  });

  for (const p of state.particles) {
    p.vx += randomBetween(-jitter, jitter) * 0.4 * dt;
    p.vy += (-0.05 + (spellIR.gravity - 0.5) * 0.08) * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.age += dt;
  }

  for (const p of state.particles) {
    const depth = particleDepth(p);
    const alpha = particleAlpha(p) * emission;
    const radius = p.radius * (1 - depth * 0.45);
    const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
    gradient.addColorStop(0, `rgba(255, 244, 178, ${0.9 * alpha})`);
    gradient.addColorStop(0.5, `rgba(243, 128, 47, ${0.65 * alpha})`);
    gradient.addColorStop(1, "rgba(176, 47, 32, 0)");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}
