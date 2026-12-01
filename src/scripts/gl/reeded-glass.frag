#version 300 es
// FC2041 Reeded Glass — GLSL ES 3.0 port of the Figma shader effect
// (Figma id db20fb4e-ecbb-4fc1-80c4-7c30677dc946). Used on the "A day in 2041"
// picture: the input texture is the rendered picture underneath (the projector
// lens beam canvas, or the real image once public/images/ has it).
precision highp float;

in vec2 vUv;
out vec4 outColor;

uniform sampler2D uInput;
uniform vec2  uSize;        // canvas size in px
uniform float uRibWidth;    // px — preset 56
uniform float uRefraction;  // preset 1.0
uniform float uDispersion;  // preset 0.5
uniform float uSoftness;    // preset 0.75
uniform float uSheen;       // preset 0.1

// WEB CHANGE: inputs (framebuffer textures, images uploaded with UNPACK_FLIP_Y) store the
// top row at t = 1, so sample with y flipped.
vec4 tap(vec2 uv, float off) { return texture(uInput, vec2(clamp(uv.x + off, 0.0, 1.0), 1.0 - uv.y)); }

void main() {
  float W = max(uSize.x, 1.0);
  float rib = max(uRibWidth, 2.0);
  float local = fract(vUv.x * W / rib);
  float slope = (local - 0.5) * 2.0;               // convex rib flips the sample
  float base = slope * rib * uRefraction * 1.6 / W;
  float spread = rib * uSoftness * 0.22 / W;

  vec4 acc = vec4(0.0); float accR = 0.0; float accB = 0.0;
  for (int k = 0; k < 5; k++) {
    float o = (float(k) - 2.0) * 0.5 * spread;
    acc  += tap(vUv, base + o);
    accR += tap(vUv, base * (1.0 + uDispersion * 0.6) + o).r;
    accB += tap(vUv, base * (1.0 - uDispersion * 0.6) + o).b;
  }
  acc /= 5.0;
  vec3 col = vec3(accR / 5.0, acc.g, accB / 5.0);

  float hi = pow(max(1.0 - abs(local - 0.18) * 5.0, 0.0), 3.0) * uSheen;
  float lo = smoothstep(0.75, 1.0, local) * uSheen * 0.5;
  vec3 shaded = col * (1.0 - lo) + vec3(hi) * acc.a;
  outColor = vec4(clamp(shaded, vec3(0.0), vec3(acc.a)), acc.a);
}
