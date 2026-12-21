// Test mode: everything open, coins / chests / cards never run out. It keeps its own save, so the
// real progress stays as it is. On while developing (npm run dev; add ?normal to the address to play
// the real game) and in the phone test app (vite build --mode deneme). The build that gets published
// (npm run build) never has it.
export const TEST = !!(import.meta.env?.DEV || import.meta.env?.MODE === 'deneme')
  && !new URLSearchParams(location.search).has('normal');

export const TEST_COINS = 999999;
export const TEST_CARDS = 999;
export const TEST_CHESTS = 99;
