import { TOWER, TOWER_CARDS } from '../config/powers.js';
import { art, ico } from './art.js';
import { coinSvg, chestSvg, trophySvg } from './icons.js';
import { L } from '../core/i18n.js';

// Tower intro: what the mode is, in pictures, before the hero pick. onGo: open the hero pick.
// The ladder on the left shows the floors ahead: bot level, boss floors, chest floors, record.
export function showTowerIntro(parent, profile, sound, onGo) {
  const best = profile.towerBest;
  const top = Math.max(10, Math.ceil((best + 3) / 5) * 5);
  const level = (f) => (f <= TOWER.easyUntil ? ['easy', L('KOLAY', 'EASY')]
    : f <= TOWER.mediumUntil ? ['medium', L('ORTA', 'MEDIUM')] : ['hard', L('ZOR', 'HARD')]);
  const floors = Array.from({ length: top }, (_, i) => top - i).map((f) => {
    const boss = f % TOWER.bossEvery === 0;
    const chest = TOWER.chest(f);
    const [cls, name] = level(f);
    return `<div class="tw-floor ${boss ? 'boss' : ''} ${f <= best ? 'beaten' : ''} ${f === best ? 'record' : ''}">
      <b>${f}</b>
      <span class="tw-lvl ${cls}">${boss ? `${ico('👑')} BOSS` : name}</span>
      <span class="tw-prize">${chest ? chestSvg(chest, 22) : ''}${coinSvg(14)} ${TOWER.coins(f)}</span>
      ${f === best ? `<i class="tw-rec">${L('REKORUN', 'YOUR BEST')}</i>` : ''}
    </div>`;
  }).join('');
  const sample = [...TOWER_CARDS].sort(() => Math.random() - 0.5).slice(0, 3);
  const tower = art('tower/tower');
  const bg = art('tower/bg');

  const wrap = document.createElement('div');
  wrap.className = 'panel-wrap';
  wrap.innerHTML = `
    <div class="panel tower-intro" ${bg ? `style="--tw-bg:url(${bg})"` : ''}>
      <h3>${ico('🗼')} ${L('KULE', 'THE TOWER')} <small>${L('Ne kadar yükseğe çıkabilirsin?', 'How high can you climb?')}</small></h3>
      <button class="panel-x">✕</button>
      <div class="tw-body">
        <div class="tw-ladder">
          ${tower ? `<img class="tw-art" src="${tower}" alt="">` : ''}
          <div class="tw-floors">${floors}</div>
        </div>
        <div class="tw-info">
          <div class="tw-steps">
            <div class="tw-step"><i>1</i>${ico('🏐')}<p><b>${L('Her kat kısa bir maç', 'Every floor is a short match')}</b>
              ${L(`${TOWER.matchTime} saniye. Süre bitince önde olan kazanır. Her katta rakip biraz daha güçlü.`, `${TOWER.matchTime} seconds. Whoever leads when time is up wins. Every floor the rival gets a bit stronger.`)}</p></div>
            <div class="tw-step"><i>2</i>${ico('🃏')}<p><b>${L('Kazan, 3 karttan birini seç', 'Win, pick 1 of 3 cards')}</b>
              ${L('Seçtiğin kart tırmanış bitene kadar sende kalır. Kartlar üst üste biner, gittikçe güçlenirsin!', 'Your card stays for the whole climb. Cards stack, so you keep getting stronger!')}</p></div>
            <div class="tw-step"><i>3</i>${ico('👑')}<p><b>${L(`Her ${TOWER.bossEvery}. kat BOSS`, `Every ${TOWER.bossEvery}th floor: BOSS`)}</b>
              ${L('Efsanevi bir rakip. Yenersen sandık kazanırsın.', 'A legendary rival. Beat it for a chest.')}</p></div>
            <div class="tw-step danger"><i>!</i>${ico('💣')}<p><b>${L('Bir kez kaybedersen biter', 'Lose once and it is over')}</b>
              ${L('Kazandıkların sende kalır, rekorun kaydedilir. Sonra en baştan tekrar dene!', 'You keep what you won and your record is saved. Then try again from the start!')}</p></div>
          </div>
          <div class="tw-cards"><span>${L('Kart örnekleri', 'Sample cards')}</span>${sample.map((c) => `
            <div class="tw-card">${ico(c.icon)}<b>${L(...c.name)}</b><small>${L(...c.desc)}</small></div>`).join('')}</div>
          <div class="tw-pay">${L('Her kat', 'Every floor')}: ${coinSvg(16)} + ${trophySvg(16)} ${TOWER.trophies} + XP</div>
          <div class="tw-go">
            <div class="tw-best">${L('REKOR', 'BEST')}<b>${best ? L(`${best}. KAT`, `FLOOR ${best}`) : '—'}</b></div>
            <button class="claim big tw-start">${L('KAHRAMAN SEÇ ▶', 'PICK A HERO ▶')}</button>
          </div>
        </div>
      </div>
    </div>`;
  parent.appendChild(wrap);
  // Start the ladder at the bottom (floor 1) or just under the record.
  const list = wrap.querySelector('.tw-floors');
  const mark = wrap.querySelector('.tw-floor.record');
  list.scrollTop = mark ? mark.offsetTop - list.clientHeight / 2 : list.scrollHeight;

  const close = () => { wrap.remove(); removeEventListener('keydown', onKey); };
  const go = () => { close(); sound('whoosh'); onGo(); };
  const onKey = (e) => {
    if (e.code === 'Escape') close();
    if (e.code === 'Enter') go();
  };
  addEventListener('keydown', onKey);
  wrap.addEventListener('click', (e) => {
    if (e.target === wrap || e.target.classList.contains('panel-x')) close();
    else if (e.target.closest('.tw-start')) go();
  });
}
