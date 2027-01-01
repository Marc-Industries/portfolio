/**
 * Project pages runtime.
 * Loaded from /projects/bepi.html and /projects/albasat.html.
 *
 * Owns:
 *   - Video loader: plays hero1-clean.mp4 once on entry, then crossfades
 *     the page in. ESC or click on the skip button jumps immediately.
 *   - Tilt-card effect: cards inclinate toward the mouse pointer via 3D
 *     transforms. Persisted for touch devices as a static look.
 *   - Footer year.
 */

const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

const $  = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

// =============================================================================
// LOADER
// =============================================================================
function setupLoader() {
  const loader  = $('#loader');
  const video   = $('#loader-video');
  const barFill = $('#loader-bar-fill');
  const timer   = $('#loader-time');
  const skipBtn = $('#loader-skip');

  if (!loader || !video) {
    document.body.classList.add('is-ready');
    return;
  }

  // Reduced-motion users skip straight to the page.
  if (REDUCED) {
    finishLoader();
    return;
  }

  const fmt = (sec) => {
    sec = Math.max(0, Math.floor(sec));
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const tickProgress = () => {
    if (!video.duration || !isFinite(video.duration)) return;
    const pct = (video.currentTime / video.duration) * 100;
    if (barFill) barFill.style.width = pct.toFixed(2) + '%';
    if (timer)   timer.textContent   = fmt(video.currentTime);
  };

  const finishLoader = () => {
    if (loader.classList.contains('is-gone')) return;
    loader.classList.add('is-gone');
    document.body.classList.add('is-ready');
    try { video.pause(); } catch {}
  };

  const onTimeUpdate = () => tickProgress();

  // Force loader duration to 5 seconds.
  // We loop the video and use a timer to ensure consistency across all pages.
  video.loop = true;
  setTimeout(finishLoader, 5000);

  video.addEventListener('timeupdate', onTimeUpdate);

  // Autoplay the loader video. It's muted + playsinline so this works
  // in every modern browser without a user gesture.
  video.play().catch(() => { finishLoader(); });

  // Skip controls
  const skip = () => finishLoader();
  skipBtn?.addEventListener('click', skip);
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') skip();
  }, { once: true });
}

// =============================================================================
// TILT CARD — pointer-driven 3D tilt
// =============================================================================
function setupTiltCards() {
  const cards = $$('.tilt-card');
  if (!cards.length) return;

  const isTouch = matchMedia('(hover: none), (pointer: coarse)').matches;
  if (isTouch || REDUCED) return;

  const MAX = 8; // degrees

  cards.forEach((card) => {
    let raf = 0;
    let targetX = 0, targetY = 0;
    let currentX = 0, currentY = 0;

    const apply = () => {
      currentX += (targetX - currentX) * 0.15;
      currentY += (targetY - currentY) * 0.15;
      card.style.transform =
        `rotateX(${currentX.toFixed(2)}deg) rotateY(${currentY.toFixed(2)}deg)`;
      if (Math.abs(targetX - currentX) > 0.05 || Math.abs(targetY - currentY) > 0.05) {
        raf = requestAnimationFrame(apply);
      } else {
        raf = 0;
      }
    };

    const onMove = (e) => {
      const r = card.getBoundingClientRect();
      const nx = ((e.clientX - r.left) / r.width  - 0.5); // -0.5 .. 0.5
      const ny = ((e.clientY - r.top)  / r.height - 0.5);
      targetY = nx * (MAX * 2);   // rotateY follows horizontal pointer
      targetX = -ny * (MAX * 2);  // rotateX follows vertical pointer (inverted)
      if (!raf) raf = requestAnimationFrame(apply);
    };
    const onLeave = () => {
      targetX = 0;
      targetY = 0;
      if (!raf) raf = requestAnimationFrame(apply);
    };

    card.addEventListener('mousemove', onMove);
    card.addEventListener('mouseleave', onLeave);
  });
}

// =============================================================================
// INTERACTIVE XLUNA CASE
// =============================================================================
function setupInteractiveCase() {
  const stage = $('[data-xluna-case-stage]');
  const model = $('[data-xluna-case-model]');
  if (!stage || !model) return;

  const initial = { x: -6, y: -28 };
  let rotation = { ...initial };
  let drag = null;

  const render = () => {
    model.style.transform = `rotateX(${rotation.x}deg) rotateY(${rotation.y}deg)`;
  };

  stage.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
    drag = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      startX: rotation.x,
      startY: rotation.y,
    };
    stage.setPointerCapture(event.pointerId);
    stage.classList.add('is-dragging');
  });

  stage.addEventListener('pointermove', (event) => {
    if (!drag || drag.pointerId !== event.pointerId) return;
    rotation = {
      x: Math.max(-22, Math.min(22, drag.startX - (event.clientY - drag.y) * 0.35)),
      y: drag.startY + (event.clientX - drag.x) * 0.55,
    };
    render();
  });

  const endDrag = (event) => {
    if (!drag || drag.pointerId !== event.pointerId) return;
    drag = null;
    stage.classList.remove('is-dragging');
  };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);
  stage.addEventListener('lostpointercapture', endDrag);

  stage.addEventListener('keydown', (event) => {
    const increments = {
      ArrowLeft: [0, -28],
      ArrowRight: [0, 28],
      ArrowUp: [-8, 0],
      ArrowDown: [8, 0],
    };
    const change = increments[event.key];
    if (!change) return;
    event.preventDefault();
    rotation = {
      x: Math.max(-22, Math.min(22, rotation.x + change[0])),
      y: rotation.y + change[1],
    };
    render();
  });

  $$('[data-case-turn]').forEach((button) => {
    button.addEventListener('click', () => {
      if (button.dataset.caseTurn === 'reset') {
        rotation = { ...initial };
      } else {
        rotation = {
          ...rotation,
          y: rotation.y + (button.dataset.caseTurn === 'left' ? -45 : 45),
        };
      }
      render();
      stage.focus();
    });
  });

  render();
}

// =============================================================================
// FOOTER YEAR
// =============================================================================
function setupFooterYear() {
  const el = $('#footer-year');
  if (el) el.textContent = new Date().getFullYear();
}

// =============================================================================
// BOOT
// =============================================================================
function boot() {
  setupLoader();
  setupTiltCards();
  setupInteractiveCase();
  setupFooterYear();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}