// Binds pointer events on the glyph canvas, accumulates a preview stroke and
// commits valid strokes to the store. Locking blocks new input once a ring is
// sealed (the spell is conjured).

import { canvasPointFromEvent, shouldKeepPoint } from "./pointerNormalizer.js";
import { pathLength } from "../utils/geometry.js";

export class DrawingCapture {
  constructor(canvas, strokeStore, config, callbacks = {}) {
    this.canvas = canvas;
    this.strokeStore = strokeStore;
    this.config = config;
    this.callbacks = callbacks;
    this.points = [];
    this.pointerId = null;
    this.locked = false;
    this.enabled = false;

    this.onPointerDown = this.onPointerDown.bind(this);
    this.onPointerMove = this.onPointerMove.bind(this);
    this.onPointerUp = this.onPointerUp.bind(this);
  }

  enable() {
    if (this.enabled) return;
    this.enabled = true;
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    this.canvas.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("pointerup", this.onPointerUp);
    window.addEventListener("pointercancel", this.onPointerUp);
  }

  disable() {
    if (!this.enabled) return;
    this.enabled = false;
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.canvas.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerup", this.onPointerUp);
    window.removeEventListener("pointercancel", this.onPointerUp);
  }

  setLocked(locked) {
    this.locked = locked;
    if (locked) this.clearPreview();
  }

  getCurrentStroke() {
    return { id: "preview", points: this.points };
  }

  clearPreview() {
    this.points = [];
    this.pointerId = null;
  }

  onPointerDown(event) {
    if (this.locked || event.button !== 0) return;
    this.pointerId = event.pointerId;
    this.points = [canvasPointFromEvent(event, this.canvas)];
    if (this.canvas.setPointerCapture) {
      try {
        this.canvas.setPointerCapture(event.pointerId);
      } catch {
        /* ignore unsupported capture */
      }
    }
    this.emitPreview();
  }

  onPointerMove(event) {
    if (this.locked || this.pointerId === null || event.pointerId !== this.pointerId) return;
    const point = canvasPointFromEvent(event, this.canvas);
    if (shouldKeepPoint(this.points, point, this.config.input.minPointDistance)) {
      this.points.push(point);
      this.emitPreview();
    }
  }

  onPointerUp(event) {
    if (this.pointerId === null || event.pointerId !== this.pointerId) return;
    const finished = this.points.slice();
    this.clearPreview();

    const longEnough =
      finished.length >= 2 && pathLength(finished) >= this.config.input.minStrokeLength;
    if (longEnough) {
      const stored = this.strokeStore.addStroke({ points: finished });
      if (this.callbacks.added) this.callbacks.added(stored);
    }
    this.emitPreview();
  }

  emitPreview() {
    if (this.callbacks.preview) this.callbacks.preview(this.getCurrentStroke());
  }
}
