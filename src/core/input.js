// Keyboard (and virtual touch) input mapped to per-player actions.
// action is the one big button: jump, dig or smash by context (Player.smartMove).
// The dig keys are optional shortcuts. Player 2 keys are for local 2-player mode.
const BINDINGS = [
  { left: ['KeyA'], right: ['KeyD'], jump: ['KeyW'], dig: ['ShiftLeft', 'KeyE', 'TouchDig'], super: ['KeyS', 'TouchSuper'], action: ['Space', 'TouchAction'] },
  { left: ['ArrowLeft'], right: ['ArrowRight'], jump: ['ArrowUp'], dig: ['ShiftRight', 'Slash', 'ControlRight'], super: ['ArrowDown'], action: ['Enter'] },
];

// Keys whose browser default (scrolling) we block.
const BLOCKED = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space']);

export class Input {
  constructor() {
    this.down = new Set();
    this.pressed = new Set(); // keys pressed since they were last consumed
    this.presses = [0, 0];    // key presses per player since the last takeMash (break the ice)

    window.addEventListener('keydown', (e) => {
      if (e.target?.tagName === 'INPUT') return;
      if (BLOCKED.has(e.code)) e.preventDefault();
      if (!e.repeat) this.press(e.code);
    });
    window.addEventListener('keyup', (e) => this.release(e.code));
    window.addEventListener('blur', () => this.clearAll());
  }

  // Also called by on-screen touch buttons.
  press(code) {
    if (!this.down.has(code)) {
      this.pressed.add(code);
      BINDINGS.forEach((b, i) => { if (Object.values(b).some((codes) => codes.includes(code))) this.presses[i]++; });
    }
    this.down.add(code);
  }

  release(code) {
    this.down.delete(code);
  }

  // How many of their keys a player hit since the last call.
  takeMash(index, singlePlayer = false) {
    const n = this.presses[index] + (index === 0 && singlePlayer ? this.presses[1] : 0);
    this.presses[index] = 0;
    if (index === 0 && singlePlayer) this.presses[1] = 0;
    return n;
  }

  // Action state for player index 0 or 1. action, dig and super are one-shot per press.
  // In single-player mode, player 0 accepts both WASD and Arrow bindings.
  get(index, singlePlayer = false) {
    const b = index === 0 && singlePlayer
      ? {
        left: [...BINDINGS[0].left, ...BINDINGS[1].left],
        right: [...BINDINGS[0].right, ...BINDINGS[1].right],
        jump: [...BINDINGS[0].jump, ...BINDINGS[1].jump],
        dig: [...BINDINGS[0].dig, ...BINDINGS[1].dig],
        super: [...BINDINGS[0].super, ...BINDINGS[1].super],
        action: [...BINDINGS[0].action, ...BINDINGS[1].action],
      }
      : BINDINGS[index];
    const held = (codes) => codes.some((c) => this.down.has(c));
    return {
      left: held(b.left),
      right: held(b.right),
      jump: held(b.jump),
      jumpTap: b.jump.map((c) => this.consume(c)).some(Boolean), // pressed again in the air = tip
      jumpHold: held(b.action), // keep the button down to glide
      actionHold: held(b.action),
      mash: this.takeMash(index, singlePlayer),
      dig: b.dig.some((c) => this.consume(c)),
      super: b.super.some((c) => this.consume(c)),
      touchAction: index === 0 && this.pressed.has('TouchAction'),
      action: b.action.map((c) => this.consume(c)).some(Boolean),
    };
  }

  clearPressed() {
    this.pressed.clear();
    this.presses.fill(0);
  }

  clearAll() {
    this.down.clear();
    this.clearPressed();
  }

  // True once per key press.
  consume(code) {
    const hit = this.pressed.has(code);
    this.pressed.delete(code);
    return hit;
  }
}
