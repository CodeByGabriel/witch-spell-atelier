// Drives the effect canvas each animation frame from the SpellIR. Holds the
// particle pool and resets it whenever the spell's signature changes.

import { CONFIG } from "../config.js";
import { clamp } from "../utils/geometry.js";
import { spellEmission, resetParticles, pruneParticles } from "./effects/effectUtils.js";
import { drawFireEffect } from "./effects/fireEffect.js";
import { drawWaterEffect } from "./effects/waterEffect.js";
import { drawWindEffect } from "./effects/windEffect.js";
import { drawEarthEffect } from "./effects/earthEffect.js";
import { drawLightEffect } from "./effects/lightEffect.js";

const EFFECTS = {
  fire: drawFireEffect,
  water: drawWaterEffect,
  wind: drawWindEffect,
  earth: drawEarthEffect,
  light: drawLightEffect
};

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
    const effect = EFFECTS[spellIR.element];
    if (effect) {
      this.ctx.globalCompositeOperation = "lighter";
      effect(spellIR, ring, this.ctx, this.state, { dt, emission });
      this.ctx.globalCompositeOperation = "source-over";
    }
    pruneParticles(this.state);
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
    const pulse = 0.35 + 0.25 * Math.sin(timestamp * (Math.PI * 2) / 520);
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
