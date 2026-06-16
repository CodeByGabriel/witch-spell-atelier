// Drives the effect canvas each animation frame from the SpellIR. Holds the
// particle pool and resets it whenever the spell's signature changes. Adds an
// ambient glow, an activation flash and (for barrier spells) a protective ring
// on top of the per-element particle systems.

import { CONFIG } from "../config.js";
import { clamp } from "../utils/geometry.js";
import {
  spellEmission,
  elapsedMs,
  resetParticles,
  pruneParticles,
  ELEMENT_GLOW
} from "./effects/effectUtils.js";
import { drawFireEffect } from "./effects/fireEffect.js";
import { drawWaterEffect } from "./effects/waterEffect.js";
import { drawWindEffect } from "./effects/windEffect.js";
import { drawEarthEffect } from "./effects/earthEffect.js";
import { drawLightEffect } from "./effects/lightEffect.js";
import { drawIceEffect } from "./effects/iceEffect.js";
import { drawLightningEffect } from "./effects/lightningEffect.js";

const EFFECTS = {
  fire: drawFireEffect,
  water: drawWaterEffect,
  wind: drawWindEffect,
  earth: drawEarthEffect,
  light: drawLightEffect,
  ice: drawIceEffect,
  lightning: drawLightningEffect
};

const ACTIVATION_FLASH_MS = 340;

export class SpellEffectRenderer {
  constructor(canvas, config = CONFIG) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.config = config;
    this.state = { particles: [], lastTime: 0, signature: null };
  }

  clear() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  render(spellIR, ring, timestamp) {
    const frame = this.config.renderer.targetFrameMs;
    const last = this.state.lastTime || timestamp;
    const dt = clamp((timestamp - last) / frame, 0.4, 2.5);
    this.state.lastTime = timestamp;

    this.clear();

    if (!spellIR.valid) {
      resetParticles(this.state);
      if (ring && ring.found) this.drawInvalidRing(ring, timestamp);
      return;
    }
    if (spellIR.prepared) {
      resetParticles(this.state);
      if (ring && ring.found) this.drawPreparedGlow(ring, timestamp);
      return;
    }
    if (!spellIR.active || !ring || !ring.found) return;

    if (spellIR.signature !== this.state.signature) {
      resetParticles(this.state);
      this.state.signature = spellIR.signature;
    }

    const emission = spellEmission(spellIR, timestamp, this.config);
    const glow = ELEMENT_GLOW[spellIR.element] || [255, 230, 170];
    const ctx = this.ctx;

    ctx.globalCompositeOperation = "lighter";
    this.drawAmbient(ring, glow, emission);
    const elapsed = elapsedMs(spellIR, timestamp);
    if (elapsed < ACTIVATION_FLASH_MS) this.drawActivationFlash(ring, glow, elapsed);

    const effect = EFFECTS[spellIR.element];
    if (effect) effect(spellIR, ring, ctx, this.state, { dt, emission });

    if (spellIR.primaryManifestation === "barrier") this.drawBarrierRing(ring, glow, timestamp, emission);
    ctx.globalCompositeOperation = "source-over";

    pruneParticles(this.state);
  }

  drawAmbient(ring, glow, emission) {
    const ctx = this.ctx;
    const [r, g, b] = glow;
    const radius = ring.radius * 1.15;
    const grad = ctx.createRadialGradient(ring.center.x, ring.center.y, ring.radius * 0.1, ring.center.x, ring.center.y, radius);
    grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${0.16 * emission})`);
    grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(ring.center.x, ring.center.y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  drawActivationFlash(ring, glow, elapsed) {
    const ctx = this.ctx;
    const [r, g, b] = glow;
    const progress = clamp(elapsed / ACTIVATION_FLASH_MS);
    const radius = ring.radius * (0.5 + progress * 1.3);
    const alpha = (1 - progress) * 0.8;
    ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
    ctx.lineWidth = (1 - progress) * 9 + 1;
    ctx.beginPath();
    ctx.arc(ring.center.x, ring.center.y, radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawBarrierRing(ring, glow, timestamp, emission) {
    const ctx = this.ctx;
    const [r, g, b] = glow;
    const pulse = 0.5 + 0.5 * Math.sin(timestamp * 0.006);
    ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${(0.18 + 0.12 * pulse) * emission})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(ring.center.x, ring.center.y, ring.radius * 0.7, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawInvalidRing(ring, timestamp) {
    const ctx = this.ctx;
    const flicker = 0.45 + 0.25 * Math.sin(timestamp * 0.02);
    ctx.save();
    ctx.strokeStyle = `rgba(214, 72, 60, ${flicker})`;
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 12]);
    ctx.beginPath();
    ctx.arc(ring.center.x, ring.center.y, ring.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  drawPreparedGlow(ring, timestamp) {
    const ctx = this.ctx;
    const pulse = 0.35 + 0.25 * Math.sin((timestamp * (Math.PI * 2)) / 520);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const gradient = ctx.createRadialGradient(
      ring.center.x,
      ring.center.y,
      ring.radius * 0.2,
      ring.center.x,
      ring.center.y,
      ring.radius
    );
    gradient.addColorStop(0, `rgba(120, 214, 232, ${0.18 * pulse})`);
    gradient.addColorStop(1, "rgba(120, 214, 232, 0)");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(ring.center.x, ring.center.y, ring.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
