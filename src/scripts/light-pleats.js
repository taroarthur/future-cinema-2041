// Stereorama band grounds: the light-pleats shader (rays or arcs, after the two
// reference photographs) on every [data-mesh] band, through the shared WebGL2
// context. Visible bands render at 0.75× device pixels, 30 fps. Reduced motion → one
// still frame. No WebGL2 → a CSS gradient in the same palette.
import presets from './gl/presets.json';
import frag from './gl/light-pleats.frag?raw';
import { getGL, program, fit, viewport, draw, blit, register } from './gl/engine.js';

const P = presets.lightPleats;
const RES = 0.75; // device pixels: the folds and rims are crisp

function cssFallback(p) {
  const [x, y] = p.origin.map((v) => v * 100);
  const light = p.lo > 0.3;
  return light
    ? `linear-gradient(100deg, #49A6F0, #9FD8C8 55%, #F4EAD2)`
    : `radial-gradient(120% 140% at ${x}% ${y}%, #1560E0 0%, #0A1E6E 35%, #07040E 75%)`;
}

function init() {
  const bands = [...document.querySelectorAll('[data-mesh]')];
  if (!bands.length) return;
  if (!getGL()) {
    for (const b of bands) b.style.background = cssFallback(P[b.dataset.mesh]);
    return;
  }
  for (const band of bands) {
    const p = P[band.dataset.mesh];
    const canvas = document.createElement('canvas');
    canvas.className = 'mesh';
    canvas.setAttribute('aria-hidden', 'true');
    band.prepend(canvas);
    const c2d = canvas.getContext('2d');
    register(band, {
      fps: 30,
      render(t) {
        const [w, h] = fit(canvas, band, RES);
        const { gl } = getGL();
        viewport(w, h);
        const prog = program(frag).use();
        gl.uniform1f(prog.u('uAspect'), w / h);
        gl.uniform1f(prog.u('uTime'), t * P._shared.speed);
        gl.uniform1f(prog.u('uMode'), p.mode === 'arcs' ? 1 : 0);
        gl.uniform2f(prog.u('uOrigin'), p.origin[0], p.origin[1]);
        gl.uniform1f(prog.u('uCount'), p.count);
        gl.uniform1f(prog.u('uExposure'), p.exposure);
        gl.uniform1f(prog.u('uFalloff'), p.falloff);
        gl.uniform1f(prog.u('uLo'), p.lo);
        gl.uniform1f(prog.u('uHi'), p.hi);
        gl.uniform1f(prog.u('uGrain'), P._shared.grain);
        gl.uniform3f(prog.u('uPool'), ...(p.pool ?? [0.5, 0.5, 10]));
        gl.uniform1f(prog.u('uFloor'), p.floor ?? 1);
        draw();
        blit(c2d, w, h);
      },
    });
  }
}

init();
