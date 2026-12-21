import * as THREE from 'three';
import { CONFIG } from '../config/config.js';
import { createDecor } from './decor.js';
import { createCrowd } from './crowd.js';
import { createStadium } from './stadium.js';
import { createDeck } from './pirate.js';
import { PHONE } from '../core/quality.js';

// Extra lights of an arena. Not on phones: every pixel pays for them, and another number of lights
// means building every shader again when the arena changes.
const lamp = (...args) => {
  const l = new THREE.PointLight(...args);
  l.visible = !PHONE;
  lamps.push(l);
  return l;
};
const lamps = [];

const C = CONFIG.court;

const OCEAN_PALETTE = {
  day: { water: 0x1aa7cc, foam: 0xffffff, wetSand: 0xd1b17a, cloud: 0xffffff, glow: 0 },
  sunset: { water: 0x3b6e8c, foam: 0xffd7ba, wetSand: 0xba8d64, cloud: 0xffcfb3, glow: 0.55 },
  night: { water: 0x0f2547, foam: 0x7da4d4, wetSand: 0x7c748c, cloud: 0x3b4d78, glow: 1.0 },
};

const LINE_THEMES = {
  beach: { main: 0xfffdf8, trim: 0x1e88e5, emissive: 0x000000, ei: 0, inner: 0xf7dca3, innerOp: 0.28 },
  ice: { main: 0xffffff, trim: 0x38bdf8, emissive: 0x38bdf8, ei: 0.25, inner: 0x6fc3f2, innerOp: 0.5 },
  volcano: { main: 0xff9e40, trim: 0xff3d00, emissive: 0xff4500, ei: 0.65, inner: 0x382824, innerOp: 0.5 },
  neon: { main: 0x00f0ff, trim: 0xff2a85, emissive: 0x00e5ff, ei: 1.15, inner: 0x141b3d, innerOp: 0.72 },
  space: { main: 0xa78bfa, trim: 0x38bdf8, emissive: 0x8b5cf6, ei: 0.75, inner: 0x1e2444, innerOp: 0.55 },
  dojo: { main: 0xfef3c7, trim: 0xdc2626, emissive: 0xf59e0b, ei: 0.22, inner: 0xe6cfa8, innerOp: 0.44 },
  candy: { main: 0xffffff, trim: 0xff4f8b, emissive: 0xff8db6, ei: 0.15, inner: 0xffb7d3, innerOp: 0.5 },
};

const thumbCache = {};
LINE_THEMES.cove = { main: 0xffe6b4, trim: 0xad5626, emissive: 0xffb84d, ei: .12, inner: 0xffde9a, innerOp: .045 };

// Returns a CSS background URL for any arena thumbnail (photo for beach, painted canvas for themed arenas).
export function arenaThumb(arena) {
  if (arena.texture) return arena.texture;
  if (!thumbCache[arena.id]) {
    const c = paintThemeBackdropCanvas(arena.theme, 320, 180);
    thumbCache[arena.id] = c.toDataURL('image/jpeg', 0.85);
  }
  return thumbCache[arena.id];
}

// Multi-world living arena: Beach (Day/Sunset/Night), Glacier, Volcano, and Neon Stadium.
export function createCourt(scene, models) {
  const others = new Set(scene.children);
  const stale = () => scene.userData.stale?.();
  const ground = addGround(scene, stale);
  const courtLines = addCourtSurfaceAndLines(scene);
  const backdrop = addBackdrop(scene, stale);
  for (const o of scene.children) if (!others.has(o)) o.userData.flat = true;

  const groups = {
    beach: new THREE.Group(),
    ice: new THREE.Group(),
    volcano: new THREE.Group(),
    neon: new THREE.Group(),
    space: new THREE.Group(),
    dojo: new THREE.Group(),
    candy: new THREE.Group(),
  };
  Object.values(groups).forEach((g) => scene.add(g));

  // Beach theme scenery
  const dunes = addSandDunes(groups.beach);
  const ocean = addOceanShore(groups.beach);
  const torches = addTikiTorches(groups.beach);
  const skyLife = addSkyLife(groups.beach);
  addSidelineDetails(groups.beach);

  // Glacier theme scenery (falling snow + ice ridges)
  const snow = addSnowfall(groups.ice);
  addIceMounds(groups.ice);

  // Volcano theme scenery (glowing magma river + rising embers + orange lava lights)
  const volcanoFx = addVolcanoFx(groups.volcano);

  // Neon Stadium theme scenery (cyber grid glow + cyan/magenta stadium lights)
  const neonFx = addNeonFx(groups.neon);

  // Space Moon Base theme scenery (orbiting glowing UFO + floating cosmic stardust)
  const spaceFx = addSpaceFx(groups.space);

  // Sakura Dojo theme scenery (warm glowing lantern lights + drifting pink cherry petals)
  const dojoFx = addDojoFx(groups.dojo);

  // Moving 3D decorations for every arena + a themed party when a point is scored.
  const decor = createDecor(scene, groups);
  const firstStand = scene.children.length;
  const stadium = createStadium(scene);
  const crowd = createCrowd(scene);
  const stands = scene.children.slice(firstStand);
  const cove = groups.cove = new THREE.Group();
  cove.userData.live = true;
  scene.add(cove);
  let deck;

  const palms = [];
  const placedProps = new Set();
  let activeTheme = 'beach';

  const attachProp = (p, model) => {
    const theme = p.theme ?? 'beach';
    const key = `${theme}:${p.model}:${p.x}:${p.z}`;
    if (placedProps.has(key) || !model) return;
    placedProps.add(key);
    const parent = groups[theme] ?? groups.beach;
    const prop = placeProp(model.clone(), p);
    parent.add(prop);
    if (p.model === 'palm_tree') palms.push({ obj: prop, baseYaw: p.yaw, phase: Math.random() * 6 });
  };

  for (const p of CONFIG.props) attachProp(p, models[p.model]);

  // What weak devices may draw as one picture (core/still.js); swarms like snow and petals stay alive.
  for (const o of scene.children) if (!others.has(o) && !o.userData.live && !o.isInstancedMesh) o.userData.still = true;
  for (const g of Object.values(groups)) g.traverse((o) => { if (o.isInstancedMesh) o.userData.live = true; });

  let t = 0;
  return {
    syncProps(allModels) {
      for (const p of CONFIG.props) attachProp(p, allModels[p.model]);
      stale();
    },
    setScore(scores, colors) {
      crowd.setColors(colors);
      stadium.setScore(scores, colors);
    },
    // Names and portraits of both teams for the big screen.
    setTeams(teams) { stadium.setTeams(teams); },
    setArena(a) {
      activeTheme = a.theme ?? 'beach';
      const atSea = activeTheme === 'cove';
      if (atSea) deck ??= createDeck(cove,stale);
      for (const o of stands) o.visible = !atSea;
      backdrop.deck(atSea);
      for (const [k, g] of Object.entries(groups)) g.visible = k === activeTheme;
      decor.setArena(a);
      if (!atSea) {
        const { seat } = stadium.setArena(a);
        crowd.setArena({ sky: a.sky, seat });
      }

      ground.tint.set(a.sand);
      ground.setTheme(activeTheme);
      courtLines.setTheme(activeTheme, ground.tint);

      if (a.texture) backdrop.showPhoto(a.texture, a.horizonV);
      else backdrop.showTheme(activeTheme);

      if (activeTheme === 'beach') {
        dunes.color.set(0xebd09a).multiply(ground.tint);
        const pal = OCEAN_PALETTE[a.id] ?? OCEAN_PALETTE.day;
        ocean.setPalette(pal);
        skyLife.setPalette(pal);
        torches.setGlow(pal.glow);
      }
    },
    // team 0 (left) or 1 (right) scored.
    celebrate(team) {
      if (activeTheme === 'cove') { deck.fire(); return; }
      decor.celebrate(team); stadium.celebrate(team); crowd.celebrate(team);
    },
    // The match is won by team 0 or 1: the big screen keeps saying so (null = over).
    champion(team) { stadium.champion(team); },
    // The crowd follows the ball and feels the rally.
    watch(x, y, rally, pressure) { crowd.watch(x, y, rally, pressure); },
    // quality: the view's auto quality step (0 best, 2 lowest).
    update(dt, quality = 0) {
      t += dt;
      for (const l of lamps) l.visible = !PHONE && quality < 2;
      if (activeTheme === 'cove') {
        deck.update(dt,t);
        backdrop.animate(t);
        return;
      }
      decor.update(dt, t, quality);
      stadium.update(dt, t);
      crowd.update(dt, t, quality);
      if (activeTheme === 'beach') {
        ocean.update(t);
        torches.update(t);
        skyLife.update(dt, t);
        for (const p of palms) {
          p.obj.rotation.z = Math.sin(t * 1.15 + p.phase) * 0.028;
          p.obj.rotation.x = Math.cos(t * 0.85 + p.phase) * 0.018;
        }
      } else if (activeTheme === 'ice') {
        snow.update(dt, t);
      } else if (activeTheme === 'volcano') {
        volcanoFx.update(dt, t);
      } else if (activeTheme === 'neon') {
        neonFx.update(t);
      } else if (activeTheme === 'space') {
        spaceFx.update(dt, t);
      } else if (activeTheme === 'dojo') {
        dojoFx.update(dt, t);
      }
    },
  };
}

// Ground plane: tiled sand texture for Beach, frosty snow/volcanic basalt/cyber floor for themed arenas.
function addGround(scene, stale) {
  const W = 160;
  const D = 140;
  const mat = new THREE.MeshStandardMaterial({ color: CONFIG.colors.sand, roughness: 1 });
  const tint = new THREE.Color(0xffffff);
  let sandTex = null;
  let currentTheme = 'beach';

  const neonFloorTex = makeNeonFloorTexture();
  const snowTex = makeSnowTexture();
  snowTex.repeat.set(W / 14, D / 14);

  const applyMat = () => {
    if (currentTheme === 'neon') {
      mat.map = neonFloorTex;
      mat.color.set(0xffffff);
      mat.roughness = 0.35;
      mat.metalness = 0.25;
    } else if (currentTheme === 'ice') {
      mat.map = snowTex;
      mat.color.copy(tint);
      mat.roughness = 0.55;
      mat.metalness = 0.04;
    } else if (currentTheme === 'volcano') {
      mat.map = sandTex;
      mat.color.copy(tint);
      mat.roughness = 0.92;
      mat.metalness = 0.05;
    } else if (currentTheme === 'space') {
      mat.map = sandTex;
      mat.color.copy(tint);
      mat.roughness = 0.85;
      mat.metalness = 0.12;
    } else if (currentTheme === 'candy') { // sugar
      mat.map = sandTex;
      mat.color.copy(tint);
      mat.roughness = 0.6;
      mat.metalness = 0.02;
    } else if (currentTheme === 'dojo') {
      mat.map = sandTex;
      mat.color.copy(tint);
      mat.roughness = 0.72;
      mat.metalness = 0.04;
    } else {
      mat.map = sandTex;
      mat.color.copy(sandTex ? tint : new THREE.Color(CONFIG.colors.sand));
      mat.roughness = 1;
      mat.metalness = 0;
    }
    mat.needsUpdate = true;
  };

  loadTexture('textures/sand.jpg', (tex) => {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(W / C.sandTileSize, D / C.sandTileSize);
    tex.anisotropy = 8;
    sandTex = tex;
    applyMat();
    stale();
  });

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(W, D), mat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.z = 40;
  ground.receiveShadow = true;
  scene.add(ground);

  return {
    mat,
    tint,
    setTheme(theme) {
      currentTheme = theme;
      ground.visible = theme !== 'cove';
      applyMat();
    },
  };
}

// Packed snow: soft blue hollows, bright drifts and a few skate scratches. Tiles without a seam.
function makeSnowTexture() {
  const N = 512;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d');
  g.fillStyle = '#c3def2';
  g.fillRect(0, 0, N, N);
  const around = (f) => { for (const x of [-N, 0, N]) for (const y of [-N, 0, N]) { g.save(); g.translate(x, y); f(); g.restore(); } };
  for (let i = 0; i < 60; i++) {
    const [x, y, r] = [Math.random() * N, Math.random() * N, 30 + Math.random() * 70];
    const rgb = i % 2 ? '226,241,252' : '158,200,231';
    around(() => {
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${rgb},.5)`);
      gr.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = gr;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    });
  }
  g.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const [x, y, a, l] = [Math.random() * N, Math.random() * N, Math.random() * 6.28, 30 + Math.random() * 60];
    around(() => {
      g.strokeStyle = 'rgba(240,250,255,.5)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(a) * l, y + Math.sin(a) * l, x + Math.cos(a + 0.5) * l * 1.7, y + Math.sin(a + 0.5) * l * 1.7);
      g.stroke();
    });
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function addSandDunes(parent) {
  const duneGeo = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  const duneMat = new THREE.MeshStandardMaterial({ color: 0xebd09a, roughness: 1 });
  const dunes = [
    [-13.5, 5.5, 5.5, 0.55, 4.0],
    [14, 5.5, 5.5, 0.55, 4.0],
  ];
  for (const [x, z, sx, sy, sz] of dunes) {
    const d = new THREE.Mesh(duneGeo, duneMat);
    d.position.set(x, -0.05, z);
    d.scale.set(sx, sy, sz);
    d.receiveShadow = true;
    parent.add(d);
  }
  return duneMat;
}

// Court rectangle + boundary ribbons + corner stakes (styled per arena theme).
function addCourtSurfaceAndLines(scene) {
  const innerMat = new THREE.MeshStandardMaterial({ color: 0xf7dca3, roughness: 0.85, transparent: true, opacity: 0.28 });
  const inner = new THREE.Mesh(new THREE.PlaneGeometry(C.halfWidth * 2, C.depth), innerMat);
  inner.rotation.x = -Math.PI / 2;
  inner.position.y = 0.005;
  inner.receiveShadow = true;
  scene.add(inner);

  const lineMat = new THREE.MeshStandardMaterial({ color: 0xfffdf8, roughness: 0.5 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x1e88e5, roughness: 0.45 });
  const w = 0.11;
  const addLine = (sx, sz, x, z, mat = lineMat, y = 0.009) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.015, sz), mat);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    scene.add(m);
  };
  addLine(C.halfWidth * 2 + w, w, 0, C.depth / 2);
  addLine(C.halfWidth * 2 + w, w, 0, -C.depth / 2);
  addLine(w, C.depth, -C.halfWidth, 0);
  addLine(w, C.depth, C.halfWidth, 0);
  addLine(C.halfWidth * 2 + w * 2, 0.035, 0, C.depth / 2 + w * 0.7, accentMat, 0.008);
  addLine(C.halfWidth * 2 + w * 2, 0.035, 0, -C.depth / 2 - w * 0.7, accentMat, 0.008);

  const pegMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.85 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xff5252, roughness: 0.5 });
  for (const x of [-C.halfWidth, C.halfWidth]) {
    for (const z of [-C.depth / 2, C.depth / 2]) {
      const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.028, 0.16, 8), pegMat);
      peg.position.set(x, 0.06, z);
      peg.castShadow = true;
      scene.add(peg);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.03, 8), capMat);
      cap.position.set(x, 0.145, z);
      scene.add(cap);
    }
  }

  return {
    setTheme(theme, tint) {
      const s = LINE_THEMES[theme] ?? LINE_THEMES.beach;
      lineMat.color.set(s.main);
      lineMat.emissive.set(s.emissive);
      lineMat.emissiveIntensity = s.ei;
      accentMat.color.set(s.trim);
      accentMat.emissive.set(s.trim);
      accentMat.emissiveIntensity = s.ei * 0.9;
      innerMat.color.set(s.inner);
      if (theme === 'beach') innerMat.color.multiply(tint);
      innerMat.opacity = s.innerOp;
      capMat.color.set(theme === 'neon' ? 0xff2a85 : theme === 'ice' ? 0x38bdf8 : 0xff5252);
    },
  };
}

// --- GLACIER THEME ---
function addIceMounds(parent) {
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xebf8ff, roughness: 0.75 });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc, emissive: 0x0284c7, emissiveIntensity: 0.25, roughness: 0.15, metalness: 0.2,
  });
  const moundGeo = new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  for (const [x, z, sx, sy, sz] of [[-15.5, -8.5, 7, 1.3, 4.5], [16, -9, 7.5, 1.4, 4.8]]) {
    const m = new THREE.Mesh(moundGeo, snowMat);
    m.position.set(x, -0.05, z);
    m.scale.set(sx, sy, sz);
    m.receiveShadow = true;
    parent.add(m);
  }
  const crystalGeo = new THREE.OctahedronGeometry(0.65, 0);
  for (const [x, z, s, ry] of [[-9.2, -3.4, 1.1, 0.4], [9.4, -3.8, 1.25, -0.3], [3.6, -7.2, 0.95, 0.8]]) {
    const c = new THREE.Mesh(crystalGeo, crystalMat);
    c.position.set(x, 0.55 * s, z);
    c.scale.set(0.65 * s, 1.55 * s, 0.65 * s);
    c.rotation.y = ry;
    c.castShadow = true;
    parent.add(c);
  }
}

function addSnowfall(parent) {
  const count = 65;
  const geo = new THREE.IcosahedronGeometry(0.08, 0);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const flakes = Array.from({ length: count }, () => ({
    x: (Math.random() - 0.5) * 24,
    y: Math.random() * 11,
    z: -14 + Math.random() * 12, // always behind the ball (it plays at z 0)
    vy: 1.1 + Math.random() * 1.1,
    phase: Math.random() * 6.28,
    s: 0.6 + Math.random() * 0.7,
  }));
  const m = new THREE.Matrix4();
  parent.add(mesh);
  return {
    update(dt, t) {
      flakes.forEach((f, i) => {
        f.y -= f.vy * dt;
        if (f.y < 0.05) f.y = 10.5;
        const x = f.x + Math.sin(t * 1.4 + f.phase) * 0.45;
        m.makeScale(f.s, f.s, f.s).setPosition(x, f.y, f.z);
        mesh.setMatrixAt(i, m);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// --- VOLCANO THEME ---
function addVolcanoFx(parent) {
  const glowLights = [-7.4, 7.4].map((x, i) => {
    const pl = lamp(0xff6b2b, 6.5, 16, 1.7);
    pl.position.set(x, 3.6, -5.2);
    parent.add(pl);
    return { pl, phase: i * 2.4 };
  });

  // Rising glowing volcanic embers
  const count = 50;
  const mesh = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.07, 0),
    new THREE.MeshBasicMaterial({ color: 0xffb02e }),
    count,
  );
  const embers = Array.from({ length: count }, () => ({
    x: (Math.random() - 0.5) * 22,
    y: Math.random() * 9,
    z: -11 + Math.random() * 13,
    vy: 1.3 + Math.random() * 1.6,
    phase: Math.random() * 6.28,
  }));
  const mat4 = new THREE.Matrix4();
  parent.add(mesh);

  return {
    update(dt, t) {
      glowLights.forEach((l) => { l.pl.intensity = 6.0 + Math.sin(t * 7 + l.phase) * 1.2; });
      embers.forEach((e, i) => {
        e.y += e.vy * dt;
        if (e.y > 9.5) e.y = 0.1;
        const s = Math.max(0.2, 1 - e.y / 10);
        mat4.makeScale(s, s, s).setPosition(e.x + Math.sin(t * 2.2 + e.phase) * 0.4, e.y, e.z);
        mesh.setMatrixAt(i, mat4);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// --- NEON STADIUM THEME ---
function addNeonFx(parent) {
  const cyanMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
  const pinkMat = new THREE.MeshBasicMaterial({ color: 0xff2a85 });

  // Glowing side barrier rails along the back stadium edge
  for (const [x, mat] of [[-7.2, cyanMat], [7.2, pinkMat]]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.08, 0.08), mat);
    rail.position.set(x, 0.65, -4.4);
    parent.add(rail);
  }

  const l1 = lamp(0x00e5ff, 6.5, 22, 1.6);
  l1.position.set(-9, 5.5, -4);
  const l2 = lamp(0xff2a85, 6.5, 22, 1.6);
  l2.position.set(9, 5.5, -4);
  parent.add(l1, l2);

  return {
    update(t) {
      l1.intensity = 6.0 + Math.sin(t * 3) * 1.2;
      l2.intensity = 6.0 + Math.cos(t * 3) * 1.2;
    },
  };
}

// --- SPACE MOON BASE THEME ---
function addSpaceFx(parent) {
  // Orbiting toy UFO with glowing lime dome + pulsing tractor beam!
  const ufo = new THREE.Group();
  const saucer = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 1.3, 0.36, 20),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.75, roughness: 0.25 }),
  );
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(1.15, 0.09, 10, 24),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
  );
  rim.rotation.x = Math.PI / 2;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.68, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    new THREE.MeshStandardMaterial({ color: 0x84cc16, emissive: 0x4ade80, emissiveIntensity: 0.85, roughness: 0.15 }),
  );
  dome.position.y = 0.14;
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(1.15, 3.2, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false }),
  );
  beam.position.y = -1.75;
  ufo.add(saucer, rim, dome, beam);
  ufo.position.set(5.5, 7.6, -11.5);
  parent.add(ufo);

  const l1 = lamp(0xa855f7, 6.5, 22, 1.6);
  l1.position.set(10.2, 3.2, -5.6);
  const l2 = lamp(0x38bdf8, 5.5, 20, 1.6);
  l2.position.set(-9.5, 4.4, -6.2);
  parent.add(l1, l2);

  // Floating glowing stardust motes
  const count = 48;
  const mesh = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.08, 0),
    new THREE.MeshBasicMaterial({ color: 0x93c5fd }),
    count,
  );
  const motes = Array.from({ length: count }, () => ({
    x: (Math.random() - 0.5) * 24,
    y: 0.6 + Math.random() * 9.2,
    z: -11 + Math.random() * 14,
    vy: 0.35 + Math.random() * 0.45,
    phase: Math.random() * 6.28,
  }));
  const mat4 = new THREE.Matrix4();
  parent.add(mesh);

  return {
    update(dt, t) {
      ufo.position.x = Math.sin(t * 0.42) * 8.5;
      ufo.position.y = 7.4 + Math.sin(t * 1.8) * 0.45;
      ufo.rotation.y = t * 1.4;
      ufo.rotation.z = Math.cos(t * 0.42) * 0.12;
      beam.material.opacity = 0.14 + 0.08 * Math.sin(t * 4);
      l1.intensity = 5.8 + Math.sin(t * 2.4) * 1.3;
      motes.forEach((m, i) => {
        m.y += m.vy * dt;
        if (m.y > 10) m.y = 0.4;
        const s = 0.6 + 0.4 * Math.sin(t * 3 + m.phase);
        mat4.makeScale(s, s, s).setPosition(m.x + Math.sin(t * 1.1 + m.phase) * 0.5, m.y, m.z);
        mesh.setMatrixAt(i, mat4);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// --- SAKURA DOJO THEME ---
function addDojoFx(parent) {
  const lanterns = [-6.8, 6.8].map((x, i) => {
    const pl = lamp(0xffb84d, 5.5, 14, 1.7);
    pl.position.set(x, 2.0, -5.2);
    parent.add(pl);
    return { pl, phase: i * 2.2 };
  });

  // Gently drifting pink cherry blossom petals!
  const count = 60;
  const mesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.18, 0.12),
    new THREE.MeshBasicMaterial({ color: 0xffb7d5, side: THREE.DoubleSide }),
    count,
  );
  const petals = Array.from({ length: count }, () => ({
    x: (Math.random() - 0.5) * 24,
    y: Math.random() * 10.5,
    z: -11 + Math.random() * 14,
    vx: 0.45 + Math.random() * 0.55,
    vy: 0.75 + Math.random() * 0.7,
    phase: Math.random() * 6.28,
  }));
  const dummy = new THREE.Object3D();
  parent.add(mesh);

  return {
    update(dt, t) {
      lanterns.forEach((l) => { l.pl.intensity = 5.2 + Math.sin(t * 5 + l.phase) * 0.75; });
      petals.forEach((p, i) => {
        p.x += p.vx * dt;
        p.y -= p.vy * dt;
        if (p.y < 0.08) { p.y = 10.2; p.x = -12 + Math.random() * 20; }
        if (p.x > 13) p.x = -13;
        dummy.position.set(p.x + Math.sin(t * 1.8 + p.phase) * 0.4, p.y, p.z);
        dummy.rotation.set(t * 1.9 + p.phase, t * 1.4, Math.sin(t * 2 + p.phase));
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// --- BEACH THEME HELPERS ---
function addOceanShore(parent) {
  const shoreTex = makeShoreFadeTexture();
  const wetMat = new THREE.MeshStandardMaterial({
    color: 0xd1b17a, roughness: 0.5, metalness: 0.05, transparent: true, alphaMap: shoreTex, depthWrite: false,
  });
  const wet = new THREE.Mesh(new THREE.PlaneGeometry(160, 6), wetMat);
  wet.rotation.x = -Math.PI / 2;
  wet.position.set(0, 0.012, -16.8);
  wet.receiveShadow = true;
  parent.add(wet);

  const shallowMat = new THREE.MeshStandardMaterial({
    color: 0x1aa7cc, roughness: 0.25, metalness: 0.1, transparent: true, alphaMap: shoreTex, opacity: 0.62, depthWrite: false,
  });
  const shallow = new THREE.Mesh(new THREE.PlaneGeometry(160, 14), shallowMat);
  shallow.rotation.x = -Math.PI / 2;
  shallow.position.set(0, 0.025, -23.5);
  parent.add(shallow);

  const foamTex = makeFoamTexture();
  const foams = [0, 1].map((i) => {
    const mat = new THREE.MeshBasicMaterial({
      map: foamTex, transparent: true, opacity: 0.78, depthWrite: false, color: 0xffffff,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(160, 2.2), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(0, 0.036 + i * 0.003, -18.4 - i * 1.4);
    parent.add(m);
    return { m, mat, baseZ: -18.4 - i * 1.4, phase: i * Math.PI };
  });

  return {
    setPalette(pal) {
      wetMat.color.set(pal.wetSand);
      shallowMat.color.set(pal.water);
      foams.forEach((f) => f.mat.color.set(pal.foam));
    },
    update(t) {
      shallow.position.z = -23.5 + Math.sin(t * 0.75) * 0.45;
      for (const f of foams) {
        const wave = Math.sin(t * 0.85 + f.phase);
        f.m.position.z = f.baseZ + wave * 0.9;
        f.mat.opacity = 0.42 + 0.4 * (0.5 + 0.5 * wave);
      }
    },
  };
}

function addTikiTorches(parent) {
  const bambooMat = new THREE.MeshStandardMaterial({ color: 0x8d6338, roughness: 0.8 });
  const basketMat = new THREE.MeshStandardMaterial({ color: 0x5c3b1e, roughness: 0.85 });
  const flameOuterMat = new THREE.MeshBasicMaterial({ color: 0xff7b1c, transparent: true, opacity: 0.92 });
  const flameCoreMat = new THREE.MeshBasicMaterial({ color: 0xfff1a6, transparent: true, opacity: 0.95 });

  const spots = [[-8.9, -3.6], [8.9, -3.6], [-10.4, 0.4], [10.4, 0.4]];
  const flames = [];
  const lights = [];

  for (let i = 0; i < spots.length; i++) {
    const [x, z] = spots[i];
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.052, 1.95, 8), bambooMat);
    pole.position.y = 0.975;
    pole.castShadow = true;
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.055, 0.34, 8), basketMat);
    cup.position.y = 1.98;
    cup.castShadow = true;

    const flame = new THREE.Group();
    flame.position.y = 2.24;
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.36, 8), flameOuterMat);
    outer.position.y = 0.12;
    const core = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 8), flameCoreMat);
    core.position.y = 0.08;
    flame.add(outer, core);
    flame.visible = false;
    g.add(pole, cup, flame);
    parent.add(g);
    flames.push({ flame, phase: i * 1.9 });

    if (i < 2) {
      const pl = lamp(0xff9c3b, 0, 14, 1.8);
      pl.position.set(x, 2.5, z + 0.6);
      parent.add(pl);
      lights.push({ light: pl, phase: i * 2.1 });
    }
  }

  let glow = 0;
  return {
    setGlow(g) {
      glow = g;
      const on = g > 0.05;
      flames.forEach((f) => { f.flame.visible = on; });
      lights.forEach((l) => { l.light.intensity = g * 5.2; });
    },
    update(t) {
      if (glow <= 0.05) return;
      for (const f of flames) {
        const flick = 0.88 + 0.18 * Math.sin(t * 11 + f.phase) + 0.08 * Math.cos(t * 17 + f.phase);
        f.flame.scale.set(0.95 + (flick - 1) * 0.4, flick, 0.95);
      }
      for (const l of lights) l.light.intensity = glow * (4.8 + 0.8 * Math.sin(t * 9 + l.phase));
    },
  };
}

function addSkyLife(parent) {
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 });
  const clouds = [];
  const puffGeo = new THREE.SphereGeometry(1, 10, 8);
  for (const [x, y, z, s, speed] of [[-16, 10.2, -26, 1.35, 0.28], [12, 11.4, -30, 1.6, 0.22], [-2, 12.2, -34, 1.2, 0.18]]) {
    const g = new THREE.Group();
    for (const [px, py, pz, r] of [[-1.1, -0.1, 0, 0.78], [0, 0.25, 0.1, 1.05], [1.15, -0.05, 0, 0.82], [0.45, -0.18, -0.2, 0.72]]) {
      const m = new THREE.Mesh(puffGeo, cloudMat);
      m.position.set(px, py, pz);
      m.scale.set(r * 1.15, r * 0.72, r * 0.7);
      g.add(m);
    }
    g.position.set(x, y, z);
    g.scale.setScalar(s);
    parent.add(g);
    clouds.push({ g, speed });
  }

  const gullMat = new THREE.MeshBasicMaterial({ color: 0xfffdf9, side: THREE.DoubleSide });
  const wingGeo = new THREE.PlaneGeometry(0.45, 0.14);
  wingGeo.translate(0.225, 0, 0);
  const gulls = [];
  for (let i = 0; i < 3; i++) {
    const root = new THREE.Group();
    const lw = new THREE.Mesh(wingGeo, gullMat);
    const rw = new THREE.Mesh(wingGeo, gullMat);
    rw.scale.x = -1;
    root.add(lw, rw);
    root.position.set(-14 + i * 12, 7.8 + i * 1.1, -19 - i * 3);
    root.rotation.x = 0.2;
    parent.add(root);
    gulls.push({ root, lw, rw, speed: 1.5 + i * 0.35, phase: i * 2.3 });
  }

  return {
    setPalette(pal) {
      cloudMat.color.set(pal.cloud);
      gullMat.color.set(pal.glow > 0.8 ? 0x8da6d6 : 0xfffdf9);
    },
    update(dt, t) {
      for (const c of clouds) {
        c.g.position.x += c.speed * dt;
        if (c.g.position.x > 34) c.g.position.x = -34;
      }
      for (const g of gulls) {
        g.root.position.x += g.speed * dt;
        if (g.root.position.x > 26) g.root.position.x = -26;
        const flap = Math.sin(t * 4.5 + g.phase) * 0.42;
        g.lw.rotation.z = flap;
        g.rw.rotation.z = -flap;
        g.root.position.y += Math.sin(t * 1.5 + g.phase) * 0.004;
      }
    },
  };
}

function addSidelineDetails(parent) {
  for (const [x, z, yaw, c1, c2] of [[-5.3, -4.5, 0.18, 0xff595e, 0xffffff], [7.2, -4.6, -0.22, 0x1982c4, 0xffca3a]]) {
    const towel = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.025, 1.95),
      new THREE.MeshStandardMaterial({ map: makeStripeTexture(c1, c2), roughness: 0.92 }),
    );
    towel.position.set(x, 0.015, z);
    towel.rotation.y = yaw;
    towel.receiveShadow = true;
    parent.add(towel);
  }

  const rack = new THREE.Group();
  rack.position.set(-9.1, 0, -2.5);
  rack.rotation.y = 0.45;
  const wood = new THREE.MeshStandardMaterial({ color: 0x8a5a32, roughness: 0.8 });
  for (const x of [-0.52, 0.52]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.42), wood);
    leg.position.set(x, 0.36, 0);
    leg.castShadow = true;
    rack.add(leg);
  }
  for (const z of [-0.14, 0.14]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.06, 0.06), wood);
    rail.position.set(0, 0.56, z);
    rail.castShadow = true;
    rack.add(rail);
  }
  [0xffd93b, 0x3fa9e0, 0xff6b6b].forEach((col, i) => {
    const b = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 14, 10),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.45 }),
    );
    b.position.set(-0.32 + i * 0.32, 0.76, 0);
    b.castShadow = true;
    rack.add(b);
  });
  parent.add(rack);
}

// --- BACKDROP (photos for Beach + procedural painted panoramic worlds for Glacier, Volcano, Neon) ---
function addBackdrop(scene, stale) {
  const B = CONFIG.backdrop;
  const mat = new THREE.MeshBasicMaterial({ fog: false, color: CONFIG.colors.sky });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  plane.position.z = B.z;
  scene.add(plane);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    uniforms:{ picture:{value:null}, time:{value:0} },
    depthWrite:false,
    vertexShader:`varying vec2 vUv;
      void main(){vUv=uv;gl_Position=vec4(position.xy,0.99999,1.);}`,
    fragmentShader:`varying vec2 vUv;
      uniform sampler2D picture;
      uniform float time;
      void main(){
        vec2 uv = vec2(vUv.x, vUv.y*.74);
        vec3 rgb=texture2D(picture,uv).rgb;
        float seaMask = 1.-smoothstep(.276,.332,uv.y);
        float slope = sin(uv.y*330.+time*2.3+2.*sin(uv.x*30.+time)) *
                      sin(uv.x*97.-time*2.+sin(uv.y*162.));
        rgb += seaMask*(vec3(.045,.17,.23)*slope + vec3(.5,.8,.88)*smoothstep(.77,.97,slope));
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }`,
  }));
  sea.frustumCulled=false;
  sea.visible=false;
  sea.renderOrder=-990;
  sea.userData.live=true;
  scene.add(sea);

  const photoCache = {};
  const themeCache = {};
  let wanted = null;
  let wantedHorizonV = B.horizonV;

  const apply = (tex, aspect = 16 / 9, horizonV = B.horizonV) => {
    const h = B.width / aspect;
    plane.scale.set(B.width, h, 1);
    plane.position.y = B.horizonY + (horizonV - 0.5) * h;
    mat.map = tex;
    sea.material.uniforms.picture.value = tex;
    mat.color.set(0xffffff);
    mat.needsUpdate = true;
    stale();
  };

  for (const a of CONFIG.arenas) {
    if (!a.texture) continue;
    loadTexture(a.texture, (tex) => {
      photoCache[a.texture] = tex;
      if (wanted === a.texture) apply(tex, tex.image.width / tex.image.height, wantedHorizonV);
    });
  }

  return {
    deck(on) {
      plane.visible=!on;
      sea.visible=on;
    },
    animate(t) { sea.material.uniforms.time.value=t; },
    showPhoto(url, horizonV = B.horizonV) {
      wanted = url;
      wantedHorizonV = horizonV;
      if (photoCache[url]) apply(photoCache[url], photoCache[url].image.width / photoCache[url].image.height, horizonV);
    },
    showTheme(theme) {
      wanted = `theme:${theme}`;
      if (!themeCache[theme]) {
        const tex = new THREE.CanvasTexture(paintThemeBackdropCanvas(theme, 1024, 576));
        tex.colorSpace = THREE.SRGBColorSpace;
        themeCache[theme] = tex;
      }
      apply(themeCache[theme], 16 / 9);
    },
  };
}

function paintThemeBackdropCanvas(theme, w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  const horizon = Math.round(h * 0.755);

  if (theme === 'ice') {
    const sky = g.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#0f294d');
    sky.addColorStop(0.45, '#1e5b8c');
    sky.addColorStop(1, '#9be4ff');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);

    // Aurora ribbons
    const aur = g.createLinearGradient(0, h * 0.1, w, h * 0.45);
    aur.addColorStop(0, 'rgba(56, 242, 198, 0)');
    aur.addColorStop(0.3, 'rgba(56, 242, 198, 0.38)');
    aur.addColorStop(0.65, 'rgba(139, 92, 246, 0.32)');
    aur.addColorStop(1, 'rgba(56, 189, 248, 0)');
    g.fillStyle = aur;
    g.beginPath();
    g.moveTo(0, h * 0.35);
    g.bezierCurveTo(w * 0.3, h * 0.08, w * 0.65, h * 0.48, w, h * 0.2);
    g.lineTo(w, h * 0.42);
    g.bezierCurveTo(w * 0.65, h * 0.62, w * 0.3, h * 0.22, 0, h * 0.48);
    g.closePath();
    g.fill();

    // Snowy mountains
    const drawMtn = (peaks, fill) => {
      g.fillStyle = fill;
      g.beginPath();
      g.moveTo(0, horizon);
      for (const [px, py] of peaks) g.lineTo(w * px, h * py);
      g.lineTo(w, horizon);
      g.closePath();
      g.fill();
    };
    drawMtn([[0.12, 0.44], [0.28, 0.56], [0.46, 0.36], [0.64, 0.54], [0.82, 0.38], [0.95, 0.52]], '#7bbce0');
    drawMtn([[0.06, 0.56], [0.22, 0.48], [0.38, 0.62], [0.58, 0.45], [0.76, 0.6], [0.92, 0.49]], '#d8f1ff');
    g.fillStyle = '#c5e8fa';
    g.fillRect(0, horizon, w, h - horizon);
  } else if (theme === 'volcano') {
    const sky = g.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#1f0b12');
    sky.addColorStop(0.5, '#6b1d14');
    sky.addColorStop(0.85, '#d94816');
    sky.addColorStop(1, '#ff9838');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);

    // Distant glowing volcano silhouette
    g.fillStyle = '#331212';
    g.beginPath();
    g.moveTo(w * 0.22, horizon);
    g.lineTo(w * 0.44, h * 0.34);
    g.lineTo(w * 0.56, h * 0.34);
    g.lineTo(w * 0.78, horizon);
    g.closePath();
    g.fill();

    // Glowing crater + lava streaks
    const glow = g.createRadialGradient(w * 0.5, h * 0.34, 8, w * 0.5, h * 0.34, w * 0.16);
    glow.addColorStop(0, 'rgba(255, 220, 80, 0.9)');
    glow.addColorStop(0.45, 'rgba(255, 90, 20, 0.45)');
    glow.addColorStop(1, 'rgba(255, 60, 0, 0)');
    g.fillStyle = glow;
    g.fillRect(w * 0.3, h * 0.12, w * 0.4, h * 0.4);

    // Rugged side ridges
    g.fillStyle = '#240c0e';
    g.beginPath();
    g.moveTo(0, horizon);
    g.lineTo(0, h * 0.5);
    g.lineTo(w * 0.18, h * 0.58);
    g.lineTo(w * 0.34, horizon);
    g.lineTo(w * 0.68, horizon);
    g.lineTo(w * 0.84, h * 0.54);
    g.lineTo(w, h * 0.48);
    g.lineTo(w, horizon);
    g.closePath();
    g.fill();

    g.fillStyle = '#ff5722';
    g.fillRect(0, horizon, w, h - horizon);
  } else {
    // Neon Stadium synthwave sky
    const sky = g.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#07091c');
    sky.addColorStop(0.55, '#191345');
    sky.addColorStop(1, '#581c87');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);

    // Stars
    g.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 60; i++) {
      const sx = ((i * 197) % 1000) / 1000 * w;
      const sy = ((i * 313) % 600) / 1000 * h;
      g.fillRect(sx, sy, 2, 2);
    }

    // Glowing retro-cyber stadium sun/dome
    const sun = g.createLinearGradient(0, h * 0.32, 0, horizon);
    sun.addColorStop(0, '#00f0ff');
    sun.addColorStop(0.5, '#a855f7');
    sun.addColorStop(1, '#ff2a85');
    g.fillStyle = sun;
    g.beginPath();
    g.arc(w * 0.5, horizon, h * 0.32, Math.PI, 0);
    g.fill();

    // Stadium skyline silhouette
    g.fillStyle = '#0d102c';
    for (let i = 0; i < 16; i++) {
      const bw = w / 16;
      const bh = h * (0.08 + ((i * 37) % 15) / 100);
      g.fillRect(i * bw, horizon - bh, bw - 2, bh);
    }
    g.fillStyle = '#00f0ff';
    g.fillRect(0, horizon - 2, w, 4);
    g.fillStyle = '#12183b';
    g.fillRect(0, horizon + 2, w, h - horizon);
  }
  return c;
}

function placeProp(model, p) {
  const box = new THREE.Box3().setFromObject(model);
  const s = p.h / (box.max.y - box.min.y);
  model.scale.setScalar(s);
  model.position.set(p.x, -box.min.y * s, p.z);
  model.rotation.y = p.yaw;
  model.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return model;
}

function makeNeonFloorTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#141938';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(0, 240, 255, 0.22)';
  g.lineWidth = 3;
  g.strokeRect(2, 2, 252, 252);
  g.strokeStyle = 'rgba(255, 42, 133, 0.14)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(128, 0); g.lineTo(128, 256);
  g.moveTo(0, 128); g.lineTo(256, 128);
  g.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(32, 28);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeShoreFadeTexture() {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#000000');
  grad.addColorStop(0.22, '#ffffff');
  grad.addColorStop(0.78, '#ffffff');
  grad.addColorStop(1, '#000000');
  g.fillStyle = grad;
  g.fillRect(0, 0, 16, 128);
  return new THREE.CanvasTexture(c);
}

function makeFoamTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 64);
  for (let x = 0; x < 256; x += 2) {
    const wave = 24 + Math.sin((x / 256) * Math.PI * 6) * 8 + Math.sin((x / 256) * Math.PI * 14) * 3;
    const grad = g.createLinearGradient(0, wave - 12, 0, wave + 24);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.92)');
    grad.addColorStop(0.65, 'rgba(255,255,255,0.45)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(x, 0, 2, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(16, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeStripeTexture(c1, c2) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const g = c.getContext('2d');
  const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 === 0 ? hex(c1) : hex(c2);
    g.fillRect(0, i * 16, 64, 16);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function loadTexture(url, onLoad) {
  new THREE.TextureLoader().load(url, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    onLoad(tex);
  });
}
