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
  },

  // GLB file names in public/models (without .glb).
  models: {
    ball: 'ball',
    ballGold: 'ball_gold',
    ballFire: 'ball_fire',
    ballIce: 'ball_ice',
    ballNeon: 'ball_neon',
    ballGalaxy: 'ball_galaxy',
    ballSakura: 'ball_sakura',
    ballPlasma: 'ball_plasma',
    podium: 'podium',
    trophy: 'trophy',
  },

  // Rarity metadata for characters & chest cards.
  rarities: {
    common: { name: 'COMMON', color: '#8fa3b8' },
    rare: { name: 'RARE', color: '#38bdf8' },
    epic: { name: 'EPIC', color: '#c084fc' },
    legendary: { name: 'LEGENDARY', color: '#fbbf24' },
  },

  // Playable characters (24: 3 Common starters + 5 Rare + 9 Epic + 7 Legendary).
  // Every hero has its own unique signature Super Power!
  blobs: [
    // Common starters (unlocked from the start)
    { id: 'blue', model: 'player_blue', name: 'BLUE', color: 0x3fa9e0, title: 'ALL-ROUNDER', rarity: 'common', price: 0, stats: { speed: 3, jump: 3, power: 3 }, super: 'giant' },
    { id: 'orange', model: 'player_orange', name: 'ORANGE', color: 0xf39a2b, title: 'SPEEDSTER', rarity: 'common', price: 0, stats: { speed: 5, jump: 2, power: 2 }, super: 'turbo' },
    { id: 'pink', model: 'player_pink', name: 'PINK', color: 0xf26fa8, title: 'HIGH FLYER', rarity: 'common', price: 0, stats: { speed: 2, jump: 5, power: 2 }, super: 'rocket' },
    // Rare
    { id: 'panda', model: 'player_panda', name: 'PANDA', color: 0x4caf50, title: 'BAMBOO BOUNCE', rarity: 'rare', price: 260, stats: { speed: 3, jump: 4, power: 3 }, super: 'bambooBounce' },
    { id: 'ninja', model: 'player_ninja', name: 'NINJA', color: 0x2f4374, title: 'SHADOW', rarity: 'rare', price: 280, stats: { speed: 5, jump: 3, power: 2 }, super: 'shadowDash' },
    { id: 'robot', model: 'player_robot', name: 'CYBER', color: 0x29b6f6, title: 'ROBO SPIKER', rarity: 'rare', price: 280, stats: { speed: 3, jump: 3, power: 4 }, super: 'laserLock' },
    { id: 'pirate', model: 'player_pirate', name: 'CAPTAIN', color: 0x26a69a, title: 'SEA ROGUE', rarity: 'rare', price: 280, stats: { speed: 4, jump: 3, power: 3 }, super: 'cannonCurve' },
    { id: 'fox', model: 'player_fox', name: 'FOXY', color: 0xf57c1f, title: 'SLY THIEF', rarity: 'rare', price: 300, stats: { speed: 5, jump: 3, power: 2 }, super: 'foxTheft' },
    // Epic
    { id: 'shark', model: 'player_shark', name: 'SHARK', color: 0x0288d1, title: 'TIDAL CRUSHER', rarity: 'epic', price: 500, stats: { speed: 4, jump: 3, power: 4 }, super: 'tidalWave' },
    { id: 'cowboy', model: 'player_cowboy', name: 'COWBOY', color: 0xc2783a, title: 'GOLDEN LASSO', rarity: 'epic', price: 520, stats: { speed: 4, jump: 4, power: 3 }, super: 'lassoPull' },
    { id: 'yeti', model: 'player_yeti', name: 'YETI', color: 0x76c7f2, title: 'FROST GIANT', rarity: 'epic', price: 520, stats: { speed: 2, jump: 4, power: 5 }, super: 'freezeRay' },
    { id: 'wizard', model: 'player_wizard', name: 'WIZARD', color: 0x7e57c2, title: 'ARCANE', rarity: 'epic', price: 520, stats: { speed: 3, jump: 5, power: 3 }, super: 'arcaneWarp' },
    { id: 'astronaut', model: 'player_astronaut', name: 'ASTRO', color: 0x78909c, title: 'STAR LEAPER', rarity: 'epic', price: 520, stats: { speed: 3, jump: 5, power: 3 }, super: 'zeroG' },
    { id: 'alien', model: 'player_alien', name: 'ALIEN', color: 0x84cc16, title: 'COSMIC BEAM', rarity: 'epic', price: 540, stats: { speed: 4, jump: 4, power: 3 }, super: 'ufoBeam' },
    { id: 'phantom', model: 'player_phantom', name: 'PHANTOM', color: 0x38bdf8, title: 'GHOST BLOB', rarity: 'epic', price: 550, stats: { speed: 5, jump: 4, power: 2 }, super: 'ghostBall' },
    { id: 'bee', model: 'player_bee', name: 'BUZZY', color: 0xffb300, title: 'HONEY WINGS', rarity: 'epic', price: 560, stats: { speed: 5, jump: 4, power: 2 }, super: 'honeyTrap' },
    { id: 'penguin', model: 'player_penguin', name: 'PENGU', color: 0x2f9fd8, title: 'ICE SLIDER', rarity: 'epic', price: 560, stats: { speed: 4, jump: 3, power: 4 }, super: 'iceSlide' },
    // Legendary
    { id: 'dragon', model: 'player_dragon', name: 'DRAGON', color: 0xef5350, title: 'INFERNO', rarity: 'legendary', price: 850, stats: { speed: 4, jump: 3, power: 5 }, super: 'meteor' },
    { id: 'king', model: 'player_king', name: 'KING', color: 0xf9a825, title: 'ROYALTY', rarity: 'legendary', price: 850, stats: { speed: 4, jump: 4, power: 4 }, super: 'royalShield' },
    { id: 'knight', model: 'player_knight', name: 'KNIGHT', color: 0x90a4ae, title: 'PALADIN', rarity: 'legendary', price: 850, stats: { speed: 3, jump: 4, power: 5 }, super: 'ironWall' },
    { id: 'samurai', model: 'player_samurai', name: 'SAMURAI', color: 0xd32f2f, title: 'BLADE MASTER', rarity: 'legendary', price: 880, stats: { speed: 5, jump: 3, power: 4 }, super: 'lightningCut' },
    { id: 'dino', model: 'player_dino', name: 'DINO', color: 0x22c55e, title: 'REX STOMP', rarity: 'legendary', price: 880, stats: { speed: 3, jump: 4, power: 5 }, super: 'quakeRoar' },
    { id: 'zeus', model: 'player_zeus', name: 'ZEUS', color: 0x0ea5e9, title: 'THUNDER GOD', rarity: 'legendary', price: 920, stats: { speed: 4, jump: 4, power: 5 }, super: 'thunderStrike' },
    { id: 'cupcake', model: 'player_cupcake', name: 'CAKE KING', color: 0xff5f97, title: 'SWEET TYRANT', rarity: 'legendary', price: 920, stats: { speed: 3, jump: 5, power: 5 }, super: 'creamBomb' },
  ],
  // Each stat point above/below 3 changes move speed / jump speed / smash speed by this much.
  statStep: { speed: 0.05, jump: 0.05, power: 0.06 },

  // Arenas: 3 classic beach times + 5 themed worlds (with Stadium Coin Multipliers!).
  // ARENA ROAD: each one opens at `trophies`; the first time it opens it pays `gift` (Trophy Road panel).
  arenas: [
    { id: 'day', trophies: 0, name: 'BEACH', theme: 'beach', coinMul: 1.0, texture: 'textures/bg_day.jpg', sky: 0x8fd3ff, sand: 0xffffff,
      hemi: [0xffffff, 0xd8b97a, 1.3], sun: [0xfff4e0, 2.4, -6, 14, 10], env: 0.5 },
    { id: 'cove', trophies: 0, name: 'PIRATE COVE', theme: 'cove', coinMul: 1.0, texture: 'textures/bg_pirate.jpg', sky: 0x68ccff, sand: 0xffdcad,
      hemi: [0xfff5ee, 0xffc897, 1.1], sun: [0xfff1dc, 2.15, -6, 14, 10], env: 0.55 },
    { id: 'sunset', trophies: 40, gift: { coins: 150 }, name: 'SUNSET', theme: 'beach', coinMul: 1.1, texture: 'textures/bg_sunset.jpg', sky: 0xf2a77e, sand: 0xffd3b8,
      hemi: [0xffd0b0, 0xa8735a, 1.1], sun: [0xff9a55, 2.6, -9, 6, 9], env: 0.4 },
    { id: 'night', trophies: 120, gift: { chest: 'bronze', coins: 100 }, name: 'NIGHT', theme: 'beach', coinMul: 1.2, texture: 'textures/bg_night.jpg', sky: 0x233a6b, sand: 0xb4aed2,
      hemi: [0xa9bcff, 0x6a5a48, 1.05], sun: [0xd6e2ff, 1.9, 5, 14, 8], env: 0.35 },
    { id: 'ice', trophies: 250, gift: { chest: 'gold' }, name: 'GLACIER', theme: 'ice', coinMul: 1.3, texture: 'textures/bg_ice.jpg', horizonV: 0.86, sky: 0x7dd3fc, sand: 0xe6f4ff,
      hemi: [0xe0f7ff, 0x9ec5e8, 1.4], sun: [0xf0f9ff, 2.3, -5, 15, 10], env: 0.65 },
    { id: 'volcano', trophies: 450, gift: { chest: 'gold', coins: 250 }, name: 'VOLCANO', theme: 'volcano', coinMul: 1.5, texture: 'textures/bg_volcano.jpg', horizonV: 0.95, sky: 0xd96b38, sand: 0x70514a,
      hemi: [0xffb07c, 0x45221c, 1.2], sun: [0xff8c42, 2.5, 7, 11, 9], env: 0.45 },
    { id: 'neon', trophies: 750, gift: { chest: 'mega' }, name: 'NEON', theme: 'neon', coinMul: 1.7, texture: 'textures/bg_neon.jpg', horizonV: 0.95, sky: 0x161238, sand: 0x28325c,
      hemi: [0x88ccff, 0x221644, 1.15], sun: [0xd4e8ff, 1.9, 0, 16, 10], env: 0.6 },
    { id: 'space', trophies: 1150, gift: { chest: 'mega', coins: 500 }, name: 'SPACE', theme: 'space', coinMul: 1.8, gravMul: 0.84, texture: 'textures/bg_space.jpg', horizonV: 0.88, sky: 0x0b102c, sand: 0x8e9bb8,
      hemi: [0xbcd4ff, 0x362859, 1.3], sun: [0xdbeafe, 2.2, -6, 15, 10], env: 0.65 },
    { id: 'dojo', trophies: 1700, gift: { chest: 'mega', count: 2, coins: 800 }, name: 'DOJO', theme: 'dojo', coinMul: 1.9, texture: 'textures/bg_dojo.jpg', horizonV: 0.90, sky: 0xf9b4c4, sand: 0xd9c2a3,
      hemi: [0xffe4ec, 0x7c5a46, 1.35], sun: [0xfff0db, 2.35, -7, 13, 10], env: 0.55 },
    { id: 'candy', trophies: 2400, gift: { chest: 'mega', count: 2, coins: 1200 }, name: 'CANDY LAND', theme: 'candy', coinMul: 2.0, texture: 'textures/bg_candy.jpg', horizonV: 0.80, sky: 0xffc1de, sand: 0xffc6ea,
      hemi: [0xfff0fa, 0xe8a0c0, 1.35], sun: [0xfff3e0, 2.3, -6, 14, 10], env: 0.6 },
  ],

  // Background scenery by arena theme: model, position (x, z), height, yaw. Visual only.
  props: [
    { theme: 'beach', model: 'palm_tree', x: -11.6, z: -6, h: 6.5, yaw: 0.4 },
    { theme: 'beach', model: 'palm_tree', x: 12, z: -6, h: 7, yaw: 2.2 },
    { theme: 'beach', model: 'beach_umbrella', x: -7.5, z: -6.5, h: 2.8, yaw: 0 },
    { theme: 'beach', model: 'beach_chair', x: -6, z: -6, h: 1.1, yaw: 0.5 },
    { theme: 'beach', model: 'cooler_box', x: 6.2, z: -5.5, h: 0.7, yaw: -0.4 },
    { theme: 'beach', model: 'surfboard', x: 8.6, z: -6.5, h: 2.3, yaw: 0.3 },
    { theme: 'beach', model: 'sand_castle', x: 3.2, z: -7, h: 1, yaw: 0.2 },

    { theme: 'ice', model: 'ice_pine', x: -11.6, z: -6.2, h: 6.2, yaw: 0.3 },
    { theme: 'ice', model: 'ice_pine', x: 11.8, z: -6.2, h: 6.6, yaw: 2.1 },
    { theme: 'ice', model: 'ice_snowman', x: -6.4, z: -5.6, h: 2.1, yaw: 0.35 },
    { theme: 'ice', model: 'ice_snowman', x: 6.6, z: -5.9, h: 1.75, yaw: -0.45 },

    { theme: 'volcano', model: 'volcano_pillar', x: -11.8, z: -6.2, h: 5.4, yaw: 0.4 },
    { theme: 'volcano', model: 'volcano_pillar', x: 12, z: -6.2, h: 5.8, yaw: 2.0 },
    { theme: 'volcano', model: 'volcano_totem', x: -7.4, z: -5.8, h: 3.3, yaw: 0.28 },
    { theme: 'volcano', model: 'volcano_totem', x: 7.4, z: -5.8, h: 3.3, yaw: -0.28 },

    { theme: 'neon', model: 'neon_floodlight', x: -10.6, z: -6.4, h: 6.8, yaw: 0.45 },
    { theme: 'neon', model: 'neon_floodlight', x: 10.6, z: -6.4, h: 6.8, yaw: -0.45 },

    { theme: 'space', model: 'space_rocket', x: -11.4, z: -5.8, h: 5.6, yaw: 0.35 },
    { theme: 'space', model: 'space_crystal', x: 11, z: -6, h: 3.8, yaw: -0.4 },
    { theme: 'space', model: 'space_crystal', x: -6.6, z: -7.2, h: 2.2, yaw: 0.9 },

    { theme: 'dojo', model: 'dojo_torii', x: 0, z: -9.6, h: 4.2, yaw: 0 },
    { theme: 'dojo', model: 'dojo_sakura', x: -12, z: -6, h: 6.5, yaw: 0.3 },
    { theme: 'dojo', model: 'dojo_sakura', x: 12, z: -6, h: 6.7, yaw: 2.1 },
    { theme: 'dojo', model: 'dojo_lantern', x: -6.8, z: -5.6, h: 2.45, yaw: 0.2 },
    { theme: 'dojo', model: 'dojo_lantern', x: 6.8, z: -5.6, h: 2.45, yaw: -0.2 },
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
    matchTime: 75,      // seconds for timed Kafa Topu style match (+ Golden Point if tied)
    winScore: 10,       // first to this many points in classic point mode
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
    sweet: 1.45,        // PERFECT only if the ball is this close to the head top
    // Topspin (extra downward pull on the ball, m/s²). More = flatter, faster, harder to reach.
    spinPerForce: 26,   // per +100% smash force (stats, fire, trainings)
    perfectSpin: 7,
    superSpin: 13,      // CURVE supers (Captain, Samurai)
    electricSpin: 10,   // every nth smash of some heroes
    maxSpin: 30,
    // Every perfect smash adds crushBase + (your power - rival power) * crushPerPower;
    // at 1 the smash breaks through. This is what the POWER stat and training are for.
    crushBase: 0.15,
    crushPerPower: 3,
    crushMin: 0.03,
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
    setVy: 11.5,        // parmak pas (overhead set in the air) pops the ball up this fast
    tipPast: 1.25,      // plase (tip) lands this far behind the net...
    tipClear: 0.35,     // ...passing this far over it
  },

  // One-button controls (Space / the big touch button).
  smart: {
    jumpTime: 0.3,      // a jump needs about this long to reach the spike height...
    spikeY: 2.7,        // ...so a ball still this high by then means JUMP, not DIG
    digTime: 0.42,      // dig when the ball can be reached within this time
    autoVy: 9,          // button kept down: spike once the jump has slowed to this speed
  },

  // Block: jump at the net while the rival attacks (no button).
  block: {
    zone: 2.3,          // only this close to the net
    minY: 2.2,          // ball height
    minSpeed: 5,        // ball speed toward the blocker
    reach: 1.3,         // from the head top
    past: 2.4,          // where the blocked ball lands behind the net
    speed: 13,
    curve: -8,
  },

  player: {
    radius: 0.8,        // collision capsule; matches the round blob models
    height: 1.75,       // models are scaled to this height
    drawScale: 1.14,    // heroes are drawn this much bigger than their collision shape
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
    // The body is a jelly spring: events push it, it wobbles back (heights, 1 = normal).
    springK: 430,             // stiffness
    springC: 20,              // damping
    jumpCrouch: -0.2,         // a jump starts this squashed...
    jumpPush: 11,             // ...and shoots up this fast
    landPush: 0.75,           // squash speed per m/s of landing speed
    bonkPush: -4,             // ball bounced off the head
    airStretch: 0.012,        // taller per m/s of vertical speed
    readyCrouch: 0.1,         // knees bend while the ball drops toward you
    accelLean: 0.0032,        // lean into speeding up, lean back while braking
    waddle: 0.07,             // side-to-side rock while running
    skidSpeed: 3.2,           // braking from faster than this kicks up sand
    lookShift: 0.34,          // pupils move at most this far (share of the eye)
    headYaw: 0.5,             // upper body turns at most this much toward the ball...
    maxYaw: 0.92,             // ...but the face never turns further from the camera than this
    headNod: 0.34,            // ...and looks up / down at most this much
    digLunge: 0.3,            // meters the body reaches forward on a bump
    pirouette: 0.5,           // seconds of the full spin after a perfect smash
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
    smashTwist: [-0.8, 0.6],  // body turned away while coiling, through the ball on contact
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
    heavyPop: 2.5,      // a fire / cannon / electric smash only pops up this fast off a body...
    heavyBack: 4,       // ...and flies away from the net: only a dig saves it
    minHitSpeed: 7,     // every touch pops the ball at least this fast
    spawnHeight: 6.5,
    serveHold: 0.8,     // ball hangs still this long before each serve drops
    assistVx: 3.5,      // headers going up get at least this much speed toward the net...
    assist: 0.7,        // ...blended in this strongly (0 = off, 1 = exact)
    trailSpeed: 13,     // faster than this leaves a trail
    // Modes that show where the ball will land (phones get it one level higher).
    ringModes: ['easy', 'demo', 'tutorial'],
    ringModesTouch: ['easy', 'medium', 'demo', 'tutorial'],
    hotMaxSpeed: 30,    // speed cap while a smash is fresh (strong smashes go past maxSpeed)
  },

  // AI opponent levels.
  //   reaction: seconds between re-reads of the ball   error: landing guess noise (m)
  //   pace: share of time it actually moves             jump/smash: chance per incoming ball
  //   blunder: chance per incoming ball to misread it badly (gives the player points)
  //   offset: stands this far behind the landing spot so headers go forward
  //   time: chance to wait for the sweet spot (perfect smash)
  //   read: share of topspin it foresees      tip / block: chance to play a plase / jump to block
  //   thaw: seconds of ice it breaks per second while frozen (you mash keys instead)
  bot: {
    easy: { time: 0.1, reaction: 0.32, error: 0.9, pace: 0.72, jump: 0.38, smash: 0.42, dig: 0.15, blunder: 0.24, offset: 0.35, smashMul: 0.84, read: 0, tip: 0.05, block: 0.08, thaw: 0.2 },
    medium: { time: 0.42, reaction: 0.18, error: 0.43, pace: 0.9, jump: 0.7, smash: 0.76, dig: 0.48, blunder: 0.10, offset: 0.23, smashMul: 0.94, read: 0.5, tip: 0.14, block: 0.3, thaw: 0.5 },
    hard: { time: 0.65, reaction: 0.11, error: 0.22, pace: 1, jump: 0.92, smash: 0.95, dig: 0.75, blunder: 0.04, offset: 0.1, smashMul: 1, read: 0.8, tip: 0.2, block: 0.5, thaw: 0.8 },
    blunderError: 1.8,  // meters a blunder misses by
    // Smart difficulty: a bot that falls behind sharpens up, one that leads makes more mistakes,
    // so matches stay close. Levels on one scale: easy 0, medium 1, hard 2.
    //   slack: points of difference that change nothing   step: levels per point beyond that
    //   up / down: at most this many levels away from the chosen one
    //   form*: what past matches add for rivals (profile.form): winning by more than formGoal raises it
    smart: { slack: 1, step: 0.5, up: 2, down: 1.3, formGoal: 2, formStep: 0.1, formJump: 0.35, formMin: -0.6, formMax: 1 },
    spikeZone: 4.5,     // bots spike from mid-court to the net
    predictTime: 3,     // seconds of ball flight it simulates ahead
  },

  camera: {
    fov: 38,
    viewTop: 7.4,       // world heights kept on screen
    viewBottom: -0.5,
    tilt: 0.8,          // camera sits this much above its look-at point
    sideMargin: 0,    // extra width kept visible beyond the walls
    fogStart: 25,       // fog begins this far past the court center
    fogEnd: 80,
  },

  // Automatic quality drop on slow devices (see core/quality.js).
  quality: {
    minFps: 45,         // below this (averaged) quality steps down
    checkEvery: 2,      // seconds per measurement
    warmupChecks: 1,    // measurements ignored right after loading
    midPixelRatio: 1.25, // most pixels per CSS pixel at step 2
    lowPixelRatio: 0.8,  // ... at the lowest step
    remember: 14,        // days a measured step is kept
  },

  // Coins earned after each match: (played + perPoint × your points + win bonus) × level.
  coins: {
    played: 15,
    perPoint: 2,
    win: 35,
    levelMult: { easy: 1, medium: 1.5, hard: 2.2, '2p': 0.5, online: 0.5 },
    tournament: 300,  // extra for winning the whole tournament
  },

  // Player level: XP after each match vs a bot; next level needs base + step * (level - 1).
  xp: { played: 20, perPoint: 4, win: 30, base: 100, step: 60, levelUpCoins: 100 },

  // Character upgrades: pay with coins; hero cards from chests make it cheaper.
  // Each level adds stats and opens a new piece of the hero's kit (config/powers.js).
  upgrades: {
    cost: [120, 280, 550, 950],
    cards: [2, 4, 8, 12],   // cards that give the full discount; never required
    cardDiscount: 0.5,
    statBonus: 0.5,
  },

  // Reward chests earned from matches / tournaments or bought with coins.
  chests: {
    bronze: { id: 'bronze', name: 'BRONZE CHEST', icon: '📦', price: 150, color: '#d97706', coins: [45, 90], cardStacks: 2, cardsEach: [1, 3], unlockChance: 0.28, ballChance: 0.14 },
    gold: { id: 'gold', name: 'GOLD CHEST', icon: '🧰', price: 350, color: '#f59e0b', coins: [110, 190], cardStacks: 3, cardsEach: [2, 4], unlockChance: 0.55, ballChance: 0.25 },
    mega: { id: 'mega', name: 'LEGEND CHEST', icon: '👑', price: 650, color: '#a855f7', coins: [220, 360], cardStacks: 4, cardsEach: [3, 6], unlockChance: 0.9, ballChance: 0.4 },
    // Card packs (packShow.js): no coins, more cards. like: which chest's heroes they bring.
    pack_sand: { id: 'pack_sand', pack: true, like: 'bronze', name: 'BEACH PACK', icon: '🃏', price: 200, color: '#1b86ff', light: '#8fe4ff', cardStacks: 3, cardsEach: [2, 4], unlockChance: 0.2, ballChance: 0 },
    pack_star: { id: 'pack_star', pack: true, like: 'gold', name: 'STAR PACK', icon: '🃏', price: 450, color: '#8b3dff', light: '#e6b0ff', cardStacks: 4, cardsEach: [3, 5], unlockChance: 0.5, ballChance: 0.1 },
    pack_legend: { id: 'pack_legend', pack: true, like: 'mega', name: 'LEGEND PACK', icon: '🃏', price: 900, color: '#e02a3c', light: '#ffd480', cardStacks: 5, cardsEach: [4, 8], unlockChance: 0.95, ballChance: 0.2 },
  },

  // Scratch cards (core/market.js): one free a day, then for coins. Every card wins; weight: how often.
  scratch: {
    price: 150,
    perDay: 5, // cards that can be bought in a day
    prizes: [
      { coins: 60, weight: 26 }, { cards: 4, weight: 24 }, { coins: 150, weight: 20 }, { cards: 12, weight: 9 },
      { chest: 'pack_sand', weight: 9 }, { coins: 400, weight: 6 }, { chest: 'gold', weight: 5, great: true }, { coins: 1500, weight: 1, great: true },
    ],
  },
  // Three offers of the day in the market: cards of two heroes and a ball or an aura. off: part of the price taken off.
  deals: { off: 0.4, cards: [6, 14], cardPrice: 22 },

  // Trophy Road milestones (earn trophies from winning bot/2v2/tournament matches).
  trophies: {
    win: { easy: 25, medium: 35, hard: 50, '2v2': 35, series: 10, online: 0 },
    lose: { easy: 0, medium: 0, hard: 0, '2v2': 0 },
    road: [
      { id: 'tr1', goal: 25, label: '120 COINS', icon: '🪙', reward: { coins: 120 } },
      { id: 'tr2', goal: 60, label: 'BRONZE CHEST', icon: 'bronze', reward: { chest: 'bronze' } },
      { id: 'tr3', goal: 120, label: 'FLAME RING AURA', icon: '🔥', reward: { item: 'aura_fire' } },
      { id: 'tr4', goal: 200, label: 'GOLD CHEST', icon: 'gold', reward: { chest: 'gold' } },
      { id: 'tr5', goal: 300, label: 'FROST 3D BALL', icon: '❄️', reward: { item: 'ball_ice' } },
      { id: 'tr6', goal: 450, label: 'LEGEND CHEST', icon: 'mega', reward: { chest: 'mega' } },
      { id: 'tr7', goal: 650, label: 'STARDUST AURA', icon: '🌟', reward: { item: 'aura_star', coins: 250 } },
      { id: 'tr8', goal: 900, label: 'ROYAL GOLD AURA', icon: '👑', reward: { item: 'aura_royal', chest: 'mega' } },
      { id: 'tr9', goal: 1200, label: '600 COINS', icon: '🪙', reward: { coins: 600 } },
      { id: 'tr10', goal: 1500, label: '2 GOLD CHESTS', icon: 'gold', reward: { chest: 'gold', count: 2 } },
      { id: 'tr11', goal: 1900, label: 'SAKURA 3D BALL', icon: '🌸', reward: { item: 'ball_sakura', coins: 200 } },
      { id: 'tr12', goal: 2300, label: 'LEGEND CHEST', icon: 'mega', reward: { chest: 'mega' } },
      { id: 'tr13', goal: 2800, label: '1000 COINS', icon: '🪙', reward: { coins: 1000 } },
      { id: 'tr14', goal: 3400, label: 'GALAXY 3D BALL', icon: '🌌', reward: { item: 'ball_galaxy', coins: 300 } },
      { id: 'tr15', goal: 4100, label: '2 LEGEND CHESTS', icon: 'mega', reward: { chest: 'mega', count: 2 } },
      { id: 'tr16', goal: 5000, label: '3 LEGEND CHESTS + 2000', icon: 'mega', reward: { chest: 'mega', count: 3, coins: 2000 } },
    ],
  },

  // Daily gift calendar: 21 days by day of the streak (missing a day starts over, after day 21 too).
  daily: [
    { coins: 50 }, { coins: 75 }, { coins: 100 }, { chest: 'pack_sand' }, { coins: 150 }, { coins: 200 }, { chest: 'gold', coins: 100 },
    { coins: 125 }, { coins: 150 }, { chest: 'pack_sand', coins: 50 }, { coins: 200 }, { coins: 250 }, { coins: 300 }, { chest: 'pack_legend' },
    { coins: 200 }, { chest: 'pack_star' }, { coins: 300 }, { coins: 350 }, { chest: 'gold', coins: 150 }, { coins: 450 }, { chest: 'mega', count: 2, coins: 1000 },
  ],

  // Achievements: count reaches each tier -> coins. Counted only in matches vs bots.
  achievements: [
    { id: 'points', icon: '🏐', name: 'POINT MACHINE', desc: 'Score points', tiers: [25, 150, 600], coins: [50, 150, 400] },
    { id: 'wins', icon: '🏆', name: 'WINNER', desc: 'Win matches', tiers: [3, 15, 50], coins: [75, 200, 500] },
    { id: 'smashes', icon: '💥', name: 'SMASH KING', desc: 'Smash the ball', tiers: [20, 150, 600], coins: [50, 150, 400] },
    { id: 'supers', icon: '⭐', name: 'SUPERSTAR', desc: 'Use your super power', tiers: [5, 40, 150], coins: [50, 150, 400] },
    { id: 'bubbles', icon: '🫧', name: 'BUBBLE POPPER', desc: 'Pop power-up bubbles', tiers: [10, 60, 250], coins: [50, 150, 400] },
    { id: 'hardWins', icon: '🤖', name: 'BOT BREAKER', desc: 'Beat the HARD bot', tiers: [1, 5, 20], coins: [100, 300, 800] },
    { id: 'flawless', icon: '🛡️', name: 'FLAWLESS', desc: 'Win without losing a point', tiers: [1, 3, 10], coins: [150, 400, 1000] },
    { id: 'blocks', icon: '🖐️', name: 'THE WALL', desc: 'Block attacks', tiers: [5, 40, 150], coins: [75, 200, 500] },
    { id: 'aces', icon: '🎯', name: 'ACE', desc: 'Score aces', tiers: [5, 40, 150], coins: [75, 200, 500] },
    { id: 'floors', icon: '🗼', name: 'CLIMBER', desc: 'Clear Tower floors', tiers: [5, 30, 120], coins: [100, 300, 800] },
    { id: 'champion', icon: '👑', name: 'CHAMPION', desc: 'Win a tournament', tiers: [1, 3, 10], coins: [150, 400, 1000] },
    { id: 'digs', icon: '🤲', name: 'DIG MASTER', desc: 'Save the ball with a dig', tiers: [10, 80, 300], coins: [50, 150, 400] },
    { id: 'perfect', icon: '⚡', name: 'PERFECT TIMING', desc: 'Land perfect smashes', tiers: [5, 40, 150], coins: [75, 200, 500] },
    { id: 'rally', icon: '🔥', name: 'ON FIRE', desc: 'Reach Rally x5 fever', tiers: [1, 10, 40], coins: [75, 200, 500] },
    { id: 'stars', icon: '🌟', name: 'STORYTELLER', desc: 'Earn story stars', tiers: [10, 50, 120], coins: [100, 300, 1000] },
    { id: 'arenas', icon: '🏟️', name: 'GLOBETROTTER', desc: 'Open new arenas', tiers: [2, 4, 7], coins: [100, 300, 800] },
    { id: 'heroes', icon: '🧸', name: 'COLLECTOR', desc: 'Unlock new heroes', tiers: [3, 8, 17], coins: [100, 300, 1000] },
    { id: 'upgrades', icon: '⬆️', name: 'COACH', desc: 'Upgrade heroes', tiers: [3, 15, 40], coins: [75, 250, 600] },
    { id: 'chestsOpened', icon: '🧰', name: 'TREASURE HUNTER', desc: 'Open chests', tiers: [5, 30, 100], coins: [50, 200, 500] },
    { id: 'dailyDays', icon: '📅', name: 'LOYAL FAN', desc: 'Take daily gifts', tiers: [7, 21, 60], coins: [100, 300, 800] },
  ],

  // Tournament: three bots in a row, shorter timed rounds.
  tournament: {
    levels: ['easy', 'medium', 'hard'],
    matchTime: 60,
    winScore: 7,
  },

  // Unique signature super powers (1 per hero!). Their special actions and level 5
  // evolutions are in core/supers.js; passives and talents in config/powers.js.
  supers: {
    miniCost: 0.5,      // half a bar buys the mini move
    fillTouch: 0.1,
    fillSmash: 0.16,
    fillDig: 0.09,
    fillTip: 0.12,
    fillBlock: 0.2,
    fillCombo: 0.12,    // pass + set + spike
    fillAce: 0.15,
    fillPerSecond: 0.014,
    giant: { name: 'GIANT', icon: '💪', desc: 'Grow huge with massive reach', effects: [['big', 'self', 1.32, 6]] },
    turbo: { name: 'TURBO', icon: '⚡', desc: 'Blazing speed + fire smashes', effects: [['fast', 'self', 1.45, 6], ['jump', 'self', 1.08, 6], ['fire', 'self', 1.25, 6]] },
    rocket: { name: 'ROCKET JUMP', icon: '🚀', desc: 'Higher jumps + blazing air smashes', effects: [['jump', 'self', 1.15, 6], ['fire', 'self', 1.35, 6], ['reach', 'self', 1.3, 6]] },
    shadowDash: { name: 'SHADOW DASH', icon: '🥷', desc: 'Blink to the ball, next smash is perfect', effects: [['fast', 'self', 1.35, 5], ['focus', 'self', 1, 5], ['reach', 'self', 1.3, 5]] },
    laserLock: { name: 'LASER LOCK', icon: '🎯', desc: 'Smashes auto-lock rival open corner', effects: [['laser', 'self', 1.35, 6], ['focus', 'self', 1, 6]] },
    cannonCurve: { name: 'CANNON CURVE', icon: '💣', desc: 'Heavy diving topspin smashes', effects: [['curve', 'self', 1.18, 6]] },
    freezeRay: { name: 'BLIZZARD', icon: '❄️', desc: 'Freezes rivals until they mash free', effects: [['freeze', 'rival', 1, 1.8]] },
    arcaneWarp: { name: 'ARCANE WARP', icon: '🌀', desc: 'Warp the ball mid-air over the net', effects: [['jump', 'self', 1.2, 4]] },
    zeroG: { name: 'ZERO-G FLOAT', icon: '🌙', desc: 'Lighter, longer reach, fire smashes', effects: [['zeroG', 'self', 0.85, 6.5], ['fire', 'self', 1.4, 6.5], ['reach', 'self', 1.35, 6.5]] },
    meteor: { name: 'METEOR INFERNO', icon: '☄️', desc: 'Explosive blazing power smashes', effects: [['fire', 'self', 1.35, 6.5]] },
    royalShield: { name: 'ROYAL SHIELD', icon: '👑', desc: 'Auto-saves 1 floor ball + royal size', effects: [['shield', 'self', 1, 8], ['big', 'self', 1.15, 5]] },
    ironWall: { name: 'IRON WALL', icon: '🛡️', desc: 'Reflects spikes, breaks after 2 perfects', effects: [['wall', 'self', 2, 6.5]] },
    bambooBounce: { name: 'BAMBOO BOUNCE', icon: '🎋', desc: 'Bouncy mega-jump + shield save', effects: [['jump', 'self', 1.15, 6.5], ['shield', 'self', 1, 7]] },
    tidalWave: { name: 'TIDAL WAVE', icon: '🌊', desc: 'Crashing wave pushes rivals back!', effects: [['fast', 'self', 1.35, 5.5]] },
    lassoPull: { name: 'GOLDEN LASSO', icon: '🤠', desc: 'Pulls the ball right into smash range!', effects: [['laser', 'self', 1.3, 5], ['focus', 'self', 1, 5]] },
    lightningCut: { name: 'LIGHTNING CUT', icon: '⚔️', desc: 'Blazing speed + razor curved spikes', effects: [['fast', 'self', 1.3, 6], ['curve', 'self', 1.28, 6], ['fire', 'self', 1.25, 6]] },
    ufoBeam: { name: 'UFO BEAM', icon: '🛸', desc: 'Tractor beam slows rival & pulls ball!', effects: [['slow', 'rival', 0.55, 3.5], ['fire', 'self', 1.2, 5]] },
    ghostBall: { name: 'PHANTOM BALL', icon: '👻', desc: 'Turns the ball ghostly on rival side!', effects: [['fast', 'self', 1.35, 5.5]] },
    quakeRoar: { name: 'REX QUAKE', icon: '🦖', desc: 'Stomp shockwave launches rivals sky-high!', effects: [['big', 'self', 1.15, 5]] },
    thunderStrike: { name: 'ZEUS THUNDER', icon: '⚡', desc: 'Lightning slams the ball into the open corner!', effects: [['fast', 'self', 1.3, 5], ['laser', 'self', 1.15, 5]] },
    honeyTrap: { name: 'HONEY TRAP', icon: '🍯', desc: 'Sticky honey glues the rival, you zip around', effects: [['slow', 'rival', 0.42, 3.4], ['fast', 'self', 1.25, 5]] },
    iceSlide: { name: 'ICE SLIDE', icon: '🐧', desc: 'Ices the rival side and slides the ball over', effects: [['slip', 'rival', 1, 4.5], ['fast', 'self', 1.3, 4.5]] },
    foxTheft: { name: 'SLY THEFT', icon: '🦊', desc: 'Steals half of the rival\'s energy and tricks the ball over', effects: [['fast', 'self', 1.3, 5], ['slow', 'rival', 0.7, 1.6]] },
    creamBomb: { name: 'CREAM BOMB', icon: '🧁', desc: 'Shrinks the rival and slams the ball over', effects: [['tiny', 'rival', 0.72, 4.5], ['big', 'self', 1.15, 4.5]] },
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
    mash: 0.14,             // seconds of ice one key press breaks off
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
    x: 4.1,             // the podium stands this far from the net
    steps: [1.25, 0.75, 0.5], // heights of first place, second place, trophy
    jumpTime: 0.55,     // seconds of the hop onto a step
    trophyHeight: 1.3,
    riseTime: 0.6,      // trophy grows this long
    spinSpeed: 1.6,     // trophy turns (radians/s)
    confettiEvery: 1.5,
  },

  fx: {
    shakeDecay: 7,      // screen shake fades at this rate
    smashShake: 0.18,   // meters of camera jitter
    pointShake: 0.12,
    maxParticles: 460,
    slowMo: 0.28,       // speed of time in slow motion
    perfectSlow: 0.5,   // seconds of slow motion after a perfect smash...
    perfectSlowCd: 7,   // ...but not more often than this; in between only a blink of it
    focusZoom: 2.3,     // meters the camera moves in on a perfect smash
    focusPull: 0.12,    // share of the way it turns toward the hit
  },

  colors: {
    sky: 0x8fd3ff,
    sand: 0xf2d49b,
    dust: 0xe8cf9a,
    wetDust: 0xb98d52,
    line: 0xffffff,
    net: 0xffffff,
    post: 0x6b4a2b,
    ball: 0xffd93b,
    spark: 0xffb02e,
    gold: 0xffd23b,
  },
};
