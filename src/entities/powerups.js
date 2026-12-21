import * as THREE from 'three';
import { CONFIG } from '../config/config.js';

const PU = CONFIG.powerups;
const rand = ([a, b]) => a + Math.random() * (b - a);

// Power-up kinds (classic Kafa Topu / Sports Heads style):
//   'good' (green): helps the player who touched the ball last (collector)
//   'bad' (red trap): curses the collector — avoid hitting red bubbles!
//   'neutral' (yellow): modifies the ball for both players
export const TYPES = {
  big: { icon: '💪', label: 'BIG!', role: 'good', good: true, slot: 'size', value: PU.bigScale },
  fast: { icon: '⚡', label: 'FAST!', role: 'good', good: true, slot: 'speed', value: PU.fastMul },
  jump: { icon: '🚀', label: 'SUPER JUMP!', role: 'good', good: true, slot: 'jump', value: PU.jumpMul },
  fire: { icon: '🔥', label: 'FIRE SMASH!', role: 'good', good: true, slot: 'fire', value: 1 },
  tiny: { icon: '🐜', label: 'TINY!', role: 'bad', good: false, slot: 'size', value: PU.tinyScale },
  slow: { icon: '🐌', label: 'SLOW!', role: 'bad', good: false, slot: 'speed', value: PU.slowMul },
  freeze: { icon: '❄️', label: 'FROZEN!', role: 'bad', good: false, slot: 'freeze', value: 1, time: PU.freezeTime },
  bigBall: { icon: '🏐', label: 'GIANT BALL!', role: 'neutral', good: false, slot: 'size', value: PU.bigBallScale },
  lowGrav: { icon: '🎈', label: 'FLOATY BALL!', role: 'neutral', good: false, slot: 'grav', value: PU.lowGravMul },
  // Hero signature super status icons (not spawned in random bubbles)
  laser: { icon: '🎯', label: 'LASER LOCK!', role: 'good', good: true, slot: 'laser', value: 1.25, bubble: false },
  curve: { icon: '💣', label: 'CANNON CURVE!', role: 'good', good: true, slot: 'curve', value: 1.18, bubble: false },
  zeroG: { icon: '🌙', label: 'ZERO-G!', role: 'good', good: true, slot: 'grav', value: 0.56, bubble: false },
  shield: { icon: '👑', label: 'ROYAL SHIELD!', role: 'good', good: true, slot: 'shield', value: 1, bubble: false },
  wall: { icon: '🛡️', label: 'IRON WALL!', role: 'good', good: true, slot: 'wall', value: 1, bubble: false },
  focus: { icon: '🎯', label: 'FOCUS!', role: 'good', good: true, slot: 'focus', value: 1, bubble: false },
  reach: { icon: '🙌', label: 'LONG ARMS!', role: 'good', good: true, slot: 'reach', value: 1.5, bubble: false },
  knock: { icon: '🥊', label: 'KNOCKBACK!', role: 'good', good: true, slot: 'knock', value: 1, bubble: false },
  burn: { icon: '🌋', label: 'BURN!', role: 'good', good: true, slot: 'burn', value: 1, bubble: false },
  pierce: { icon: '🗡️', label: 'PIERCE!', role: 'good', good: true, slot: 'pierce', value: 1, bubble: false },
  decoy: { icon: '👥', label: 'SPLIT!', role: 'good', good: true, slot: 'decoy', value: 1, bubble: false },
  slip: { icon: '🧊', label: 'SLIPPERY!', role: 'bad', good: false, slot: 'slip', value: 1, bubble: false },
};
const KINDS = Object.keys(TYPES).filter((k) => TYPES[k].bubble !== false);
export const GOOD_COLOR = 0x47c94f;
export const BAD_COLOR = 0xe2445c;
export const NEUTRAL_COLOR = 0xffcc2e;

// Round icon picture (canvas) for a kind: colored bubble with the emoji inside.
const textures = {};
export function iconTexture(kind) {
  if (textures[kind]) return textures[kind];
  const T = TYPES[kind];
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const hexCol = T.role === 'good' ? GOOD_COLOR : T.role === 'bad' ? BAD_COLOR : NEUTRAL_COLOR;
  const col = `#${hexCol.toString(16).padStart(6, '0')}`;
  const grad = g.createRadialGradient(50, 44, 6, 64, 64, 56);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.35, col);
  grad.addColorStop(1, T.role === 'neutral' ? '#e69d00' : col);
  // Green: smooth gold rim. Red: spiky dark-red rim. Yellow: smooth dark-blue + white rim.
  g.beginPath();
  if (T.role === 'bad') {
    for (let i = 0; i <= 24; i++) {
      const r = i % 2 ? 50 : 62;
      const a = (i / 24) * Math.PI * 2;
      g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
    }
  } else {
    g.arc(64, 64, 54, 0, Math.PI * 2);
  }
  g.fillStyle = grad;
  g.fill();
  g.lineWidth = 7;
  g.lineJoin = 'round';
  g.strokeStyle = T.role === 'good' ? '#ffcc2e' : T.role === 'bad' ? '#7a0f1f' : '#14334a';
  g.stroke();
  if (T.role === 'neutral') {
    g.beginPath();
    g.arc(64, 64, 48, 0, Math.PI * 2);
    g.lineWidth = 3;
    g.strokeStyle = '#ffffff';
    g.stroke();
  }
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
    this.every = null; // [min, max] seconds between bubbles, when not the usual
    this.item = null;
    // One bubble for all kinds, there from the start: the first one of a match needs no getting ready.
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: iconTexture(KINDS[0]), transparent: true }));
    this.sprite.visible = false;
    scene.add(this.sprite);
    KINDS.forEach((k, i) => setTimeout(() => iconTexture(k), 3000 + i * 120));
    this.reset();
  }

  reset() {
    this.remove();
    this.timer = this.every ? this.every[0] : PU.firstDelay;
  }

  remove() {
    this.sprite.visible = false;
    this.item = null;
  }

  spawn(kind = KINDS[Math.floor(Math.random() * KINDS.length)]) {
    const { sprite } = this;
    sprite.material.map = iconTexture(kind);
    sprite.visible = true;
    const side = Math.random() < 0.5 ? -1 : 1;
    this.item = { kind, sprite, age: 0, x: side * rand(PU.spawnX), y: rand(PU.spawnY) };
    sprite.position.set(this.item.x, this.item.y, 0.3);
  }

  // Returns { kind, x, y, collector, target } when a bubble is popped this step.
  update(dt, ball, players) {
    if (!this.enabled) return null;
    const it = this.item;
    if (!it) {
      if ((this.timer -= dt) <= 0) { this.spawn(); this.timer = rand(this.every ?? PU.every); }
      return null;
    }
    it.age += dt;
    if (it.age > PU.life) { this.remove(); return null; }
    const y = it.y + Math.sin(it.age * 2.5) * 0.15;
    const hit = Math.hypot(ball.x - it.x, ball.y - y) < ball.radius + PU.radius;
    if (!hit || !ball.lastTouch) return null;

    const T = TYPES[it.kind];
    const collector = ball.lastTouch;
    const dur = T.time ?? PU.duration;
    let target;
    if (T.role === 'neutral') {
      target = ball;
      ball.addEffect(T.slot, it.kind, T.value, dur);
    } else {
      target = collector;
      collector.addEffect(T.slot, it.kind, T.value, T.good ? dur * (1 + collector.mod('bubble')) : dur);
      if (it.kind === 'freeze') collector.vx = 0;
    }
    this.remove();
    return { kind: it.kind, role: T.role, x: it.x, y, collector, target };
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
