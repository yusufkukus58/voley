// Lightweight bilingual TR / EN switch.
// Flip DEFAULT_LANG to 'en' when preparing the global CrazyGames release!
const KEY = 'blobVolleyLang';
export const DEFAULT_LANG = 'tr';

export let LANG = (() => {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'tr' || saved === 'en') return saved;
  } catch { /* ignore storage errors */ }
  return DEFAULT_LANG;
})();

export const isTr = () => LANG === 'tr';
export const L = (trText, enText) => (LANG === 'tr' ? trText : enText);

export function setLang(lang) {
  LANG = lang === 'en' ? 'en' : 'tr';
  try { localStorage.setItem(KEY, LANG); } catch { /* ignore */ }
}

// Translated maps for static config entries (rarities, arenas, heroes, supers, chests, quests, leagues, achievements, road).
const TR_RARITY = {
  common: 'BAŞLANGIÇ',
  rare: 'NADİR',
  epic: 'EPİK',
  legendary: 'EFSANEVİ',
};

const TR_ARENA = {
  day: 'PLAJ',
  sunset: 'GÜN BATIMI',
  night: 'GECE',
  ice: 'BUZUL',
  volcano: 'YANARDAĞ',
  neon: 'NEON',
  space: 'UZAY',
  dojo: 'DOJO',
};

const TR_BLOB = {
  blue: ['MAVİ', 'DENGELİ'],
  orange: ['TURUNCU', 'HIZ CANAVARI'],
  pink: ['PEMBE', 'YÜKSEK SIÇRAYIŞ'],
  panda: ['PANDA', 'BAMBU ZIPLAYIŞI'],
  ninja: ['NİNJA', 'GÖLGE'],
  robot: ['SİBER', 'ROBO SMAÇÖR'],
  pirate: ['KAPTAN', 'DENİZ KORSANI'],
  shark: ['KÖPEKBALIĞI', 'DALGA KIRAN'],
  cowboy: ['KOVBOY', 'ALTIN KEMENT'],
  yeti: ['YETİ', 'BUZ DEVİ'],
  wizard: ['BÜYÜCÜ', 'GİZEMLİ'],
  astronaut: ['ASTRO', 'YILDIZ SIÇRAYICI'],
  alien: ['UZAYLI', 'KOZMİK IŞIN'],
  phantom: ['HAYALET', 'GÖRÜNMEZ TOP'],
  dragon: ['EJDERHA', 'ALEV FIRTINASI'],
  king: ['KRAL', 'ALTIN TAÇ'],
  knight: ['ŞÖVALYE', 'DEMİR DUVAR'],
  samurai: ['SAMURAY', 'KILIÇ USTASI'],
  dino: ['DİNO', 'T-REX DEPREMİ'],
  zeus: ['ZEUS', 'ŞİMŞEK TANRISI'],
};

const TR_SUPER = {
  giant: ['DEV OL', 'Devleşir ve topa erişimi büyür'],
  turbo: ['TURBO', 'Çılgın hız ve alevli smaçlar'],
  rocket: ['ROKET ZIPLAYIŞ', 'Yüksek sıçrayış ve alevli smaçlar'],
  shadowDash: ['GÖLGE ATILIMI', 'Topa ışınlanır, sonraki smaç kusursuz'],
  laserLock: ['LAZER KİLİT', 'Smaçlar rakibin boş köşesine kilitlenir'],
  cannonCurve: ['GÜLLE FALSO', 'Sert dalan falsolu top smacı'],
  freezeRay: ['TİPİ DONDUR', 'Rakibi dondurur, tuşa basarak kırabilir'],
  arcaneWarp: ['BÜYÜ BÜKÜMÜ', 'Topu havada file üstünden büker'],
  zeroG: ['SIFIR YERÇEKİMİ', 'Hafifler, uzağa yetişir, alevli smaç vurur'],
  meteor: ['METEOR ALEVİ', 'Patlayıcı alevli süper smaçlar'],
  royalShield: ['KRAL KALKANI', 'Yere düşen 1 topu otomatik kurtarır'],
  ironWall: ['DEMİR DUVAR', 'Smaçları sektirir, 2 kusursuz smaçta kırılır'],
  bambooBounce: ['BAMBU YAYI', 'Süper zıplama + 1 kurtarış kalkanı'],
  tidalWave: ['TSUNAMİ', 'Dev dalga rakipleri geri savurur!'],
  lassoPull: ['ALTIN KEMENT', 'Topu direkt smaç mesafene çeker!'],
  lightningCut: ['YILDIRIM KESİŞİ', 'Süper hız + keskin falsolu smaç'],
  ufoBeam: ['UFO IŞINI', 'Rakibi yavaşlatır ve topu çeker!'],
  ghostBall: ['HAYALET TOP', 'Top rakip sahada görünmezleşir!'],
  quakeRoar: ['REX DEPREMİ', 'Yeri sarsar, rakipleri havaya savurur!'],
  thunderStrike: ['ZEUS ŞİMŞEĞİ', 'Şimşek topu rakibin boş köşesine çakar!'],
};

const TR_CHEST = {
  bronze: ['BRONZ SANDIK', '2 Kart Destesi · Nadir Kahraman Şansı'],
  gold: ['ALTIN SANDIK', '3 Kart Destesi · Epik Kahraman Şansı'],
  mega: ['EFSANE SANDIK', '4 Kart Destesi · Efsanevi Kahraman!'],
};

const TR_BALL = {
  none: '🏐 KLASİK',
  ball_gold: '🏆 ALTIN',
  ball_fire: '🔥 LAV',
  ball_ice: '❄️ BUZ',
  ball_neon: '⚡ NEON',
  ball_galaxy: '🌌 GALAKSİ',
  ball_sakura: '🌸 SAKURA',
  ball_plasma: '🌩️ PLAZMA',
};

const TR_AURA = {
  none: '✨ AURA YOK',
  aura_fire: '🔥 ALEV HALKASI',
  aura_bolt: '⚡ ŞİMŞEK',
  aura_frost: '❄️ BUZ HALKASI',
  aura_star: '🌟 YILDIZ TOZU',
  aura_royal: '👑 KRAL ALTINI',
};

const TR_QUEST = {
  perfect: '3 Kusursuz Smaç Vur',
  wins2v2: '1 Adet 2v2 Takım Maçı Kazan',
  points: '12 Sayı Al',
  smashes: '10 Smaç Vur',
  digs: '4 Refleks Manşet Yap',
  supers: '3 Süper Güç Kullan',
  rally: '1 Kez Ralli x5 Ateşine Ulaş',
  blocks: '3 Blok Yap',
  tips: '4 Plase Yap',
  floors: 'Kulede 3 Kat Geç',
};

const TR_LEAGUE = {
  lg_bronze: 'BRONZ LİG',
  lg_silver: 'GÜMÜŞ LİG',
  lg_gold: 'ALTIN LİG',
  lg_diamond: 'ELMAS LİG',
  lg_champ: 'ŞAMPİYON LİGİ',
  lg_legend: 'EFSANE LİGİ',
};

const TR_ACH = {
  points: ['SAYI MAKİNESİ', 'Sayı al'],
  wins: ['GALİP', 'Maç kazan'],
  smashes: ['SMAÇ KRALI', 'Topa smaç vur'],
  supers: ['SÜPERSTAR', 'Süper gücünü kullan'],
  bubbles: ['BALON AVCISI', 'Güç balonu patlat'],
  hardWins: ['BOT KIRICI', 'ZOR botu yen'],
  flawless: ['KUSURSUZ', 'Sayı vermeden kazan'],
  blocks: ['DUVAR', 'Blok yap'],
  aces: ['SERVİSÇİ', 'As servis at'],
  floors: ['TIRMANICI', 'Kulede kat geç'],
  champion: ['ŞAMPİYON', 'Turnuva kazan'],
};

const TR_ROAD = {
  tr1: '120 ALTIN',
  tr2: 'BRONZ SANDIK',
  tr3: 'ALEV HALKASI AURA',
  tr4: 'ALTIN SANDIK',
  tr5: 'BUZ 3D TOPU',
  tr6: 'EFSANE SANDIK',
  tr7: 'YILDIZ TOZU AURA',
  tr8: 'KRAL ALTINI AURA',
  tr9: '600 ALTIN',
  tr10: '2 ALTIN SANDIK',
  tr11: 'SAKURA 3D TOPU',
  tr12: 'EFSANE SANDIK',
  tr13: '1000 ALTIN',
  tr14: 'GALAKSİ 3D TOPU',
  tr15: '2 EFSANE SANDIK',
  tr16: '3 EFSANE SANDIK + 2000',
};

const TR_POWERUP = {
  big: 'DEV!',
  fast: 'HIZLI!',
  jump: 'SÜPER ZIPLAYIŞ!',
  fire: 'ALEVLİ SMAÇ!',
  tiny: 'KÜÇÜK!',
  slow: 'YAVAŞ!',
  freeze: 'DONDU!',
  bigBall: 'DEV TOP!',
  lowGrav: 'UÇAN TOP!',
  laser: 'LAZER KİLİT!',
  curve: 'GÜLLE FALSO!',
  zeroG: 'SIFIR YERÇEKİMİ!',
  shield: 'KRAL KALKANI!',
  wall: 'DEMİR DUVAR!',
};

const TR_EVENT = {
  wind: 'DENİZ RÜZGARI',
  slip: 'BUZ PİSTİ',
  surge: 'LAV DALGASI',
  double: '2x SAYI ZAMANI',
  lowg: 'UZAY YERÇEKİMİ',
  sakuraWind: 'SAKURA ESİNTİSİ',
};

export const rarityName = (r, fb) => (isTr() ? (TR_RARITY[r] ?? fb) : fb);
export const arenaName = (id, fb) => (isTr() ? (TR_ARENA[id] ?? fb) : fb);
export const blobName = (b) => (isTr() ? (TR_BLOB[b.id]?.[0] ?? b.name) : b.name);
export const blobTitle = (b) => (isTr() ? (TR_BLOB[b.id]?.[1] ?? b.title) : b.title);
export const superName = (key, fb) => (isTr() ? (TR_SUPER[key]?.[0] ?? fb) : fb);
export const superDesc = (key, fb) => (isTr() ? (TR_SUPER[key]?.[1] ?? fb) : fb);
export const chestName = (id, fb) => (isTr() ? (TR_CHEST[id]?.[0] ?? fb) : fb);
export const chestDesc = (id, fb) => (isTr() ? (TR_CHEST[id]?.[1] ?? fb) : fb);
export const ballName = (b) => (isTr() ? (TR_BALL[b.id] ?? b.name) : b.name);
export const auraName = (a) => (isTr() ? (TR_AURA[a.id] ?? a.name) : a.name);
export const questTitle = (id, fb) => (isTr() ? (TR_QUEST[id] ?? fb) : fb);
export const leagueName = (lg) => (isTr() ? (TR_LEAGUE[lg.id] ?? lg.name) : lg.name);
export const leagueShort = (lg) => leagueName(lg).replace(' LİGİ', '').replace(' LİG', '').replace(' LEAGUE', '');
export const achName = (a) => (isTr() ? (TR_ACH[a.id]?.[0] ?? a.name) : a.name);
export const achDesc = (a) => (isTr() ? (TR_ACH[a.id]?.[1] ?? a.desc) : a.desc);
export const roadLabel = (m) => (isTr() ? (TR_ROAD[m.id] ?? m.label) : m.label);
export const powerupLabel = (kind, fb) => (isTr() ? (TR_POWERUP[kind] ?? fb) : fb);
export const eventName = (theme, id, fb) => (isTr() ? (theme === 'dojo' ? TR_EVENT.sakuraWind : (TR_EVENT[id] ?? fb)) : fb);
