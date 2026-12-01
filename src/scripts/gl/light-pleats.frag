#version 300 es
// FC2041 Light Pleats: the Stereorama band grounds. Two modes, after the two
// reference photographs:
//   rays (0): pleated light fanning out from a corner. Each pleat runs from a
//             maroon-black crease through deep and bright blue to a mint and
//             cream edge, with a sharp fold into the next crease.
//   arcs (1): concentric ripples rising from below the band, each ring
//             darkening inwards and catching a white rim with a warm fringe.
// Brightness grows with distance from the origin (rays) or towards the origin
// (arcs). uLo/uHi clamp the colour ramp so a band can stay dark behind light
// type, or stay light behind dark type. Slow drift and film grain.
precision highp float;

in vec2 vUv;               // 0..1, origin top-left
out vec4 outColor;

uniform float uAspect;     // width / height
uniform float uTime;       // seconds * speed (0 under reduced motion)
uniform float uMode;       // 0 rays, 1 arcs
uniform vec2  uOrigin;     // in band units (x 0..1 across, y 0..1 down; may sit outside)
uniform float uCount;      // pleats per radian (rays) or rings per band height (arcs)
uniform float uExposure;   // overall lift
uniform float uFalloff;    // how fast brightness changes with distance
uniform float uLo;         // ramp floor 0..1
uniform float uHi;         // ramp ceiling 0..1
uniform float uGrain;
uniform vec3  uPool;       // where the light collects: x, y (band units), radius (band heights)
uniform float uFloor;      // brightness outside the pool, 0..1 (keeps text areas dark)

float hash2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float hash1(float x) { return fract(sin(x * 91.7) * 43758.5453); }

// crease → deep blue → blue → light blue → mint → cream
vec3 ramp(float x) {
  vec3 c0 = vec3(0.027, 0.016, 0.055);  // #07040E
  vec3 c1 = vec3(0.039, 0.118, 0.431);  // #0A1E6E
  vec3 c2 = vec3(0.082, 0.376, 0.878);  // #1560E0
  vec3 c3 = vec3(0.286, 0.651, 0.941);  // #49A6F0
  vec3 c4 = vec3(0.624, 0.847, 0.784);  // #9FD8C8
  vec3 c5 = vec3(0.957, 0.918, 0.824);  // #F4EAD2
  float s = clamp(x, 0.0, 1.0) * 5.0;
  vec3 c = mix(c0, c1, clamp(s, 0.0, 1.0));
  c = mix(c, c2, clamp(s - 1.0, 0.0, 1.0));
  c = mix(c, c3, clamp(s - 2.0, 0.0, 1.0));
  c = mix(c, c4, clamp(s - 3.0, 0.0, 1.0));
  c = mix(c, c5, clamp(s - 4.0, 0.0, 1.0));
  return c;
}

void main() {
  vec2 p = (vUv - uOrigin) * vec2(uAspect, 1.0);
  float r = length(p);
  float t = uTime;
  vec3 col;

  if (uMode < 0.5) {
    // ---- rays ---------------------------------------------------------------
    float a = atan(p.y, p.x);
    float s = a * uCount + 0.18 * sin(r * 1.7 - t * 0.6) + t * 0.05;
    float id = floor(s);
    float f = fract(s);
    // uneven pleat widths: push the fold position per pleat
    float fold = 0.78 + 0.18 * hash1(id);
    float body = smoothstep(0.0, fold, f);                 // crease → edge
    float lift = (1.0 - exp(-r * uFalloff)) * uExposure;  // brighter away from the corner
    lift *= 0.75 + 0.35 * hash1(id + 7.0);
    float x = pow(body, 1.9) * lift;
    if (f > fold) x = mix(x, 0.0, smoothstep(fold, fold + 0.035, f)); // the fold drops to the crease
    col = ramp(mix(uLo, uHi, clamp(x, 0.0, 1.0)));
    // a thin cream catch-light on the fold
    float edge = exp(-pow((f - fold) / 0.008, 2.0)) * lift;
    col += vec3(0.96, 0.92, 0.82) * edge * 0.35 * uHi;
  } else {
    // ---- arcs ---------------------------------------------------------------
    float s = r * uCount - t * 0.08;
    float f = fract(s);
    float lift = exp(-r * uFalloff) * uExposure;          // brighter towards the origin
    lift *= smoothstep(0.1, 0.5, r);                      // dark at the very centre, so a figure there reads
    float sideGlow = smoothstep(0.2, 1.0, abs(p.x) / max(r, 1e-3)); // rings glow at their flanks
    float x = pow(f, 2.6) * (lift + sideGlow * lift * 0.6);
    col = ramp(mix(uLo, uHi, clamp(x, 0.0, 1.0)));
    // white rim with a warm (peach) fringe just outside it
    float rim = exp(-pow((1.0 - f) / 0.018, 2.0));
    float fringe = exp(-pow((1.0 - f - 0.035) / 0.03, 2.0)) * sideGlow;
    col += vec3(0.92, 0.96, 1.0) * rim * lift * 0.55 * uHi;
    col += vec3(0.95, 0.70, 0.55) * fringe * lift * 0.35 * uHi;
  }

  // Keep the light in one pool so the type and panels sit on a dark, quiet field.
  vec2 dp = (vUv - uPool.xy) * vec2(uAspect, 1.0);
  float pool = exp(-dot(dp, dp) / max(uPool.z * uPool.z, 1e-4));
  col = mix(vec3(0.027, 0.016, 0.055), col, mix(uFloor, 1.0, pool));

  float g = (hash2(vUv * 1931.0 + vec2(t * 0.37, t * 0.53)) - 0.5) * uGrain;
  col += vec3(g) + vec3((hash2(vUv.yx * 977.0) - 0.5) / 255.0);
  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
