#version 300 es
// FC2041 Projector Lens v2 — GLSL ES 3.0 port of the Figma shader fill
// (Figma id 08fa8881-1843-43ca-9b5b-a166e0d2e3f9). Landing hero, cube stage,
// "A day in 2041" picture, and every artefact's exhibit header.
// Spectral bow-tie beam from a lens core, chromatic lens rings, anamorphic streak.
precision highp float;

in vec2 vUv;               // 0..1, origin top-left
out vec4 outColor;

uniform vec2  uOrigin;     // lens position 0..1
uniform float uAspect;     // width / height
uniform float uTime;       // seconds
uniform float uIntensity;  // see presets in HANDOFF.md
uniform float uDensity;    // ray density
uniform float uRings;      // 0..8 lens rings
uniform float uStreak;     // anamorphic streak 0..1
uniform float uDispersion; // chromatic dispersion
uniform float uSpeed;      // animation speed (0 under reduced motion)
uniform float uSpread;     // cone spread 0..1
uniform vec3  uBackground; // #03060F-ish (0.012, 0.024, 0.059)

float hash1(float x) { return fract(sin(x * 127.1) * 43758.5453); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float vnoise(float x) {
  float i = floor(x), f = fract(x);
  float u = f * f * (3.0 - 2.0 * f);
  return mix(hash1(i), hash1(i + 1.0), u);
}
vec3 spectrum(float t) {
  vec3 c0 = vec3(0.239, 0.357, 1.0);   // #3D5BFF
  vec3 c1 = vec3(0.541, 0.239, 1.0);   // #8A3DFF
  vec3 c2 = vec3(1.0, 0.180, 0.533);   // #FF2E88
  vec3 c3 = vec3(1.0, 0.416, 0.102);   // #FF6A1A
  vec3 c4 = vec3(1.0, 0.784, 0.239);   // #FFC83D
  float s = clamp(t, 0.0, 1.0) * 4.0;
  vec3 c = mix(c0, c1, clamp(s, 0.0, 1.0));
  c = mix(c, c2, clamp(s - 1.0, 0.0, 1.0));
  c = mix(c, c3, clamp(s - 2.0, 0.0, 1.0));
  c = mix(c, c4, clamp(s - 3.0, 0.0, 1.0));
  return c;
}
float rays(float a, float side, float density, float t) {
  float seed = side * 37.0;
  float s = vnoise(a * density + seed + t * 0.12) * 0.62;
  s += vnoise(a * density * 3.1 + seed * 1.7 - t * 0.09) * 0.24;
  s += vnoise(a * density * 11.0 + seed * 2.3 + t * 0.04) * 0.14;
  return pow(s, 2.6) * 2.1;            // s is always >= 0, so pow is safe
}
float gauss(float d) { return exp(-d * d); }

void main() {
  vec2 uv = vUv;
  float t = uTime * uSpeed;
  float sharp = mix(14.0, 1.5, clamp(uSpread, 0.0, 1.0));

  vec2 p = uv - uOrigin;
  p = vec2(p.x * uAspect, p.y);
  float r = length(p);
  float side = p.x >= 0.0 ? 1.0 : -1.0;
  float a = atan(p.y, abs(p.x) + 1e-5);

  float cone = pow(max(cos(a), 0.0), sharp);
  float m = rays(a, side, uDensity, t);

  float ht = clamp((a / 3.14159 + 0.5) * 0.6 + (side > 0.0 ? 0.42 : 0.0), 0.0, 1.0);
  float dd = uDispersion * r * 2.0;
  vec3 hue = vec3(spectrum(ht + dd).r, spectrum(ht).g, spectrum(ht - dd).b);

  float breathe = 0.88 + 0.12 * sin(t * 0.6);
  float fall = (0.35 + 1.6 * exp(-r)) * breathe;
  vec3 col = hue * m * cone * fall * uIntensity;

  col += vec3(1.0, 0.97, 0.94) * (exp(-r * r * 1100.0) * 2.6 + exp(-r * 16.0) * 0.45) * uIntensity * breathe;

  for (int k = 1; k <= 8; k++) {
    float fk = float(k);
    float on = fk <= uRings ? 1.0 : 0.0;
    float rk = 0.06 + 0.04 * pow(fk, 1.4);
    float w = 0.0012 + 0.0004 * fk;
    float ir = gauss((r * 1.016 - rk) / w);
    float ig = gauss((r - rk) / w);
    float ib = gauss((r * 0.984 - rk) / w);
    col += vec3(ir, ig * 0.8, ib * 1.2) * 0.3 * on * uIntensity / (1.0 + fk * 0.3);
  }

  float st = exp(-abs(p.y) * 220.0) * exp(-abs(p.x) * 1.4) * uStreak;
  col += vec3(0.55, 0.70, 1.0) * st * uIntensity;

  float vig = 1.0 - smoothstep(0.4, 1.3, length((uv - 0.5) * vec2(uAspect, 1.0)));
  col += uBackground * (0.6 + 0.4 * vig);
  col = vec3(1.0) - exp(-col * 1.4);
  float g = (hash2(uv * 1873.0 + vec2(t, t * 1.3)) - 0.5) * 0.02;
  outColor = vec4(clamp(col + vec3(g), 0.0, 1.0), 1.0);
}
