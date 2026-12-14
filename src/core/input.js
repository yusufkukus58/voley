// Keyboard (and virtual touch) input mapped to per-player actions.
// Player 2 keys are for local 2-player mode.
const BINDINGS = [
  { left: ['KeyA'], right: ['KeyD'], jump: ['KeyW'], smash: ['Space'], super: ['KeyS', 'TouchSuper'], action: ['TouchAction'] },
  { left: ['ArrowLeft'], right: ['ArrowRight'], jump: ['ArrowUp'], smash: ['Enter'], super: ['ArrowDown'], action: [] },
];

// Keys whose browser default (scrolling) we block.
const BLOCKED = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space']);

export class Input {
  constructor() {
    this.down = new Set();
    this.pressed = new Set(); // keys pressed since they were last consumed

    window.addEventListener('keydown', (e) => {
      if (BLOCKED.has(e.code)) e.preventDefault();
      if (!e.repeat) this.press(e.code);
    });
    window.addEventListener('keyup', (e) => this.release(e.code));
    window.addEventListener('blur', () => this.down.clear());
  }

  // Also called by on-screen touch buttons.
  press(code) {
    if (!this.down.has(code)) this.pressed.add(code);
    this.down.add(code);
  }

  release(code) {
    this.down.delete(code);
  }

  // Action state for player index 0 or 1. smash and action are one-shot per press.
  get(index) {
    const b = BINDINGS[index];
    const held = (codes) => codes.some((c) => this.down.has(c));
    return {
      left: held(b.left),
      right: held(b.right),
      jump: held(b.jump),
      smash: b.smash.some((c) => this.consume(c)),
      super: b.super.some((c) => this.consume(c)),
      action: b.action.some((c) => this.consume(c)), // touch: jump or smash by context
    };
  }

  // True once per key press.
  consume(code) {
    const hit = this.pressed.has(code);
    this.pressed.delete(code);
    return hit;
  }
}
