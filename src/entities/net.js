import * as THREE from 'three';
import { CONFIG } from '../config/config.js';

const C = CONFIG.court;
const NET_BOTTOM = 1.05; // bottom edge of net fabric above the sand

// The net: thin solid rectangle at x = 0 for physics, authentic procedural beach
// volleyball net for visuals (slender posts, antennas, woven mesh, guy-ropes,
// and spring wobble when struck by the ball).
export class Net {
  constructor(scene) {
    // Physics rectangle (X/Y plane).
    this.minX = -C.netThickness / 2;
    this.maxX = C.netThickness / 2;
    this.minY = 0;
    this.maxY = C.netHeight;

    this.group = new THREE.Group();
    this.wobble = 0;
    this.wobbleVel = 0;
    this.hitDir = 1;
    this.buildVisuals();
    scene.add(this.group);
  }

  // Trigger a visible spring shake when the ball bounces off the net.
  hit(dir = 1, strength = 1) {
    this.hitDir = dir >= 0 ? 1 : -1;
    this.wobbleVel += this.hitDir * Math.min(2.2, 0.7 + strength * 0.14);
  }

  update(dt) {
    if (!this.meshGroup) return;
    if (Math.abs(this.wobble) < 0.0005 && Math.abs(this.wobbleVel) < 0.0005) {
      this.wobble = this.wobbleVel = 0;
      this.meshGroup.position.x = 0;
      this.meshGroup.rotation.z = 0;
      return;
    }
    // Damped harmonic spring
    const k = 180;
    const damp = 10;
    const acc = -k * this.wobble - damp * this.wobbleVel;
    this.wobbleVel += acc * dt;
    this.wobble += this.wobbleVel * dt;
    const clamped = Math.max(-0.14, Math.min(0.14, this.wobble));
    this.meshGroup.position.x = clamped * 0.65;
    this.meshGroup.rotation.z = -clamped * 0.12;
  }

  buildVisuals() {
    const halfD = C.depth / 2 + 0.35; // posts sit cleanly outside the sideline
    const postH = C.netHeight + 0.14;

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8a5a32, roughness: 0.75, metalness: 0.05 });
    const collarMat = new THREE.MeshStandardMaterial({ color: 0x2c4a66, roughness: 0.35, metalness: 0.55 });
    const padMat = new THREE.MeshStandardMaterial({ color: 0x2692d4, roughness: 0.55 });
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0xe8dec8, roughness: 0.85 });
    const stakeMat = new THREE.MeshStandardMaterial({ color: 0x5c3a1e, roughness: 0.85 });

    // Ground shadow strip directly under the net so its X = 0 center reads effortlessly.
    const groundShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.32, C.depth + 0.6),
      new THREE.MeshBasicMaterial({ color: 0x1a1208, transparent: true, opacity: 0.16, depthWrite: false }),
    );
    groundShadow.rotation.x = -Math.PI / 2;
    groundShadow.position.y = 0.008;
    this.group.add(groundShadow);

    // Back & front poles: foreground pole is slimmer and subtly lower-profile
    // so from the side-view camera the net reads as a taut volleyball net, never a thick pillar.
    const antTex = makeAntennaTexture();
    const antMat = new THREE.MeshStandardMaterial({ map: antTex, roughness: 0.35 });

    for (const zSign of [-1, 1]) {
      const z = zSign * halfD;
      const isFront = zSign > 0;
      const rTop = isFront ? 0.042 : 0.058;
      const rBot = isFront ? 0.052 : 0.068;

      const post = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, postH, 14), woodMat);
      post.position.set(0, postH / 2, z);
      post.castShadow = !isFront;
      this.group.add(post);

      // Protective lower beach sleeve pad (pro beach volley look)
      const sleeveH = 1.05;
      const sleeve = new THREE.Mesh(
        new THREE.CylinderGeometry(rBot + 0.018, rBot + 0.022, sleeveH, 14),
        isFront ? padMat.clone() : padMat,
      );
      if (isFront) {
        sleeve.material.transparent = true;
        sleeve.material.opacity = 0.72;
      }
      sleeve.position.set(0, sleeveH / 2 + 0.04, z);
      sleeve.castShadow = !isFront;
      this.group.add(sleeve);

      // Metallic cap & net-cable collar rings
      const cap = new THREE.Mesh(new THREE.SphereGeometry(rTop * 1.15, 12, 8), collarMat);
      cap.position.set(0, postH, z);
      this.group.add(cap);

      for (const yRing of [C.netHeight - 0.05, NET_BOTTOM + 0.04]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(rTop + 0.012, 0.014, 8, 16), collarMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(0, yRing, z);
        this.group.add(ring);
      }

      // Red-and-white striped volleyball antenna rising above the sideline edge
      const antH = 0.65;
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, antH, 8), antMat);
      ant.position.set(0, C.netHeight + antH / 2 - 0.14, zSign * (C.depth / 2));
      this.group.add(ant);

      // Angled tension guy-rope from post top to wooden sand stake
      const ropeStart = new THREE.Vector3(0, C.netHeight - 0.08, z);
      const ropeEnd = new THREE.Vector3(0, 0.05, z + zSign * 1.15);
      addRopeSegment(this.group, ropeStart, ropeEnd, 0.01, ropeMat);

      const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.016, 0.24, 8), stakeMat);
      stake.position.set(0, 0.09, z + zSign * 1.15);
      stake.rotation.x = -zSign * 0.35;
      this.group.add(stake);
    }

    // Flexible net body (moves subtly on ball impact)
    this.meshGroup = new THREE.Group();
    const netH = C.netHeight - NET_BOTTOM;
    const netSpan = halfD * 2 - 0.08;
    const netMidY = NET_BOTTOM + netH / 2;

    // Woven transparent rope netting — two ultra-thin angled faces + central plane
    // so the mesh pattern reads clearly even from a nearly head-on camera angle.
    const netTex = makeNetTexture();
    const netMat = new THREE.MeshStandardMaterial({
      map: netTex,
      alphaMap: netTex,
      transparent: true,
      alphaTest: 0.18,
      side: THREE.DoubleSide,
      roughness: 0.85,
      color: 0xffffff,
    });
    const meshPlane = new THREE.Mesh(new THREE.PlaneGeometry(netSpan, netH), netMat);
    meshPlane.rotation.y = Math.PI / 2;
    meshPlane.position.set(0, netMidY, 0);
    this.meshGroup.add(meshPlane);

    // Subtle thin dark-edge mesh frame ribs along Z so depth is crisp from front view
    const cordMat = new THREE.MeshStandardMaterial({ color: 0xeaf4ff, roughness: 0.6 });
    const rowCount = 6;
    for (let i = 1; i < rowCount; i++) {
      const y = NET_BOTTOM + (netH * i) / rowCount;
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, netSpan, 6), cordMat);
      cord.rotation.x = Math.PI / 2;
      cord.position.set(0, y, 0);
      this.meshGroup.add(cord);
    }

    // Crisp bright white top tape band (with vibrant blue trim line like pro beach volley)
    const tapeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e88e5, roughness: 0.4 });
    const topBand = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.13, netSpan), tapeMat);
    topBand.position.set(0, C.netHeight - 0.065, 0);
    topBand.castShadow = true;
    this.meshGroup.add(topBand);

    const topTrim = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.028, netSpan), trimMat);
    topTrim.position.set(0, C.netHeight - 0.065, 0);
    this.meshGroup.add(topTrim);

    // Bottom tape band
    const botBand = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.07, netSpan), tapeMat);
    botBand.position.set(0, NET_BOTTOM + 0.035, 0);
    this.meshGroup.add(botBand);

    // Vertical sideline tape strips on the net at z = ±C.depth/2
    for (const zSign of [-1, 1]) {
      const sideBand = new THREE.Mesh(new THREE.BoxGeometry(0.055, netH, 0.07), tapeMat);
      sideBand.position.set(0, netMidY, zSign * (C.depth / 2));
      this.meshGroup.add(sideBand);
    }

    this.group.add(this.meshGroup);
  }
}

function addRopeSegment(parent, a, b, radius, mat) {
  const dir = b.clone().sub(a);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, dir.length(), 6), mat);
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  parent.add(mesh);
}

// Woven square volleyball netting texture (white cords on transparent background).
function makeNetTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 64, 64);
  g.strokeStyle = '#ffffff';
  g.lineWidth = 7;
  g.strokeRect(3, 3, 58, 58);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 7);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Classic red-and-white alternating volleyball antenna stripes.
function makeAntennaTexture() {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 128;
  const g = c.getContext('2d');
  const stripes = 8;
  const h = c.height / stripes;
  for (let i = 0; i < stripes; i++) {
    g.fillStyle = i % 2 === 0 ? '#e53935' : '#ffffff';
    g.fillRect(0, i * h, c.width, h);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
