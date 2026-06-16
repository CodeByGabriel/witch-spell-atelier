// Ice: slow crystalline shards that drift and rotate, with occasional sparkles.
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

const RGB = [150, 225, 245];
const HOT = [228, 250, 255];

export function drawIceEffect(spellIR, ring, ctx, state, env) {
  const { dt, emission } = env;
  const plane = portalPlane(spellIR, ring);
  const dir = screenDirection(spellIR);
  const speed = (0.9 + spellIR.force * 1.8) * spellIR.effectScale;
  const target = scaledParticleCount(70 + spellIR.force * 70, spellIR, emission);

  emitToTarget(state, target, () => {
    const base = manifestationSpawn(spellIR, ring, plane, dir, speed);
    return {
      ...base,
      size: randomBetween(5, 11) * spellIR.effectScale,
      angle: randomBetween(0, Math.PI),
      spin: randomBetween(-0.06, 0.06),
      sparkle: Math.random() < 0.25,
      age: 0,
      life: randomBetween(54, 98) * (0.7 + spellIR.range * 0.7)
    };
  });

  for (const p of state.particles) {
    applyManifestation(p, spellIR, ring, dt);
    p.vy += spellIR.gravity * 0.05 * dt;
    p.vx *= 0.99;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.angle += p.spin * dt;
    p.age += dt;
  }

  for (const p of state.particles) {
    const depth = particleDepth(p);
    const alpha = particleAlpha(p) * emission;
    const s = p.size * (1 - depth * 0.3);
    drawGlowOrb(ctx, p.x, p.y, s * 1.6, RGB, alpha * 0.45, HOT);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.5, 0);
    ctx.lineTo(0, s);
    ctx.lineTo(-s * 0.5, 0);
    ctx.closePath();
    ctx.fillStyle = `rgba(220, 248, 255, ${0.85 * alpha})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.6 * alpha})`;
    ctx.lineWidth = 1;
    ctx.stroke();
    if (p.sparkle) {
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.5 * alpha})`;
      ctx.beginPath();
      ctx.moveTo(-s * 1.4, 0);
      ctx.lineTo(s * 1.4, 0);
      ctx.moveTo(0, -s * 1.4);
      ctx.lineTo(0, s * 1.4);
      ctx.stroke();
    }
    ctx.restore();
  }
}
