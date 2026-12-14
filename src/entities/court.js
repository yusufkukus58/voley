import * as THREE from 'three';
import { CONFIG } from '../config/config.js';

const C = CONFIG.court;

// Static scenery: sand, court lines, painted sky/sea backdrop, beach props. Visual only.
// Returns { setArena(arena) } to swap the backdrop picture and sand tint.
export function createCourt(scene, models) {
  const sand = addSand(scene);
  addLines(scene);
  const backdrop = addBackdrop(scene);
  let sign = null;
  for (const p of CONFIG.props) {
    if (!models[p.model]) continue;
    const prop = placeProp(models[p.model].clone(), p);
    scene.add(prop);
    if (p.model === 'scoreboard') sign = addScoreSign(scene, prop);
  }
  return {
    // Live score painted on the wooden sign behind the court.
    setScore(scores, colors) { sign?.(scores, colors); },
    setArena(a) {
      sand.tint.set(a.sand);
      if (sand.mat.map) sand.mat.color.copy(sand.tint);
      backdrop.show(a.texture);
    },
  };
}

// Sand reaches from the sea to well past the camera (portrait screens push
// the camera far back). Tiled texture; flat color until it loads.
function addSand(scene) {
  const W = 160;
  const D = 140;
  const mat = new THREE.MeshStandardMaterial({ color: CONFIG.colors.sand, roughness: 1 });
  const tint = new THREE.Color(0xffffff);
  loadTexture('textures/sand.jpg', (tex) => {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(W / C.sandTileSize, D / C.sandTileSize);
    tex.anisotropy = 8;
    mat.map = tex;
    mat.color.copy(tint);
    mat.needsUpdate = true;
  });
  const sand = new THREE.Mesh(new THREE.PlaneGeometry(W, D), mat);
  sand.rotation.x = -Math.PI / 2;
  sand.position.z = 40; // spans z -30 (water line) .. +110
  sand.receiveShadow = true;
  scene.add(sand);
  return { mat, tint };
}

// Court boundary lines (thin boxes just above the sand).
function addLines(scene) {
  const mat = new THREE.MeshStandardMaterial({ color: CONFIG.colors.line });
  const w = 0.08;
  const add = (sx, sz, x, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.01, sz), mat);
    m.position.set(x, 0.005, z);
    m.receiveShadow = true;
    scene.add(m);
  };
  add(C.halfWidth * 2, w, 0, C.depth / 2);
  add(C.halfWidth * 2, w, 0, -C.depth / 2);
  add(w, C.depth, -C.halfWidth, 0);
  add(w, C.depth, C.halfWidth, 0);
}

// Large unlit picture behind the beach; its horizon is lined up with the sand.
// show(url) swaps the picture; every arena picture is preloaded so switching is instant.
function addBackdrop(scene) {
  const B = CONFIG.backdrop;
  const mat = new THREE.MeshBasicMaterial({ fog: false, color: CONFIG.colors.sky });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  plane.position.z = B.z;
  scene.add(plane);
  const cache = {};
  let wanted = null;
  const apply = (tex) => {
    const h = B.width * (tex.image.height / tex.image.width);
    plane.scale.set(B.width, h, 1);
    plane.position.y = B.horizonY + (B.horizonV - 0.5) * h;
    mat.map = tex;
    mat.color.set(0xffffff);
    mat.needsUpdate = true;
  };
  for (const a of CONFIG.arenas) {
    loadTexture(a.texture, (tex) => {
      cache[a.texture] = tex;
      if (wanted === a.texture) apply(tex); // it was asked for before it finished loading
    });
  }
  return {
    show(url) {
      wanted = url;
      if (cache[url]) apply(cache[url]);
    },
  };
}

// Canvas on the wooden sign's board: game name and the live score in team colors.
// Returns draw(scores, colors). Board position comes from CONFIG.court.sign (fractions of the prop).
function addScoreSign(scene, prop) {
  const S = CONFIG.court.sign;
  const box = new THREE.Box3().setFromObject(prop);
  const size = box.getSize(new THREE.Vector3());
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(size.x * S.width, size.y * S.height),
    new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.9 }),
  );
  plane.position.set(box.min.x + size.x * S.x, box.min.y + size.y * S.y, box.max.z + S.dz);
  scene.add(plane);
  const text = (str, x, y, px, fill) => {
    g.font = `900 ${px}px system-ui, sans-serif`;
    g.lineWidth = px * 0.16;
    g.strokeStyle = '#2a1608';
    g.strokeText(str, x, y);
    g.fillStyle = fill;
    g.fillText(str, x, y);
  };
  const draw = (scores = [0, 0], colors = ['#3fa9e0', '#f39a2b']) => {
    g.clearRect(0, 0, 512, 256);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    text('BLOB VOLLEY', 256, 52, 52, '#ffcc2e');
    text(String(scores[0]), 150, 165, 120, colors[0]);
    text('-', 256, 160, 100, '#ffffff');
    text(String(scores[1]), 362, 165, 120, colors[1]);
    tex.needsUpdate = true;
  };
  draw();
  return draw;
}

// Scale a prop model to its configured height, feet on the sand.
function placeProp(model, p) {
  const box = new THREE.Box3().setFromObject(model);
  const s = p.h / (box.max.y - box.min.y);
  model.scale.setScalar(s);
  model.position.set(p.x, -box.min.y * s, p.z);
  model.rotation.y = p.yaw;
  model.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return model;
}

function loadTexture(url, onLoad) {
  new THREE.TextureLoader().load(url, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    onLoad(tex);
  });
}
