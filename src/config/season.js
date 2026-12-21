// The season road: a new one every month, free for everybody. All XP earned in matches also counts as
// season points; every step reached can be collected by hand. What is left over when the month ends is
// paid by itself. One season per month of the year, so a season (and its ball) is back after a year.
//   hero  joins at the middle step (or pays a chest when already owned) and gives the card steps
//   ball  colors of its three strips + the sign painted on it (eventBalls.js)     sky  panel colors
export const SEASONS = [
  { id: 'newyear', icon: '👑', name: ['YENİ YIL KRALLIĞI', 'NEW YEAR KINGDOM'], hero: 'king', sky: ['#f0b429', '#5a2a7a'],
    ball: { name: ['KRALLIK', 'ROYAL'], strips: ['#ffd24a', '#5b2a8c', '#ffd24a'], sign: 'star', ink: '#fff3b0' } },
  { id: 'hearts', icon: '🛡️', name: ['CESUR KALPLER', 'BRAVE HEARTS'], hero: 'knight', sky: ['#f2557f', '#5c1238'],
    ball: { name: ['KALP', 'HEART'], strips: ['#ff5d88', '#fff1f5', '#ff5d88'], sign: 'heart', ink: '#e0245e' } },
  { id: 'blossom', icon: '🌸', name: ['BAHAR ÇİÇEĞİ', 'SPRING BLOSSOM'], hero: 'samurai', sky: ['#ff9dbb', '#7a2450'],
    ball: { name: ['ÇİÇEK', 'BLOSSOM'], strips: ['#ffc4d8', '#ffffff', '#8fd18a'], sign: 'flower', ink: '#ff6f9f' } },
  { id: 'robots', icon: '🤖', name: ['ROBOT ATÖLYESİ', 'ROBOT WORKSHOP'], hero: 'robot', sky: ['#35b6e8', '#173a5e'],
    ball: { name: ['ÇARK', 'GEAR'], strips: ['#7f93a8', '#22384f', '#7f93a8'], sign: 'gear', ink: '#4fe0ff' } },
  { id: 'jungle', icon: '🦖', name: ['YEŞİL ORMAN', 'GREEN JUNGLE'], hero: 'dino', sky: ['#4fc25a', '#12432f'],
    ball: { name: ['ORMAN', 'JUNGLE'], strips: ['#3fae4c', '#f4e7b0', '#2b7f43'], sign: 'leaf', ink: '#1f7a3a' } },
  { id: 'summer', icon: '🦈', name: ['YAZ DALGASI', 'SUMMER WAVE'], hero: 'shark', sky: ['#22b8e0', '#0c3d73'],
    ball: { name: ['DALGA', 'WAVE'], strips: ['#19a7dd', '#ffffff', '#ffc93c'], sign: 'drop', ink: '#0f86c9' } },
  { id: 'pirates', icon: '🏴‍☠️', name: ['KORSAN ADASI', 'PIRATE ISLAND'], hero: 'pirate', sky: ['#20a89a', '#4a2a18'],
    ball: { name: ['KORSAN', 'PIRATE'], strips: ['#2a2f3d', '#d93636', '#2a2f3d'], sign: 'gem', ink: '#ffd24a' } },
  { id: 'galaxy', icon: '🚀', name: ['UZAY YOLU', 'SPACE ROAD'], hero: 'astronaut', sky: ['#7c5cf0', '#131340'],
    ball: { name: ['GEZEGEN', 'PLANET'], strips: ['#2b2a78', '#ff8f4a', '#2b2a78'], sign: 'planet', ink: '#ffe6a8' } },
  { id: 'west', icon: '🤠', name: ['ALTIN SONBAHAR', 'GOLDEN AUTUMN'], hero: 'cowboy', sky: ['#e8892f', '#5c2a14'],
    ball: { name: ['SONBAHAR', 'AUTUMN'], strips: ['#d9691e', '#ffe3ae', '#a33f18'], sign: 'leaf', ink: '#d9481e' } },
  { id: 'mystery', icon: '👻', name: ['GİZEMLİ GECE', 'MYSTERY NIGHT'], hero: 'phantom', sky: ['#8a4fe0', '#1c1238'],
    ball: { name: ['GİZEM', 'MYSTERY'], strips: ['#3a1d6e', '#ff8a1e', '#3a1d6e'], sign: 'moon', ink: '#ffe9a0' } },
  { id: 'storm', icon: '⚡', name: ['YILDIRIM AYI', 'MONTH OF THUNDER'], hero: 'zeus', sky: ['#3f8cf5', '#1b2458'],
    ball: { name: ['ZEUS', 'ZEUS'], strips: ['#f4f8ff', '#2d62d8', '#f4f8ff'], sign: 'bolt', ink: '#ffd92e' } },
  { id: 'winter', icon: '❄️', name: ['KIŞ ŞENLİĞİ', 'WINTER FESTIVAL'], hero: 'yeti', sky: ['#58c4f7', '#1a3d80'],
    ball: { name: ['KIŞ', 'WINTER'], strips: ['#d7263d', '#ffffff', '#1f9d63'], sign: 'flake', ink: '#4fb4f0' } },
].map((s) => ({ ...s, ballId: `ball_se_${s.id}` }));

// at: season points needed. cards: of the season's hero.
export const SEASON_STEPS = [
  { at: 100, coins: 100 }, { at: 250, chest: 'bronze' }, { at: 420, cards: 3 }, { at: 600, coins: 150 }, { at: 800, chest: 'gold' },
  { at: 1000, cards: 4 }, { at: 1220, coins: 200 }, { at: 1450, chest: 'bronze' }, { at: 1700, coins: 250 }, { at: 1950, hero: true },
  { at: 2200, coins: 250 }, { at: 2470, chest: 'gold' }, { at: 2740, cards: 6 }, { at: 3020, coins: 300 }, { at: 3300, chest: 'mega' },
  { at: 3600, cards: 8 }, { at: 3900, coins: 400 }, { at: 4250, chest: 'gold' }, { at: 4600, coins: 600 }, { at: 5000, ball: true },
];
export const SEASON_TOP = SEASON_STEPS.at(-1).at;
export const SEASON_AGAIN = 'mega'; // chest instead of a hero or ball the player already has

// Seasons are numbered by month: year * 12 + month (0..11), local time.
export const seasonIdOf = (date) => date.getFullYear() * 12 + date.getMonth();
export const seasonOf = (id) => SEASONS[((id % 12) + 12) % 12];
export const seasonEnd = (id) => new Date(Math.floor(id / 12), (id % 12) + 1, 1);
export const stepsAt = (points) => SEASON_STEPS.filter((s) => points >= s.at).length;
