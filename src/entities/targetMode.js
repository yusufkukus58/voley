import * as THREE from 'three';
import { CONFIG } from '../config/config.js';

// 30-second solo Target Smash mini-game: glowing 3D bullseye rings spawn on the rival side;
// hitting them with the ball awards instant combo hits & coins!
export class TargetPractice {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.visible = false;

    const outer = new THREE.Mesh(
      new THREE.TorusGeometry(0.78, 0.11, 12, 28),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.35, roughness: 0.3 }),
    );
    const inner = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.09, 10, 24),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }),
    );
    const bull = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 14, 10),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.5, roughness: 0.2 }),
    );
    this.group.add(outer, inner, bull);
    scene.add(this.group);

    this.active = false;
    this.hits = 0;
    this.x = 3.6;
    this.y = 3.2;
    this.t = 0;
  }

  start() {
    this.active = true;
    this.hits = 0;
    this.t = 0;
    this.group.visible = true;
    this.respawn();
  }

  stop() {
    this.active = false;
    this.group.visible = false;
  }

  respawn() {
    this.x = 1.8 + Math.random() * 4.8;
    this.y = 1.7 + Math.random() * 3.1;
    this.group.position.set(this.x, this.y, 0);
    this.group.scale.setScalar(0.2);
  }

  // Capture the actual impact before moving the ring.
  update(dt, ball) {
    if (!this.active) return false;
    this.t += dt;
    const s = Math.min(1, this.group.scale.x + dt * 5);
    this.group.scale.setScalar(s);
    const bobY = this.y + Math.sin(this.t * 3.2) * 0.28;
    this.group.position.set(this.x, bobY, 0);
    this.group.rotation.y = Math.sin(this.t * 2) * 0.35;

    if (Math.hypot(ball.x - this.x, ball.y - bobY) < ball.radius + 0.85) {
      const hit = { x: this.x, y: bobY };
      this.hits++;
      this.respawn();
      // Gently feed a fresh high toss back to Player 1 so the mini-game flows non-stop!
      ball.reset(-CONFIG.player.startX);
      ball.hold = 0;
      ball.x = ball.prevX = -CONFIG.player.startX + (Math.random() - 0.5) * 1.4;
      ball.y = ball.prevY = 5.4;
      ball.vx = 0.8;
      ball.vy = 1.5;
      ball.hot = 0;
      ball.curve = 0;
      return hit;
    }
    return false;
  }
}
