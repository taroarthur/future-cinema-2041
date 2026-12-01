// (01) Cinema is spatial: a glass cube in the projector beam. The beam is a
// full-screen quad inside the same three.js scene, so the cube's transmission
// samples it and the light bends through the glass. Drag to turn (with inertia),
// release to snap to the nearest face, click a face to bring it round.
// This is the page's second and only other WebGL context.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import lensSrc from './gl/projector-lens.frag?raw';
import presets from './gl/presets.json';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const D = THREE.MathUtils.degToRad;
const SIZE = 380;
const PERSPECTIVE = 2600;      // CSS perspective the Figma cube was drawn with
const TILT = new THREE.Euler(D(22), D(-34), 0, 'XYZ');
const FACE = {                 // [yaw, pitch] that brings each face to the front
  front: [0, 0], right: [-Math.PI / 2, 0], back: [Math.PI, 0], left: [Math.PI / 2, 0],
  top: [0, Math.PI / 2], bottom: [0, -Math.PI / 2],
};
const NORMAL = {
  front: [0, 0, 1], back: [0, 0, -1], right: [1, 0, 0], left: [-1, 0, 0], top: [0, 1, 0], bottom: [0, -1, 0],
};

// cubic-bezier(.2,.7,.1,1), solved for x
function bezier(x1, y1, x2, y2) {
  const c = (a, b, t) => ((1 - 3 * b + 3 * a) * t + (3 * b - 6 * a)) * t * t + 3 * a * t;
  return (x) => {
    let t = x;
    for (let i = 0; i < 8; i++) {
      const dx = c(x1, x2, t) - x;
      const d = (3 * (1 - 3 * x2 + 3 * x1) * t + 2 * (3 * x2 - 6 * x1)) * t + 3 * x1;
      if (Math.abs(dx) < 1e-5 || !d) break;
      t -= dx / d;
    }
    return c(y1, y2, Math.min(1, Math.max(0, t)));
  };
}
const ease = bezier(0.2, 0.7, 0.1, 1);

// The projector-lens shader as a three.js ShaderMaterial (three injects #version
// and pc_fragColor). It outputs linear light so the transmission pass and the
// screen pass both see the beam correctly.
function beamMaterial(preset) {
  const frag = lensSrc
    .replace(/#version 300 es\s*/, '')
    // with GLSL3 three adds #version but leaves the output to us
    .replace('out vec4 outColor;', 'layout(location = 0) out highp vec4 pc_fragColor;\n#define gl_FragColor pc_fragColor')
    .replace(/outColor = (vec4\(clamp\(col \+ vec3\(g\), 0\.0, 1\.0\), 1\.0\));/,
      `vec4 srgb = $1;
  pc_fragColor = vec4(mix(srgb.rgb / 12.92, pow((srgb.rgb + 0.055) / 1.055, vec3(2.4)), step(0.04045, srgb.rgb)), 1.0);
  #include <colorspace_fragment>`);
  const bg = [1, 3, 5].map((i) => parseInt(presets.projectorLens.background.slice(i, i + 2), 16) / 255);
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    depthTest: false, depthWrite: false,
    vertexShader: `out vec2 vUv;
      void main() { vUv = vec2(uv.x, 1.0 - uv.y); gl_Position = vec4(position.xy, 0.9999, 1.0); }`,
    fragmentShader: frag,
    uniforms: {
      uOrigin: { value: new THREE.Vector2(preset.origin[0] / 100, preset.origin[1] / 100) },
      uAspect: { value: 1 }, uTime: { value: 0 },
      uIntensity: { value: preset.intensity }, uDensity: { value: preset.density },
      uRings: { value: preset.rings }, uStreak: { value: preset.streak },
      uDispersion: { value: preset.dispersion }, uSpeed: { value: preset.speed },
      uSpread: { value: preset.spread }, uBackground: { value: new THREE.Vector3(...bg) },
    },
  });
}

function faceTexture(f) {
  const S = 760, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const k = S / SIZE;                                  // canvas px per cube px
  g.fillStyle = 'rgba(169, 195, 220, 0.85)';
  g.font = `400 ${13 * k}px "Mona Sans Variable", system-ui, sans-serif`;
  g.textBaseline = 'top';
  g.fillText(f.n, 22 * k, 24 * k);
  g.textAlign = 'right';
  g.fillText(f.pos, S - 22 * k, 52 * k);
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.fillStyle = '#EEF3F8';
  g.font = `400 ${30 * k}px "Mona Sans Variable", system-ui, sans-serif`;
  if ('letterSpacing' in g) g.letterSpacing = `${-0.3 * k}px`;
  g.fillText(f.title, 22 * k, S - 30 * k);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function mountCube(stage, faces, { onFace }) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  } catch { return null; }                              // no WebGL2: the still stays
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.domElement.className = 'cube__gl';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  stage.append(renderer.domElement);
  stage.classList.add('is-live');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 50, 8000);
  camera.position.set(0, 0, PERSPECTIVE);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.12;
  pmrem.dispose();

  // The beam, behind everything (rendered first, no depth).
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), beamMaterial(presets.projectorLens.cubeStage));
  beam.frustumCulled = false;
  beam.renderOrder = -1000;
  scene.add(beam);

  const tilt = new THREE.Group();
  tilt.rotation.copy(TILT);
  const spin = new THREE.Group();
  tilt.add(spin);
  scene.add(tilt);

  const box = new THREE.BoxGeometry(SIZE, SIZE, SIZE);
  const glass = new THREE.Mesh(box, new THREE.MeshPhysicalMaterial({
    transmission: 1, thickness: 40, roughness: 0.08, ior: 1.45, dispersion: 0.4,
    color: 0xffffff, attenuationColor: 0xA9C3DC, attenuationDistance: 900,
    metalness: 0, specularIntensity: 0.6,
  }));
  spin.add(glass);
  spin.add(new THREE.LineSegments(new THREE.EdgesGeometry(box),
    new THREE.LineBasicMaterial({ color: 0xEEF3F8, transparent: true, opacity: 0.35 })));

  // Labels: one decal plane just inside each face. FrontSide culling hides the
  // faces turned away, so no depth test is needed against the glass.
  const H = SIZE / 2 - 0.5;
  const place = {
    front: [[0, 0, H], [0, 0, 0]], back: [[0, 0, -H], [0, Math.PI, 0]],
    right: [[H, 0, 0], [0, Math.PI / 2, 0]], left: [[-H, 0, 0], [0, -Math.PI / 2, 0]],
    top: [[0, H, 0], [-Math.PI / 2, 0, 0]], bottom: [[0, -H, 0], [Math.PI / 2, 0, 0]],
  };
  const decals = [];
  document.fonts.ready.then(() => {
    for (const f of faces) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), new THREE.MeshBasicMaterial({
        map: faceTexture(f), transparent: true, depthTest: false, depthWrite: false,
      }));
      m.position.set(...place[f.key][0]);
      m.rotation.set(...place[f.key][1]);
      m.renderOrder = 10;
      spin.add(m);
      decals.push(m);
    }
    invalidate();
  });

  // ---- state -------------------------------------------------------------
  let yaw = 0, pitch = 0, vy = 0, vp = 0;
  let drag = null, snap = null, inertia = false;
  let visible = true, raf = 0;
  const wrapNear = (a, ref) => a + Math.round((ref - a) / (2 * Math.PI)) * 2 * Math.PI;

  const nearestFace = () => {
    const e = new THREE.Euler(pitch, yaw, 0, 'XYZ');
    let best = 'front', z = -2;
    for (const [k, n] of Object.entries(NORMAL)) {
      const v = new THREE.Vector3(...n).applyEuler(e);
      if (v.z > z) { z = v.z; best = k; }
    }
    return best;
  };
  const targetFor = (key) => {
    const [fy, fp] = FACE[key];
    const ty = fp === 0 ? wrapNear(fy, yaw) : Math.round(yaw / (Math.PI / 2)) * (Math.PI / 2);
    return [ty, fp];
  };
  const turnTo = (key, { notify = false } = {}) => {
    const [ty, tp] = targetFor(key);
    inertia = false;
    if (reduce) { yaw = ty; pitch = tp; snap = null; invalidate(); }
    else { snap = { from: [yaw, pitch], to: [ty, tp], t0: performance.now() }; invalidate(); }
    if (notify) onFace(key);
  };

  // ---- input -------------------------------------------------------------
  const el = renderer.domElement;
  const ray = new THREE.Raycaster();
  const pick = (e) => {
    const r = el.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    const hit = ray.intersectObject(glass)[0];
    if (!hit) return null;
    const n = hit.face.normal;
    return Object.entries(NORMAL).find(([, v]) => v[0] === Math.round(n.x) && v[1] === Math.round(n.y) && v[2] === Math.round(n.z))?.[0];
  };
  el.addEventListener('pointerdown', (e) => {
    el.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, moved: 0, t: performance.now() };
    snap = null; inertia = false; vy = vp = 0;
    stage.classList.add('is-dragging');
  });
  el.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
    const k = 0.0075;
    yaw += dx * k;
    pitch = THREE.MathUtils.clamp(pitch + dy * k, -Math.PI / 2, Math.PI / 2);
    vy = vy * 0.5 + dx * k * 0.5; vp = vp * 0.5 + dy * k * 0.5;
    invalidate();
  });
  const end = (e) => {
    if (!drag) return;
    stage.classList.remove('is-dragging');
    const click = drag.moved < 5;
    drag = null;
    if (click) {
      const key = pick(e);
      if (key) turnTo(key, { notify: true });
      return;
    }
    if (reduce) { turnTo(nearestFace(), { notify: true }); return; }
    inertia = true; invalidate();
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);

  // ---- size, visibility, loop ----------------------------------------------
  const resize = () => {
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // the 820 × 760 Figma stage at CSS perspective 2600; the cube scales with the stage
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(380 / PERSPECTIVE));
    camera.updateProjectionMatrix();
    beam.material.uniforms.uAspect.value = w / h;
    invalidate();
  };
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) invalidate(); }).observe(stage);

  function invalidate() { if (!raf) raf = requestAnimationFrame(frame); }

  function frame(now) {
    raf = 0;
    if (!visible) return;
    if (snap) {
      const p = Math.min(1, (now - snap.t0) / 600), k = ease(p);
      yaw = snap.from[0] + (snap.to[0] - snap.from[0]) * k;
      pitch = snap.from[1] + (snap.to[1] - snap.from[1]) * k;
      if (p >= 1) snap = null;
    } else if (inertia) {
      yaw += vy; pitch = THREE.MathUtils.clamp(pitch + vp, -Math.PI / 2, Math.PI / 2);
      vy *= 0.92; vp *= 0.92;
      if (Math.abs(vy) + Math.abs(vp) < 0.002) { inertia = false; turnTo(nearestFace(), { notify: true }); }
    }
    spin.rotation.set(pitch, yaw, 0, 'XYZ');
    beam.material.uniforms.uTime.value = reduce ? 0 : now / 1000;
    renderer.render(scene, camera);
    if (!reduce || snap || inertia || drag) raf = requestAnimationFrame(frame);
  }

  resize();
  return { turnTo: (key) => turnTo(key) };
}
