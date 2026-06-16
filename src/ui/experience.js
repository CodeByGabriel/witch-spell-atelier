// Landing-page interactions: loading veil dismissal, scroll-reveal, the hero
// ring tick marks, and a light ambient glint field. Independent from the
// simulator (main.js) — only touches landing elements, and bails politely if
// any are absent. Honours prefers-reduced-motion.

import { loadDictionary } from "../dictionary/dictionaryLoader.js";

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const SVG_NS = "http://www.w3.org/2000/svg";

function dismissLoadingVeil() {
  const veil = document.getElementById("loadingVeil");
  if (!veil) return;
  const hide = () => veil.classList.add("is-hidden");
  // Let the draw-in animation play, then fade. Fallback timeout if load is slow.
  const delay = reduceMotion ? 200 : 1600;
  if (document.readyState === "complete") {
    setTimeout(hide, delay);
  } else {
    window.addEventListener("load", () => setTimeout(hide, delay), { once: true });
    setTimeout(hide, delay + 2500);
  }
}

function buildHeroTicks() {
  const group = document.querySelector(".hero__ring .hr-ticks");
  if (!group) return;
  const cx = 200;
  const cy = 200;
  const count = 48;
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2;
    const inner = i % 4 === 0 ? 158 : 168;
    const outer = 178;
    const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    line.setAttribute("x1", (cx + Math.cos(angle) * inner).toFixed(1));
    line.setAttribute("y1", (cy + Math.sin(angle) * inner).toFixed(1));
    line.setAttribute("x2", (cx + Math.cos(angle) * outer).toFixed(1));
    line.setAttribute("y2", (cy + Math.sin(angle) * outer).toFixed(1));
    group.appendChild(line);
  }
}

function setupReveal() {
  const items = document.querySelectorAll(".reveal");
  if (!items.length) return;
  if (reduceMotion || typeof IntersectionObserver === "undefined") {
    items.forEach((el) => el.classList.add("in-view"));
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      // Stagger items that enter together so they cascade in, top to bottom.
      const incoming = entries.filter((e) => e.isIntersecting);
      incoming.sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      incoming.forEach((entry, i) => {
        entry.target.style.transitionDelay = `${Math.min(i, 6) * 90}ms`;
        entry.target.classList.add("in-view");
        observer.unobserve(entry.target);
      });
    },
    { threshold: 0.15 }
  );
  items.forEach((el) => observer.observe(el));
}

// Cycles the hero's central sigil through every dictionary sigil, drawing each
// one in its element's colour.
async function setupHeroSigilCycle() {
  const stage = document.getElementById("heroSigilStage");
  if (!stage) return;
  let dict;
  try {
    dict = await loadDictionary();
  } catch {
    return;
  }
  const ELEMENT_COLOR = {
    fire: "#f0843a",
    water: "#5aa6e8",
    wind: "#8fe0c0",
    earth: "#cf9a52",
    light: "#f0d870",
    ice: "#9fe0f2",
    lightning: "#a9c0ff"
  };
  const map = (v) => 120 + v * 160; // center 200, span 160 -> range [120, 280]

  const groups = (dict.sigils || []).map((sig) => {
    const g = document.createElementNS(SVG_NS, "g");
    g.classList.add("hero-sigil");
    const color = ELEMENT_COLOR[sig.element] || "#c9a44a";
    const paths = (sig.strokeTemplate.strokes || []).map((stroke) => {
      const d = stroke
        .map((p, i) => `${i ? "L" : "M"}${map(p.x).toFixed(1)} ${map(p.y).toFixed(1)}`)
        .join(" ");
      const path = document.createElementNS(SVG_NS, "path");
      path.setAttribute("d", d);
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", color);
      path.setAttribute("stroke-width", "2.6");
      path.setAttribute("stroke-linecap", "round");
      path.setAttribute("stroke-linejoin", "round");
      path.style.color = color; // for the drop-shadow glow (currentColor)
      g.appendChild(path);
      return path;
    });
    stage.appendChild(g);
    return { g, paths };
  });
  if (!groups.length) return;

  const drawSigil = (paths, animate) => {
    paths.forEach((p) => {
      const len = p.getTotalLength() || 200;
      p.style.strokeDasharray = String(len);
      if (animate) {
        p.style.transition = "none";
        p.style.strokeDashoffset = String(len);
        p.getBoundingClientRect(); // force reflow so the draw-in animates
        p.style.transition = "stroke-dashoffset 1.3s ease";
      }
      p.style.strokeDashoffset = "0";
    });
  };

  let index = 0;
  drawSigil(groups[0].paths, !reduceMotion);
  groups[0].g.classList.add("is-active");
  if (reduceMotion || groups.length < 2) return;

  setInterval(() => {
    groups[index].g.classList.remove("is-active");
    index = (index + 1) % groups.length;
    drawSigil(groups[index].paths, true);
    groups[index].g.classList.add("is-active");
  }, 3600);
}

function setupHeroGlints() {
  const canvas = document.getElementById("heroCanvas");
  if (!canvas || reduceMotion) return;
  const ctx = canvas.getContext("2d");
  const hero = canvas.parentElement;
  let glints = [];
  let raf = null;
  let visible = true;

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = hero.clientWidth * dpr;
    canvas.height = hero.clientHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(70, Math.round((hero.clientWidth * hero.clientHeight) / 26000));
    glints = Array.from({ length: count }, () => spawn(true));
  };

  const spawn = (initial) => ({
    x: Math.random() * hero.clientWidth,
    y: initial ? Math.random() * hero.clientHeight : hero.clientHeight + 10,
    r: 0.6 + Math.random() * 1.8,
    speed: 0.15 + Math.random() * 0.5,
    drift: (Math.random() - 0.5) * 0.3,
    phase: Math.random() * Math.PI * 2,
    teal: Math.random() < 0.35
  });

  const frame = (t) => {
    ctx.clearRect(0, 0, hero.clientWidth, hero.clientHeight);
    for (const g of glints) {
      g.y -= g.speed;
      g.x += g.drift;
      if (g.y < -10) Object.assign(g, spawn(false));
      const twinkle = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 0.002 + g.phase));
      const color = g.teal ? "63, 168, 155" : "201, 164, 74";
      ctx.beginPath();
      ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${color}, ${0.5 * twinkle})`;
      ctx.shadowColor = `rgba(${color}, ${0.6 * twinkle})`;
      ctx.shadowBlur = 8;
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    raf = requestAnimationFrame(frame);
  };

  resize();
  window.addEventListener("resize", resize);
  raf = requestAnimationFrame(frame);

  // Pause when the hero scrolls out of view.
  if (typeof IntersectionObserver !== "undefined") {
    new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(frame);
      if (!visible && raf) {
        cancelAnimationFrame(raf);
        raf = null;
      }
    }).observe(hero);
  }
}

function boot() {
  dismissLoadingVeil();
  buildHeroTicks();
  setupReveal();
  setupHeroGlints();
  setupHeroSigilCycle();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}
