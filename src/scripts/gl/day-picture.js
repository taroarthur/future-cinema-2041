// "A day in 2041": one sticky picture that follows the active row. When the row
// changes, the picture passes through reeded glass (refraction 0 → 1 → 0 over
// 700 ms) and swaps at the peak. Until the ditl-* images exist, the source is the
// projector lens (dayPicture preset). No WebGL2 → the DOM pictures cross-fade.
import reededFrag from './reeded-glass.frag?raw';
import presets from './presets.json';
import { getGL, program, fit, viewport, draw, blit, register, reduce } from './engine.js';
import { lensProgram, lensUniforms, lensPresets } from './lens.js';

const R = presets.reededGlass;
const DUR = 700;

export function initDayPicture() {
  const picture = document.querySelector('[data-day-picture]');
  if (!picture) return;
  const data = JSON.parse(document.getElementById('day-data').textContent);
  const rows = [...document.querySelectorAll('.day__row')];
  const pics = [...picture.querySelectorAll('.day__pic')];
  let active = 0;
  let renderer = null;

  const show = (i) => {
    if (i === active) return;
    active = i;
    rows.forEach((r, j) => r.classList.toggle('is-on', j === i));
    pics.forEach((p, j) => p.classList.toggle('is-on', j === i));
    renderer?.to(i);
  };

  // A row is active once it scrolls past 45% of the viewport height, or on hover or focus.
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) show(Number(e.target.dataset.row));
  }), { rootMargin: '-45% 0px -55% 0px' });
  rows.forEach((r, i) => {
    io.observe(r);
    r.addEventListener('pointerenter', () => show(i));
    r.addEventListener('focus', () => show(i));
  });

  if (getGL()) renderer = mountReeded(picture, data);
}

function mountReeded(picture, data) {
  const { gl } = getGL();
  const canvas = document.createElement('canvas');
  canvas.className = 'day__gl';
  canvas.setAttribute('aria-hidden', 'true');
  picture.append(canvas);
  const c2d = canvas.getContext('2d');
  const usesLens = data.some((d) => !d.hasImage);
  const RES = usesLens ? 0.75 : 1;

  // Offscreen target the source is drawn into before the reeded pass.
  let fbo = null, fboTex = null, fw = 0, fh = 0;
  const ensureFbo = (w, h) => {
    if (fbo && fw === w && fh === h) return;
    if (fbo) { gl.deleteFramebuffer(fbo); gl.deleteTexture(fboTex); }
    fboTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, fboTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    setLinear();
    fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fboTex, 0);
    fw = w; fh = h;
  };
  const setLinear = () => {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };

  // Image textures (cover-cropped to the picture's 4:5), loaded on demand.
  const images = data.map(() => ({ tex: null, img: null, w: 0, h: 0 }));
  const loadImage = (i) => {
    const d = data[i], slot = images[i];
    if (!d.hasImage || slot.img) return;
    slot.img = new Image();
    slot.img.decoding = 'async';
    slot.img.onload = () => item.invalidate();
    slot.img.src = d.src;
  };
  const imageTexture = (i, w, h) => {
    const slot = images[i];
    if (!slot.img?.complete || !slot.img.naturalWidth) return null;
    if (slot.tex && slot.w === w && slot.h === h) return slot.tex;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const { naturalWidth: iw, naturalHeight: ih } = slot.img;
    const k = Math.max(w / iw, h / ih);
    c.getContext('2d').drawImage(slot.img, (w - iw * k) / 2, (h - ih * k) / 2, iw * k, ih * k);
    if (!slot.tex) slot.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, slot.tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    setLinear();
    slot.w = w; slot.h = h;
    return slot.tex;
  };

  // Transition state
  let shown = 0, target = 0, start = -1;

  const item = register(picture, {
    fps: 30,                  // 30 at rest; 60 while the glass ramps
    animate: !reduce && usesLens,
    render(t) {
      const now = performance.now();
      let k = 0;
      if (start >= 0) {
        const p = Math.min(1, (now - start) / DUR);
        k = Math.sin(Math.PI * p);
        if (p >= 0.5) shown = target;
        if (p >= 1) { start = -1; k = 0; item.fps = 30; item.animate = !reduce && usesLens; }
      }
      const [w, h] = fit(canvas, picture, RES);
      // 1. the source into the framebuffer
      let src = data[shown].hasImage ? imageTexture(shown, w, h) : null;
      if (!src) {
        ensureFbo(w, h);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.viewport(0, 0, w, h);
        const lp = lensProgram().use();
        lensUniforms(lp, lensPresets.dayPicture, w, h, t);
        draw();
        src = fboTex;
      }
      // 2. the reeded pass (identity when k = 0)
      viewport(w, h);
      const rp = program(reededFrag).use();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, src);
      gl.uniform1i(rp.u('uInput'), 0);
      gl.uniform2f(rp.u('uSize'), w, h);
      gl.uniform1f(rp.u('uRibWidth'), R.ribWidth * (w / picture.clientWidth));
      gl.uniform1f(rp.u('uRefraction'), R.refraction * k);
      gl.uniform1f(rp.u('uDispersion'), R.dispersion);
      gl.uniform1f(rp.u('uSoftness'), k > 0 ? 0.2 + (R.softness - 0.2) * k : 0);
      gl.uniform1f(rp.u('uSheen'), R.sheen * k);
      draw();
      blit(c2d, w, h);
    },
  });

  // Fetch the real pictures once the picture first comes into view (they're small).
  const pre = new IntersectionObserver((e) => {
    if (!e[0].isIntersecting) return;
    pre.disconnect();
    data.forEach((_, i) => loadImage(i));
  }, { rootMargin: '600px' });
  pre.observe(picture);

  return {
    to(i) {
      loadImage(i);
      if (reduce) { shown = target = i; item.invalidate(); return; }
      if (start >= 0 && performance.now() - start < DUR / 2) { target = i; return; } // still before the swap
      target = i; start = performance.now();
      item.fps = 60; item.animate = true; item.invalidate();
    },
  };
}
