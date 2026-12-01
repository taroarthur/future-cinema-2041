// One shared WebGL2 context for every 2D shader on a page (projector lens, reeded
// glass, glass-lens hover, mesh gradient). Each element owns a plain 2D canvas;
// the engine renders into its own offscreen GL canvas and blits the result across.
// One requestAnimationFrame loop drives everything, and elements off screen are skipped.

export const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const MAX_SIDE = 2048;

const VERT = `#version 300 es
in vec2 aPos; out vec2 vUv;
void main() { vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5); gl_Position = vec4(aPos, 0.0, 1.0); }`;

let ctx = null;      // { gl, canvas, quad }
let tried = false;

/** The shared context, or null when WebGL2 is unavailable. */
export function getGL() {
  if (tried) return ctx;
  tried = true;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 2;
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false });
  if (!gl) return null;
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
  ctx = { gl, canvas, quad };
  return ctx;
}

const programs = new Map();
/** Compile (once) a full-screen fragment shader. Returns { prog, u(name) }. */
export function program(frag) {
  if (programs.has(frag)) return programs.get(frag);
  const { gl, quad } = getGL();
  const sh = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, frag));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  const loc = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const cache = new Map();
  const p = {
    prog, vao,
    u: (n) => { if (!cache.has(n)) cache.set(n, gl.getUniformLocation(prog, n)); return cache.get(n); },
    use() { gl.useProgram(prog); gl.bindVertexArray(vao); return p; },
  };
  programs.set(frag, p);
  return p;
}

/** Size a 2D target canvas to its element at `scale` device pixels, capped at MAX_SIDE. */
export function fit(canvas, el, scale) {
  const r = el.getBoundingClientRect();
  let w = r.width * devicePixelRatio * scale, h = r.height * devicePixelRatio * scale;
  const k = Math.min(1, MAX_SIDE / Math.max(w, h, 1));
  w = Math.max(2, Math.round(w * k)); h = Math.max(2, Math.round(h * k));
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  return [w, h];
}

/** Make sure the shared GL canvas can hold w × h, then set the viewport to it. */
export function viewport(w, h) {
  const { gl, canvas } = getGL();
  if (canvas.width < w || canvas.height < h) {
    canvas.width = Math.max(canvas.width, w);
    canvas.height = Math.max(canvas.height, h);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, w, h);
}

/** Copy the w × h result (bottom-left of the GL canvas) into a 2D context at (dx, dy). */
export function blit(c2d, w, h, dx = 0, dy = 0) {
  const { canvas } = getGL();
  c2d.drawImage(canvas, 0, canvas.height - h, w, h, dx, dy, w, h);
}

export function draw() { const { gl } = getGL(); gl.drawArrays(gl.TRIANGLES, 0, 6); }

/** sRGB hex → [r, g, b] in 0..1 */
export const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

// ---- the loop -------------------------------------------------------------

const items = new Set();
let running = false;
const io = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
  for (const e of entries) {
    const it = e.target.__glItem;
    if (!it) continue;
    it.visible = e.isIntersecting;
    if (it.visible) { it.dirty = true; kick(); }
  }
}, { rootMargin: '120px' }) : null;

/**
 * Register an element. `render(t)` draws one frame (t in seconds, already 0 under
 * reduced motion). `fps` throttles it; `animate` false means it only redraws when
 * marked dirty (resize, visibility, or `item.invalidate()`).
 */
export function register(el, { render, fps = 60, animate = !reduce }) {
  const it = { el, render, fps, animate, visible: false, dirty: true, last: -1e9,
    invalidate() { it.dirty = true; kick(); } };
  el.__glItem = it;
  items.add(it);
  if (io) io.observe(el); else { it.visible = true; }
  kick();
  return it;
}

let resizeTimer = 0;
addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => { items.forEach((it) => { it.dirty = true; }); kick(); }, 60);
});

function kick() { if (!running) { running = true; requestAnimationFrame(loop); } }

function loop(now) {
  let more = false;
  for (const it of items) {
    if (!it.visible) continue;
    const due = it.animate && now - it.last >= 1000 / it.fps - 2;
    if (it.dirty || due) {
      it.dirty = false; it.last = now;
      it.render(reduce ? 0 : now / 1000);
    }
    if (it.animate || it.dirty) more = true;
  }
  if (more) requestAnimationFrame(loop); else running = false;
}
