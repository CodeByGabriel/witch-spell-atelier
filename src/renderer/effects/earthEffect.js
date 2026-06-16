// Earth: heavy brown chunks that tumble and settle, slower than the rest.
import {
  portalPlane,
  screenDirection,
  scaledParticleCount,
  manifestationSpawn,
  applyManifestation,
  emitToTarget,
  particleAlpha,
  particleDepth,
  randomBetween
} from "./effectUtils.js";

export function drawEarthEffect(spellIR, ring, ctx, state, env) {
  const { dt, emission } = env;
  const plane = portalPlane(spellIR, ring);
  const dir = screenDirection(spellIR);
  const speed = (0.7 + spellIR.force * 1.8) * spellIR.effectScale;
  const target = scaledParticleCount(60 + spellIR.force * 70, spellIR, emission);

  emitToTarget(state, target, () => {
    const base = manifestationSpawn(spellIR, ring, plane, dir, speed * 0.7);
    return {
      ...base,
      size: randomBetween(4, 9) * spellIR.effectScale,
      spin: randomBetween(-0.1, 0.1),
      angle: randomBetween(0, Math.PI),
      age: 0,
      life: randomBetween(50, 92) * (0.7 + spellIR.range * 0.6)
    };
  });

  for (const p of state.particles) {
    applyManifestation(p, spellIR, ring, dt);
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
    ctx.fillStyle = `rgba(158, 116, 66, ${0.85 * alpha})`;
    ctx.fillRect(-size / 2, -size / 2, size, size);
    ctx.fillStyle = `rgba(99, 70, 38, ${0.55 * alpha})`;
    ctx.fillRect(-size / 2, -size / 2, size, size / 2);
    ctx.restore();
  }
}
