#version 300 es
// FC2041 Mesh Gradient — GLSL ES 3.0 port of the Figma shader fill
// (Figma id fba2f060-2bce-4a12-94c4-6403f885931f). Used on every Stereorama band.
// Five colour points blended by normalised Gaussian weights over a base colour,
// sampled through a soft domain warp, with slow drift and film grain.
precision highp float;

in vec2 vUv;               // 0..1, origin top-left (flip y in the vertex shader if needed)
out vec4 outColor;

uniform float uAspect;     // canvas width / height
uniform float uTime;       // seconds * speed (preset speed = 0.15; 0 when prefers-reduced-motion)
uniform float uWarp;       // preset warp (0.5–0.6)
uniform float uGrain;      // 0.035
uniform vec4  uBase;       // rgb = base colour (linear 0..1 sRGB values as authored), a = base weight
uniform vec4  uPoint[5];   // xy = position 0..1, z = radius as a fraction of canvas HEIGHT
uniform vec3  uColour[5];  // point colours

float hash2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

void main() {
  vec2 uv = vUv;
  vec2 q = uv + uWarp * 0.06 * vec2(
    sin(uv.y * 4.0 + uTime * 0.6 + sin(uv.x * 3.0)),
    cos(uv.x * 3.5 - uTime * 0.5 + sin(uv.y * 2.5)));

  vec3 acc = uBase.rgb * uBase.a;
  float wsum = uBase.a;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    vec2 drift = 0.025 * vec2(sin(uTime * 0.31 + fi * 1.3), cos(uTime * 0.27 + fi * 2.1));
    vec2 pp = uPoint[i].xy + drift;
    float r = max(uPoint[i].z, 0.01);
    vec2 dv = vec2((q.x - pp.x) * uAspect, q.y - pp.y);
    float dn = length(dv) / r;
    float w = exp(-dn * dn * 2.0);
    acc += uColour[i] * w;
    wsum += w;
  }
  vec3 col = acc / max(wsum, 1e-4);

  // grain + 1/255 dither (kills banding on dark teal ramps)
  float g = hash2(uv * 2113.0 + vec2(uTime * 0.37, uTime * 0.53)) - 0.5;
  col += vec3(g * uGrain) + vec3((hash2(uv.yx * 977.0) - 0.5) / 255.0);
  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
