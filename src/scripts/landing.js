// Landing page behaviour: the reel, the cube panel (the 3D cube itself loads
// lazily from cube.js), the day picture and the timeline hover lens.
import { initDayPicture } from './gl/day-picture.js';
import { initYearLens } from './gl/year-lens.js';
import { getGL } from './gl/engine.js';

// ---- (02) Reel: Previous and Next scroll by one card -----------------------
const strip = document.querySelector('[data-strip]');
const btns = [...document.querySelectorAll('.reel__btn')];
if (strip && btns.length) {
  const items = [...strip.children];
  const sync = () => {
    btns[0].disabled = strip.scrollLeft < 8;
    btns[1].disabled = strip.scrollLeft + strip.clientWidth > strip.scrollWidth - 8;
  };
  btns.forEach((b) => b.addEventListener('click', () => {
    const dir = Number(b.dataset.dir);
    const pad = parseFloat(getComputedStyle(strip).scrollPaddingInlineStart) || 0;
    const x = strip.scrollLeft + pad;
    const lefts = items.map((li) => li.offsetLeft - strip.offsetLeft);
    const target = dir > 0 ? lefts.find((l) => l > x + 4) : [...lefts].reverse().find((l) => l < x - 4);
    if (target !== undefined) strip.scrollTo({ left: target - pad, behavior: 'smooth' });
  }));
  strip.addEventListener('scroll', sync, { passive: true });
  addEventListener('resize', sync);
  sync();
}

// ---- (01) The cube panel ---------------------------------------------------
const cubeRoot = document.querySelector('[data-cube]');
if (cubeRoot) {
  const faces = JSON.parse(document.getElementById('cube-data').textContent);
  const buttons = [...cubeRoot.querySelectorAll('.cube__btn')];
  const $ = (s) => cubeRoot.querySelector(s);
  const out = { where: $('[data-where]'), title: $('[data-title]'), body: $('[data-body]'), opp: $('[data-opp]') };
  let current = faces.findIndex((f) => f.key === 'front');
  let cube = null; // set once the 3D cube has loaded

  // Show face i in the panel. `rotate` turns the cube to it as well.
  const select = (i, { rotate = true } = {}) => {
    const f = faces[i];
    if (i !== current) {
      const o = faces[f.opp];
      out.where.textContent = `${f.side} face, facing you`;
      out.title.textContent = f.title;
      out.body.textContent = f.body;
      out.opp.textContent = `Opposite: ${o.n} ${o.title}, ${o.where}.`;
      current = i;
    }
    buttons.forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
    if (rotate && cube) cube.turnTo(f.key);
  };

  buttons.forEach((b, i) => {
    b.addEventListener('click', () => select(i));
    b.addEventListener('keydown', (e) => {
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const j = (i + step + buttons.length) % buttons.length;
      buttons[j].focus();
      select(j);
    });
  });

  // Load three.js only when the stage comes near the viewport.
  // Without WebGL2 (the shared context tells us) the still and the list stay.
  const stage = cubeRoot.querySelector('[data-stage]');
  const load = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    load.disconnect();
    import('./cube.js').then(({ mountCube }) => {
      cube = mountCube(stage, faces, {
        onFace: (key) => select(faces.findIndex((f) => f.key === key), { rotate: false }),
      });
    }).catch(() => { /* the still and the list remain */ });
  }, { rootMargin: '400px' });
  if (getGL()) load.observe(stage);
}

// ---- (03) and (04) ---------------------------------------------------------
initDayPicture();
initYearLens();
