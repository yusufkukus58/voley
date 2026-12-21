// Drawn pictures that replace emoji and placeholders as soon as their file exists in
// src/assets/art (no code change needed):
//   icons/<name>.png    power, talent, card and twist icons (names below)
//   league/<id>.png     league badges: lg_bronze ... lg_legend
//   super/<hero>.png    the pose shown when a hero fires its super
//   tower/tower.png     the tower itself,  tower/bg.jpg  the card screen behind it
//   chest/<id>_open.png the open chest (bronze, gold, mega) when a chest is tapped
//   tips/<1..6>.jpg     loading-screen tip pictures (same order as TIPS in main.js)
// The prompts for all of them are in resimler/PROMPTLAR.md.
const files = import.meta.glob('../assets/art/**/*.{png,webp,jpg,jpeg}', { eager: true, query: '?url', import: 'default' });
const ART = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [path.replace('../assets/art/', '').replace(/\.\w+$/, ''), url]),
);

// Url of a picture, or undefined while it has not been drawn yet.
export const art = (name) => ART[name];

// Emoji used in the game data → icon file. The order is the order on the drawn sheets
// (16 per sheet, left to right, top to bottom).
export const ICON_SHEETS = [
  [['🧱', 'brick'], ['🦶', 'foot'], ['🖐️', 'hand'], ['🏃', 'run'], ['⏩', 'forward'], ['🦘', 'double_jump'], ['🪶', 'feather'], ['⏬', 'dive'],
    ['🎋', 'bamboo'], ['🛟', 'lifebuoy'], ['🤸', 'flexible'], ['💨', 'dash'], ['👥', 'clone'], ['🌫️', 'smoke'], ['🧮', 'calculator'], ['🔋', 'battery']],
  [['🔌', 'plug'], ['💰', 'money_bag'], ['⚫', 'cannonball'], ['🧨', 'dynamite'], ['🦈', 'shark'], ['🌀', 'vortex'], ['🌅', 'tide'], ['🃏', 'joker'],
    ['🪢', 'rope'], ['🤠', 'cowboy_hat'], ['🧊', 'ice_cube'], ['🌨️', 'snow_cloud'], ['🧥', 'fur_coat'], ['🫧', 'bubbles'], ['📖', 'spell_book'], ['🧭', 'compass']],
  [['🌙', 'moon'], ['🚀', 'rocket'], ['👽', 'alien'], ['🔦', 'beam'], ['🤫', 'quiet'], ['😱', 'scare'], ['🔥', 'fire'], ['🌋', 'volcano'],
    ['🐉', 'dragon'], ['👑', 'crown'], ['🛡️', 'shield'], ['💎', 'gem'], ['⚔️', 'swords'], ['🏰', 'castle'], ['🗡️', 'dagger'], ['🎯', 'target']],
  [['⚡', 'bolt'], ['🦕', 'thick_skin'], ['📢', 'roar'], ['⛈️', 'storm'], ['🌩️', 'shock'], ['💪', 'muscle'], ['🥷', 'ninja'], ['💣', 'bomb'],
    ['❄️', 'snowflake'], ['☄️', 'meteor'], ['🌊', 'wave'], ['🛸', 'ufo'], ['👻', 'ghost'], ['🦖', 'trex'], ['💥', 'impact'], ['👟', 'sneaker']],
  [['⭐', 'star'], ['🙌', 'long_arms'], ['🥊', 'glove'], ['🪙', 'coin_hand'], ['🐸', 'spring'], ['🥶', 'chill'], ['🐌', 'snail'], ['🐜', 'tiny'],
    ['🎈', 'balloon'], ['🏐', 'volleyball'], ['🪨', 'rock'], ['✖️', 'double'], ['🗺️', 'map'], ['🌐', 'online'], ['🗼', 'tower'], ['📅', 'calendar']],
];
const ICONS = new Map(ICON_SHEETS.flat());

export const iconUrl = (emoji) => ART[`icons/${ICONS.get(emoji)}`];

// HTML for an icon: the drawn one (as tall as the text around it) or the emoji itself.
export function ico(emoji) {
  const url = iconUrl(emoji);
  return url ? `<img class="pico" src="${url}" alt="" draggable="false">` : emoji;
}

// League badge, same idea.
export function leagueIco(lg) {
  const url = ART[`league/${lg.id}`];
  return url ? `<img class="pico" src="${url}" alt="" draggable="false">` : lg.icon;
}
