import * as THREE from 'three';
import { CONFIG } from '../config/config.js';

// Real looking fire, drawn by shaders:
//   - a flame body wrapped around the ball, with noisy tongues blown back by its flight
//     (a slow ball burns upward, like real fire);
//   - soft flame puffs, embers and a little smoke left along the path.
// Both use premultiplied colors: the hot core adds light, the edges cover the background,
// so the fire reads on a bright beach as well as at night.

const R = CONFIG.ball.radius;
const MAX = 260;
const QUAD = 11 * R; // side of the square the flame body is drawn in
const FLAME = 0;
const EMBER = 1;
const SMOKE = 2;

// Balls with a cold look burn in their own color; these burn naturally.
const WARM = new Set([0xffffff, 0xffd54f, 0xff6d00]);

const NOISE = /* glsl */`
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) { return noise(p) * 0.55 + noise(p * 2.1 + 7.3) * 0.3 + noise(p * 4.3 + 1.7) * 0.15; }
  // Heat 0..1 to color: dark red edge, orange, yellow, white-hot core. tint.r < 0 = natural fire.
  vec3 fire(float h, vec3 tint) {
    vec3 a = vec3(0.62, 0.07, 0.02), b = vec3(1.0, 0.36, 0.04), c = vec3(1.0, 0.74, 0.2), d = vec3(1.0, 0.97, 0.8);
    if (tint.r >= 0.0) { a = tint * 0.4; b = tint; c = mix(tint, vec3(1.0), 0.45); d = vec3(1.0); }
    vec3 col = mix(a, b, smoothstep(0.0, 0.34, h));
    col = mix(col, c, smoothstep(0.3, 0.66, h));
    return mix(col, d, smoothstep(0.66, 1.0, h));
  }
`;

const premultiplied = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
};

export class Flame {
  constructor(scene) {
    this.time = 0;
    this.power = 0;                     // 0..1, how strongly the ball burns
    this.dir = new THREE.Vector2(0, 1); // where the flames are blown
    this.tint = new THREE.Vector3(-1, 0, 0);
    this.last = null;                   // ball position of the previous frame
    this.debt = 0;                      // meters flown since the last puff
    this.clock = 0;                     // seconds until the next puff of burning players

    this.body = new THREE.Mesh(
      new THREE.PlaneGeometry(QUAD, QUAD),
      new THREE.ShaderMaterial({
        ...premultiplied,
        uniforms: {
          uTime: { value: 0 }, uPower: { value: 0 }, uLen: { value: 1 }, uR: { value: R }, uTint: { value: this.tint },
        },
        vertexShader: `
          varying vec2 vP;
          void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        // Local space: the flame blows toward +x, the ball sits at the origin.
        fragmentShader: `
          uniform float uTime, uPower, uLen, uR; uniform vec3 uTint; varying vec2 vP;
          ${NOISE}
          void main() {
            vec2 p = vP / uR;
            float t = clamp(p.x / uLen, 0.0, 1.0);
            // The tongues sway more the further they are from the ball.
            float sway = (fbm(vec2(p.x * 0.55 - uTime * 5.0, uTime * 0.7)) - 0.5) * 2.4 * t;
            float y = p.y + sway;
            float width = 1.42 * pow(1.0 - t, 0.62);
            float shape = p.x < 0.0 ? 1.0 - length(p) / 1.42 : 1.0 - abs(y) / max(width, 0.02);
            if (p.x > uLen) shape = -1.0;
            float lick = fbm(vec2(p.x * 0.75 - uTime * 7.5, y * 1.7 + 3.0));
            float fine = fbm(vec2(p.x * 1.6 - uTime * 11.0, y * 3.2 - 5.0));
            float h = shape * 1.15 + (lick - 0.5) * (0.9 + t * 1.5) + (fine - 0.5) * 0.5 - t * 0.42 + 0.1;
            h *= smoothstep(0.0, 0.6, uPower) * 0.6 + uPower * 0.4;
            float a = smoothstep(0.02, 0.24, h) * smoothstep(5.3, 4.6, max(abs(p.x), abs(p.y)));
            // Keep the ball itself visible through the fire.
            a *= mix(0.06, 1.0, smoothstep(0.72, 1.16, length(p)));
            vec2 g = p - vec2(uLen * 0.16, 0.0);
            float glow = exp(-dot(g, g) * 0.22) * 0.34 * uPower * smoothstep(5.0, 3.0, length(p)) * smoothstep(0.5, 1.2, length(p));
            vec3 halo = uTint.r < 0.0 ? vec3(1.0, 0.42, 0.08) : uTint;
            gl_FragColor = vec4(fire(clamp(h, 0.0, 1.0), uTint) * a + halo * glow * (1.0 - a), a * 0.94);
          }`,
      }),
    );
    this.body.renderOrder = 6;
    this.body.userData.glow = true;
    this.body.visible = false;
    scene.add(this.body);

    // Puffs, embers and smoke: one draw call.
    this.parts = Array.from({ length: MAX }, () => ({ life: 0, max: 1 }));
    this.next = 0;
    const g = new THREE.BufferGeometry();
    const attr = (name, n) => {
      const a = new THREE.BufferAttribute(new Float32Array(MAX * n), n);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, a);
      return a;
    };
    this.aPos = attr('position', 3);
    this.aData = attr('aData', 4); // age 0..1 (>= 1 = dead), size, seed, kind
    this.aTint = attr('aTint', 3);
    for (let i = 0; i < MAX; i++) this.aData.setX(i, 1);
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      ...premultiplied,
      uniforms: { uScale: { value: 1 } },
      vertexShader: `
        uniform float uScale; attribute vec4 aData; attribute vec3 aTint;
        varying vec4 vData; varying vec3 vTint;
        void main() {
          vData = aData; vTint = aTint;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = aData.x >= 1.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
          gl_PointSize = aData.y * uScale * projectionMatrix[1][1] / -mv.z;
        }`,
      fragmentShader: `
        varying vec4 vData; varying vec3 vTint;
        ${NOISE}
        void main() {
          vec2 p = (gl_PointCoord - 0.5) * 2.0;
          p.y = -p.y;
          float age = vData.x, d = length(p);
          if (d > 1.0) discard;
          if (vData.w > 1.5) {            // smoke
            float n = fbm(p * 1.6 + vData.z * 20.0 - vec2(0.0, age));
            float a = smoothstep(1.0, 0.2, d + (n - 0.5) * 0.7) * 0.2 * sin(3.14159 * min(1.0, age * 1.1));
            gl_FragColor = vec4(vec3(0.2, 0.17, 0.16) * a, a);
          } else if (vData.w > 0.5) {     // ember
            float a = smoothstep(1.0, 0.0, d) * (1.0 - age);
            gl_FragColor = vec4(fire(0.95 - age * 0.6, vTint) * a, a * 0.5);
          } else {                        // flame puff: burns away from the edges
            float n = fbm(vec2(p.x * 1.5, p.y * 1.1 - age * 2.2) + vData.z * 31.0);
            float h = (1.0 - d) * 1.25 + (n - 0.5) * 1.3 - age * 0.95;
            float a = smoothstep(0.0, 0.3, h) * (1.0 - age * age) * 0.85 * smoothstep(1.0, 0.8, d);
            gl_FragColor = vec4(fire(clamp(h * (1.0 - age * 0.55), 0.0, 1.0), vTint) * a, a * 0.8);
          }
        }`,
    }));
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    this.points.userData.glow = true;
    const size = new THREE.Vector2();
    this.points.onBeforeRender = (renderer) => {
      // Point size in pixels for a puff `size` meters wide.
      this.points.material.uniforms.uScale.value = (renderer.getRenderTarget()?.height ?? renderer.getDrawingBufferSize(size).y) / 2;
    };
    scene.add(this.points);
  }

  spawn(kind, x, y, z, vx, vy, size, life, natural = false) {
    const i = this.next;
    this.next = (i + 1) % MAX;
    Object.assign(this.parts[i], { kind, x, y, z, vx, vy, size, life, max: life, seed: Math.random() });
    this.aTint.setXYZ(i, natural ? -1 : this.tint.x, this.tint.y, this.tint.z);
    this.aTint.needsUpdate = true;
  }

  // Every frame. ball: where it is drawn, its speed and how hot it is; players: who has FIRE.
  update(dt, ball, players) {
    if (dt <= 0) return;
    this.time += dt;
    const pos = ball.mesh.position;
    // A plain smash burns lower than a perfect, fire or electric one.
    const top = !ball.shot || ball.shot.perfect || ball.shot.heavy ? 1 : 0.66;
    const want = ball.hot > 0 && ball.hold <= 0 ? Math.min(top, 0.35 + ball.hot * 1.6) : 0;
    this.power += (want - this.power) * Math.min(1, dt * (want > this.power ? 22 : 9));
    const speed = Math.hypot(ball.vx, ball.vy);

    const c = ball.trailColor;
    if (WARM.has(c)) this.tint.set(-1, 0, 0);
    else this.tint.set((c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255);

    // Blown back by the flight, and always pulled up a little.
    const k = Math.min(1, dt * 16);
    this.dir.x += (-ball.vx - this.dir.x) * k;
    this.dir.y += (-ball.vy + 4.5 - this.dir.y) * k;

    this.body.visible = this.power > 0.03;
    if (this.body.visible) {
      const u = this.body.material.uniforms;
      u.uTime.value = this.time % 200;
      u.uPower.value = this.power;
      u.uLen.value = Math.min(4.4, 1.9 + speed * 0.11) * (0.55 + 0.45 * this.power);
      this.body.position.set(pos.x, pos.y, R * 1.05);
      this.body.rotation.z = Math.atan2(this.dir.y, this.dir.x);
      this.body.scale.setScalar(ball.mesh.scale.x);
      this.leave(pos, ball);
    } else this.last = null;

    // Players with FIRE burn at the hands (time based: same look at 60 and 165 fps).
    this.clock -= dt;
    if (this.clock <= 0) {
      this.clock = 0.028;
      for (const p of players) {
        if (!p.effects.fire) continue;
        const x = p.x + (Math.random() - 0.5) * p.radius * 1.5;
        this.spawn(FLAME, x, p.y + p.height * (0.75 + Math.random() * 0.25), 0.5,
          p.vx * 0.25, 1.8 + Math.random(), 0.62, 0.42, true);
        if (Math.random() < 0.2) this.ember(x, p.y + p.height, 0, 2);
      }
    }
    this.step(dt);
  }

  // Puffs spaced evenly along the path, however far the ball flew this frame.
  leave(pos, ball) {
    const from = this.last ?? { x: pos.x, y: pos.y };
    const dx = pos.x - from.x;
    const dy = pos.y - from.y;
    const dist = Math.hypot(dx, dy);
    this.last = { x: pos.x, y: pos.y };
    if (dist > 4) return; // the ball was teleported
    this.debt += dist;
    const gap = 0.2;
    const n = Math.floor(this.debt / gap);
    this.debt -= n * gap;
    const j = () => (Math.random() - 0.5) * R * 0.9;
    for (let i = 0; i < n; i++) {
      const t = (i + Math.random()) / n;
      const x = from.x + dx * t;
      const y = from.y + dy * t;
      const s = (0.75 + Math.random() * 0.5) * (0.5 + 0.5 * this.power);
      this.spawn(FLAME, x + j(), y + j(), -0.1, ball.vx * 0.14, ball.vy * 0.14 + 1.1, s, 0.24 + Math.random() * 0.2);
      if (Math.random() < 0.34) this.ember(x + j(), y + j(), ball.vx * 0.25, ball.vy * 0.25 + 1);
      if (Math.random() < 0.1) this.spawn(SMOKE, x, y + 0.1, -0.2, ball.vx * 0.05, 1.3, 1.1, 0.75);
    }
  }

  ember(x, y, vx, vy) {
    this.spawn(EMBER, x, y, 0.3, vx + (Math.random() - 0.5) * 4, vy + (Math.random() - 0.3) * 3.5,
      0.09 + Math.random() * 0.08, 0.35 + Math.random() * 0.45);
  }

  // Burst of fire where a burning ball comes down.
  blast(x, y, amount = 1) {
    for (let i = 0; i < 12 * amount; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 1.5 + Math.random() * 3.5;
      this.spawn(FLAME, x, y, 0.2, Math.cos(a) * v, Math.abs(Math.sin(a)) * v + 1,
        0.7 + Math.random() * 0.7, 0.25 + Math.random() * 0.25);
    }
    for (let i = 0; i < 14 * amount; i++) this.ember(x, y, (Math.random() - 0.5) * 9, Math.random() * 6);
  }

  step(dt) {
    const drag = Math.exp(-2.4 * dt);
    this.parts.forEach((p, i) => {
      if (p.life <= 0) return;
      p.life -= dt;
      p.vx *= drag;
      p.vy = p.vy * drag + (p.kind === EMBER ? -2.5 : 2.6) * dt; // hot air rises, embers fall
      p.x += p.vx * dt;
      p.y = Math.max(0.05, p.y + p.vy * dt);
      const age = p.life > 0 ? 1 - p.life / p.max : 1;
      const grow = p.kind === SMOKE ? 0.6 + age : p.kind === EMBER ? 1 : 0.85 + 0.35 * age;
      this.aPos.setXYZ(i, p.x, p.y, p.z);
      this.aData.setXYZW(i, age, p.size * grow, p.seed, p.kind);
    });
    this.aPos.needsUpdate = true;
    this.aData.needsUpdate = true;
  }
}
