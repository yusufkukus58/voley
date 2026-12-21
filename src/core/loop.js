// Fixed-timestep game loop: physics steps at a constant rate,
// rendering gets an interpolation factor (0..1) between the last two steps
// plus the real frame time (for purely visual animation).
import { noteWork } from './quality.js';

export function startLoop(step, render, fixedDt, maxFrameDt) {
  let last = performance.now();
  let acc = 0;
  const MIN_GAP = 10; // ms: 120 Hz screens draw every second frame, half the work for the phone

  function frame(now) {
    requestAnimationFrame(frame);
    if (now - last < MIN_GAP) return;
    const began = performance.now(); // (now is when the frame started: other work may come before us)
    const elapsed = (now - last) / 1000;
    const frameDt = Math.min(elapsed, maxFrameDt);
    last = now;
    acc += frameDt;
    while (acc >= fixedDt) {
      step(fixedDt);
      acc -= fixedDt;
    }
    render(acc / fixedDt, frameDt, elapsed);
    noteWork(performance.now() - began);
  }

  requestAnimationFrame(frame);
}
