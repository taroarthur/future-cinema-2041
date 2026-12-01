// Line-drawing 3D diagrams for the Ultraray quick start guide.
// Each <canvas data-model="n"> gets its own small scene, built when it scrolls
// into view. Parts that matter to the step are drawn in Apple blue and pulse.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const INK = 0x1d1d1f;
const BLUE = 0x0071e3;
const BG = 0xf5f5f7;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const inkMat = () => new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.85 });
const blueMat = () => new THREE.LineBasicMaterial({ color: BLUE, transparent: true, opacity: 1 });

function edges(geometry, material, threshold = 15) {
  return new THREE.LineSegments(new THREE.EdgesGeometry(geometry, threshold), material);
}
function ring(radius, material, segments = 64) {
  const pts = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
  }
  return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), material);
}
function roundedRect(w, h, r, material) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return new THREE.Line(new THREE.BufferGeometry().setFromPoints(s.getPoints(12)), material);
}
function curve(from, to, lift, material) {
  const mid = from.clone().add(to).multiplyScalar(0.5).add(new THREE.Vector3(0, lift, 0));
  const pts = new THREE.QuadraticBezierCurve3(from, mid, to).getPoints(48);
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), material);
  line.computeLineDistances();
  return line;
}

// The Apple TV box itself, shared by most steps.
function appleTV() {
  const g = new THREE.Group();
  g.add(edges(new THREE.BoxGeometry(2, 0.55, 2), inkMat()));
  // Top-face inset, the way Apple's line art shows the lid.
  const lid = edges(new THREE.BoxGeometry(1.8, 0.001, 1.8), inkMat());
  lid.position.y = 0.276;
  g.add(lid);
  return g;
}

const builders = {
  // 1. Rear ports: XDMI and power.
  1(scene, pulse, cam) {
    const tv = appleTV();
    scene.add(tv);
    const xdmi = edges(new THREE.BoxGeometry(0.42, 0.12, 0.06), blueMat());
    xdmi.position.set(-0.35, 0, -1.0);
    const power = ring(0.08, blueMat());
    power.rotation.x = Math.PI / 2;
    power.position.set(0.45, 0, -1.01);
    const cableA = curve(new THREE.Vector3(-0.35, 0, -1.05), new THREE.Vector3(-0.9, -0.6, -2.6), 0.1, blueMat());
    const cableB = curve(new THREE.Vector3(0.45, 0, -1.05), new THREE.Vector3(1.0, -0.6, -2.6), 0.1, blueMat());
    scene.add(xdmi, power, cableA, cableB);
    pulse.push(xdmi.material, power.material);
    cam.position.set(2.8, 1.6, -3.4);
  },
  // 2. Remote with touch surface and eye-tracking sensor.
  2(scene, pulse, cam) {
    const body = edges(new THREE.BoxGeometry(0.55, 0.12, 2.4), inkMat());
    const pad = ring(0.2, blueMat());
    pad.position.set(0, 0.061, -0.75);
    const padInner = ring(0.08, blueMat());
    padInner.position.set(0, 0.061, -0.75);
    const eye = ring(0.035, blueMat(), 24);
    eye.rotation.x = Math.PI / 2;
    eye.position.set(0, 0.02, -1.201);
    for (let i = 0; i < 3; i++) {
      const b = ring(0.07, inkMat(), 32);
      b.position.set(i === 2 ? 0 : (i ? 0.14 : -0.14), 0.061, -0.2 + (i === 2 ? 0.25 : 0));
      scene.add(b);
    }
    scene.add(body, pad, padInner, eye);
    pulse.push(pad.material, padInner.material, eye.material);
    cam.position.set(2.6, 3.2, 2.8);
  },
  // 3. Set up with iPhone or Vision Pro: dotted arcs to the box.
  3(scene, pulse, cam, tick) {
    const tv = appleTV();
    tv.scale.setScalar(0.7);
    scene.add(tv);
    const phone = edges(new THREE.BoxGeometry(0.75, 1.55, 0.08), inkMat());
    phone.position.set(-2.2, 0.6, 0.4);
    phone.rotation.y = 0.4;
    const screen = edges(new THREE.BoxGeometry(0.66, 1.42, 0.001), inkMat());
    screen.position.copy(phone.position);
    screen.rotation.copy(phone.rotation);
    screen.position.z += 0.045;
    const visor = new THREE.Group();
    const front = roundedRect(1.3, 0.62, 0.28, inkMat());
    front.position.z = 0.16;
    const back = roundedRect(1.2, 0.54, 0.24, inkMat());
    back.position.z = -0.12;
    visor.add(front, back);
    visor.position.set(2.2, 0.6, 0.4);
    visor.rotation.y = -0.4;
    const band = ring(0.62, inkMat());
    band.scale.set(1, 1, 0.8);
    band.position.set(2.2, 0.6, 0.1);
    const dash = () => new THREE.LineDashedMaterial({ color: BLUE, dashSize: 0.08, gapSize: 0.08 });
    const a = curve(new THREE.Vector3(-1.9, 0.9, 0.4), new THREE.Vector3(-0.5, 0.3, 0), 1.0, dash());
    const b = curve(new THREE.Vector3(1.6, 0.9, 0.4), new THREE.Vector3(0.5, 0.3, 0), 1.0, dash());
    scene.add(phone, screen, visor, band, a, b);
    tick.push((t) => {
      if (reduced) return;
      [a, b].forEach((l) => { l.material.dashSize = 0.08; l.material.gapSize = 0.08 + 0.04 * Math.sin(t * 3); });
    });
    cam.position.set(0, 2.6, 8.2);
  },
  // 4. OpenBCI headband and the on-screen dialog.
  4(scene, pulse, cam) {
    const tv = appleTV();
    tv.position.y = -0.6;
    scene.add(tv);
    const band = new THREE.Group();
    const torus = edges(new THREE.TorusGeometry(0.85, 0.05, 6, 48), inkMat(), 40);
    torus.rotation.x = Math.PI / 2;
    band.add(torus);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const s = edges(new THREE.BoxGeometry(0.14, 0.1, 0.08), blueMat());
      s.position.set(Math.cos(a) * 0.85, 0, Math.sin(a) * 0.85);
      s.rotation.y = -a;
      band.add(s);
      pulse.push(s.material);
    }
    band.position.set(-2.1, 0.9, 0);
    band.rotation.set(0.75, 0, 0.25);
    const panel = edges(new THREE.BoxGeometry(1.8, 1.0, 0.001), blueMat());
    panel.position.set(0.4, 0.85, 0);
    const btnA = edges(new THREE.BoxGeometry(0.7, 0.18, 0.001), blueMat());
    btnA.position.set(0.0, 0.55, 0.001);
    const btnB = edges(new THREE.BoxGeometry(0.7, 0.18, 0.001), inkMat());
    btnB.position.set(0.8, 0.55, 0.001);
    scene.add(band, panel, btnA, btnB);
    pulse.push(panel.material, btnA.material);
    cam.position.set(0.2, 1.8, 7.2);
  },
  // 5. Insert an Ultraray disc into the long front slot.
  5(scene, pulse, cam, tick) {
    const tv = appleTV();
    scene.add(tv);
    const slot = edges(new THREE.BoxGeometry(1.4, 0.04, 0.001), blueMat());
    slot.position.set(0, 0.05, 1.001);
    const disc = new THREE.Group();
    disc.add(ring(0.62, blueMat()), ring(0.08, blueMat(), 24));
    scene.add(slot, disc);
    pulse.push(slot.material);
    tick.push((t) => {
      const p = reduced ? 0.6 : (Math.sin(t * 0.9) + 1) / 2; // 0 = out, 1 = in
      disc.position.set(0, 0.05, 2.6 - p * 2.0);
      disc.visible = disc.position.z > 0.75 || reduced;
    });
    cam.position.set(1.8, 1.4, 4.4);
  },
};

function mount(canvas) {
  const n = Number(canvas.dataset.model);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(BG, 1);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(32, 16 / 9, 0.1, 100);
  const pulse = [];
  const tick = [];
  builders[n](scene, pulse, cam, tick);
  const controls = new OrbitControls(cam, canvas);
  controls.enableZoom = false;
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.autoRotate = !reduced;
  controls.autoRotateSpeed = 0.6;
  controls.target.set(0, n === 4 ? 0.2 : 0, 0);

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(canvas);
  resize();

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);
  canvas.addEventListener('pointerdown', () => { controls.autoRotate = false; });

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    if (!visible) return;
    const t = clock.getElapsedTime();
    const o = reduced ? 1 : 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(t * 2.4));
    pulse.forEach((m) => { m.opacity = o; });
    tick.forEach((f) => f(t));
    controls.update();
    renderer.render(scene, cam);
  });
  canvas.closest('.diagram')?.classList.add('is-live');
}

const io = new IntersectionObserver((entries) => entries.forEach((e) => {
  if (!e.isIntersecting) return;
  io.unobserve(e.target);
  try { mount(e.target); } catch (err) { console.warn('3D diagram unavailable', err); }
}), { rootMargin: '200px' });

document.querySelectorAll('canvas[data-model]').forEach((c) => io.observe(c));
