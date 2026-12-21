import * as THREE from 'three';
import { mergeSame } from '../core/merge.js';
import { candyDecor } from './candyWorld.js';

// Living 3D decorations per arena, all built from simple shapes (no model files):
//   beach   sailboat, jumping dolphins, a kite by day, fireflies at night
//   ice     waddling penguins (one sometimes belly-slides behind the court)
//   volcano two lava vents that spit glowing rocks and smoke
//   neon    sweeping searchlights, spinning rings, a beat-bouncing equalizer
//   space   ringed planet with a moon, drifting asteroids, shooting stars
//   dojo    a string of swinging paper lanterns, two waving banners
//   candy   lollipop trees, hopping gummy bears, cotton candy clouds (candyWorld.js)
// celebrate(team) plays the arena's own party when a point is scored (fireworks + a theme extra).
// Everything stays behind the court or at its far sides, away from the play.

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });
const basic = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra });
const glow = (color, opacity) => new THREE.MeshBasicMaterial({
  color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
});

export function createDecor(scene, groups) {
  const sparks = makeSparks(scene);
  const smoke = makeSmoke(scene);
  const parts = {
    beach: beachDecor(groups.beach, sparks),
    ice: iceDecor(groups.ice, sparks),
    volcano: volcanoDecor(groups.volcano, sparks, smoke),
    neon: neonDecor(groups.neon),
    space: spaceDecor(groups.space, sparks),
    dojo: dojoDecor(groups.dojo, sparks),
    candy: candyDecor(groups.candy, sparks),
  };
  const FIREWORKS = {
    beach: [0xff4d6d, 0xffd23f, 0x3ec1ff, 0xffffff],
    ice: [0xffffff, 0x7dd3fc, 0xa5f3fc, 0xc4b5fd],
    volcano: [0xff5a1f, 0xffb020, 0xffe066],
    neon: [0x00f0ff, 0xff2a85, 0xb26bff, 0x7cff6b],
    space: [0xa78bfa, 0x60a5fa, 0xf0abfc, 0xffffff],
    dojo: [0xff6b9a, 0xffd166, 0xffffff],
    candy: [0xff5f97, 0xffc02e, 0x59c9f5, 0xb883ff, 0xffffff],
    cove: [0xffbb40, 0xda1836, 0x22e1db, 0xffffff],
  };
  let theme = 'beach';
  let low = false;

  return {
    setArena(a) {
      theme = a.theme ?? 'beach';
      parts[theme]?.setArena?.(a);
      sparks.clear();
      smoke.clear();
    },
    // quality: 0 best .. 3 lowest (core/quality.js); from 2 on the extras calm down.
    update(dt, t, quality = 0) {
      low = quality >= 2;
      parts[theme]?.update(dt, t, low);
      sparks.update(dt);
      smoke.update(dt);
    },
    // A point for team 0 (left) or 1 (right).
    celebrate(team) {
      const side = team === 0 ? -1 : 1;
      const colors = FIREWORKS[theme] ?? FIREWORKS.beach;
      const n = low ? 26 : 48;
      sparks.burst({ x: side * rnd(4, 6.5), y: rnd(6.6, 7.6), z: rnd(-11, -9), n, speed: 4.6, colors, grav: 2.2, life: 1.4, size: 1.8 });
      if (!low) sparks.burst({ x: side * rnd(1.5, 3.5), y: rnd(7.8, 8.6), z: -14, n: 30, speed: 3.6, colors, grav: 2, life: 1.3, size: 1.5, delay: 0.3 });
      parts[theme]?.celebrate?.(side, low);
    },
  };
}

// ---------- Shared particles ----------

// Small glowing balls with velocity and gravity: fireworks, lava rocks, splashes, petals.
function makeSparks(scene, max = 260) {
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.09, 0), basic(0xffffff), max);
  mesh.frustumCulled = false;
  const m = new THREE.Matrix4();
  const c = new THREE.Color();
  const list = [];
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < max; i++) { mesh.setMatrixAt(i, zero); mesh.setColorAt(i, c.set(0xffffff)); }
  scene.add(mesh);
  let next = 0;
  return {
    // Explode n particles from a point. up: extra upward push, spread: 0 = all directions.
    burst({ x, y, z, n = 30, speed = 3, colors = [0xffffff], grav = 3, life = 1.2, size = 1, up = 0, cone = 0, delay = 0 }) {
      for (let k = 0; k < n; k++) {
        const i = next;
        next = (next + 1) % max;
        // Random direction; with cone > 0, mostly upward like a fountain.
        let dx = rnd(-1, 1); let dy = rnd(-1, 1); let dz = rnd(-1, 1);
        if (cone) { dx *= cone; dz *= cone; dy = rnd(0.7, 1); }
        const len = Math.hypot(dx, dy, dz) || 1;
        const s = speed * rnd(0.6, 1);
        list[i] = {
          x, y, z, vx: (dx / len) * s, vy: (dy / len) * s + up, vz: (dz / len) * s * 0.6,
          grav, life: life * rnd(0.75, 1.1), age: -delay, size: size * rnd(0.7, 1.3),
        };
        mesh.setColorAt(i, c.set(pick(colors)));
      }
      mesh.instanceColor.needsUpdate = true;
    },
    update(dt) {
      let any = false;
      for (let i = 0; i < max; i++) {
        const p = list[i];
        if (!p) continue;
        any = true;
        p.age += dt;
        if (p.age < 0) { mesh.setMatrixAt(i, zero); continue; }
        if (p.age > p.life) { list[i] = null; mesh.setMatrixAt(i, zero); continue; }
        p.vy -= p.grav * dt;
        p.vx *= 1 - 0.6 * dt; p.vz *= 1 - 0.6 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        const s = p.size * (1 - (p.age / p.life) ** 2);
        m.makeScale(s, s, s).setPosition(p.x, p.y, p.z);
        mesh.setMatrixAt(i, m);
      }
      if (any) mesh.instanceMatrix.needsUpdate = true;
    },
    clear() {
      list.length = 0;
      for (let i = 0; i < max; i++) mesh.setMatrixAt(i, zero);
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// Soft grey puffs that rise, grow and fade (one shared fade: they are small and quick).
function makeSmoke(scene, max = 40) {
  const mesh = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.5, 1),
    new THREE.MeshStandardMaterial({ color: 0x4b4545, roughness: 1, transparent: true, opacity: 0.55, depthWrite: false }),
    max,
  );
  mesh.frustumCulled = false;
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < max; i++) mesh.setMatrixAt(i, zero);
  scene.add(mesh);
  const m = new THREE.Matrix4();
  const list = [];
  let next = 0;
  return {
    puff(x, y, z, n = 3) {
      for (let k = 0; k < n; k++) {
        list[next] = { x: x + rnd(-0.4, 0.4), y, z: z + rnd(-0.4, 0.4), vy: rnd(0.9, 1.6), vx: rnd(-0.3, 0.3), age: 0, life: rnd(1.8, 2.6) };
        next = (next + 1) % max;
      }
    },
    update(dt) {
      let any = false;
      for (let i = 0; i < max; i++) {
        const p = list[i];
        if (!p) continue;
        any = true;
        p.age += dt;
        if (p.age > p.life) { list[i] = null; mesh.setMatrixAt(i, zero); continue; }
        p.y += p.vy * dt; p.x += p.vx * dt;
        const k = p.age / p.life;
        const s = (0.5 + k * 1.8) * (k > 0.75 ? (1 - k) / 0.25 : 1);
        m.makeScale(s, s, s).setPosition(p.x, p.y, p.z);
        mesh.setMatrixAt(i, m);
      }
      if (any) mesh.instanceMatrix.needsUpdate = true;
    },
    clear() {
      list.length = 0;
      for (let i = 0; i < max; i++) mesh.setMatrixAt(i, zero);
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---------- BEACH ----------
function beachDecor(parent, sparks) {
  // Sailboat drifting along the horizon.
  const boat = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.45, 0.9), std(0xffffff));
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.12, 0.92), std(0xe63946));
  stripe.position.y = 0.05;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.2, 6), std(0x8b5a2b));
  mast.position.set(0.1, 1.8, 0);
  const sailShape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0, 2.8), new THREE.Vector2(1.7, 0)]);
  const sail = new THREE.Mesh(new THREE.ShapeGeometry(sailShape), std(0xfff7e6, { side: THREE.DoubleSide }));
  sail.position.set(0.15, 0.4, 0);
  const jib = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0, 2.2), new THREE.Vector2(-1.1, 0)])),
    std(0xff8fa3, { side: THREE.DoubleSide }));
  jib.position.set(0.05, 0.4, 0.02);
  boat.add(hull, stripe, mast, sail, jib);
  boat.position.set(rnd(-14, 6), 0.15, -27.5);
  boat.scale.setScalar(0.85);
  parent.add(boat);

  // Dolphin: arcs out of the sea now and then (and on every point).
  const dolphin = new THREE.Group();
  const dMat = std(0x5b8db8, { roughness: 0.35 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), dMat);
  body.scale.set(2.1, 0.68, 0.68);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), std(0xdbeafe, { roughness: 0.4 }));
  belly.scale.set(1.7, 0.5, 0.55);
  belly.position.set(0.1, -0.12, 0);
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 4), dMat);
  fin.position.set(-0.1, 0.42, 0);
  fin.rotation.z = 0.5;
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.45, 4), dMat);
  tail.position.set(-1.15, 0, 0);
  tail.rotation.z = Math.PI / 2;
  tail.scale.set(1, 1, 0.3);
  const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.4, 8), dMat);
  snout.position.set(1.15, -0.05, 0);
  snout.rotation.z = -Math.PI / 2;
  dolphin.add(body, belly, fin, tail, snout);
  dolphin.visible = false;
  parent.add(dolphin);
  let jump = null;
  let nextJump = 4;
  const startJump = (dir = pick([-1, 1]), x0 = rnd(-12, 12)) => {
    jump = { p: 0, dir, x0, z: rnd(-27, -24), len: rnd(5, 7), h: rnd(2.2, 3.2) };
    dolphin.visible = true;
    dolphin.scale.set(dir, 1, 1);
    sparks.burst({ x: x0, y: 0.2, z: jump.z, n: 14, speed: 2.2, colors: [0xffffff, 0xbfe9ff], grav: 6, life: 0.8, size: 0.9, up: 2, cone: 0.6 });
  };

  // Kite by day, fireflies at night.
  const kite = new THREE.Group();
  const kc = [0xff4d6d, 0xffd23f, 0x3ec1ff, 0x7cdb5a];
  [[0, 1, 1, 0], [1, 0, 0, -1], [0, -1, -1, 0], [-1, 0, 0, 1]].forEach(([ax, ay, bx, by], i) => {
    const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(ax * 0.7, ay, 0), new THREE.Vector3(bx * 0.7, by, 0)]);
    g.computeVertexNormals();
    kite.add(new THREE.Mesh(g, basic(kc[i], { side: THREE.DoubleSide })));
  });
  const bows = Array.from({ length: 5 }, (_, i) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.02), basic(kc[i % 4]));
    parent.add(b);
    return b;
  });
  const stringGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const string = new THREE.Line(stringGeo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 }));
  parent.add(kite, string);
  const anchor = new THREE.Vector3(-13.5, 0, -12);

  const fireflies = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 8, 6), basic(0xeaff8a), 36);
  fireflies.frustumCulled = false;
  const flies = Array.from({ length: 36 }, () => ({ x: pick([-1, 1]) * rnd(3, 14), y: rnd(0.6, 4.5), z: rnd(-13, -6), p: rnd(0, 6.28), s: rnd(0.6, 1.2) }));
  parent.add(fireflies);
  const m = new THREE.Matrix4();

  let night = false;
  return {
    setArena(a) {
      night = a.id === 'night';
      kite.visible = string.visible = !night;
      bows.forEach((b) => { b.visible = !night; });
      fireflies.visible = night;
    },
    update(dt, t) {
      boat.position.x += dt * 0.45;
      if (boat.position.x > 26) boat.position.x = -26;
      boat.position.y = 0.15 + Math.sin(t * 1.3) * 0.08;
      boat.rotation.z = Math.sin(t * 1.1) * 0.05;
      boat.rotation.x = Math.sin(t * 0.9) * 0.04;

      nextJump -= dt;
      if (!jump && nextJump <= 0) { startJump(); nextJump = rnd(6, 11); }
      if (jump) {
        jump.p += dt / 1.5;
        const p = Math.min(1, jump.p);
        const x = jump.x0 + jump.dir * jump.len * p;
        const y = -0.6 + Math.sin(p * Math.PI) * jump.h;
        const slope = Math.cos(p * Math.PI) * Math.PI * jump.h / jump.len;
        dolphin.position.set(x, y, jump.z);
        dolphin.rotation.z = Math.atan(slope) * jump.dir;
        if (jump.p >= 1) {
          sparks.burst({ x, y: 0.2, z: jump.z, n: 16, speed: 2.4, colors: [0xffffff, 0xbfe9ff], grav: 6, life: 0.8, size: 0.9, up: 2, cone: 0.6 });
          jump = null;
          dolphin.visible = false;
        }
      }

      if (!night) {
        kite.position.set(-10 + Math.sin(t * 0.5) * 1.2, 9.2 + Math.sin(t * 0.9) * 0.6, -16);
        kite.rotation.z = Math.sin(t * 1.3) * 0.25;
        kite.rotation.y = Math.sin(t * 0.7) * 0.3;
        const pos = stringGeo.attributes.position;
        pos.setXYZ(0, anchor.x, anchor.y, anchor.z);
        pos.setXYZ(1, kite.position.x, kite.position.y - 1, kite.position.z);
        pos.needsUpdate = true;
        bows.forEach((b, i) => {
          b.position.set(kite.position.x + Math.sin(t * 3 - i * 0.7) * 0.25 * (i + 1) * 0.5,
            kite.position.y - 1.25 - i * 0.42, kite.position.z);
          b.rotation.z = Math.sin(t * 4 - i) * 0.6;
        });
      } else {
        flies.forEach((f, i) => {
          f.x += Math.sin(t * 0.7 + f.p) * dt * 0.5;
          f.y += Math.cos(t * 0.9 + f.p) * dt * 0.3;
          const s = f.s * (0.3 + 0.7 * Math.max(0, Math.sin(t * 2.2 + f.p * 3)));
          m.makeScale(s, s, s).setPosition(f.x, f.y, f.z);
          fireflies.setMatrixAt(i, m);
        });
        fireflies.instanceMatrix.needsUpdate = true;
      }
    },
    celebrate(side) {
      if (!jump) startJump(-side, side * rnd(6, 10));
    },
  };
}

// ---------- ICE ----------
// The penguin's coat, painted around its egg shaped body: u 0.5 is the front, v 0 the feet.
function penguinSkin() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d');
  const oval = (x, y, rx, ry, color) => { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
  g.fillStyle = '#26334a';
  g.fillRect(0, 0, 512, 256);
  oval(256, 196, 86, 74, '#f6fafd');                                  // belly
  for (const s of [-1, 1]) oval(256 + s * 27, 84, 36, 34, '#f6fafd'); // face
  oval(256, 104, 46, 24, '#f6fafd');
  for (const s of [-1, 1]) {
    oval(256 + s * 46, 106, 11, 7, '#ffb3bd');
    oval(256 + s * 28, 84, 11, 13, '#141a26');
    oval(256 + s * 28 - 4, 79, 4, 4.6, '#ffffff');
    oval(256 + s * 28 + 4, 90, 2, 2.3, '#ffffff');
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Chubby, about 1 high, feet at y 0, looking at +z.
function makePenguins(scarves) {
  const pts = Array.from({ length: 23 }, (_, i) => {
    const a = (i / 22) * Math.PI;
    return new THREE.Vector2(Math.sin(a) * (0.4 - 0.055 * (1 - Math.cos(a)) * 0.9), 0.5 - Math.cos(a) * 0.46);
  });
  const body = new THREE.LatheGeometry(pts, 28).rotateY(Math.PI);
  const coat = std(0xffffff, { map: penguinSkin(), roughness: 0.4 });
  const dark = std(0x26334a, { roughness: 0.4 });
  const orange = std(0xff9d1e, { roughness: 0.45 });
  const beak = new THREE.ConeGeometry(0.06, 0.15, 10).rotateX(Math.PI / 2).scale(1.25, 0.8, 1).translate(0, 0.64, 0.4);
  const scarf = new THREE.TorusGeometry(0.335, 0.055, 8, 24).rotateX(Math.PI / 2).translate(0, 0.52, 0);
  const tail = new THREE.SphereGeometry(0.06, 10, 8).scale(1.1, 2.1, 0.6).translate(0.13, 0.41, 0.36);
  const wing = new THREE.SphereGeometry(0.15, 12, 8).scale(0.34, 1.15, 0.75).translate(0, -0.13, 0);
  const foot = new THREE.SphereGeometry(0.1, 12, 8).scale(1, 0.42, 1.4);
  return scarves.map((color) => {
    const g = new THREE.Group();
    const add = (geo, mat, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      g.add(m);
      return m;
    };
    const wool = std(color, { roughness: 0.85 });
    add(body, coat);
    add(beak, orange);
    add(scarf, wool);
    add(tail, wool);
    for (const s of [-1, 1]) add(foot, orange, s * 0.16, 0.04, 0.12);
    const flippers = [-1, 1].map((s) => add(wing, dark, s * 0.36, 0.5, 0));
    return { g, flippers };
  });
}

function iceDecor(parent, sparks) {
  const SIZE = 1.45;
  const SLIDE_Z = -8.6;
  const homes = [[-3.3, -7.4, 0.25], [-1.7, -7.9, -0.1], [1.9, -7.6, -0.2]];
  const pens = makePenguins([0xff5566, 0x2f9bff, 0xffc12e]).map((p, i) => {
    const [x, z, yaw] = homes[i];
    p.g.position.set(x, 0, z);
    p.g.rotation.order = 'YXZ'; // turn first, then tip forward onto the belly
    p.g.scale.setScalar(SIZE);
    p.g.rotation.y = yaw;
    parent.add(p.g);
    return { ...p, x, z, yaw, phase: i * 1.7, hop: 0 };
  });
  let slide = null;
  let nextSlide = 7;
  const GO = 2.2;   // s on the belly
  const BACK = 4.4; // s walking home
  const SPEED = 3;

  return {
    update(dt, t) {
      pens.forEach((p, i) => {
        if (slide?.i === i) return;
        p.hop = Math.max(0, p.hop - dt);
        const waddle = Math.sin(t * 5 + p.phase);
        p.g.rotation.set(0, p.yaw + Math.sin(t * 0.6 + p.phase) * 0.3, waddle * 0.07);
        p.g.position.set(p.x, p.hop > 0 ? Math.sin(Math.min(1, p.hop / 0.5) * Math.PI) * 0.6 : Math.abs(waddle) * 0.03, p.z);
        const flap = p.hop > 0 ? 1.1 + Math.sin(t * 30) * 0.4 : 0.3 + Math.abs(waddle) * 0.12;
        p.flippers[0].rotation.z = -flap;
        p.flippers[1].rotation.z = flap;
      });

      // Now and then a penguin belly-slides along the back of the court and walks home.
      nextSlide -= dt;
      if (!slide && nextSlide <= 0) {
        const i = Math.floor(Math.random() * pens.length);
        slide = { i, dir: i === 2 ? 1 : -1, k: 0 };
        nextSlide = rnd(12, 18);
      }
      if (slide) {
        const p = pens[slide.i];
        slide.k += dt;
        const go = slide.k < GO;
        const far = SPEED * GO;
        const back = Math.min(1, (slide.k - GO) / BACK);
        const way = go ? slide.k * SPEED * (1 - 0.25 * (slide.k / GO)) : far * 0.75 * (1 - back);
        // It leaves its place and comes back to it softly, no jumps.
        const off = THREE.MathUtils.smoothstep(way, 0, 1.5);
        const tip = go ? THREE.MathUtils.smoothstep(slide.k, 0, 0.35) : 1 - THREE.MathUtils.smoothstep(slide.k - GO, 0, 0.4);
        const step = Math.sin(t * 10);
        p.g.position.set(p.x + slide.dir * way, tip * 0.36 * SIZE + (1 - tip) * Math.abs(step) * 0.04, THREE.MathUtils.lerp(p.z, SLIDE_Z, off));
        const turn = (go ? 1 : -1) * slide.dir * (Math.PI / 2);
        p.g.rotation.set(tip * (Math.PI / 2 - 0.1), go ? turn : turn * Math.min(1, (1 - back) * 12), (1 - tip) * step * 0.12);
        p.flippers[0].rotation.z = -0.3 - tip * 0.7;
        p.flippers[1].rotation.z = 0.3 + tip * 0.7;
        if (go && Math.random() < dt * 12) sparks.burst({ x: p.g.position.x - slide.dir * 0.3, y: 0.15, z: SLIDE_Z, n: 2, speed: 1.2, colors: [0xffffff, 0xe0f2fe], grav: 4, life: 0.6, size: 0.7, up: 1 });
        if (back >= 1) slide = null;
      }
    },
    celebrate(side) {
      pens.forEach((p, i) => { p.hop = 0.5 + i * 0.08; });
      if (side) sparks.burst({ x: side * 8, y: 0.3, z: -8, n: 20, speed: 3, colors: [0xffffff, 0x7dd3fc], grav: 5, life: 0.9, size: 0.8, up: 3, cone: 0.7 });
    },
  };
}

// ---------- VOLCANO ----------
function volcanoDecor(parent, sparks, smoke) {
  const rock = std(0x3b2a26, { roughness: 0.95, flatShading: true });
  const vents = [[-9.4, -6.4, 0.8], [9.6, -6.6, 0.85]].map(([x, z, s]) => {
    const g = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.6, 1.6, 9, 1, true), rock);
    cone.position.y = 0.8;
    const lava = new THREE.Mesh(new THREE.CircleGeometry(0.56, 12), basic(0xff7a1a));
    lava.rotation.x = -Math.PI / 2;
    lava.position.y = 1.5;
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 8), glow(0xff5a1f, 0.25));
    halo.position.y = 1.7;
    g.add(cone, lava, halo);
    g.position.set(x, 0, z);
    g.scale.setScalar(s);
    parent.add(g);
    return { x, z, top: 1.6 * s, lava, halo, next: rnd(1, 4) };
  });
  const lavaCols = [0xff3d00, 0xff7a1a, 0xffb020, 0xffe066];
  const erupt = (v, big, low) => {
    sparks.burst({ x: v.x, y: v.top, z: v.z, n: big ? (low ? 30 : 60) : (low ? 8 : 16), speed: big ? 7.5 : 5, colors: lavaCols,
      grav: 7, life: big ? 1.9 : 1.4, size: big ? 1.6 : 1.2, up: big ? 3 : 2, cone: 0.35 });
    smoke.puff(v.x, v.top + 0.4, v.z, big ? 6 : 2);
    v.flash = 1;
  };

  // Hot rocks drifting in the far back, like the heat is lifting them.
  const hot = std(0x3b2a26, { roughness: 0.9, flatShading: true, emissive: 0xff4d00, emissiveIntensity: 0.35 });
  const floatRocks = Array.from({ length: 6 }, (_, i) => {
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(rnd(0.3, 0.55), 0), hot);
    r.position.set(pick([-1, 1]) * rnd(7, 14), rnd(5, 9), rnd(-22, -16));
    parent.add(r);
    return { r, phase: i * 1.3, y: r.position.y };
  });

  return {
    update(dt, t, low) {
      vents.forEach((v) => {
        v.next -= dt;
        if (v.next <= 0) { erupt(v, false, low); v.next = rnd(2.5, 5); }
        v.flash = Math.max(0, (v.flash ?? 0) - dt * 2);
        const pulse = 0.5 + 0.5 * Math.sin(t * 4 + v.x);
        v.halo.material.opacity = 0.18 + pulse * 0.12 + v.flash * 0.4;
        v.halo.scale.setScalar(1 + pulse * 0.15 + v.flash * 0.6);
      });
      floatRocks.forEach((f) => {
        f.r.position.y = f.y + Math.sin(t * 0.6 + f.phase) * 0.6;
        f.r.rotation.x += dt * 0.3;
        f.r.rotation.y += dt * 0.2;
      });
    },
    celebrate(side, low) {
      vents.forEach((v) => { if (Math.sign(v.x) === side || !low) erupt(v, true, low); });
    },
  };
}

// ---------- NEON ----------
function neonDecor(parent) {
  // Searchlights from the back, sweeping the sky.
  const beamGeo = new THREE.ConeGeometry(1.4, 16, 20, 1, true);
  beamGeo.rotateX(Math.PI);
  beamGeo.translate(0, 8, 0);
  const beams = [[-13, -12, 0x00f0ff, 0], [-6, -17, 0xb26bff, 1.4], [6, -17, 0xff2a85, 2.8], [13, -12, 0x7cff6b, 4.2]].map(([x, z, col, ph]) => {
    const b = new THREE.Mesh(beamGeo, glow(col, 0.1));
    b.position.set(x, 0, z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.5, 12), std(0x1e1b3a, { metalness: 0.6, roughness: 0.3 }));
    base.position.set(x, 0.25, z);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.4, 14), basic(col));
    lens.rotation.x = -Math.PI / 2;
    lens.position.set(x, 0.51, z);
    parent.add(b, base, lens);
    return { b, ph, x };
  });

  // Spinning neon rings floating over the stands.
  const rings = [[-9, 7.2, -14, 0x00f0ff], [0, 9.6, -19, 0xff2a85], [9, 7.2, -14, 0xb26bff]].map(([x, y, z, col], i) => {
    const r = new THREE.Group();
    const a = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.07, 8, 40), basic(col));
    const b = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.05, 8, 32), basic(0xffffff));
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), basic(col));
    r.add(a, b, core);
    r.position.set(x, y, z);
    parent.add(r);
    return { r, a, b, core, i, y };
  });

  // Equalizer bars along the back: they bounce to a beat, and jump on a point.
  const N = 22;
  const barGeo = new THREE.BoxGeometry(0.42, 1, 0.3);
  barGeo.translate(0, 0.5, 0);
  const bars = new THREE.InstancedMesh(barGeo, basic(0xffffff), N);
  const c = new THREE.Color();
  for (let i = 0; i < N; i++) bars.setColorAt(i, c.setHSL(0.5 + (i / N) * 0.45, 1, 0.55));
  parent.add(bars);
  const m = new THREE.Matrix4();
  let hype = 0;

  return {
    update(dt, t) {
      hype = Math.max(0, hype - dt * 0.7);
      beams.forEach(({ b, ph, x }) => {
        b.rotation.z = Math.sin(t * 0.55 + ph) * 0.45 - Math.sign(x) * 0.12;
        b.rotation.x = -0.25 + Math.cos(t * 0.4 + ph) * 0.15;
        b.material.opacity = 0.08 + 0.04 * Math.sin(t * 2 + ph) + hype * 0.12;
      });
      rings.forEach((g) => {
        g.r.rotation.y = t * (0.8 + g.i * 0.2);
        g.a.rotation.x = t * 0.6;
        g.b.rotation.y = -t * 1.4;
        g.core.rotation.y = t * 2;
        g.r.position.y = g.y + Math.sin(t * 1.2 + g.i) * 0.3;
        g.r.scale.setScalar(1 + hype * 0.35);
      });
      const beat = Math.max(0, Math.sin(t * Math.PI * 2 * 1.05)) ** 3;
      for (let i = 0; i < N; i++) {
        const x = -11 + (i / (N - 1)) * 22;
        const h = 0.3 + (0.5 + 0.5 * Math.sin(t * 5 + i * 0.9)) * (0.5 + beat * 0.9) * (1 + hype * 2.2) * (Math.abs(x) > 4 ? 1 : 0.35);
        m.makeScale(1, h, 1).setPosition(x, 0.95, 13.2 - Math.sqrt(23.75 ** 2 - x * x)); // on top of the ad boards
        bars.setMatrixAt(i, m);
      }
      bars.instanceMatrix.needsUpdate = true;
    },
    celebrate() { hype = 1.6; },
  };
}

// ---------- SPACE ----------
function stripesTexture(colors, w = 256, h = 128) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  const band = h / colors.length;
  colors.forEach((col, i) => {
    g.fillStyle = col;
    g.fillRect(0, i * band, w, band + 1);
  });
  // Soft swirls so the bands are not perfectly flat.
  for (let i = 0; i < 40; i++) {
    g.fillStyle = `rgba(255,255,255,${rnd(0.03, 0.09)})`;
    g.beginPath();
    g.ellipse(rnd(0, w), rnd(0, h), rnd(10, 40), rnd(2, 6), 0, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function spaceDecor(parent, sparks) {
  const planet = new THREE.Group();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(3.2, 32, 20),
    new THREE.MeshStandardMaterial({ map: stripesTexture(['#f0abfc', '#c084fc', '#a78bfa', '#f9a8d4', '#c084fc', '#818cf8', '#e879f9']), roughness: 0.8 }));
  const ring = new THREE.Mesh(new THREE.RingGeometry(4.2, 6.4, 64), glow(0xfde68a, 0.45));
  ring.rotation.x = Math.PI / 2 - 0.35;
  planet.add(ball, ring);
  planet.position.set(-17, 12.5, -34);
  planet.rotation.z = 0.3;
  parent.add(planet);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(0.7, 16, 12), std(0xe2e8f0, { roughness: 0.9 }));
  parent.add(moon);

  const rockMat = std(0x8b7d75, { roughness: 0.95, flatShading: true });
  const rocks = Array.from({ length: 9 }, (_, i) => {
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(rnd(0.25, 0.7), 0), rockMat);
    const o = { r, x: rnd(-15, 15), y: rnd(5, 11), z: rnd(-24, -14), vx: rnd(-0.4, 0.4) || 0.2, ph: i, spin: rnd(0.2, 0.8) };
    r.position.set(o.x, o.y, o.z);
    parent.add(r);
    return o;
  });

  // Shooting stars: a bright head with a fading tail.
  const starGeo = new THREE.CylinderGeometry(0.06, 0.005, 3.2, 6, 1, true);
  starGeo.rotateZ(Math.PI / 2);
  starGeo.translate(1.6, 0, 0);
  const stars = Array.from({ length: 6 }, () => {
    const s = new THREE.Mesh(starGeo, glow(0xffffff, 0.9));
    s.visible = false;
    parent.add(s);
    return { s, life: 0 };
  });
  let nextStar = 1;
  const shoot = () => {
    const st = stars.find((x) => x.life <= 0);
    if (!st) return;
    st.life = 1;
    st.x = rnd(-14, 10); st.y = rnd(10, 13.5); st.z = rnd(-28, -20);
    st.vx = rnd(9, 13); st.vy = -rnd(3, 5);
    st.s.visible = true;
    st.s.rotation.z = Math.atan2(st.vy, st.vx) + Math.PI;
  };

  return {
    update(dt, t, low) {
      planet.rotation.y += dt * 0.08;
      ball.rotation.y += dt * 0.15;
      moon.position.set(planet.position.x + Math.cos(t * 0.35) * 6.8, planet.position.y + Math.sin(t * 0.35) * 2.2, planet.position.z + Math.sin(t * 0.35) * 3);
      rocks.forEach((o) => {
        o.x += o.vx * dt;
        if (o.x > 17) o.x = -17;
        if (o.x < -17) o.x = 17;
        o.r.position.set(o.x, o.y + Math.sin(t * 0.5 + o.ph) * 0.4, o.z);
        o.r.rotation.x += dt * o.spin;
        o.r.rotation.y += dt * o.spin * 0.7;
      });
      nextStar -= dt;
      if (nextStar <= 0) { shoot(); nextStar = rnd(low ? 3 : 1.5, low ? 6 : 3.5); }
      stars.forEach((st) => {
        if (st.life <= 0) return;
        st.life -= dt * 1.1;
        st.x += st.vx * dt; st.y += st.vy * dt;
        st.s.position.set(st.x, st.y, st.z);
        st.s.material.opacity = Math.max(0, st.life) * 0.9;
        if (st.life <= 0) st.s.visible = false;
      });
    },
    celebrate(side) {
      for (let i = 0; i < 4; i++) shoot();
      sparks.burst({ x: side * 6, y: 8, z: -16, n: 20, speed: 2, colors: [0xffffff, 0xa5b4fc], grav: 0.3, life: 1.6, size: 0.9 });
    },
  };
}

// ---------- DOJO ----------
function bannerTexture() {
  const cv = document.createElement('canvas');
  cv.width = 64; cv.height = 256;
  const g = cv.getContext('2d');
  g.fillStyle = '#fff7ed'; g.fillRect(0, 0, 64, 256);
  g.fillStyle = '#dc2626'; g.fillRect(0, 0, 64, 26); g.fillRect(0, 230, 64, 26);
  g.beginPath(); g.arc(32, 110, 20, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#1f2937';
  for (let i = 0; i < 3; i++) g.fillRect(26, 150 + i * 22, 12, 12);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function dojoDecor(parent, sparks) {
  // A rope of paper lanterns across the back.
  const a = new THREE.Vector3(-12, 6.4, -9.5);
  const b = new THREE.Vector3(12, 6.4, -9.5);
  const ropeAt = (k) => new THREE.Vector3(a.x + (b.x - a.x) * k, a.y - Math.sin(k * Math.PI) * 1.3, a.z);
  const curve = new THREE.CatmullRomCurve3(Array.from({ length: 12 }, (_, i) => ropeAt(i / 11)));
  parent.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.025, 4), basic(0x3f2a1d)));
  const paper = new THREE.MeshStandardMaterial({ color: 0xe11d48, emissive: 0xff3b1f, emissiveIntensity: 0.55, roughness: 0.7 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xffa31a, emissiveIntensity: 0.4, roughness: 0.7 });
  const capMat = std(0x111827);
  const lanterns = Array.from({ length: 9 }, (_, i) => {
    const k = (i + 0.5) / 9;
    const p = ropeAt(k);
    const pivot = new THREE.Group();
    pivot.position.copy(p);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12), i % 3 === 1 ? gold : paper);
    body.scale.set(1, 1.25, 1);
    body.position.y = -0.62;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 10), capMat);
    top.position.y = -0.2;
    const bottom = top.clone();
    bottom.position.y = -1.04;
    const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 0.3, 6), basic(0xfbbf24));
    tassel.position.y = -1.24;
    const string = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.2, 4), basic(0x3f2a1d));
    string.position.y = -0.1;
    pivot.add(body, top, bottom, tassel, string);
    parent.add(mergeSame(pivot));
    return { pivot, ph: i * 0.8 };
  });

  // Tall banners on poles at both sides, waving in the wind.
  const tex = bannerTexture();
  const banners = [-11.8, 11.8].map((x) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 4.6, 6), std(0x3f2a1d));
    pole.position.set(x, 2.3, -7);
    const geo = new THREE.PlaneGeometry(0.85, 3.2, 8, 16);
    const flag = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.8 }));
    flag.position.set(x + 0.48, 2.85, -7);
    parent.add(pole, flag);
    return { geo, base: Float32Array.from(geo.attributes.position.array), x };
  });
  let glowUp = 0;

  return {
    update(dt, t) {
      glowUp = Math.max(0, glowUp - dt * 0.8);
      paper.emissiveIntensity = 0.5 + Math.sin(t * 3) * 0.05 + glowUp * 0.9;
      gold.emissiveIntensity = 0.4 + glowUp * 0.9;
      lanterns.forEach((l) => {
        l.pivot.rotation.z = Math.sin(t * 1.4 + l.ph) * 0.12 * (1 + glowUp * 2);
        l.pivot.rotation.x = Math.cos(t * 1.1 + l.ph) * 0.05;
      });
      banners.forEach((bn) => {
        const pos = bn.geo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const x0 = bn.base[i * 3];
          const y0 = bn.base[i * 3 + 1];
          const k = x0 + 0.425; // 0 at the pole
          pos.setZ(i, Math.sin(t * 3.2 + k * 4 + y0 * 1.3) * 0.18 * k * 1.6);
        }
        pos.needsUpdate = true;
        bn.geo.computeVertexNormals();
      });
    },
    celebrate(side) {
      glowUp = 1.2;
      sparks.burst({ x: side * 6, y: 7, z: -9.5, n: 34, speed: 3, colors: [0xffb7d5, 0xff8fb8, 0xffffff], grav: 0.9, life: 2.2, size: 1, up: 1 });
    },
  };
}
