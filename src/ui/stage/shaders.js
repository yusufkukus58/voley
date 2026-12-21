import * as THREE from 'three';

// Flat parts of the heroes screen. Places and sizes are in page pixels from the top left corner, so a part
// lies exactly where the page has room for it. Colors go out as they are, multiplied by their see-through part.
const PLANE = new THREE.BufferGeometry();
PLANE.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3));
PLANE.setIndex([0, 1, 2, 0, 2, 3]);

export const view = { value: new THREE.Vector2(1, 1) };
export const time = { value: 0 };

// uBox: middle and size. uRot: turned round its own x and y, with depth.
const VERT = `uniform vec2 uView; uniform vec4 uBox; uniform vec2 uRot; varying vec2 vUv;
void main() {
  vUv = position.xy;
  vec2 p = (position.xy - .5) * uBox.zw;
  float z = -p.x * sin(uRot.y) + p.y * sin(uRot.x);
  float w = 1. - z / (uBox.w * 2.4);
  vec2 q = uBox.xy * w + vec2(p.x * cos(uRot.y), p.y * cos(uRot.x));
  gl_Position = vec4(q.x / uView.x * 2. - w, w - q.y / uView.y * 2., 0., w);
}`;
const TOOLS = `varying vec2 vUv; uniform float uTime;
float rnd(float n) { return fract(sin(n * 91.345) * 47453.5453); }
float roundBox(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
vec4 over(vec4 a, vec4 b) { return a + b * (1. - a.a); }
float star(vec2 p, float s) { p /= s; float d = length(p); return max(0., 1. - d) * max(0., 1. - d) + max(0., 1. - abs(p.x * p.y) * 40.) * max(0., 1. - d); }
`;

export function part(fragment, uniforms = {}, order = 0) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uView: view, uTime: time, uBox: { value: new THREE.Vector4() }, uRot: { value: new THREE.Vector2() }, ...uniforms },
    vertexShader: VERT, fragmentShader: TOOLS + fragment,
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.Mesh(PLANE, mat);
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = order;
  mesh.u = mat.uniforms;
  mesh.at = (x, y, w, h) => { mat.uniforms.uBox.value.set(x, y, w, h); return mesh; };
  return mesh;
}

export function textureOf(canvas, mips = false) {
  const t = new THREE.CanvasTexture(canvas);
  t.flipY = false;
  t.premultiplyAlpha = true;
  t.colorSpace = THREE.NoColorSpace;
  t.generateMipmaps = mips;
  t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  return t;
}

export const PICTURE = `uniform sampler2D uMap; uniform float uAlpha;
void main() { gl_FragColor = texture2D(uMap, vUv) * uAlpha; }`;

// A hero card: card, hero and writing lie side by side in one picture (paint.js); the hero moves in front of
// the card, light sweeps over it, legendary ones shimmer like foil.
const CARD_BODY = `void main() {
  vec2 u = vUv;
  vec4 card = PIC(vec2(u.x / 3., u.y));
  vec2 pin = vec2(.5, .6);
  vec2 h = (u - pin - uLean * vec2(.035, .025)) / uPop + pin;
  vec4 hero = PIC(vec2((clamp(h.x, .004, .996) + 1.) / 3., clamp(h.y, 0., 1.)));
  vec4 text = PIC(vec2((u.x + 2.) / 3., u.y));
  vec2 c = u * vec2(124., 152.) - 12.; // hundredths of the card
  float inside = clamp(.5 - roundBox(c - vec2(50., 64.), vec2(46., 60.), 9.), 0., 1.);
  float wave = c.x * .016 + c.y * .011;
  vec3 rainbow = .5 + .5 * cos(6.2832 * (wave + uLean.x * .7 + uLean.y * .4 + uTime * .12 + vec3(0., .33, .67)));
  card.rgb += rainbow * (.1 + card.rgb * .55) * uFoil * inside;
  vec4 col = over(hero, card);
  float d = (c.x + c.y * .32) / 140. - uShine;
  float band = smoothstep(.15, 0., abs(d)) * .5 + smoothstep(.02, 0., abs(d - .2)) * .35;
  col.rgb += (band + FLASH) * inside * vec3(1., .98, .92);
  col.rgb = min(col.rgb, vec3(max(col.a, 0.)));
  col = over(text, col);
  if (uDot > 0.) {
    vec2 q = (c - vec2(97., 35. - uHop * 9.)) / (uDot * (1. + uHop * .16)) + .5;
    if (q.x > 0. && q.y > 0. && q.x < 1. && q.y < 1.) col = over(texture2D(uDotMap, q), col);
  }
  gl_FragColor = col * uAlpha;
}`;

export const CARD_LOOK = `uniform sampler2D uMap, uDotMap; uniform float uAlpha, uShine, uFoil, uPop, uDot, uHop, uFlash; uniform vec2 uLean, uCell, uGrid;
#define PIC(p) texture2D(uMap, (uCell + p) * uGrid)
#define FLASH uFlash
` + CARD_BODY;

// All cards of the strip in one draw: they share one big picture, and each has 16 numbers of its own.
export function cardRow(count, cols, rows) {
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = PLANE.index;
  geo.setAttribute('position', PLANE.getAttribute('position'));
  const data = new THREE.InstancedInterleavedBuffer(new Float32Array(count * 16), 16);
  data.setUsage(THREE.DynamicDrawUsage);
  ['aBox', 'aLook', 'aMove', 'aCell'].forEach((name, i) => geo.setAttribute(name, new THREE.InterleavedBufferAttribute(data, 4, i * 4)));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uView: view, uTime: time, uMap: { value: null }, uDotMap: { value: null }, uGrid: { value: new THREE.Vector2(1 / cols, 1 / rows) } },
    vertexShader: `uniform vec2 uView; attribute vec4 aBox, aLook, aMove, aCell; varying vec2 vUv; varying vec4 vLook, vMove; varying vec2 vCell;
      void main() { vUv = position.xy; vLook = aLook; vMove = aMove; vCell = aCell.xy;
        vec2 q = aBox.xy + (position.xy - .5) * aBox.zw; gl_Position = vec4(q.x / uView.x * 2. - 1., 1. - q.y / uView.y * 2., 0., 1.); }`,
    fragmentShader: TOOLS + `uniform sampler2D uMap, uDotMap; uniform vec2 uGrid; varying vec4 vLook, vMove; varying vec2 vCell;
#define PIC(p) texture2D(uMap, (vCell + p) * uGrid)
#define FLASH 0.
#define uAlpha vLook.x
#define uShine vLook.y
#define uFoil vLook.z
#define uPop vLook.w
#define uDot vMove.x
#define uHop vMove.y
#define uLean vMove.zw
` + CARD_BODY,
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.u = mat.uniforms;
  // rows of 16: box (4), alpha shine foil pop, dot hop lean (2), cell (2)
  mesh.fill = (n) => { geo.instanceCount = n; data.clearUpdateRanges(); data.addUpdateRange(0, n * 16); data.needsUpdate = true; };
  mesh.data = data.array;
  return mesh;
}

// Round the picked card: a breathing golden edge with a light running along it, sparks for the rare ones.
export const RING_LOOK = `uniform vec2 uSize; uniform float uK, uSparks; uniform vec3 uColor;
void main() {
  vec2 p = (vUv - .5) * uSize;
  float s = uSize.x / 160.; // one hundredth of the card
  vec2 half_ = vec2(50., 64.) * s;
  float d = roundBox(p, half_ + 4. * s, 15. * s) / s;
  float pulse = .72 + .28 * sin(uTime * 4.8);
  float line = smoothstep(3.6, 1.6, abs(d));
  float glow = d > 0. ? exp(-d * .17) * pulse * smoothstep(26., 16., d) : exp(d * .5) * .7;
  float run = pow(.5 + .5 * cos(atan(p.y, p.x) - uTime * 2.6), 14.);
  vec3 gold = vec3(1., .8, .18);
  vec3 col = gold * glow * .85 + mix(vec3(1., .93, .62), vec3(1.), run) * line * (.8 + .2 * pulse) + (gold + .3) * run * exp(-abs(d) * .16) * .8;
  float a = max(line * .95, glow * .3);
  for (float i = 0.; i < 7.; i++) {
    if (i >= uSparks) break;
    float t = uTime * (.35 + .2 * rnd(i + 3.)) + rnd(i);
    float n = floor(t); t = fract(t);
    float side = rnd(i * 7. + n) < .5 ? -1. : 1.;
    vec2 at = vec2(side * (52. + 14. * rnd(n + i * 3.)), mix(56., -66., rnd(n * 3. + i)) - t * 16.) * s;
    col += mix(uColor, vec3(1.), .5) * star(p - at, (7. + 6. * rnd(i + n)) * s) * sin(t * 3.1416);
  }
  gl_FragColor = vec4(col, a) * uK;
}`;

// Behind the big card: a soft halo in the color of its rarity and, when a hero steps up, rays and sparks flying out.
export const BURST_LOOK = `uniform vec3 uColor; uniform float uAge, uSoft;
void main() {
  vec2 p = (vUv - .5) * 2.;
  float d = length(p), a = atan(p.y, p.x);
  float t = clamp(uAge / .75, 0., 1.), out_ = 1. - (1. - t) * (1. - t);
  float fade = (1. - t) * (1. - t);
  float rays = pow(.5 + .5 * sin(a * 11. + uTime * 1.4), 3.) * .7 + pow(.5 + .5 * sin(a * 7. - uTime), 6.);
  float edge = smoothstep(1., .55, d);
  vec3 col = uColor * smoothstep(1., .1, d) * uSoft * (.8 + .2 * sin(uTime * 2.));
  col += mix(uColor, vec3(1.), .35) * rays * edge * fade * 1.1;
  col += uColor * smoothstep(.07, 0., abs(d - out_ * .95)) * fade;
  if (t < 1.) for (float i = 0.; i < 12.; i++) {
    float g = i / 12. * 6.2832 + rnd(i) * .7;
    vec2 at = vec2(cos(g), sin(g)) * (.42 + out_ * (.25 + .3 * rnd(i + 9.)));
    col += mix(uColor, vec3(1.), .6) * star(p - at, .05 + .05 * rnd(i + 4.)) * (1. - t);
  }
  gl_FragColor = vec4(col, 0.);
}`;

// Light behind the hero on the stage.
export const GLOW_LOOK = `uniform vec3 uColor;
void main() {
  vec2 p = (vUv - vec2(.5, .56)) / vec2(.5, .46);
  float d = length(p);
  float k = d < .48 ? mix(1., .45, d / .48) : .45 * smoothstep(1., .48, d);
  gl_FragColor = vec4(mix(uColor, vec3(1.), .38 * max(0., 1. - d * 2.)), 1.) * k * .5;
}`;

// The room behind it all, shading included. It covers everything, so nothing below has to be drawn.
export const ROOM_LOOK = `uniform sampler2D uMap; uniform float uCome;
void main() { gl_FragColor = vec4(mix(vec3(.106, .09, .2), texture2D(uMap, (vUv - .5) / (1.1 - .1 * uCome) + .5).rgb, .3 + .7 * uCome), 1.); }`;

// Name, numbers and super power: the old column melts into the new one, the bars are filled here.
export const INFO_LOOK = `uniform sampler2D uMap, uOld; uniform vec2 uSize; uniform float uMelt, uPad, uAlpha, uTop, uBarH, uSharp, uAge; uniform vec2 uBarX; uniform vec3 uBarY, uBase, uUp, uNext;
float fill(vec2 p, float y, float v) { // from the left end of the bar to v of it
  float r = uBarH * .5, w = max(uBarX.y * v, uBarH);
  return clamp(.5 - roundBox(p - vec2(uBarX.x + w * .5, y + r), vec2(w * .5, r), r) * uSharp, 0., 1.);
}
void main() {
  vec2 p = vUv * uSize - uPad;
  float slide = p.y < uTop ? (1. - uMelt) * (1. - uMelt) * 26. : 0.;
  vec4 now = texture2D(uMap, vUv - vec2(slide / uSize.x, 0.)), old = texture2D(uOld, vUv);
  vec4 col = p.y < uTop ? now * uMelt + old * max(0., 1. - uMelt * 2.) : mix(old, now, uMelt);
  for (int i = 0; i < 3; i++) {
    float y = i == 0 ? uBarY.x : i == 1 ? uBarY.y : uBarY.z;
    if (p.y < y - 1. || p.y > y + uBarH + 1.) continue;
    float b = i == 0 ? uBase.x : i == 1 ? uBase.y : uBase.z, u = i == 0 ? uUp.x : i == 1 ? uUp.y : uUp.z, n = i == 0 ? uNext.x : i == 1 ? uNext.y : uNext.z;
    float k = clamp((p.y - y) / uBarH, 0., 1.), x = (p.x - uBarX.x) / uBarX.y;
    col = over(vec4(.42, .86, .29, 1.) * fill(p, y, n) * (.55 + .3 * sin(uTime * 3.1)), col);
    col = over(vec4(mix(vec3(.75, 1., .54), vec3(.31, .75, .18), k), 1.) * fill(p, y, u), col);
    float f = fill(p, y, b);
    vec3 c = mix(vec3(1., .91, .51), vec3(1., .62, .11), k);
    c += .2 * smoothstep(.45, .1, k) * smoothstep(.02, .14, k);                    // gloss
    c += .3 * smoothstep(.06, 0., abs(x - b + .02));                                // hot end
    c += .8 * smoothstep(.12, 0., abs(x - (uAge * 1.9 - float(i) * .16)));          // light running through a new number
    c += .16 * smoothstep(.07, 0., abs(x - (fract(uTime * .16 + float(i) * .06) * 3. - .5)));
    col = over(vec4(min(c, 1.), 1.) * f, col);
  }
  gl_FragColor = col * uAlpha;
}`;
