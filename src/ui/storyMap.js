import { CONFIG } from '../config/config.js';
import { DAILY, WORLDS, STAGES, STAGE_COUNT, STAGE_PATH, STORY, TWISTS, stageOf } from '../config/story.js';
import { bossMoveOf } from '../core/bossMoves.js';
import { blobById, arenaById } from '../core/setup.js';
import { coinSvg, chestSvg } from './icons.js';
import { ico } from './art.js';
import { L, arenaName, blobName } from '../core/i18n.js';

const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;

// Story map: one picture per world with its five stages on a path, and a card with
// everything about the picked stage. onPlay(n) starts it, onHero() opens the hero screen.
export function showStory(parent, { profile, setup, portraits, sound, onPlay, onHero }) {
  const firstNew = Array.from({ length: STAGE_COUNT }, (_, n) => n).find((n) => !(profile.stageMask(n) & 1)) ?? STAGE_COUNT - 1;
  let pick = Math.min(profile.storyNext, firstNew);
  let w = Math.floor(pick / STAGES);
  const wrap = document.createElement('div');
  wrap.className = 'panel-wrap story-wrap';
  wrap.innerHTML = `
    <div class="story">
      <header>
        <h2>🗺️ ${L('HİKÂYE', 'STORY')}</h2>
        <b class="st-total"></b>
        <button class="panel-x">✕</button>
      </header>
      <div class="st-map"></div>
      <div class="st-card"></div>
      <nav class="st-worlds"></nav>
    </div>`;
  parent.appendChild(wrap);
  const q = (s) => wrap.querySelector(s);

  const close = () => { wrap.remove(); removeEventListener('keydown', onKey); };
  const go = () => { close(); onPlay(pick); };
  const turn = (d) => {
    const next = w + d;
    if (next < 0 || next >= WORLDS.length) return;
    w = next;
    pick = w * STAGES + Math.max(0, Math.min(STAGES - 1, profile.storyNext - w * STAGES));
    sound('whoosh');
    draw();
  };
  const onKey = (e) => {
    if (e.code === 'Escape') close();
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') turn(-1);
    if (e.code === 'ArrowRight' || e.code === 'KeyD') turn(1);
    if ((e.code === 'Enter' || e.code === 'Space') && pick <= profile.storyNext) { e.preventDefault(); go(); }
  };
  addEventListener('keydown', onKey);

  const starRow = (mask) => [0, 1, 2].map((i) => `<i class="${mask & (1 << i) ? 'on' : ''}">★</i>`).join('');

  const draw = () => {
    const open = profile.storyNext; // first stage that has not been won yet
    const world = WORLDS[w];
    const arena = arenaById(world.arena);
    q('.st-total').textContent = `★ ${profile.storyStars} / ${STAGE_COUNT * 3}`;
    const line = STAGE_PATH.map(([x, y]) => `${x},${y}`).join(' ');
    const doneLine = STAGE_PATH.slice(0, Math.max(0, Math.min(STAGES, open - w * STAGES + 1))).map(([x, y]) => `${x},${y}`).join(' ');
    q('.st-map').style.backgroundImage = `url(${arena.texture})`;
    q('.st-map').innerHTML = `
      <div class="st-name"><small>${L(`${w + 1}. DÜNYA`, `WORLD ${w + 1}`)}</small>${arenaName(arena.id, arena.name)}</div>
      <button class="st-arrow l" data-turn="-1" ${w === 0 ? 'disabled' : ''}>◀</button>
      <button class="st-arrow r" data-turn="1" ${w === WORLDS.length - 1 ? 'disabled' : ''}>▶</button>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="${line}"/><polyline class="done" points="${doneLine}"/></svg>
      ${STAGE_PATH.map(([x, y], i) => {
    const n = w * STAGES + i;
    const boss = i === STAGES - 1;
    const mask = profile.stageMask(n);
    const locked = n > open;
    return `<button class="st-node ${boss ? 'boss' : ''} ${locked ? 'locked' : ''} ${mask ? 'won' : ''} ${n === open ? 'next' : ''} ${n === pick ? 'sel' : ''}"
          data-n="${n}" style="left:${x}%;top:${y}%">
          ${boss ? `<img src="${portraits[world.boss] ?? ''}" alt="">` : `<b>${i + 1}</b>`}
          <span class="st-stars">${locked ? '🔒' : starRow(mask)}</span></button>`;
  }).join('')}`;

    const st = stageOf(pick, setup.p1);
    const rival = blobById(st.rival);
    const tw = st.twist && TWISTS[st.twist];
    const mask = profile.stageMask(pick);
    const locked = pick > open;
    const move = st.boss && bossMoveOf(st.rival);
    q('.st-card').innerHTML = `
      <div class="st-rival" style="--c:${hex(rival.color)}"><img src="${portraits[st.rival] ?? ''}" alt="">
        <b>${st.boss ? '👹 ' : ''}${blobName(rival)}</b><small>${L('SV', 'LV')} ${st.rivalLevel}</small></div>
      <div class="st-info">
        ${move ? `<p class="st-twist boss">${ico(move.icon)} <b>${L(...move.name)}</b> ${L(...move.hint)}</p>`
    : tw ? `<p class="st-twist">${ico(tw.icon)} <b>${L(...tw.name)}</b> ${L(...tw.desc)}</p>`
      : `<p class="st-twist plain">🏐 ${L(`${st.winScore} sayı alan kazanır`, `First to ${st.winScore} wins`)}</p>`}
        ${st.goals.map((g, i) => `<p class="st-goal ${mask & (1 << i) ? 'on' : ''}"><i>★</i>${L(...g.text)}</p>`).join('')}
      </div>
      <div class="st-go">
        <button class="st-hero" data-hero="1" title="${L('Kahraman değiştir', 'Change hero')}"><img src="${portraits[setup.p1] ?? ''}" alt=""><small>${L('DEĞİŞTİR', 'CHANGE')}</small></button>
        <div>
          <div class="st-prize">${mask & 1 ? `${coinSvg(18)} ${STORY.replayCoins}` : `${coinSvg(18)} ${st.coins}${st.boss ? ` ${chestSvg(world.chest, 26)} 🃏${STORY.bossCards}` : ''}`}</div>
          <button class="claim big st-play ${locked ? 'off' : ''}" ${locked ? 'disabled' : ''}>${locked ? L('🔒 KİLİTLİ', '🔒 LOCKED') : L('OYNA ▶', 'PLAY ▶')}</button>
        </div>
      </div>`;

    q('.st-worlds').innerHTML = WORLDS.map((x, i) => {
      const a = CONFIG.arenas.find((y) => y.id === x.arena);
      const stars = profile.worldStars(i);
      return `<button class="${i === w ? 'on' : ''} ${i * STAGES > open ? 'locked' : ''}" data-w="${i}" style="background-image:url(${a.texture})">
        <b>${i * STAGES > open ? '🔒' : `★${stars}`}</b></button>`;
    }).join('');
  };

  wrap.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (e.target === wrap || b?.classList.contains('panel-x')) { close(); return; }
    if (!b) return;
    b.blur();
    if (b.dataset.turn) turn(Number(b.dataset.turn));
    else if (b.dataset.w) turn(Number(b.dataset.w) - w);
    else if (b.dataset.n) { pick = Number(b.dataset.n); sound('tick'); draw(); }
    else if (b.dataset.hero) { close(); onHero(); }
    else if (b.classList.contains('st-play')) go();
  });
  draw();
}

// "Match of the day": what is special today, the prize, play.
export function showDailyMatch(parent, { profile, match, portraits, sound, onPlay }) {
  const tw = TWISTS[match.twist];
  const rival = blobById(match.rival);
  const arena = arenaById(match.arena);
  const done = profile.dailyMatchDone;
  const wrap = document.createElement('div');
  wrap.className = 'panel-wrap';
  wrap.innerHTML = `
    <div class="panel dm-panel">
      <h3>📅 ${L('GÜNÜN MAÇI', 'MATCH OF THE DAY')}</h3>
      <button class="panel-x">✕</button>
      <div class="panel-body">
        <div class="dm-top" style="background-image:url(${arena.texture})">
          <span class="dm-ico">${ico(tw.icon)}</span>
          <div><b>${L(...tw.name)}</b><small>${L(...tw.desc)}</small></div>
          <img src="${portraits[match.rival] ?? ''}" alt="">
        </div>
        <div class="dm-row"><span>${arenaName(arena.id, arena.name)} · ${L('RAKİP', 'RIVAL')}: ${blobName(rival)}</span>
          <span class="dm-prize">${done ? `✔ ${L('ÖDÜL ALINDI', 'PRIZE CLAIMED')}` : `${coinSvg(20)} ${DAILY.coins} ${chestSvg(DAILY.chest, 30)}`}</span></div>
        <button class="claim big">${done ? L('YİNE OYNA ▶', 'PLAY AGAIN ▶') : L('OYNA ▶', 'PLAY ▶')}</button>
        <p class="kit-note small">${L('Her gün farklı bir kural. Ödül günde bir kez.', 'A different rule every day. One prize a day.')}</p>
      </div>
    </div>`;
  parent.appendChild(wrap);
  const close = () => { wrap.remove(); removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.code === 'Escape') close(); };
  addEventListener('keydown', onKey);
  wrap.addEventListener('click', (e) => {
    if (e.target === wrap || e.target.classList.contains('panel-x')) close();
    else if (e.target.closest('.claim')) { sound('whoosh'); close(); onPlay(); }
  });
}
