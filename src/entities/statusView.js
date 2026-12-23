import * as THREE from 'three';
import { CONFIG } from '../config/config.js';
import { iconTexture, TYPES } from './powerups.js';

const P = CONFIG.player;

// Shows a player's active power-ups: icon bubbles above the head (blinking
// when about to run out) and an ice block while frozen. Lives in the
// player's root group, so it follows and scales with the player.
export class StatusView {
  constructor(root, player) {
    this.p = player;
    const any = iconTexture(Object.keys(TYPES)[0]); // a picture from the start: getting its first one mid-match means building a shader
    this.icons = [0, 1, 2, 3].map(() => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: any, transparent: true, depthTest: false }));
      s.scale.set(0.55, 0.55, 1);
      s.renderOrder = 3;
      s.visible = false;
      root.add(s);
      return s;
    });
    this.ice = new THREE.Mesh(
      new THREE.BoxGeometry(P.radius * 2.5, P.height * 1.12, P.radius * 2.5),
      new THREE.MeshStandardMaterial({
        color: 0xbfefff, transparent: true, opacity: 0.45, roughness: 0.05, metalness: 0.1, depthWrite: false,
      }),
    );
    this.ice.position.y = P.height * 0.55;
    this.ice.visible = false;
    root.add(this.ice);
    this.t = 0;
  }

  update(dt) {
    this.t += dt;
    const shown = Object.values(this.p.effects).filter((e) => e.kind !== 'freeze');
    this.icons.forEach((s, i) => {
      const e = shown[i];
      s.visible = !!e && (e.t > 1.5 || Math.sin(this.t * 20) > 0);
      if (!e) return;
      if (s.material.map !== iconTexture(e.kind)) {
        s.material.map = iconTexture(e.kind);
      }
      s.position.set((i - (shown.length - 1) / 2) * 0.6, P.height + 0.45 + Math.sin(this.t * 4 + i) * 0.05, 0.5);
    });

    const frozen = this.p.effects.freeze;
    this.ice.visible = !!frozen;
    if (frozen) this.ice.rotation.y = 0.15 * Math.sin(frozen.t * 40) * Math.max(0, 0.4 - frozen.t);
  }
}
