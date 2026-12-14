// Fixed-timestep game loop: physics steps at a constant rate,
// rendering gets an interpolation factor (0..1) between the last two steps
// plus the real frame time (for purely visual animation).
export function startLoop(step, render, fixedDt, maxFrameDt) {
  let last = performance.now();
  let acc = 0;

  function frame(now) {
    const frameDt = Math.min((now - last) / 1000, maxFrameDt);
    last = now;
    acc += frameDt;
    while (acc >= fixedDt) {
      step(fixedDt);
      acc -= fixedDt;
    }
    render(acc / fixedDt, frameDt);
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}
