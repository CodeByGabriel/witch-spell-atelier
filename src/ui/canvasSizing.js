// The canvases keep a fixed internal resolution (CONFIG.canvas) and are scaled
// by CSS to fit their shell; pointerNormalizer already accounts for that scale.
// We only observe shell resizes so the caller can re-render if it wants to.

export function setupCanvasSizing(shell, onResize) {
  if (typeof ResizeObserver === "undefined" || !shell) return null;
  const observer = new ResizeObserver(() => {
    if (onResize) onResize();
  });
  observer.observe(shell);
  return observer;
}
