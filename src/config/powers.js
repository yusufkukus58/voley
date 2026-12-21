// Hero kits (passive, talent choice, evolution), trainings and Tower cards.
//
// Everything here is a bag of "mods": plain numbers that add up (see kitFor).
// Player / Ball / supers read them with p.mod('name'). Meaning of each mod:
//   speed, jump, power   fraction added to the base multiplier (0.05 = +5%)
//   size                 fraction added to the body size
//   fill                 super bar charges this much faster
//   startFill            super bar at the start of a match (0..1)
//   concedeFill          bar gained when the rival scores
//   perfectFill, smashFill, digFill, blockFill, tipFill, aceFill   extra bar on that move
//   digReach, smashReach, blockReach, diveSpeed   fraction added
//   curve                extra topspin on every smash (drops faster)
//   serve                extra topspin on the first smash of a rally
//   nth                  every nth smash is electrified (0 = never)
//   slowHit, knock       rival who touches your smash: slowed (seconds) / pushed back (m/s)
//   pierce               smashes cannot be blocked
//   doubleJump           extra jumps in the air
//   glide, fastFall      lower gravity while holding jump / higher gravity while falling
//   guard                balls saved off the sand per match
//   resist               curses, slow and freeze end this much sooner
//   bubble               good bubbles last this much longer
//   coin                 extra coins after a match
//   superTime            self effects of the super last this much longer
//   twice, smoke, undertow, frostbite, scare, aimSuper    super specific (see supers.js)

// mini: the weaker move at half bar (see MINIS in supers.js).
// passive: level 2, a / b: pick one at level 3, evo: level 5. Level 4 = faster super bar.
// Texts are [Turkish, English].
export const KITS = {
  blue: {
    mini: 'reach',
    passive: { icon: '🧱', name: ['SAĞLAM DURUŞ', 'SOLID STANCE'], desc: ['Manşetin daha uzağa yetişir', 'Digs reach further'], mods: { digReach: 0.15 } },
    a: { icon: '🦶', name: ['UZUN DEV', 'LONG GIANT'], desc: ['Dev hali %35 uzun sürer', 'Giant form lasts 35% longer'], mods: { superTime: 0.35 } },
    b: { icon: '🖐️', name: ['GENİŞ BLOK', 'WIDE BLOCK'], desc: ['Blok menzili %30 artar', '+30% block reach'], mods: { blockReach: 0.3 } },
    evo: ['Dev halde her yere iniş sahayı sarsar, rakip yavaşlar', 'Giant landings shake the court and slow the rival'],
  },
  orange: {
    mini: 'dash',
    passive: { icon: '🏃', name: ['ISINMA', 'WARM-UP'], desc: ['Her smaç süper barı fazladan doldurur', 'Smashes charge more super'], mods: { smashFill: 0.03, speed: 0.04 } },
    a: { icon: '⏩', name: ['UZUN DEPAR', 'LONG SPRINT'], desc: ['Turbo %35 uzun sürer', 'Turbo lasts 35% longer'], mods: { superTime: 0.35 } },
    b: { icon: '🦘', name: ['ÇİFT ZIPLAMA', 'DOUBLE JUMP'], desc: ['Havada bir kez daha zıpla', 'Jump once more in the air'], mods: { doubleJump: 1 } },
    evo: ['Turbo açıkken smaçların çok sert dalar', 'Turbo smashes dive hard'],
  },
  pink: {
    mini: 'hop',
    passive: { icon: '🪶', name: ['TÜY GİBİ', 'FEATHERLIGHT'], desc: ['Zıpla tuşunu basılı tut, süzül', 'Hold jump to glide'], mods: { glide: 0.35 } },
    a: { icon: '⏬', name: ['DİK DALIŞ', 'NOSE DIVE'], desc: ['Havadan çok daha hızlı inersin', 'Fall much faster'], mods: { fastFall: 0.5 } },
    b: { icon: '🦘', name: ['İKİNCİ ROKET', 'SECOND ROCKET'], desc: ['Havada bir kez daha zıpla', 'Jump once more in the air'], mods: { doubleJump: 1 } },
    evo: ['Roketteyken her smaç alev alır', 'Every rocket smash catches fire'],
  },
  panda: {
    mini: 'hop',
    passive: { icon: '🎋', name: ['BAMBU REFLEKS', 'BAMBOO REFLEX'], desc: ['Manşetler barı daha çok doldurur', 'Digs charge more super'], mods: { digFill: 0.06 } },
    a: { icon: '🛟', name: ['YEDEK KALKAN', 'SPARE SHIELD'], desc: ['Maçta 1 top yere değmeden kurtulur', 'Saves 1 ball per match'], mods: { guard: 1 } },
    b: { icon: '🤸', name: ['ESNEK BAMBU', 'FLEXIBLE'], desc: ['Manşet menzili %25 artar', '+25% dig reach'], mods: { digReach: 0.25 } },
    evo: ['Süper kalkanı 2 top kurtarır', 'The super shield saves 2 balls'],
  },
  ninja: {
    mini: 'dash',
    passive: { icon: '💨', name: ['GÖLGE DALIŞI', 'SHADOW DIVE'], desc: ['Manşet dalışın %35 uzar', 'Dig dives go 35% further'], mods: { diveSpeed: 0.35 } },
    a: { icon: '👥', name: ['ÇİFT IŞINLANMA', 'DOUBLE BLINK'], desc: ['1,5 sn sonra topa bir kez daha ışınlanırsın', 'Blink to the ball again after 1.5s'], mods: { twice: 1 } },
    b: { icon: '🌫️', name: ['DUMAN BOMBASI', 'SMOKE BOMB'], desc: ['Süperin rakibi kısa süre yavaşlatır', 'Your super also slows the rival'], mods: { smoke: 1 } },
    evo: ['Gölgen yerde kalır ve 1 topu kurtarır', 'Your shadow stays behind and saves 1 ball'],
  },
  robot: {
    mini: 'focus',
    passive: { icon: '🧮', name: ['HESAPLI VURUŞ', 'CALCULATED'], desc: ['Kusursuz smaç barı daha çok doldurur', 'Perfects charge more super'], mods: { perfectFill: 0.06 } },
    a: { icon: '🔋', name: ['AŞIRI YÜK', 'OVERLOAD'], desc: ['Lazer %40 uzun sürer', 'Laser lasts 40% longer'], mods: { superTime: 0.4 } },
    b: { icon: '🔌', name: ['YÜKSEK VOLTAJ', 'HIGH VOLTAGE'], desc: ['Her 4. smaç elektriklenir ve sert dalar', 'Every 4th smash is electrified'], mods: { nth: 4 } },
    evo: ['Lazerli smaçlar bloklanamaz', 'Laser smashes cannot be blocked'],
  },
  pirate: {
    mini: 'focus',
    passive: { icon: '💰', name: ['GANİMET', 'PLUNDER'], desc: ['Maçlardan %15 fazla altın', '+15% match coins'], mods: { coin: 0.15, curve: 1.5 } },
    a: { icon: '⚫', name: ['AĞIR GÜLLE', 'HEAVY SHOT'], desc: ['Bütün smaçların daha sert dalar', 'All your smashes dive harder'], mods: { curve: 4 } },
    b: { icon: '🧨', name: ['BARUT', 'GUNPOWDER'], desc: ['Smacına dokunan rakip yavaşlar', 'Rivals who touch your smash slow down'], mods: { slowHit: 0.6 } },
    evo: ['Gülleye dokunan rakip geriye savrulur', 'Cannonballs knock the rival back'],
  },
  shark: {
    mini: 'dash',
    passive: { icon: '🦈', name: ['AV İÇGÜDÜSÜ', 'PREDATOR'], desc: ['Blok yapınca bar çok dolar', 'Blocks charge more super'], mods: { blockFill: 0.1 } },
    a: { icon: '🌀', name: ['DİP AKINTISI', 'UNDERTOW'], desc: ['Dalga rakibi 2,5 sn yavaşlatır', 'The wave slows the rival for 2.5s'], mods: { undertow: 1 } },
    b: { icon: '🌅', name: ['MED CEZİR', 'HIGH TIDE'], desc: ['Maça %35 dolu barla başlarsın', 'Start with 35% super'], mods: { startFill: 0.35 } },
    evo: ['Dalgadan sonra rakip saha 5 sn kaygan kalır', 'The rival court stays slippery for 5s'],
  },
  cowboy: {
    mini: 'focus',
    passive: { icon: '🃏', name: ['BLÖFÇÜ', 'BLUFFER'], desc: ['Plase yapınca bar çok dolar', 'Tips charge more super'], mods: { tipFill: 0.08 } },
    a: { icon: '🪢', name: ['UZUN KEMENT', 'LONG ROPE'], desc: ['Süper sonrası kilit %50 uzun sürer', 'Lock-on lasts 50% longer'], mods: { superTime: 0.5 } },
    b: { icon: '🤠', name: ['HIZLI SİLAH', 'QUICK DRAW'], desc: ['Smaç menzili %12 artar', '+12% smash reach'], mods: { smashReach: 0.12 } },
    evo: ['Kement rakibi de bağlar, 1,6 sn ağırlaşır', 'The lasso also ties the rival for 1.6s'],
  },
  yeti: {
    mini: 'chill',
    passive: { icon: '🧊', name: ['SOĞUK ELLER', 'COLD HANDS'], desc: ['Smacına dokunan rakip kısa süre yavaşlar', 'Rivals who touch your smash slow down'], mods: { slowHit: 0.5 } },
    a: { icon: '🌨️', name: ['AYAZ', 'FROSTBITE'], desc: ['Buz çözülünce rakip 2 sn daha yavaş', 'Thawed rivals stay slow for 2s'], mods: { frostbite: 1 } },
    b: { icon: '🧥', name: ['KALIN KÜRK', 'THICK FUR'], desc: ['Tuzak, yavaşlama ve donma %45 kısa sürer', 'Curses end 45% sooner'], mods: { resist: 0.45 } },
    evo: ['Rakip sahanın tamamı 5 sn buz pistine döner', 'The rival court turns to ice for 5s'],
  },
  wizard: {
    mini: 'focus',
    passive: { icon: '🫧', name: ['BALON BÜYÜSÜ', 'BUBBLE CHARM'], desc: ['İyi balonlar %40 uzun sürer', 'Good bubbles last 40% longer'], mods: { bubble: 0.4 } },
    a: { icon: '📖', name: ['HAZIR BÜYÜ', 'PREPARED SPELL'], desc: ['Maça %35 dolu barla başlarsın', 'Start with 35% super'], mods: { startFill: 0.35 } },
    b: { icon: '🧭', name: ['YÖNLÜ BÜYÜ', 'GUIDED SPELL'], desc: ['Basılı yön, büyünün düşeceği yeri seçer', 'Held direction picks where the warp lands'], mods: { aimSuper: 1 } },
    evo: ['Top rakip sahada bir kez daha bükülüp dibe dalar', 'The ball warps again over the rival court'],
  },
  astronaut: {
    mini: 'hop',
    passive: { icon: '🌙', name: ['AY YÜRÜYÜŞÜ', 'MOONWALK'], desc: ['Zıpla tuşunu basılı tut, süzül', 'Hold jump to glide'], mods: { glide: 0.35 } },
    a: { icon: '⏬', name: ['HIZLI İNİŞ', 'FAST LANDING'], desc: ['Havadan çok daha hızlı inersin', 'Fall much faster'], mods: { fastFall: 0.5 } },
    b: { icon: '🚀', name: ['İTİCİ MOTOR', 'THRUSTER'], desc: ['Havada bir kez daha zıpla', 'Jump once more in the air'], mods: { doubleJump: 1 } },
    evo: ['Süper boyunca top rakip sahada ağırlaşır', 'The ball turns heavy over the rival court'],
  },
  alien: {
    mini: 'chill',
    passive: { icon: '👽', name: ['YABANCI DNA', 'ALIEN DNA'], desc: ['Tuzak, yavaşlama ve donma %35 kısa sürer', 'Curses end 35% sooner'], mods: { resist: 0.35 } },
    a: { icon: '🔦', name: ['UZUN IŞIN', 'LONG BEAM'], desc: ['Süper etkileri %40 uzun sürer', 'Super effects last 40% longer'], mods: { superTime: 0.4 } },
    b: { icon: '🔋', name: ['KLON ENERJİ', 'CLONE ENERGY'], desc: ['Süper bar %12 hızlı dolar', 'Super charges 12% faster'], mods: { fill: 0.12 } },
    evo: ['2 sn sonra ışın topu bir kez daha çeker', 'The beam pulls the ball again after 2s'],
  },
  phantom: {
    mini: 'dash',
    passive: { icon: '🤫', name: ['SİNSİ PLASE', 'SNEAKY TIP'], desc: ['Plase yapınca bar çok dolar', 'Tips charge more super'], mods: { tipFill: 0.08 } },
    a: { icon: '🌫️', name: ['UZUN PERDE', 'LONG VEIL'], desc: ['Top %45 uzun süre görünmez kalır', 'The ball stays hidden 45% longer'], mods: { superTime: 0.45 } },
    b: { icon: '😱', name: ['ÜRKÜTME', 'SPOOK'], desc: ['Süperin rakibi 1,6 sn yavaşlatır', 'Your super slows the rival for 1.6s'], mods: { scare: 1 } },
    evo: ['Hayalet top filenin içinden geçer', 'The ghost ball flies through the net'],
  },
  dragon: {
    mini: 'focus',
    passive: { icon: '🔥', name: ['KOR NEFES', 'EMBER BREATH'], desc: ['Her 5. smaç alev alır ve sert dalar', 'Every 5th smash ignites'], mods: { nth: 5 } },
    a: { icon: '🌋', name: ['SÖNMEYEN ATEŞ', 'ETERNAL FLAME'], desc: ['Meteor %35 uzun sürer', 'Meteor lasts 35% longer'], mods: { superTime: 0.35 } },
    b: { icon: '🐉', name: ['KANAT ÇIRPIŞI', 'WING BEAT'], desc: ['Havada bir kez daha zıpla', 'Jump once more in the air'], mods: { doubleJump: 1 } },
    evo: ['Meteora dokunan rakip yanar ve savrulur', 'Meteors burn and knock back the rival'],
  },
  king: {
    mini: 'reach',
    passive: { icon: '👑', name: ['KRAL ÖFKESİ', 'ROYAL WRATH'], desc: ['Sayı yiyince bar %14 dolar', 'Gain 14% super when you concede'], mods: { concedeFill: 0.14 } },
    a: { icon: '🛡️', name: ['MUHAFIZ', 'ROYAL GUARD'], desc: ['Maçta 1 top yere değmeden kurtulur', 'Saves 1 ball per match'], mods: { guard: 1 } },
    b: { icon: '💎', name: ['HAZİNE', 'TREASURY'], desc: ['Maçlardan %30 fazla altın', '+30% match coins'], mods: { coin: 0.3 } },
    evo: ['Kalkan topu smaç olarak geri yollar', 'The shield returns the ball as a smash'],
  },
  knight: {
    mini: 'reach',
    passive: { icon: '⚔️', name: ['MUHAFIZ RUHU', 'GUARDIAN'], desc: ['Blok menzili artar, manşet barı doldurur', 'Better blocks, digs charge more'], mods: { blockReach: 0.2, digFill: 0.04 } },
    a: { icon: '🏰', name: ['KALE', 'FORTRESS'], desc: ['Demir Duvar %40 uzun sürer', 'Iron Wall lasts 40% longer'], mods: { superTime: 0.4 } },
    b: { icon: '🗡️', name: ['KARŞI HÜCUM', 'RIPOSTE'], desc: ['Blok yapınca bar çok dolar', 'Blocks charge more super'], mods: { blockFill: 0.12 } },
    evo: ['Duvar 2 yerine 4 kusursuz smaca dayanır', 'The wall takes 4 perfect smashes instead of 2'],
  },
  samurai: {
    mini: 'focus',
    passive: { icon: '🎯', name: ['ODAK', 'FOCUS'], desc: ['Kusursuz smaç barı daha çok doldurur', 'Perfects charge more super'], mods: { perfectFill: 0.06 } },
    a: { icon: '⚡', name: ['HIZLI KILIÇ', 'SWIFT BLADE'], desc: ['Her zaman %7 hızlı koşarsın', 'Always 7% faster'], mods: { speed: 0.07 } },
    b: { icon: '🌙', name: ['KESKİN FALSO', 'RAZOR SPIN'], desc: ['Bütün smaçların daha sert dalar', 'All your smashes dive harder'], mods: { curve: 4 } },
    evo: ['Süper smaçta top ikiye bölünür, biri sahte', 'Super smashes split in two, one is fake'],
  },
  dino: {
    mini: 'chill',
    passive: { icon: '🦕', name: ['KALIN DERİ', 'THICK SKIN'], desc: ['Tuzaklar %30 kısa, blok menzili geniş', 'Curses end sooner, wider blocks'], mods: { resist: 0.3, blockReach: 0.15 } },
    a: { icon: '📢', name: ['UZUN KÜKREME', 'LONG ROAR'], desc: ['Süper etkileri %35 uzun sürer', 'Super effects last 35% longer'], mods: { superTime: 0.35 } },
    b: { icon: '🦶', name: ['AĞIR AYAK', 'HEAVY FOOT'], desc: ['Smacına dokunan rakip geri savrulur', 'Your smashes knock rivals back'], mods: { knock: 5 } },
    evo: ['1,4 sn sonra artçı deprem rakibi yine fırlatır', 'An aftershock launches the rival again'],
  },
  zeus: {
    mini: 'focus',
    passive: { icon: '⚡', name: ['STATİK', 'STATIC'], desc: ['Her 4. smaç elektriklenir ve sert dalar', 'Every 4th smash is electrified'], mods: { nth: 4 } },
    a: { icon: '⛈️', name: ['FIRTINA ÖNCESİ', 'STORM FRONT'], desc: ['Maça %35 dolu barla başlarsın', 'Start with 35% super'], mods: { startFill: 0.35 } },
    b: { icon: '🌩️', name: ['ÇARPILMA', 'SHOCK'], desc: ['Smacına dokunan rakip yavaşlar', 'Rivals who touch your smash slow down'], mods: { slowHit: 0.6 } },
    evo: ['Basılı yön, şimşeğin topu nereye çakacağını seçer', 'Held direction picks where the bolt sends the ball'],
  },
  bee: {
    mini: 'dash',
    passive: { icon: '🪽', name: ['VIZ VIZ', 'BUZZ BUZZ'], desc: ['Zıpla tuşunu basılı tut, kanatlarınla süzül', 'Hold jump to hover on your wings'], mods: { glide: 0.35 } },
    a: { icon: '🍯', name: ['KOYU BAL', 'THICK HONEY'], desc: ['Bal tuzağı %45 uzun sürer', 'The honey trap lasts 45% longer'], mods: { superTime: 0.45 } },
    b: { icon: '🐝', name: ['ARI İĞNESİ', 'STINGER'], desc: ['Smacına dokunan rakip yavaşlar', 'Rivals who touch your smash slow down'], mods: { slowHit: 0.6 } },
    evo: ['Arı sürüsü 1,2 sn sonra topu sana getirir', 'Your swarm brings you the ball after 1.2s'],
  },
  penguin: {
    mini: 'dash',
    passive: { icon: '🧣', name: ['SICACIK ATKI', 'WARM SCARF'], desc: ['Sayı yiyince bar %14 dolar', 'Gain 14% super when you concede'], mods: { concedeFill: 0.14 } },
    a: { icon: '🧊', name: ['KALIN BUZ', 'THICK ICE'], desc: ['Buz %45 uzun sürer', 'The ice lasts 45% longer'], mods: { superTime: 0.45 } },
    b: { icon: '❄️', name: ['SOĞUK SMAÇ', 'COLD SMASH'], desc: ['Smacına dokunan rakip yavaşlar', 'Rivals who touch your smash slow down'], mods: { slowHit: 0.6 } },
    evo: ['1 sn sonra bir kar topu rakibi 0,8 sn dondurur', 'After 1s a snowball freezes the rival for 0.8s'],
  },
  fox: {
    mini: 'dash',
    passive: { icon: '🐾', name: ['SESSİZ PATİ', 'SOFT PAWS'], desc: ['Plase atınca bar %10 daha dolar', 'Tips give 10% more super'], mods: { tipFill: 0.1 } },
    a: { icon: '💰', name: ['DOLU ÇUVAL', 'FULL SACK'], desc: ['Maça %35 dolu barla başlarsın', 'Start with 35% super'], mods: { startFill: 0.35 } },
    b: { icon: '🎭', name: ['ŞAŞIRTMA', 'TRICKSTER'], desc: ['Smacına dokunan rakip yavaşlar', 'Rivals who touch your smash slow down'], mods: { slowHit: 0.6 } },
    evo: ['Çaldıktan sonra 6 sn boyunca smaçların rakibi kandırır', 'After the theft your smashes fool the rival for 6s'],
  },
  cupcake: {
    mini: 'hop',
    passive: { icon: '🍒', name: ['ŞEKER KOMASI', 'SUGAR RUSH'], desc: ['Sayı yiyince bar %14 dolar', 'Gain 14% super when you concede'], mods: { concedeFill: 0.14 } },
    a: { icon: '🧁', name: ['ÇİFTE KREMA', 'DOUBLE CREAM'], desc: ['Küçültme %40 uzun sürer', 'The shrinking lasts 40% longer'], mods: { superTime: 0.4 } },
    b: { icon: '🍰', name: ['AĞIR PASTA', 'HEAVY CAKE'], desc: ['Smacına dokunan rakip geri savrulur', 'Your smashes knock rivals back'], mods: { knock: 5 } },
    evo: ['Bomba yere krema saçar, rakip kayar', 'The bomb spills cream, the rival slips'],
  },
};

export const KIT_RULES = {
  passiveAt: 2,
  talentAt: 3,
  fillAt: 4,
  fillBonus: 0.2,   // level 4: super bar charges this much faster
  evoAt: 5,
  max: 5,
  twoPlayerLevel: 5, // local 2 player: everybody gets the full kit
};

// Global trainings (Kafa Topu style): 10 levels each, paid with coins, help every hero.
// mods are per level.
export const TRAININGS = [
  { id: 'smash', icon: '💥', name: ['SMAÇ', 'SMASH'], desc: ['Smaçlar sert dalar, rakibi daha sık deler', 'Harder smashes, more breakthroughs'], mods: { power: 0.015, curve: 0.5 } },
  { id: 'dig', icon: '🛡️', name: ['MANŞET', 'DIG'], desc: ['Daha uzağa yetişir, daha uzağa dalarsın', 'Reach and dive further'], mods: { digReach: 0.025, diveSpeed: 0.02 } },
  { id: 'block', icon: '🖐️', name: ['BLOK', 'BLOCK'], desc: ['Blok menzili ve enerjisi artar', 'Wider blocks, more energy'], mods: { blockReach: 0.03, blockFill: 0.006 } },
  { id: 'serve', icon: '🎯', name: ['SERVİS', 'SERVE'], desc: ['Servis smacı sert dalar, as enerji verir', 'Harder serves, aces charge super'], mods: { serve: 0.9, aceFill: 0.015 } },
  { id: 'energy', icon: '⚡', name: ['ENERJİ', 'ENERGY'], desc: ['Süper bar daha hızlı dolar', 'Super charges faster'], mods: { fill: 0.025 } },
  { id: 'stamina', icon: '👟', name: ['KONDİSYON', 'STAMINA'], desc: ['Hız artar, tuzaklar kısa sürer', 'Faster, curses end sooner'], mods: { speed: 0.008, resist: 0.03 } },
];
export const TRAINING_MAX = 10;
export const trainingCost = (level) => 60 + 40 * level + 10 * level * level;

// Bots train too, but always less than you: share of your training levels by bot level.
export const RIVAL_TRAINING = { easy: 0, medium: 0.25, hard: 0.5 };
// ... and their hero is always this many levels behind yours.
export const RIVAL_LEVEL_GAP = { easy: 9, medium: 2, hard: 1 };

// Tower cards: pick 1 of 3 after every floor; they stack until you lose.
export const TOWER_CARDS = [
  { id: 'power', icon: '💥', max: 4, name: ['ÇELİK KOL', 'STEEL ARM'], desc: ['Smaçların rakibi daha sık delip geçer', 'Your smashes break through more often'], mods: { power: 0.09, curve: 3 } },
  { id: 'speed', icon: '⚡', max: 3, name: ['RÜZGAR', 'TAILWIND'], desc: ['%8 daha hızlı koş', 'Run 8% faster'], mods: { speed: 0.08 } },
  { id: 'doubleJump', icon: '🦘', max: 1, name: ['ÇİFT ZIPLAMA', 'DOUBLE JUMP'], desc: ['Havada bir kez daha zıpla', 'Jump once more in the air'], mods: { doubleJump: 1 } },
  { id: 'size', icon: '💪', max: 2, name: ['BÜYÜME HAPI', 'GROWTH PILL'], desc: ['%12 daha büyük ol', 'Grow 12% bigger'], mods: { size: 0.12 } },
  { id: 'guard', icon: '🛟', max: 3, name: ['CAN SİMİDİ', 'LIFEBUOY'], desc: ['Her katta 1 topu yerden kurtarır', 'Saves 1 ball every floor'], mods: { guard: 1 } },
  { id: 'fill', icon: '🔋', max: 3, name: ['PİL', 'BATTERY'], desc: ['Süper bar %25 hızlı dolar', 'Super charges 25% faster'], mods: { fill: 0.25 } },
  { id: 'start', icon: '⭐', max: 2, name: ['HAZIR BAŞLA', 'HEAD START'], desc: ['Her kata +%50 süperle başla', 'Start floors with +50% super'], mods: { startFill: 0.5 } },
  { id: 'electric', icon: '🌩️', max: 1, name: ['ELEKTRİK', 'ELECTRIC'], desc: ['Her 3. smaç elektriklenir', 'Every 3rd smash is electrified'], mods: { nth: 3 } },
  { id: 'fireDig', icon: '🔥', max: 1, name: ['ATEŞLİ MANŞET', 'FIRE DIG'], desc: ['Fileye doğru manşet hücuma dönüşür', 'Digs toward the net become attacks'], mods: { fireDig: 1 } },
  { id: 'longArms', icon: '🙌', max: 2, name: ['UZUN KOLLAR', 'LONG ARMS'], desc: ['Smaç, manşet ve blok menzili artar', 'More smash, dig and block reach'], mods: { smashReach: 0.1, digReach: 0.15, blockReach: 0.2 } },
  { id: 'ice', icon: '❄️', max: 2, name: ['BUZ ELLER', 'ICE HANDS'], desc: ['Smacına dokunan rakip yavaşlar', 'Your smashes slow the rival'], mods: { slowHit: 0.7 } },
  { id: 'knock', icon: '🥊', max: 2, name: ['AĞIR TOP', 'HEAVY BALL'], desc: ['Smacına dokunan rakip geri savrulur', 'Your smashes knock rivals back'], mods: { knock: 5 } },
  { id: 'pierce', icon: '🗡️', max: 1, name: ['DELİCİ', 'PIERCER'], desc: ['Smaçların bloklanamaz', 'Your smashes cannot be blocked'], mods: { pierce: 1 } },
  { id: 'coin', icon: '🪙', max: 3, name: ['ALTIN ELLER', 'GOLDEN HANDS'], desc: ['Kat ödülü %40 artar', '+40% floor coins'], mods: { coin: 0.4 } },
];

// Tower difficulty and prizes.
export const TOWER = {
  matchTime: 40,
  bossEvery: 5,
  // last floor of each bot level; above that: hard
  easyUntil: 2,
  mediumUntil: 5,
  coins: (floor) => 25 + 12 * floor,
  trophies: 8,
  chest: (floor) => (floor % 5 ? null : floor >= 15 ? 'mega' : floor >= 10 ? 'gold' : 'bronze'),
  rivalLevel: (floor) => Math.min(5, 1 + Math.floor((floor - 1) / 2)),
  extraStats: (floor) => Math.max(0, floor - 10) * 0.25, // added to every rival stat
};

// Add up mod bags. nth is the exception: the most frequent one wins.
export function mergeMods(...bags) {
  const out = {};
  for (const bag of bags) {
    for (const [k, v] of Object.entries(bag ?? {})) {
      if (k === 'nth') out.nth = out.nth ? Math.min(out.nth, v) : v;
      else out[k] = (out[k] ?? 0) + v;
    }
  }
  return out;
}

export const scaleMods = (mods, n) => Object.fromEntries(Object.entries(mods).map(([k, v]) => [k, v * n]));

// Training levels ({ smash: 3, ... }) → mods. share: bots get a part of yours.
export const trainingMods = (levels = {}, share = 1) => mergeMods(
  ...TRAININGS.map((t) => scaleMods(t.mods, (levels[t.id] ?? 0) * share)),
);

// What a hero can do at a level. talent: 'a' | 'b' (only counts from level 3).
export function kitFor(blobId, level = 1, talent = 'a', ...extra) {
  const K = KITS[blobId] ?? KITS.blue;
  const R = KIT_RULES;
  return {
    mini: K.mini,
    evo: level >= R.evoAt,
    mods: mergeMods(
      level >= R.passiveAt ? K.passive.mods : null,
      level >= R.talentAt ? (K[talent] ?? K.a).mods : null,
      level >= R.fillAt ? { fill: R.fillBonus } : null,
      ...extra,
    ),
  };
}
