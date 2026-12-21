import { CONFIG } from '../config/config.js';
import { SEASON_STEPS, SEASON_TOP, SEASON_AGAIN, stepsAt } from '../config/season.js';
import { ballSkinById } from '../entities/ballSkins.js';
import { blobById } from '../core/setup.js';
import { ballPicture } from './portraits.js';
import { coinSvg, chestSvg } from './icons.js';
import { ico } from './art.js';
import { showTopPrize } from './celebrate.js';
import { showHeroUp } from './upgradeShow.js';
import { L, blobName, chestName } from '../core/i18n.js';
import './season.css';

const colors = (def) => `--a:${def.sky[0]};--b:${def.sky[1]}`;
const ballImg = (def, models) => `<img class="sn-ball" src="${ballPicture(ballSkinById(def.ballId), models) ?? ''}" alt="" draggable="false">`;
const heroImg = (def, portraits) => `<img class="sn-hero" src="${portraits[def.hero] ?? ''}" alt="" draggable="false">`;

function timeLeft(ms) {
  const h = Math.max(1, Math.ceil(ms / 3600000));
  return h >= 24 ? L(`${Math.floor(h / 24)} GÜN`, `${Math.floor(h / 24)} DAYS`) : L(`${h} SAAT`, `${h} HOURS`);
}

// How far the filled line reaches, in steps (0..20): steps are drawn evenly although they cost more and more.
function place(points) {
  const n = stepsAt(points);
  if (n >= SEASON_STEPS.length) return n;
  const from = n ? SEASON_STEPS[n - 1].at : 0;
  return n + (points - from) / (SEASON_STEPS[n].at - from);
}

// The button in the lobby's top bar.
export function seasonPillHtml(profile) {
  const { def, points, steps, seen } = profile.seasonNow;
  const ready = steps.filter((s) => s.ready).length;
  const at = place(points);
  const n = Math.floor(at);
  return `<span class="sn-pill" style="${colors(def)}"><i class="sn-ico">${ico(def.icon)}</i>
    <span class="sn-pill-txt"><b>${L(...def.name)}</b><span class="sn-mini"><i style="width:${n >= steps.length ? 100 : (at - n) * 100}%"></i></span></span>
    <em>${n}/${steps.length}</em></span>
    ${ready ? `<u>${ready}</u>` : seen ? '' : `<u class="new">${L('YENİ', 'NEW')}</u>`}`;
}

// The line on the match-end card: only when the match reached a new step.
export const seasonRow = (reached) => (reached ? `<div class="sum-season">🎁 ${L('SEZON YOLU: yeni ödül hazır!', 'SEASON ROAD: new prize ready!')}</div>` : '');

function prize(s, { def, profile, models, portraits }) {
  const again = `${chestSvg(SEASON_AGAIN, 44)}<span>${chestName(SEASON_AGAIN, CONFIG.chests[SEASON_AGAIN].name)}</span>`;
  if (s.hero) return !s.got && profile.hasBlob(def.hero) ? again : `${heroImg(def, portraits)}<span>${blobName(blobById(def.hero))}</span>`;
  if (s.ball) return !s.got && profile.owns(def.ballId) ? again : `${ballImg(def, models)}<span>${L(`${def.ball.name[0]} TOPU`, `${def.ball.name[1]} BALL`)}</span>`;
  if (s.cards) return `<i class="sn-cards">${heroImg(def, portraits)}</i><span>${s.cards} ${L('KART', 'CARDS')}</span>`;
  if (s.chest) return `${chestSvg(s.chest, 44)}<span>${chestName(s.chest, CONFIG.chests[s.chest].name)}</span>`;
  return `${coinSvg(36)}<span>${s.coins}</span>`;
}

export function showSeason(parent, { profile, portraits, models, sound }) {
  const wrap = document.createElement('div');
  wrap.className = 'panel-wrap';
  const { def, left } = profile.seasonNow;
  const hero = blobById(def.hero);
  wrap.innerHTML = `
    <div class="panel season-panel" style="${colors(def)}">
      <h3>${ico(def.icon)} ${L(...def.name)}</h3>
      <button class="panel-x">✕</button>
      <div class="panel-body">
        <div class="sn-top">
          <div class="sn-star left">${heroImg(def, portraits)}<div><small>${L('10. BASAMAK', 'STEP 10')}</small><b>${blobName(hero)}</b></div></div>
          <div class="sn-mid"><span class="sn-left">⏳ ${L('SEZONUN BİTMESİNE', 'SEASON ENDS IN')} ${timeLeft(left)}</span><b class="sn-points"></b><small class="sn-next"></small></div>
          <div class="sn-star right"><div><small>${L('BÜYÜK ÖDÜL', 'TOP PRIZE')}</small><b>${L(`${def.ball.name[0]} TOPU`, `${def.ball.name[1]} BALL`)}</b></div>${ballImg(def, models)}</div>
        </div>
        <div class="sn-scroll"><div class="sn-road"></div></div>
        <div class="sn-foot"><span>${L('Maç yap, kazandığın XP seni yolda ilerletir. Hepsi bedava! Ay sonunda almadığın ödüller kendiliğinden eklenir.',
    'Play matches: the XP you earn moves you along. All free! Prizes left at the end of the month are added for you.')}</span>
          <button class="claim sn-all" hidden>${L('HEPSİNİ AL', 'COLLECT ALL')}</button></div>
      </div>
    </div>`;
  parent.appendChild(wrap);
  const scroll = wrap.querySelector('.sn-scroll');
  const road = wrap.querySelector('.sn-road');

  const draw = () => {
    const { points, steps } = profile.seasonNow;
    const at = place(points);
    const next = steps.find((s) => points < s.at);
    road.style.setProperty('--at', at);
    road.innerHTML = `<div class="sn-line"><i></i></div>${steps.map((s, i) => `
      <button class="sn-step ${s.hero || s.ball ? 'big' : ''} ${s.got ? 'got' : s.ready ? 'ready' : ''} ${s === next ? 'next' : ''}" data-step="${i}">
        <span class="sn-box">${prize(s, { def, profile, models, portraits })}${s.ready ? `<em>${L('AL!', 'GET!')}</em>` : ''}</span><b>${s.got ? '✔' : i + 1}</b></button>`).join('')}`;
    wrap.querySelector('.sn-points').textContent = next ? `${points} / ${next.at} XP` : `${SEASON_TOP} XP ✔`;
    wrap.querySelector('.sn-next').textContent = next
      ? L(`${steps.indexOf(next) + 1}. basamağa ${next.at - points} XP kaldı`, `${next.at - points} XP to step ${steps.indexOf(next) + 1}`)
      : L('YOLUN SONUNA GELDİN, HELAL!', 'YOU FINISHED THE ROAD!');
    wrap.querySelector('.sn-all').hidden = steps.filter((s) => s.ready).length < 2;
  };
  // Bring the step that matters into the middle.
  const center = () => {
    const el = road.querySelector('.ready') ?? road.querySelector('.next') ?? road.lastElementChild;
    scroll.scrollLeft = el.offsetLeft + el.offsetWidth / 2 - scroll.clientWidth / 2;
  };

  const collect = (list) => {
    const won = list.map((i) => profile.claimSeason(i)).filter(Boolean);
    if (!won.length) return;
    if (!won.some((w) => w.ball)) sound(won.some((w) => w.hero) ? 'cardLegend' : 'season'); // the ball has its own show
    if (won.some((w) => w.coins)) setTimeout(() => sound('coins'), 260);
    draw();
    for (const i of list) road.querySelector(`[data-step="${i}"]`)?.classList.add('pop');
    const joined = won.find((w) => w.hero);
    const hello = () => { if (joined) showHeroUp({ blob: blobById(joined.hero), portrait: portraits[joined.hero], level: profile.blobLevel(joined.hero), unlock: true, sound }); };
    if (won.some((w) => w.ball)) showTopPrize({ picture: ballPicture(ballSkinById(def.ballId), models) ?? '', name: L(`${def.ball.name[0]} TOPU`, `${def.ball.name[1]} BALL`), color: def.sky[0], hero: portraits[def.hero], sound, onDone: hello });
    else hello();
  };

  const close = () => { wrap.remove(); removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.code === 'Escape' && !document.querySelector('.hu, .ce')) close(); };
  addEventListener('keydown', onKey);
  wrap.addEventListener('click', (e) => {
    const step = e.target.closest('.sn-step');
    if (e.target === wrap || e.target.classList.contains('panel-x')) close();
    else if (e.target.closest('.sn-all')) collect(profile.seasonNow.steps.flatMap((s, i) => (s.ready ? [i] : [])));
    else if (step?.classList.contains('ready')) collect([+step.dataset.step]);
    else if (step && !step.classList.contains('got')) { step.classList.remove('nope'); void step.offsetWidth; step.classList.add('nope'); sound('no'); }
  });
  // A mouse wheel moves along the road too.
  scroll.addEventListener('wheel', (e) => { if (e.deltaY) { scroll.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });

  draw();
  center();
}
