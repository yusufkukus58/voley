// Every tunable number lives here. Units: meters and seconds.
// Physics runs on the X/Y plane (X = across the court, Y = up).
export const CONFIG = {
  physics: {
    fixedDt: 1 / 120,   // simulation step
    maxFrameDt: 0.25,   // clamp after tab switch to avoid a spiral of death
    gravity: -28,
  },

  court: {
    halfWidth: 7.5,     // playable area spans -halfWidth..+halfWidth
    netHeight: 2.8,
    netThickness: 0.16,
    depth: 5,           // visual only (Z extent of the court lines)
    sandTileSize: 10,   // meters covered by one repeat of the sand texture
    // Score painted on the wooden sign: board center (x, y) and size as fractions
    // of the sign model, dz = meters in front of it.
    sign: { x: 0.5, y: 0.7, width: 0.62, height: 0.3, dz: 0.02 },
  },

  // GLB file names in public/models (without .glb).
  models: {
    ball: 'ball',
    ballGold: 'ball_gold',
    net: 'net',
    trophy: 'trophy',
  },

  // Playable characters: id, GLB, name shown in the HUD, team color, title,
  // stats 1..5 (all add up to 9, so nobody is simply better).
  blobs: [
    { id: 'blue', model: 'player_blue', name: 'BLUE', color: 0x3fa9e0, title: 'ALL-ROUNDER', stats: { speed: 3, jump: 3, power: 3 }, super: 'giant' },
    { id: 'orange', model: 'player_orange', name: 'ORANGE', color: 0xf39a2b, title: 'SPEEDSTER', stats: { speed: 5, jump: 2, power: 2 }, super: 'turbo' },
    { id: 'pink', model: 'player_pink', name: 'PINK', color: 0xf26fa8, title: 'HIGH FLYER', stats: { speed: 2, jump: 5, power: 2 }, super: 'rocket' },
    { id: 'green', model: 'player_green', name: 'GREEN', color: 0x5cb85c, title: 'POWER HITTER', stats: { speed: 2, jump: 2, power: 5 }, super: 'fireball' },
    { id: 'purple', model: 'player_purple', name: 'PURPLE', color: 0x9467d8, title: 'TRICKSTER', stats: { speed: 4, jump: 2, power: 3 }, super: 'freezeRay' },
    { id: 'yellow', model: 'player_yellow', name: 'YELLOW', color: 0xf2c218, title: 'BOUNCER', stats: { speed: 3, jump: 4, power: 2 }, super: 'shrinkRay' },
  ],
  // Each stat point above/below 3 changes move speed / jump speed / smash speed by this much.
  statStep: { speed: 0.05, jump: 0.035, power: 0.06 },

  // Arenas: backdrop picture plus matching light. Colors are hex, intensities plain numbers.
  //   sky: fog/background color near the horizon   sand: tint multiplied onto the sand
  //   hemi: [sky light, ground light, intensity]   sun: [color, intensity, x, y, z]
  arenas: [
    { id: 'day', name: 'DAY', texture: 'textures/bg_day.jpg', sky: 0x8fd3ff, sand: 0xffffff,
      hemi: [0xffffff, 0xd8b97a, 1.3], sun: [0xfff4e0, 2.4, -6, 14, 10], env: 0.5 },
    { id: 'sunset', name: 'SUNSET', texture: 'textures/bg_sunset.jpg', sky: 0xf2a77e, sand: 0xffd3b8,
      hemi: [0xffd0b0, 0xa8735a, 1.1], sun: [0xff9a55, 2.6, -9, 6, 9], env: 0.4 },
    { id: 'night', name: 'NIGHT', texture: 'textures/bg_night.jpg', sky: 0x233a6b, sand: 0xb4aed2,
      hemi: [0xa9bcff, 0x6a5a48, 1.05], sun: [0xd6e2ff, 1.9, 5, 14, 8], env: 0.35 },
  ],

  // Background scenery: model, position (x, z), height, yaw. Visual only.
  props: [
    { model: 'palm_tree', x: -11, z: -7, h: 6.5, yaw: 0.4 },
    { model: 'palm_tree', x: 12.5, z: -9, h: 7, yaw: 2.2 },
    { model: 'beach_umbrella', x: -7.5, z: -6.5, h: 2.8, yaw: 0 },
    { model: 'beach_chair', x: -6, z: -6, h: 1.1, yaw: 0.5 },
    { model: 'cooler_box', x: 6.2, z: -5.5, h: 0.7, yaw: -0.4 },
    { model: 'surfboard', x: 8.6, z: -6.5, h: 2.3, yaw: 0.3 },
    { model: 'sand_castle', x: 3.2, z: -7, h: 1, yaw: 0.2 },
    { model: 'scoreboard', x: -2.8, z: -10, h: 2.6, yaw: Math.PI / 2 },
  ],

  // Painted sky/sea picture behind the beach.
  backdrop: {
    z: -45,
    width: 150,
    horizonV: 0.755,    // horizon line, as a fraction from the picture's top
    horizonY: 2.5,      // world height where that line is placed
  },

  rules: {
    countdown: 3,       // seconds of 3-2-1 before a match
    winScore: 10,       // first to this many points wins
    pointPause: 1.4,    // seconds between a point and the next serve
  },

  smash: {
    reach: 1.9,         // max distance from head top to ball center (generous on purpose)
    buffer: 0.18,       // an early press keeps trying this long before it counts as a miss
    cooldown: 0.45,
    speed: 20,
    airLift: 2.2,       // subtle hang/pop on aerial spike
    // Landing spot past the net, picked by the direction held while smashing:
    // [held away from net, nothing held, held toward net].
    aimX: [5.8, 3.6, 1.6],
    netClear: 0.3,      // extra height an arc keeps over the net top
    spikeClear: 0.15,   // a spike is only used if it passes the net by this much
    fallbackAngle: 0.8, // radians, used when the target is out of reach
    ignoreTime: 0.2,    // ball passes through the smasher for this long
    hitStop: 0.06,      // game freezes this long on a smash contact (impact feel)
    hotTime: 0.9,       // seconds a smashed ball leaves a fiery trail
  },

  dig: {
    reach: 1.75,        // generous reflex reach around the player
    buffer: 0.16,       // early press buffer
    cooldown: 0.48,
    diveSpeed: 9.5,     // horizontal dive lunge burst when moving on the ground
    passVy: 13.5,       // high controlled volleyball bump pass
    passVx: 3.0,        // gentle forward set toward the net
    lobVx: 6.2,         // higher lob over the net when holding toward the net
    ignoreTime: 0.16,
  },

  player: {
    radius: 0.8,        // collision capsule; matches the round blob models
    height: 1.75,       // models are scaled to this height
    modelYaw: 0.95,     // radians turned from camera toward the net (3/4 view)
    lookAtBall: 0.08,   // extra yaw per meter the ball is away (max 0.4)
    startX: 3.7,        // distance from the net at spawn
    moveSpeed: 7.5,
    groundAccel: 70,
    airAccel: 40,
    jumpVelocity: 12,
  },

  // Procedural animation of the (unrigged) player models.
  anim: {
    jumpStretch: [0.8, 1.25], // [scaleX, scaleY]
    landSquash: [1.3, 0.7],
    bonkSquash: [1.15, 0.85], // ball bounced off the head
    squashRecover: 10,        // higher = snaps back faster
    moveLean: 0.15,           // radians of lean at full speed
    breathe: 0.03,            // idle scale wobble
    breatheSpeed: 3.5,
    hopHeight: 0.12,          // little hops while running
    hopSpeed: 14,
    smashTime: 0.34,          // wind-up + strike + recover
    digTime: 0.32,            // forearm bump / dive duration
    flipTime: 0.4,            // unused legacy constant kept for config stability
    smashWindup: 0.42,        // lean back (radians)
    smashStrike: 0.68,        // lean into the hit (radians)
  },

  ball: {
    radius: 0.42,
    gravityScale: 0.5,  // ball floats more than players
    maxSpeed: 22,
    groundBounce: 0.7,
    groundFriction: 0.85,
    wallBounce: 0.9,
    netBounce: 0.6,
    playerBounce: 0.9,
    hardHitSpeed: 14,   // an incoming ball faster than this (e.g. a smash) ...
    hardHitBounce: 0.3, // ... bounces off a player this softly: hard to return
    minHitSpeed: 7,     // every touch pops the ball at least this fast
    spawnHeight: 6.5,
    serveHold: 0.8,     // ball hangs still this long before each serve drops
    assistVx: 3.5,      // headers going up get at least this much speed toward the net...
    assist: 0.7,        // ...blended in this strongly (0 = off, 1 = exact)
    trailSpeed: 13,     // faster than this leaves a trail
    // Modes that show where the ball will land (phones get it one level higher).
    ringModes: ['easy', 'demo'],
    ringModesTouch: ['easy', 'medium', 'demo'],
    hotMaxSpeed: 30,    // speed cap while a smash is fresh (strong smashes go past maxSpeed)
  },

  // AI opponent levels.
  //   reaction: seconds between re-reads of the ball   error: landing guess noise (m)
  //   pace: share of time it actually moves             jump/smash: chance per incoming ball
  //   blunder: chance per incoming ball to misread it badly (gives the player points)
  //   offset: stands this far behind the landing spot so headers go forward
  bot: {
    easy: { reaction: 0.32, error: 0.9, pace: 0.72, jump: 0.38, smash: 0.42, dig: 0.15, blunder: 0.24, offset: 0.35, smashMul: 0.84 },
    medium: { reaction: 0.2, error: 0.5, pace: 0.88, jump: 0.65, smash: 0.72, dig: 0.4, blunder: 0.12, offset: 0.45, smashMul: 0.94 },
    hard: { reaction: 0.11, error: 0.22, pace: 1, jump: 0.92, smash: 0.95, dig: 0.75, blunder: 0.04, offset: 0.5, smashMul: 1 },
    blunderError: 1.8,  // meters a blunder misses by
    spikeZone: 4.5,     // bots spike from mid-court to the net
    predictTime: 3,     // seconds of ball flight it simulates ahead
  },

  camera: {
    fov: 38,
    viewTop: 8.2,       // world heights kept on screen
    viewBottom: -0.5,
    tilt: 0.8,          // camera sits this much above its look-at point
    sideMargin: 0.4,    // extra width kept visible beyond the walls
    fogStart: 25,       // fog begins this far past the court center
    fogEnd: 80,
  },

  // Automatic quality drop on slow devices (see view.js).
  quality: {
    minFps: 45,         // below this (averaged) quality steps down
    checkEvery: 2,      // seconds per measurement
    warmupChecks: 1,    // measurements ignored right after loading
    lowPixelRatio: 0.75, // render resolution at the lowest step
  },

  // Coins earned after each match: (played + perPoint × your points + win bonus) × level.
  coins: {
    played: 15,
    perPoint: 2,
    win: 35,
    levelMult: { easy: 1, medium: 1.5, hard: 2.2, '2p': 0.5 },
    tournament: 300,  // extra for winning the whole tournament
  },

  // Player level: XP after each match vs a bot; next level needs base + step * (level - 1).
  xp: { played: 20, perPoint: 4, win: 30, base: 100, step: 60, levelUpCoins: 100 },

  // Character upgrades bought with coins: each level adds statBonus to every stat.
  // Bots copy a share of your level (rivalShare by bot level).
  upgrades: { cost: [250, 500, 900, 1500], statBonus: 0.5, rivalShare: { easy: 0, medium: 0.5, hard: 1 } },

  // Daily gift by day of the streak (missing a day starts over).
  daily: [50, 75, 100, 150, 200, 250, 400],

  // Achievements: count reaches each tier -> coins. Counted only in matches vs bots.
  achievements: [
    { id: 'points', icon: '🏐', name: 'POINT MACHINE', desc: 'Score points', tiers: [25, 150, 600], coins: [50, 150, 400] },
    { id: 'wins', icon: '🏆', name: 'WINNER', desc: 'Win matches', tiers: [3, 15, 50], coins: [75, 200, 500] },
    { id: 'smashes', icon: '💥', name: 'SMASH KING', desc: 'Smash the ball', tiers: [20, 150, 600], coins: [50, 150, 400] },
    { id: 'supers', icon: '⭐', name: 'SUPERSTAR', desc: 'Use your super power', tiers: [5, 40, 150], coins: [50, 150, 400] },
    { id: 'bubbles', icon: '🫧', name: 'BUBBLE POPPER', desc: 'Pop power-up bubbles', tiers: [10, 60, 250], coins: [50, 150, 400] },
    { id: 'hardWins', icon: '🤖', name: 'BOT BREAKER', desc: 'Beat the HARD bot', tiers: [1, 5, 20], coins: [100, 300, 800] },
    { id: 'flawless', icon: '🛡️', name: 'FLAWLESS', desc: 'Win without losing a point', tiers: [1, 3, 10], coins: [150, 400, 1000] },
    { id: 'champion', icon: '👑', name: 'CHAMPION', desc: 'Win a tournament', tiers: [1, 3, 10], coins: [150, 400, 1000] },
  ],

  // Tournament: three bots in a row, shorter rounds.
  tournament: {
    levels: ['easy', 'medium', 'hard'],
    winScore: 7,
  },

  // Character super powers. The power bar fills on touches and smashes (and
  // slowly by itself); when full, the super key (S / Down arrow / SUPER button)
  // fires it. effects: [kind, target ('self'|'rival'), value, seconds].
  supers: {
    fillTouch: 0.1,
    fillSmash: 0.18,
    fillDig: 0.08,
    fillPerSecond: 0.012,
    giant: { name: 'GIANT', icon: '💪', desc: 'Grow huge & wide reach', effects: [['big', 'self', 1.5, 6]] },
    turbo: { name: 'TURBO', icon: '⚡', desc: 'Super speed & jump boost', effects: [['fast', 'self', 1.7, 6], ['jump', 'self', 1.15, 6]] },
    rocket: { name: 'ROCKET JUMP', icon: '🚀', desc: 'Sky-high super jumps', effects: [['jump', 'self', 1.45, 6]] },
    fireball: { name: 'FIREBALL', icon: '🔥', desc: 'Blazing power smashes', effects: [['fire', 'self', 1, 6]] },
    freezeRay: { name: 'FREEZE RAY', icon: '❄️', desc: 'Freeze rival for 2.6s', effects: [['freeze', 'rival', 1, 2.6]] },
    shrinkRay: { name: 'SHRINK RAY', icon: '🐜', desc: 'Shrink rival for 6s', effects: [['tiny', 'rival', 0.62, 6]] },
  },

  // Power-ups (classic Kafa Topu / Sports Heads style): bubbles float over the court.
  // Whoever touched the ball last triggers it: green helps them, red curses them,
  // yellow modifies the ball for everyone. Effects last `duration` seconds.
  powerups: {
    firstDelay: 6,          // seconds into a match before the first bubble
    every: [7, 12],         // random wait between bubbles
    life: 10,               // a bubble nobody hits disappears after this
    radius: 0.6,
    spawnX: [1.6, 6],       // distance from the net
    spawnY: [3.2, 4.8],
    duration: 7,
    freezeTime: 2.2,
    bigScale: 1.3,          // BIG: collector grows (more reach, bigger block)
    tinyScale: 0.72,        // TINY: collector shrinks (red trap)
    fastMul: 1.4,           // FAST: collector moves faster
    slowMul: 0.6,           // SLOW: collector moves slower (red trap)
    jumpMul: 1.2,           // JUMP: collector jumps higher
    fireMul: 1.3,           // FIRE: collector's smashes fly faster and burn
    bigBallScale: 1.55,     // GIANT BALL: ball grows for everyone (yellow)
    lowGravMul: 0.55,       // FLOATY BALL: ball floats with lower gravity (yellow)
  },

  // End-of-match trophy ceremony (see ceremony.js).
  ceremony: {
    trophyHeight: 1.5,
    riseTime: 0.7,      // trophy grows out of the sand this long
    spinSpeed: 1.6,     // trophy turns (radians/s)
    juggleHeight: 1.4,  // gold ball bounce height above the winner's head
    juggleTime: 0.7,    // seconds per bounce
    confettiEvery: 0.6,
  },

  fx: {
    shakeDecay: 7,      // screen shake fades at this rate
    smashShake: 0.18,   // meters of camera jitter
    pointShake: 0.12,
    maxParticles: 300,
  },

  colors: {
    sky: 0x8fd3ff,
    sand: 0xf2d49b,
    dust: 0xe8cf9a,
    line: 0xffffff,
    net: 0xffffff,
    post: 0x6b4a2b,
    ball: 0xffd93b,
    spark: 0xffb02e,
    gold: 0xffd23b,
  },
};
