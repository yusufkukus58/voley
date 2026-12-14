import * as THREE from 'three';
import { CONFIG } from '../config/config.js';

const PU = CONFIG.powerups;
const rand = ([a, b]) => a + Math.random() * (b - a);

// Power-up kinds. good: helps the collector; otherwise a curse on the rival.
// slot: the player effect it sets (one per slot; newer replaces older).
export const TYPES = {
  big: { icon: '💪', label: 'BIG!', good: true, slot: 'size', value: PU.bigScale },
  fast: { icon: '⚡', label: 'FAST!', good: true, slot: 'speed', value: PU.fastMul },
  jump: { icon: '🚀', label: 'SUPER JUMP!', good: true, slot: 'jump', value: PU.jumpMul },
  fire: { icon: '🔥', label: 'FIRE SMASH!', good: true, slot: 'fire', value: 1 },
  tiny: { icon: '🐜', label: 'TINY!', good: false, slot: 'size', value: PU.tinyScale },
  slow: { icon: '🐌', label: 'SLOW!', good: false, slot: 'speed', value: PU.slowMul },
  freeze: { icon: '❄️', label: 'FROZEN!', good: false, slot: 'freeze', value: 1, time: PU.freezeTime },
};
const KINDS = Object.keys(TYPES);
export const GOOD_COLOR = 0x47c94f;
export const BAD_COLOR = 0xe2445c;

// Round icon picture (canvas) for a kind: colored bubble with the emoji inside.
const textures = {};
export function iconTexture(kind) {
  if (textures[kind]) return textures[kind];
  const T = TYPES[kind];
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const col = `#${(T.good ? GOOD_COLOR : BAD_COLOR).toString(16).padStart(6, '0')}`;
  const grad = g.createRadialGradient(50, 44, 6, 64, 64, 56);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.35, col);
  grad.addColorStop(1, col);
  // Rewards: smooth gold rim. Attacks on the rival: spiky dark-red rim.
  g.beginPath();
  if (T.good) {
    g.arc(64, 64, 54, 0, Math.PI * 2);
  } else {
    for (let i = 0; i <= 24; i++) {
      const r = i % 2 ? 50 : 62;
      const a = (i / 24) * Math.PI * 2;
      g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
    }
  }
  g.fillStyle = grad;
  g.fill();
  g.lineWidth = 7;
  g.lineJoin = 'round';
  g.strokeStyle = T.good ? '#ffcc2e' : '#7a0f1f';
  g.stroke();
  g.font = '62px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(T.icon, 64, 70);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return (textures[kind] = tex);
}

// Bubbles floating over the court. One at a time; the ball pops it and the
// player who touched the ball last collects it.
export class PowerUps {
  constructor(scene) {
    this.scene = scene;
    this.enabled = true;
    this.item = null;
    this.reset();
  }

  reset() {
    this.remove();
    this.timer = PU.firstDelay;
  }

  remove() {
    if (this.item) this.scene.remove(this.item.sprite);
    this.item = null;
  }

  spawn(kind = KINDS[Math.floor(Math.random() * KINDS.length)]) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: iconTexture(kind), transparent: true }));
    const side = Math.random() < 0.5 ? -1 : 1;
    this.item = { kind, sprite, age: 0, x: side * rand(PU.spawnX), y: rand(PU.spawnY) };
    sprite.position.set(this.item.x, this.item.y, 0.3);
    this.scene.add(sprite);
  }

  // Returns { kind, x, y, collector, target } when a bubble is popped this step.
  update(dt, ball, players) {
    if (!this.enabled) return null;
    const it = this.item;
    if (!it) {
      if ((this.timer -= dt) <= 0) { this.spawn(); this.timer = rand(PU.every); }
      return null;
    }
    it.age += dt;
    if (it.age > PU.life) { this.remove(); return null; }
    const y = it.y + Math.sin(it.age * 2.5) * 0.15;
    const hit = Math.hypot(ball.x - it.x, ball.y - y) < CONFIG.ball.radius + PU.radius;
    if (!hit || !ball.lastTouch) return null;

    const T = TYPES[it.kind];
    const collector = ball.lastTouch;
    const target = T.good ? collector : players.find((p) => p !== collector);
    target.addEffect(T.slot, it.kind, T.value, T.time ?? PU.duration);
    if (it.kind === 'freeze') target.vx = 0;
    this.remove();
    return { kind: it.kind, x: it.x, y, collector, target };
  }

  // Pop-in, gentle bob, blink before it disappears.
  render() {
    const it = this.item;
    if (!it) return;
    const grow = Math.min(1, it.age / 0.35);
    const s = PU.radius * 2.3 * (grow < 1 ? 1.2 * grow - 0.2 * grow * grow * grow : 1 + 0.05 * Math.sin(it.age * 6));
    it.sprite.scale.set(s, s, 1);
    it.sprite.position.set(it.x, it.y + Math.sin(it.age * 2.5) * 0.15, 0.3);
    it.sprite.visible = PU.life - it.age > 2 || Math.sin(it.age * 25) > 0;
  }
}
