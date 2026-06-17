// Binds pointer events on the glyph canvas, accumulates a preview stroke and
// commits valid strokes to the store. Locking blocks new input once a ring is
// sealed (the spell is conjured).

import { canvasPointFromEvent, shouldKeepPoint } from "./pointerNormalizer.js";
import { pathLength } from "../utils/geometry.js";

function strokeNearPoint(stroke, point, radius) {
  const r2 = radius * radius;
  for (const p of stroke.points) {
    const dx = p.x - point.x;
    const dy = p.y - point.y;
    if (dx * dx + dy * dy <= r2) return true;
  }
  return false;
}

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
    this.mode = "draw"; // "draw" | "erase"
    this.erasing = false;

    this.onPointerDown = this.onPointerDown.bind(this);
    this.onPointerMove = this.onPointerMove.bind(this);
    this.onPointerUp = this.onPointerUp.bind(this);
    this.onPointerLeave = this.onPointerLeave.bind(this);
  }

  enable() {
    if (this.enabled) return;
    this.enabled = true;
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    this.canvas.addEventListener("pointermove", this.onPointerMove);
    this.canvas.addEventListener("pointerleave", this.onPointerLeave);
    window.addEventListener("pointerup", this.onPointerUp);
    window.addEventListener("pointercancel", this.onPointerUp);
  }

  disable() {
    if (!this.enabled) return;
    this.enabled = false;
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.canvas.removeEventListener("pointermove", this.onPointerMove);
    this.canvas.removeEventListener("pointerleave", this.onPointerLeave);
    window.removeEventListener("pointerup", this.onPointerUp);
    window.removeEventListener("pointercancel", this.onPointerUp);
  }

  setLocked(locked) {
    this.locked = locked;
    if (locked) this.clearPreview();
  }

  setMode(mode) {
    this.mode = mode === "erase" ? "erase" : "draw";
    this.erasing = false;
    this.clearPreview();
    this.emitPreview();
    if (this.mode !== "erase") this.emitEraserCursor(null);
  }

  getCurrentStroke() {
    return { id: "preview", points: this.points };
  }

  clearPreview() {
    this.points = [];
    this.pointerId = null;
  }

  onPointerDown(event) {
    if (event.button !== 0) return;
    // The eraser works even when the canvas is locked (an active spell) — that's
    // how you edit a sealed spell.
    if (this.mode === "erase") {
      this.erasing = true;
      this.eraseAt(event);
      return;
    }
    if (this.locked) return;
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
    if (this.mode === "erase") {
      const point = canvasPointFromEvent(event, this.canvas);
      this.emitEraserCursor(point);
      if (this.erasing) this.eraseAt(event);
      return;
    }
    if (this.locked || this.pointerId === null || event.pointerId !== this.pointerId) return;
    const point = canvasPointFromEvent(event, this.canvas);
    if (shouldKeepPoint(this.points, point, this.config.input.minPointDistance)) {
      this.points.push(point);
      this.emitPreview();
    }
  }

  onPointerUp(event) {
    if (this.mode === "erase") {
      this.erasing = false;
      return;
    }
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

  onPointerLeave() {
    if (this.mode === "erase") this.emitEraserCursor(null);
  }

  eraseAt(event) {
    const point = canvasPointFromEvent(event, this.canvas);
    const radius = this.config.input.eraserRadius;
    const hitIds = this.strokeStore
      .getStrokes()
      .filter((stroke) => strokeNearPoint(stroke, point, radius))
      .map((stroke) => stroke.id);
    if (hitIds.length && this.callbacks.erased) this.callbacks.erased(hitIds);
  }

  emitEraserCursor(point) {
    if (this.callbacks.eraserCursor) {
      this.callbacks.eraserCursor(point ? { ...point, radius: this.config.input.eraserRadius } : null);
    }
  }

  emitPreview() {
    if (this.callbacks.preview) this.callbacks.preview(this.getCurrentStroke());
  }
}
