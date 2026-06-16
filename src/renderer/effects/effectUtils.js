// Shared helpers for the element particle systems.
//
// Key idea: MOTION comes from the spell's manifestation (a shared force field +
// spawn distribution), while APPEARANCE comes from the element (color + how a
// particle is drawn). This keeps every element's column/levitation/convergence/
// vortex/etc. behaviour consistent and rich.

import { CONFIG } from "../../config.js";
import { clamp, randomBetween, normalizeVector } from "../../utils/geometry.js";

// Per-element glow colour used for ambient glow, activation flash and accents.
export const ELEMENT_GLOW = {
  fire: [255, 140, 60],
  water: [90, 170, 240],
  wind: [200, 240, 225],
  earth: [150, 110, 60],
  light: [255, 240, 170],
  ice: [150, 225, 245],
  lightning: [175, 200, 255]
};

// 0..1 emission scalar: full while the spell lives, then a short fade.
export function spellEmission(spellIR, timestamp, config = CONFIG) {
  if (!spellIR.active || spellIR.activatedAt == null) return 0;
  const elapsed = timestamp - spellIR.activatedAt;
  const durationMs = spellIR.duration * 1000;
  if (elapsed <= durationMs) return 1;
  return clamp(1 - (elapsed - durationMs) / config.renderer.emissionFadeMs);
}

export function elapsedMs(spellIR, timestamp) {
  return spellIR.activatedAt == null ? 0 : timestamp - spellIR.activatedAt;
}

// The emission plane: an ellipse centred on the ring, flattened by how much the
// spell points up out of the paper (more vertical -> rounder).
export function portalPlane(spellIR, ring, config = CONFIG) {
  const base = ring.radius * 0.55 * spellIR.effectScale;
  const radiusX = base;
  const radiusY = base * clamp(0.3 + 0.7 * spellIR.direction.z, 0.18, 1);
  return { cx: ring.center.x, cy: ring.center.y, radiusX, radiusY };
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

// --- Manifestation motion -------------------------------------------------

// Returns a base particle {x, y, vx, vy, ...} for the spell's manifestation.
export function manifestationSpawn(spellIR, ring, plane, dir, speed) {
  const m = spellIR.primaryManifestation;
  const cx = ring.center.x;
  const cy = ring.center.y;
  const ang = randomBetween(0, Math.PI * 2);

  if (m === "column") {
    const x = cx + randomBetween(-1, 1) * plane.radiusX * 0.3;
    return { x, y: plane.cy, vx: (cx - x) * 0.02 + dir.x * speed * 0.2, vy: dir.y * speed - speed * 0.3 };
  }
  if (m === "levitation") {
    const r = ring.radius * 0.55 * randomBetween(0.7, 1.1);
    return { x: cx + Math.cos(ang) * r, y: cy + Math.sin(ang) * r * 0.6, vx: -Math.sin(ang) * 1.2, vy: Math.cos(ang) * 1.2 };
  }
  if (m === "convergence") {
    const r = ring.radius * randomBetween(0.7, 1);
    return { x: cx + Math.cos(ang) * r, y: cy + Math.sin(ang) * r * 0.6, vx: -Math.cos(ang) * speed * 0.6, vy: -Math.sin(ang) * speed * 0.6 };
  }
  if (m === "dispersion") {
    const r = ring.radius * 0.1 * Math.random();
    return { x: cx + Math.cos(ang) * r, y: cy + Math.sin(ang) * r, vx: Math.cos(ang) * speed * 1.1, vy: Math.sin(ang) * speed * 1.1 };
  }
  if (m === "vortex") {
    const r = ring.radius * randomBetween(0.4, 0.85);
    return { x: cx + Math.cos(ang) * r, y: cy + Math.sin(ang) * r * 0.7, vx: -Math.sin(ang) * speed, vy: Math.cos(ang) * speed };
  }
  if (m === "barrier") {
    const shell = ring.radius * 0.7;
    return { x: cx + Math.cos(ang) * shell, y: cy + Math.sin(ang) * shell * 0.7, vx: -Math.sin(ang) * speed * 0.6, vy: Math.cos(ang) * speed * 0.6, shellR: shell };
  }
  if (m === "pulse") {
    const r = ring.radius * 0.08;
    return { x: cx + Math.cos(ang) * r, y: cy + Math.sin(ang) * r, vx: Math.cos(ang) * speed * 1.2, vy: Math.sin(ang) * speed * 1.2 };
  }
  // aura (default): drift up from the portal surface.
  const p = randomPortalPoint(plane);
  return { x: p.x, y: p.y, vx: dir.x * speed + randomBetween(-1, 1), vy: dir.y * speed + randomBetween(-1, 1) };
}

// Per-frame velocity steering for the spell's manifestation.
export function applyManifestation(p, spellIR, ring, dt) {
  const m = spellIR.primaryManifestation;
  const cx = ring.center.x;
  const cy = ring.center.y;
  const dx = p.x - cx;
  const dy = p.y - cy;
  const dist = Math.hypot(dx, dy) || 0.0001;
  const nx = dx / dist;
  const ny = dy / dist;
  const tx = -ny; // tangential
  const ty = nx;

  if (m === "levitation") {
    const err = ring.radius * 0.55 - dist;
    p.vx += (tx * 0.6 + nx * err * 0.01) * dt;
    p.vy += (ty * 0.6 + ny * err * 0.01 - 0.02) * dt;
    p.vx *= 0.98;
    p.vy *= 0.98;
  } else if (m === "vortex") {
    const err = ring.radius * 0.5 - dist;
    const swirl = 1.6 * spellIR.force + 0.7;
    p.vx += (tx * swirl + nx * err * 0.02 - nx * 0.35) * dt;
    p.vy += (ty * swirl + ny * err * 0.02 - ny * 0.35) * dt;
    p.vx *= 0.985;
    p.vy *= 0.985;
  } else if (m === "convergence") {
    const pull = 0.6 + spellIR.focus * 1.4;
    p.vx += (-nx * pull + tx * 0.35) * dt;
    p.vy += (-ny * pull + ty * 0.35) * dt;
  } else if (m === "dispersion") {
    p.vx += nx * 0.5 * dt;
    p.vy += ny * 0.5 * dt;
    p.vx *= 0.992;
    p.vy *= 0.992;
  } else if (m === "barrier") {
    const shell = p.shellR || ring.radius * 0.7;
    const err = shell - dist;
    p.vx += (tx * 0.8 + nx * err * 0.05) * dt;
    p.vy += (ty * 0.8 + ny * err * 0.05) * dt;
    p.vx *= 0.95;
    p.vy *= 0.95;
  } else if (m === "pulse") {
    p.vx += nx * 0.3 * dt;
    p.vy += ny * 0.3 * dt;
    p.vx *= 0.99;
    p.vy *= 0.99;
  } else if (m === "column") {
    p.vx += (cx - p.x) * 0.01 * dt;
  } else {
    // aura
    p.vy -= 0.03 * dt;
    p.vx *= 0.99;
    p.vy *= 0.99;
  }
}

// --- Shared drawing primitives --------------------------------------------

export function drawGlowOrb(ctx, x, y, radius, rgb, alpha, hot) {
  const [r, g, b] = rgb;
  const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
  grad.addColorStop(0, `rgba(${hot[0]}, ${hot[1]}, ${hot[2]}, ${0.95 * alpha})`);
  grad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, ${0.6 * alpha})`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

export function drawStreak(ctx, px, py, x, y, width, color, alpha) {
  ctx.strokeStyle = `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${alpha})`;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(x, y);
  ctx.stroke();
}

export { clamp, randomBetween };
