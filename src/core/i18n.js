// Languages. The game starts in English, on CrazyGames in the player's language (their rule, see followSite).
// What the player picks in the settings always wins.
// Every text stands in the code in Turkish and English: L(turkish, english). The other languages are found
// by the English text in src/lang/<code>.js; what is missing there shows in English.
import es from '../lang/es.js';
import pt from '../lang/pt.js';
import de from '../lang/de.js';
import fr from '../lang/fr.js';

const KEY = 'blobVolleyLang'; // picked in the settings
const SITE_KEY = 'blobVolleySiteLang'; // told by the site
export const DEFAULT_LANG = 'en';
export const LANGS = { en: 'English', tr: 'Türkçe', es: 'Español', pt: 'Português', de: 'Deutsch', fr: 'Français' };
const WORDS = { es, pt, de, fr };

export let LANG = (() => {
  try {
    for (const key of [KEY, SITE_KEY]) {
      const saved = localStorage.getItem(key);
      if (Object.hasOwn(LANGS, saved)) return saved;
    }
  } catch { /* ignore storage errors */ }
  return DEFAULT_LANG;
})();

let known = new Map(); // English text -> translation, also with its values filled in
let patterns = null; // texts with values in them ("{0} COINS"), the most exact ones first
function patternsOf(words) {
  return Object.keys(words).filter((k) => /\{\d\}/.test(k)).map((k) => {
    const bare = k.replace(/\{\d\}/g, '');
    const value = bare.trim().length < 4 ? '(\\d+)' : '(.*?)'; // very short ones ("{0}m") only fit numbers
    const parts = k.split(/\{(\d)\}/);
    const order = parts.filter((_, i) => i % 2);
    const re = parts.map((x, i) => (i % 2 ? value : x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('');
    return { size: bare.length, re: new RegExp(`^${re}$`, 's'), order, to: words[k] };
  }).sort((a, b) => b.size - a.size);
}

// The English text in the player's language.
export function T(en) {
  const words = WORDS[LANG];
  if (!words || typeof en !== 'string') return en;
  if (Object.hasOwn(words, en)) return words[en];
  let out = known.get(en);
  if (out !== undefined) return out;
  out = en;
  const icon = /^([^\p{L}\p{N}<{]+ )(.+)$/su.exec(en); // "👑 ROYAL": the picture stays, the word is looked up
  if (icon && Object.hasOwn(words, icon[2])) out = icon[1] + words[icon[2]];
  else {
    patterns ??= patternsOf(words);
    for (const { re, order, to } of patterns) {
      const m = re.exec(en);
      if (!m) continue;
      out = to.replace(/\{(\d)\}/g, (all, n) => { const at = order.indexOf(n); return at < 0 ? '' : T(m[at + 1]); });
      break;
    }
  }
  if (known.size > 600) known = new Map();
  known.set(en, out);
  return out;
}

// For checks: what was asked for and has no translation.
export const missing = () => (WORDS[LANG] ? [...known].filter(([en, to]) => en === to && !Object.hasOwn(WORDS[LANG], en)).map(([en]) => en) : []);

// The player's language as the site tells it ("pt-BR"); one we do not have gets English.
// True: another language than the one on screen, and it is kept, so a reload shows it.
export function followSite(locale) {
  if (typeof locale !== 'string' || !locale) return false;
  const code = locale.toLowerCase().split(/[-_]/)[0];
  const lang = Object.hasOwn(LANGS, code) ? code : DEFAULT_LANG;
  try {
    if (Object.hasOwn(LANGS, localStorage.getItem(KEY))) return false;
    localStorage.setItem(SITE_KEY, lang);
    return lang !== LANG && localStorage.getItem(SITE_KEY) === lang;
  } catch { return false; }
}

export const isTr = () => LANG === 'tr';
export const L = (trText, enText) => (LANG === 'tr' ? trText : T(enText));

export function setLang(lang) {
  LANG = Object.hasOwn(LANGS, lang) ? lang : DEFAULT_LANG;
  known = new Map();
  patterns = null;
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
  candy: 'ŞEKER DİYARI',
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
  bee: ['VIZVIZ', 'BAL KANATLI'],
  penguin: ['PENGU', 'BUZ KAYAKÇISI'],
  fox: ['TİLKİ', 'KURNAZ HIRSIZ'],
  cupcake: ['PASTA KRAL', 'TATLI ZORBA'],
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
  honeyTrap: ['BAL TUZAĞI', 'Rakip bala yapışır, sen hızlanırsın!'],
  foxTheft: ['KURNAZ HIRSIZ', 'Rakibin enerjisinin yarısını çalar, topu boş köşeye atar!'],
  iceSlide: ['BUZ PİSTİ', 'Rakibin ayağı kayar, topu boş köşeye yollar!'],
  creamBomb: ['KREMA BOMBASI', 'Rakibi küçültür, topu boş köşeye yollar!'],
};

const TR_CHEST = {
  bronze: ['BRONZ SANDIK', '2 Kart Destesi · Nadir Kahraman Şansı'],
  gold: ['ALTIN SANDIK', '3 Kart Destesi · Epik Kahraman Şansı'],
  mega: ['EFSANE SANDIK', '4 Kart Destesi · %50 Efsanevi Kahraman'],
  pack_sand: ['KUMSAL PAKETİ', '3 Kahraman Kartı'],
  pack_star: ['YILDIZ PAKETİ', '4 Kahraman Kartı · Epik Şansı'],
  pack_legend: ['EFSANE PAKETİ', '5 Kahraman Kartı · %50 Yeni Kahraman'],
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
  ball_ev_moon: '🌙 AY',
  ball_ev_candy: '🍬 ŞEKER',
  ball_ev_storm: '💨 FIRTINA',
  ball_ev_titan: '💪 TİTAN',
  ball_ev_snow: '❄️ KAR TANESİ',
  ball_ev_bolt: '🌩️ YILDIRIM',
  ball_ev_pixel: '👾 PİKSEL',
  ball_ev_dragon: '🐉 EJDER',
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
  digs: ['MANŞET USTASI', 'Manşetle topu kurtar'],
  perfect: ['ZAMANLAMA USTASI', 'Kusursuz smaç vur'],
  rally: ['ALEV ALEV', 'Ralli x5 ateşine ulaş'],
  stars: ['MASALCI', 'Hikâye yıldızı topla'],
  arenas: ['GEZGİN', 'Yeni arena aç'],
  heroes: ['KOLEKSİYONCU', 'Yeni kahraman aç'],
  upgrades: ['ANTRENÖR', 'Kahraman yükselt'],
  chestsOpened: ['HAZİNE AVCISI', 'Sandık aç'],
  dailyDays: ['SADIK TARAFTAR', 'Günlük hediye al'],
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
  sugar: 'ŞEKER COŞKUSU · SÜPERLER HIZLI DOLAR',
  sakuraWind: 'SAKURA ESİNTİSİ',
};

export const rarityName = (r, fb) => (isTr() ? (TR_RARITY[r] ?? fb) : T(fb));
export const arenaName = (id, fb) => (isTr() ? (TR_ARENA[id] ?? fb) : (id === 'space' && WORDS[LANG]?.['OUTER SPACE']) || T(fb)); // "SPACE" is also the key
export const blobName = (b) => (isTr() ? (TR_BLOB[b.id]?.[0] ?? b.name) : T(b.name));
export const blobTitle = (b) => (isTr() ? (TR_BLOB[b.id]?.[1] ?? b.title) : T(b.title));
export const superName = (key, fb) => (isTr() ? (TR_SUPER[key]?.[0] ?? fb) : T(fb));
export const superDesc = (key, fb) => (isTr() ? (TR_SUPER[key]?.[1] ?? fb) : T(fb));
export const chestName = (id, fb) => (isTr() ? (TR_CHEST[id]?.[0] ?? fb) : T(fb));
export const chestDesc = (id, fb) => (isTr() ? (TR_CHEST[id]?.[1] ?? fb) : T(fb));
export const ballName = (b) => (isTr() ? (b.tr ?? TR_BALL[b.id] ?? b.name) : T(b.name));
export const auraName = (a) => (isTr() ? (TR_AURA[a.id] ?? a.name) : T(a.name));
export const questTitle = (id, fb) => (isTr() ? (TR_QUEST[id] ?? fb) : T(fb));
export const leagueName = (lg) => (isTr() ? (TR_LEAGUE[lg.id] ?? lg.name) : T(lg.name));
export const leagueShort = (lg) => (isTr() ? leagueName(lg).replace(' LİGİ', '').replace(' LİG', '') : T(lg.name.replace(' LEAGUE', '')));
export const achName = (a) => (isTr() ? (TR_ACH[a.id]?.[0] ?? a.name) : T(a.name));
export const achDesc = (a) => (isTr() ? (TR_ACH[a.id]?.[1] ?? a.desc) : T(a.desc));
export const roadLabel = (m) => (isTr() ? (TR_ROAD[m.id] ?? m.label) : T(m.label));
export const powerupLabel = (kind, fb) => (isTr() ? (TR_POWERUP[kind] ?? fb) : T(fb));
export const eventName = (theme, id, fb) => (isTr() ? (theme === 'dojo' ? TR_EVENT.sakuraWind : (TR_EVENT[id] ?? fb)) : T(fb));
