# Blob Volley

3D 1v1 beach volleyball with cute blob characters. Three.js + Vite.

- Modes: tournament, easy / medium / hard bot, 2 players on one keyboard, touch controls
- Super powers per character, power-up bubbles, coins, skins, character upgrades,
  achievements, daily gift, player levels

## Run

```
npm install
npm run dev
```

Build for the web: `npm run build` (output in `dist/`).

Development unlocks the collection by default. Append `?normal` to the local URL to
use the regular profile, onboarding and rewards. Production uses the regular profile.

Run `npm test` for the gameplay regression tests and `npm run balance` for
900 reproducible rallies against a scripted player. The rally simulation omits
hero bonuses, super powers and arena events.

Quick Match also offers Best of Three. Win two five-point games against the same
rival for a gold chest. A live rally continues past the timer in timed matches.

## Controls

Player 1: A / D move, W jump, Space dig / jump / smash, S mini or super.
Hold Space to auto-smash or press again in the air to time the hit. Hold away
from the net when smashing against a jumping blocker to lob the ball.
Settings offers Assist (small positioning corrections in easy quick matches),
Classic and Manual (press again to smash in solo play).
Player 2: arrows move / jump, Enter smash, Down super.
