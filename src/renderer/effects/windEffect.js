// Wind: pale curved streaks drawn as short line segments. Low stability adds
// curl/turbulence; spread fans the streaks out.

import {
  portalPlane,
  randomPortalPoint,
  screenDirection,
  scaledParticleCount,
  emitToTarget,
  particleAlpha,
  randomBetween
} from "./effectUtils.js";

export function drawWindEffect(spellIR, ring, ctx, state, env) {
  const { dt, emission } = env;
  const plane = portalPlane(spellIR, ring);
  const dir = screenDirection(spellIR);
  const speed = (1.6 + spellIR.force * 3.2) * spellIR.effectScale;
  const curlAmount = (1 - spellIR.stability) * 0.05 + 0.005;
  const lineWidth = (2.2 + spellIR.force * 3) * spellIR.effectScale;
  const target = scaledParticleCount(80 + spellIR.force * 100, spellIR, emission);

  emitToTarget(state, target, () => {
    const origin = randomPortalPoint(plane);
    const fan = randomBetween(-1, 1) * spellIR.spread;
    return {
      x: origin.x,
      y: origin.y,
      px: origin.x,
      py: origin.y,
      vx: dir.x * speed + dir.y * fan * speed * 0.4,
      vy: dir.y * speed - dir.x * fan * speed * 0.4,
      age: 0,
      life: randomBetween(40, 78) * (0.7 + spellIR.range * 0.9)
    };
  });

  for (const p of state.particles) {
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

  ctx.lineCap = "round";
  for (const p of state.particles) {
    const alpha = particleAlpha(p) * emission;
    ctx.strokeStyle = `rgba(196, 236, 220, ${0.22 * alpha})`;
    ctx.lineWidth = lineWidth * 2.6;
    ctx.beginPath();
    ctx.moveTo(p.px, p.py);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.strokeStyle = `rgba(228, 250, 235, ${0.85 * alpha})`;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.moveTo(p.px, p.py);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
}
