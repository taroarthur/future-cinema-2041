#version 300 es
// FC2041 Glass Lens Hover — GLSL ES 3.0 port of the Figma shader effect
// (Figma id 3501f674-1b92-4095-a1c4-325569f442cc). Timeline years: a small glass
// lens follows the pointer and refracts the year's glyphs with dispersion + a rim.
// The input texture is the year text drawn into a 2D canvas (see HANDOFF.md §5).
precision highp float;

in vec2 vUv;
out vec4 outColor;

uniform sampler2D uInput;   // premultiplied RGBA of the year text
uniform vec2  uSize;        // px
uniform vec2  uCentre;      // pointer in px (canvas space)
uniform float uRadius;      // px — preset 58
uniform float uMagnify;     // preset 0.38
uniform float uDispersion;  // preset 0.70
uniform float uRim;         // preset 0.55
uniform float uVisible;     // 0..1, eased in/out on pointerenter/leave
uniform vec3  uBg;          // section background under the year (#03060F)

vec4 at(vec2 p) { return texture(uInput, clamp(p / max(uSize, vec2(1.0)), 0.0, 1.0)); }

void main() {
  vec2 px = vUv * uSize;
  vec2 d = px - uCentre;
  float dist = length(d);
  float R = max(uRadius, 2.0);
  float t = clamp(dist / R, 0.0, 1.0);
  float bulge = 1.0 - t * t;
  float inside = (dist < R ? 1.0 : 0.0) * uVisible;

  vec4 pr = at(uCentre + d * (1.0 - uMagnify * bulge * (1.0 + uDispersion * 0.35)));
  vec4 pg = at(uCentre + d * (1.0 - uMagnify * bulge));
  vec4 pb = at(uCentre + d * (1.0 - uMagnify * bulge * (1.0 - uDispersion * 0.35)));
  vec4 refr = vec4(pr.r, pg.g, pb.b, max(max(pr.a, pg.a), pb.a));

  // WEB CHANGE vs the Figma effect: this canvas sits OVER the live DOM year, so it is
  // transparent outside the lens and opaque (section background + refracted glyphs)
  // inside it, which hides the real glyphs under the glass. Outside the lens the DOM
  // text shows through untouched, so it stays selectable and readable.
  vec3 inner = uBg * (1.0 - refr.a) + refr.rgb;    // refr is premultiplied
  vec4 col = vec4(inner * inside, inside);

  float e = (dist - R) / 1.4;
  float rim = exp(-e * e) * uRim * uVisible;
  float catchLight = 0.55 + 0.45 * clamp(dot(normalize(d + vec2(1e-4)), vec2(-0.7071, -0.7071)), 0.0, 1.0);
  float r = rim * catchLight;
  col = vec4(col.rgb + vec3(0.92, 0.95, 1.0) * r, max(col.a, r));
  outColor = clamp(col, 0.0, 1.0);               // premultiplied output; composite with
}                                                // premultipliedAlpha: true on the context
