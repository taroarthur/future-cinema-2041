// Stereorama mesh bands. Based on the handoff's reference module, moved onto the
// shared WebGL2 context (src/scripts/gl/engine.js) so the page keeps one context
// for the lens header and all six bands. Each visible band renders at 0.5× into its
// own 2D canvas at 30 fps. Reduced motion → one still frame. No WebGL2 → layered
// CSS radial gradients built from the same preset.
import presets from './gl/presets.json';
import frag from './gl/mesh-gradient.frag?raw';
import { getGL, program, fit, viewport, draw, blit, register, hex } from './gl/engine.js';

const M = presets.meshGradient;
const RES = 0.5; // smooth gradients upscale cleanly

function cssFallback(p) {
  const layers = p.points.map(({ at: [x, y], colour, radius }) =>
    `radial-gradient(${radius * 1.1}vh ${radius * 1.1}vh at ${x}% ${y}%, ${colour}, transparent 70%)`);
  return [...layers, p.base].join(', ');
}

function init() {
  const bands = [...document.querySelectorAll('[data-mesh]')];
  if (!bands.length) return;
  if (!getGL()) {
    for (const b of bands) b.style.background = cssFallback(M[b.dataset.mesh]);
    return;
  }
  for (const band of bands) {
    const p = M[band.dataset.mesh];
    const canvas = document.createElement('canvas');
    canvas.className = 'mesh';
    canvas.setAttribute('aria-hidden', 'true');
    band.prepend(canvas);
    const c2d = canvas.getContext('2d');
    const points = new Float32Array(p.points.flatMap(({ at: [x, y], radius }) => [x / 100, y / 100, radius / 100, 0]));
    const colours = new Float32Array(p.points.flatMap(({ colour }) => hex(colour)));
    const base = new Float32Array([...hex(p.base), p.baseWeight]);
    register(band, {
      fps: 30,
      render(t) {
        // 0.5× CSS pixels, as in the reference (fit() works in device pixels)
        const [w, h] = fit(canvas, band, RES / devicePixelRatio);
        const { gl } = getGL();
        viewport(w, h);
        const prog = program(frag).use();
        gl.uniform1f(prog.u('uAspect'), w / h);
        gl.uniform1f(prog.u('uTime'), t * M._shared.speed);
        gl.uniform1f(prog.u('uWarp'), p.warp);
        gl.uniform1f(prog.u('uGrain'), M._shared.grain);
        gl.uniform4fv(prog.u('uBase'), base);
        gl.uniform4fv(prog.u('uPoint'), points);
        gl.uniform3fv(prog.u('uColour'), colours);
        draw();
        blit(c2d, w, h);
      },
    });
  }
}

init();
