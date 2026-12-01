// Projector lens backgrounds: every element with data-lens="<preset>" gets a canvas
// running projector-lens.frag through the shared context. No WebGL2 → a static
// radial gradient centred on the lens.
import frag from './projector-lens.frag?raw';
import presets from './presets.json';
import { getGL, program, fit, viewport, draw, blit, register, hex } from './engine.js';

const P = presets.projectorLens;
const BG = hex(P.background);
const RES = 0.75; // fine rays: 0.75× device pixels, not the mesh's 0.5×

export function fallback(el, preset) {
  const [x, y] = preset.origin;
  el.style.backgroundImage = `radial-gradient(60% 50% at ${x}% ${y}%, #2a2f6e 0%, var(--abyss) 70%)`;
}

/** Set the lens uniforms for `preset` on the (already bound) lens program. */
export function lensUniforms(p, preset, w, h, t) {
  const { gl } = getGL();
  gl.uniform2f(p.u('uOrigin'), preset.origin[0] / 100, preset.origin[1] / 100);
  gl.uniform1f(p.u('uAspect'), w / h);
  gl.uniform1f(p.u('uTime'), t);
  gl.uniform1f(p.u('uIntensity'), preset.intensity);
  gl.uniform1f(p.u('uDensity'), preset.density);
  gl.uniform1f(p.u('uRings'), preset.rings);
  gl.uniform1f(p.u('uStreak'), preset.streak);
  gl.uniform1f(p.u('uDispersion'), preset.dispersion);
  gl.uniform1f(p.u('uSpeed'), preset.speed);
  gl.uniform1f(p.u('uSpread'), preset.spread);
  gl.uniform3f(p.u('uBackground'), BG[0], BG[1], BG[2]);
}

export const lensProgram = () => program(frag);
export { P as lensPresets };

export function mountLens(el) {
  const preset = P[el.dataset.lens];
  if (!preset) return;
  if (!getGL()) { fallback(el, preset); return; }
  const canvas = document.createElement('canvas');
  canvas.className = 'lens-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  el.prepend(canvas);
  const c2d = canvas.getContext('2d');
  register(el, {
    fps: 30,                  // the beam drifts slowly; 30 fps reads as smooth and halves the cost
    render(t) {
      const [w, h] = fit(canvas, el, RES);
      viewport(w, h);
      const p = lensProgram().use();
      lensUniforms(p, preset, w, h, t);
      draw();
      blit(c2d, w, h);
    },
  });
}

document.querySelectorAll('[data-lens]').forEach(mountLens);
