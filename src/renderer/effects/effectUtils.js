// Shared helpers for the element particle systems: emission timing, the
// emission "portal" (a tilted ellipse above the glyph), projecting the paper-
// local 3D direction to the screen, and small particle-pool utilities.

import { CONFIG } from "../../config.js";
import { clamp, randomBetween, normalizeVector } from "../../utils/geometry.js";

// 0..1 emission scalar: full while the spell lives, then a short fade.
export function spellEmission(spellIR, timestamp, config = CONFIG) {
  if (!spellIR.active || spellIR.activatedAt == null) return 0;
  const elapsed = timestamp - spellIR.activatedAt;
  const durationMs = spellIR.duration * 1000;
  if (elapsed <= durationMs) return 1;
  const fade = config.renderer.emissionFadeMs;
  return clamp(1 - (elapsed - durationMs) / fade);
}

// The emission plane: an ellipse centered on the ring, flattened by how much the
// spell points up out of the paper (more vertical -> rounder).
export function portalPlane(spellIR, ring, config = CONFIG) {
  const base = ring.radius * 0.55 * spellIR.effectScale;
  const radiusX = base;
  const radiusY = base * clamp(0.3 + 0.7 * spellIR.direction.z, 0.18, 1);
  const lift = (1 - spellIR.direction.z) * ring.radius * 0.18;
  return {
    cx: ring.center.x,
    cy: ring.center.y - lift * 0.2,
    radiusX,
    radiusY
  };
}

export function randomPortalPoint(plane) {
  const angle = randomBetween(0, Math.PI * 2);
  const r = Math.sqrt(Math.random());
  return {
    x: plane.cx + Math.cos(angle) * plane.radiusX * r,
    y: plane.cy + Math.sin(angle) * plane.radiusY * r
  };
}

// Paper-local 3D direction -> screen velocity direction. +z lifts upward.
export function screenDirection(spellIR) {
  const d = spellIR.direction;
  return normalizeVector({ x: d.x, y: d.y - d.z }, { x: 0, y: -1 });
}

export function scaledParticleCount(base, spellIR, emission, config = CONFIG) {
  const count = Math.round(base * (0.7 + spellIR.effectScale * 0.4) * emission);
  return Math.min(count, config.renderer.particleCap);
}

export function resetParticles(state) {
  state.particles = [];
}

export function pruneParticles(state) {
  state.particles = state.particles.filter((p) => p.age < p.life);
}

export function emitToTarget(state, target, spawnFn) {
  let guard = 0;
  while (state.particles.length < target && guard < target + 8) {
    state.particles.push(spawnFn());
    guard += 1;
  }
}

export function particleAlpha(p) {
  return clamp(1 - p.age / p.life);
}

export function particleDepth(p) {
  return clamp(p.age / p.life);
}

export { clamp, randomBetween };
