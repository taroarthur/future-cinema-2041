// Timeline hover lens: a small glass lens follows the pointer over each year and
// refracts its glyphs. Each year is rasterised once into a 2D canvas exactly as
// the DOM draws it (red and cyan layers included); one overlay canvas sits over
// the row with pointer-events: none, so the real text stays selectable.
// Off on coarse pointers, under reduced motion and without WebGL2.
import frag from './glass-lens-hover.frag?raw';
import presets from './presets.json';
import { getGL, program, viewport, draw, blit, register, reduce, hex } from './engine.js';

const L = presets.glassLensHover;
const BG = hex('#03060F');
const EASE_MS = 160;

export function initYearLens() {
  const row = document.querySelector('[data-years]');
  if (!row || reduce || matchMedia('(pointer: coarse)').matches || !getGL()) return;
  const { gl } = getGL();
  const els = [...row.querySelectorAll('.year__n')];

  const overlay = document.createElement('canvas');
  overlay.className = 'year-lens';
  overlay.setAttribute('aria-hidden', 'true');
  row.append(overlay);
  const o2d = overlay.getContext('2d');

  const pad = L.radius + 10;                 // the lens may hang over the glyph box
  let years = [];                            // { el, tex, x, y, w, h } in CSS px, relative to the row
  let dpr = 1;

  function rasterise() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    const rr = row.getBoundingClientRect();
    overlay.width = Math.round(rr.width * dpr); overlay.height = Math.round(rr.height * dpr);
    overlay.style.width = `${rr.width}px`; overlay.style.height = `${rr.height}px`;
    years.forEach((y) => gl.deleteTexture(y.tex));
    years = els.map((el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const x = r.left - rr.left - pad, y = r.top - rr.top - pad;
      const w = r.width + pad * 2, h = r.height + pad * 2;
      const c = document.createElement('canvas');
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
      const g = c.getContext('2d');
      g.scale(dpr, dpr);
      g.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      if ('letterSpacing' in g) g.letterSpacing = cs.letterSpacing;
      g.textBaseline = 'alphabetic';
      const m = g.measureText(el.dataset.n);
      const asc = m.fontBoundingBoxAscent, desc = m.fontBoundingBoxDescent;
      const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize);
      const base = pad + (lh - (asc + desc)) / 2 + asc;
      const left = pad + parseFloat(cs.paddingLeft || 0);
      g.fillStyle = cs.color;
      g.fillText(el.dataset.n, left, base);
      const after = getComputedStyle(el, '::after');
      if (after.content && after.content !== 'none') {
        g.globalCompositeOperation = after.mixBlendMode === 'screen' ? 'screen' : 'source-over';
        g.fillStyle = after.color;
        g.fillText(el.dataset.n, left + parseFloat(after.left), base + parseFloat(after.top));
      }
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return { el, tex, x, y, w, h, pw: c.width, ph: c.height };
    });
  }

  let hover = -1;          // index of the year under the pointer
  let shown = -1;          // year currently drawn (keeps drawing while easing out)
  let vis = 0, visTarget = 0, lastT = 0;
  let px = 0, py = 0;      // pointer, client px
  let dirty = null;        // last drawn rect on the overlay, device px

  const item = register(row, {
    animate: false,
    render() {
      const now = performance.now();
      const dt = lastT ? now - lastT : 16; lastT = now;
      vis += Math.sign(visTarget - vis) * Math.min(Math.abs(visTarget - vis), dt / EASE_MS);
      if (dirty) { o2d.clearRect(...dirty); dirty = null; }
      const y = years[shown];
      if (!y || vis <= 0) { item.animate = false; lastT = 0; shown = hover; return; }
      const rr = row.getBoundingClientRect();
      viewport(y.pw, y.ph);
      const p = program(frag).use();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, y.tex);
      gl.uniform1i(p.u('uInput'), 0);
      gl.uniform2f(p.u('uSize'), y.pw, y.ph);
      gl.uniform2f(p.u('uCentre'), (px - rr.left - y.x) * dpr, (py - rr.top - y.y) * dpr);
      gl.uniform1f(p.u('uRadius'), L.radius * dpr);
      gl.uniform1f(p.u('uMagnify'), L.magnify);
      gl.uniform1f(p.u('uDispersion'), L.dispersion);
      gl.uniform1f(p.u('uRim'), L.rim);
      gl.uniform1f(p.u('uVisible'), vis * vis * (3 - 2 * vis));
      gl.uniform3f(p.u('uBg'), BG[0], BG[1], BG[2]);
      draw();
      const dx = Math.round(y.x * dpr), dy = Math.round(y.y * dpr);
      blit(o2d, y.pw, y.ph, dx, dy);
      dirty = [dx, dy, y.pw, y.ph];
      if (vis === visTarget && visTarget === 0) item.animate = false;
    },
  });

  const wake = () => { item.animate = true; item.invalidate(); };
  els.forEach((el, i) => {
    const zone = el;
    zone.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse') return;
      if (shown !== i) { shown = i; vis = 0; }
      hover = i; visTarget = 1; px = e.clientX; py = e.clientY; wake();
    });
    zone.addEventListener('pointermove', (e) => { px = e.clientX; py = e.clientY; if (hover === i) wake(); });
    zone.addEventListener('pointerleave', () => { if (hover === i) { hover = -1; visTarget = 0; wake(); } });
  });

  const ready = () => { rasterise(); item.invalidate(); };
  document.fonts.ready.then(ready);
  let t = 0;
  addEventListener('resize', () => { clearTimeout(t); t = setTimeout(ready, 120); });
}
