import { CONFIG } from '../config/config.js';
import { coinSvg, chestSvg } from './icons.js';
import { showChestOpening } from './chestShow.js';
import { showPackOpening } from './packShow.js';
import { mergeRewards } from './rewardCard.js';
import { showScratch } from './scratch.js';
import { heroCard } from './heroCard.js';
import { ballPicture } from './portraits.js';
import { createSparkles } from './sparkles.js';
import { art } from './art.js';
import { calm } from '../core/calm.js';
import { buyDeal, dayLeft, dealsToday, marketItem, scratchNow } from '../core/market.js';
import { L, chestName, chestDesc, ballName, auraName } from '../core/i18n.js';
import './market.css';

const PACKS = ['pack_sand', 'pack_star', 'pack_legend'];
const CHESTS = ['bronze', 'gold', 'mega'];
const EN_DESC = {
  bronze: '2 Card Stacks · Rare Hero Chance', gold: '3 Card Stacks · Epic Hero Chance', mega: '4 Card Stacks · 50% Legendary Hero',
  pack_sand: 'Cards for 3 Heroes', pack_star: 'Cards for 4 Heroes · Epic Chance', pack_legend: 'Cards for 5 Heroes · 50% New Hero',
};

// Open n chests or packs of a kind with the full show; "one more" goes on by itself. onDone runs after the last one.
// ctx: { profile, portraits, sound, models }. Returns false if there was nothing to open or no money.
export function openNow(id, ctx, { n = 1, buy = false, onDone = () => {} } = {}) {
  const { profile, portraits, sound, models } = ctx;
  const results = [];
  for (let i = 0; i < n; i++) {
    const r = profile.openChest(id, buy);
    if (!r) break;
    results.push(r);
  }
  if (!results.length) return false;
  const { chest } = results[0];
  (chest.pack ? showPackOpening : showChestOpening)({
    chest, rewards: mergeRewards(results), count: results.length, more: profile.chests[id] ?? 0,
    profile, portraits, models, sound,
    onDone: (again) => { if (!again || !openNow(id, ctx, { onDone })) onDone(); },
  });
  return true;
}

// The market: one full-screen shelf that slides sideways. Scratch card, packs, offers of the day, chests.
// Free things open here too (one or all at once). models: for pictures of balls.
export function showChests(parent, profile, portraits, sound, models = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'panel-wrap mk-wrap';
  const tab = (id, icon, name) => `<button data-to="${id}">${icon}<span>${name}</span><em></em></button>`;
  wrap.innerHTML = `
    <i class="mk-awn"></i>
    <header class="mk-top">
      <button class="panel-x mk-back" aria-label="${L('GERİ', 'BACK')}"></button>
      <h2>${L('MARKET', 'MARKET')}</h2>
      <b class="coin-pill mk-coins"></b>
    </header>
    <div class="mk-shelf">
      ${['scratch', 'packs', 'deals', 'chests'].map((id, i) => `<section data-sec="${id}" style="--i:${i}"><h3></h3><div class="mk-row"></div></section>`).join('')}
    </div>
    <button class="mk-go left" data-go="-1" aria-label="${L('Sola kaydır', 'Slide left')}"></button>
    <button class="mk-go right" data-go="1" aria-label="${L('Sağa kaydır', 'Slide right')}"></button>
    <nav class="mk-tabs">
      ${tab('scratch', `<img src="${art('scratch/frame')}" alt="">`, L('KAZI KAZAN', 'SCRATCH'))}
      ${tab('packs', chestSvg('pack_star', 30), L('PAKETLER', 'PACKS'))}
      ${tab('deals', '<i>%</i>', L('FIRSATLAR', 'OFFERS'))}
      ${tab('chests', chestSvg('gold', 30), L('SANDIKLAR', 'CHESTS'))}
    </nav>
    <canvas class="mk-fx"></canvas>`;
  parent.appendChild(wrap);
  const q = (s) => wrap.querySelector(s);
  const shelf = q('.mk-shelf');
  const fx = createSparkles(q('.mk-fx'));
  const sec = (id) => q(`[data-sec="${id}"]`);
  const ctx = { profile, portraits, sound, models };
  const mine = (kinds) => kinds.reduce((sum, id) => sum + (profile.chests[id] ?? 0), 0);

  const close = () => { wrap.remove(); clearInterval(clock); removeEventListener('keydown', onKey); };
  const onKey = (e) => {
    if (document.querySelector('.co, .sc')) return;
    if (e.code === 'Escape') close();
    const dir = { ArrowRight: 1, KeyD: 1, ArrowLeft: -1, KeyA: -1 }[e.code];
    if (dir) shelf.scrollBy({ left: dir * innerWidth * 0.5, behavior: 'smooth' });
  };
  addEventListener('keydown', onKey);

  const buyBtn = (attr, price) => `<button class="mk-btn ${profile.coins >= price ? 'buy' : 'poor'}" ${attr}>${price} ${coinSvg(20)}</button>`;

  const chestCard = (id) => {
    const c = CONFIG.chests[id];
    const have = profile.chests[id] ?? 0;
    return `<article class="mk-card ${c.pack ? 'pack' : 'chest'} k-${id}" style="--cc:${c.color}">
      ${have ? `<em class="mk-have">×${have}</em>` : ''}
      <div class="mk-pic"><i></i>${chestSvg(id, 160)}</div>
      <h4>${chestName(id, c.name)}</h4>
      <p>${chestDesc(id, EN_DESC[id]).split(' · ').map((t) => `<span>${t}</span>`).join('')}</p>
      <div class="mk-btns">${have
    ? `<button class="mk-btn free" data-open="${id}">${L('AÇ', 'OPEN')}</button>${have > 1 ? `<button class="mk-btn all" data-all="${id}">${L('HEPSİ', 'ALL')}</button>` : ''}`
    : buyBtn(`data-buy="${id}"`, c.price)}</div>
    </article>`;
  };

  const scratchCard = () => {
    const now = scratchNow(profile);
    const top = CONFIG.scratch.prizes.reduce((n, x) => Math.max(n, x.coins ?? 0), 0);
    const btn = now.free ? `<button class="mk-btn free" data-scratch>${L('BEDAVA KAZI!', 'FREE CARD!')}</button>`
      : now.left ? buyBtn('data-scratch', now.price)
        : `<button class="mk-btn poor" disabled>${L('YARIN YENİSİ', 'NEW TOMORROW')}</button>`;
    return `<article class="mk-card scratch" style="--cc:#2f7df0">
      ${now.free ? `<em class="mk-have">${L('BEDAVA', 'FREE')}</em>` : ''}
      <div class="mk-pic"><i></i><div class="mk-mini"><b style="background-image:url('${art('scratch/foil')}')"><span>${L('KAZI!', 'SCRATCH!')}</span></b><img src="${art('scratch/frame')}" alt=""></div></div>
      <p><span>${L(`3 aynısını bul, ${top} altına kadar kazan!`, `Find 3 of a kind, win up to ${top} coins!`)}</span></p>
      <div class="mk-btns">${btn}</div>
    </article>`;
  };

  const dealCard = (d, i) => {
    const btn = d.got ? `<button class="mk-btn got" disabled>${L('ALINDI', 'GOT IT')} ✔</button>` : buyBtn(`data-deal="${i}"`, d.price);
    const off = `<em class="mk-off">-${Math.round((1 - d.price / d.old) * 100)}%</em>`;
    const price = d.got ? '' : `<del>${d.old}</del>`;
    if (d.kind === 'cards') {
      const b = CONFIG.blobs.find((x) => x.id === d.id);
      return `<article class="mk-card deal ${d.got ? 'got' : ''}" style="--cc:${CONFIG.rarities[b.rarity]?.color ?? '#8fa3b8'}">${off}
        <div class="mk-pic">${heroCard(b, { portrait: portraits[b.id] ?? '', level: profile.blobLevel(b.id), have: profile.blobCards(b.id), need: profile.upgradeCards(b.id) })}</div>
        <h4>${L(`${d.n} KART`, `${d.n} CARDS`)}</h4>${price}<div class="mk-btns">${btn}</div></article>`;
    }
    const item = marketItem(d.id);
    const [icon, ...name] = (item.model ? ballName(item) : auraName(item)).split(' ');
    const src = item.model && ballPicture(item, models);
    return `<article class="mk-card deal item ${d.got ? 'got' : ''}" style="--cc:#17b0c4">${off}
      <div class="mk-pic"><i></i>${src ? `<img src="${src}" alt="">` : `<b>${icon}</b>`}</div>
      <h4>${name.join(' ')}</h4>${price}<div class="mk-btns">${btn}</div></article>`;
  };

  const time = () => {
    const m = Math.ceil(dayLeft() / 60000);
    return m >= 60 ? L(`${Math.floor(m / 60)} sa ${m % 60} dk`, `${Math.floor(m / 60)}h ${m % 60}m`) : L(`${m} dk`, `${m}m`);
  };
  const draw = () => {
    if (!wrap.isConnected) return;
    const fill = (id, title, cards) => { sec(id).querySelector('h3').innerHTML = title; sec(id).querySelector('.mk-row').innerHTML = cards; };
    fill('scratch', L('KAZI KAZAN', 'SCRATCH CARD'), scratchCard());
    fill('packs', L('KART PAKETLERİ', 'CARD PACKS'), PACKS.map(chestCard).join(''));
    fill('deals', `${L('GÜNÜN FIRSATLARI', 'OFFERS OF THE DAY')} <small>⏱ ${time()}</small>`, dealsToday(profile).map(dealCard).join(''));
    fill('chests', L('SANDIKLAR', 'CHESTS'), CHESTS.map(chestCard).join(''));
    q('.mk-coins').innerHTML = `${coinSvg(24)} <b>${profile.coins}</b>`;
    const n = { scratch: scratchNow(profile).free ? '!' : '', packs: mine(PACKS) || '', deals: '', chests: mine(CHESTS) || '' };
    wrap.querySelectorAll('[data-to]').forEach((b) => { b.querySelector('em').textContent = n[b.dataset.to]; });
  };
  const clock = setInterval(() => { if (!document.querySelector('.co, .sc')) draw(); }, 30000);

  const nope = (b) => {
    sound('no');
    for (const el of [b, q('.mk-coins')]) el.animate([0, -7, 7, -5, 5, 0].map((x) => ({ translate: `${x}px 0` })), { duration: 330 });
  };

  wrap.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.classList.contains('mk-back')) { close(); return; }
    const { to, open, all, buy, deal, go } = b.dataset;
    if (go) shelf.scrollBy({ left: go * shelf.clientWidth * 0.7, behavior: calm.matches ? 'auto' : 'smooth' });
    else if (to) {
      const s = sec(to);
      shelf.scrollTo({ left: s.offsetLeft - (shelf.clientWidth - s.offsetWidth) / 2, behavior: calm.matches ? 'auto' : 'smooth' });
    } else if (open) openNow(open, ctx, { onDone: draw });
    else if (all) openNow(all, ctx, { n: profile.chests[all], onDone: draw });
    else if (buy) { if (!openNow(buy, ctx, { buy: true, onDone: draw })) nope(b); } else if ('scratch' in b.dataset) {
      if (!showScratch({ ...ctx, open: (kind) => openNow(kind, ctx, { onDone: draw }), onDone: draw })) nope(b);
    } else if (deal) {
      const box = b.closest('.mk-card').getBoundingClientRect();
      if (!buyDeal(profile, +deal)) { nope(b); return; }
      sound('cardNew');
      fx.ring(box.left + box.width / 2, box.top + box.height * 0.4, box.width, '#ffe27a');
      fx.burst(box.left + box.width / 2, box.top + box.height * 0.4, { count: calm.matches ? 8 : 34, color: '#ffcc2e', speed: 480 });
      draw();
      wrap.querySelector(`[data-sec="deals"] .mk-card:nth-child(${+deal + 1})`).classList.add('just');
    }
  });

  // The mouse wheel slides the shelf, the tab of the middle of the screen is lit.
  shelf.addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { shelf.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
  const light = () => {
    const end = shelf.scrollWidth - shelf.clientWidth;
    const x = shelf.scrollLeft;
    q('.mk-go.left').classList.toggle('on', x > 8);
    q('.mk-go.right').classList.toggle('on', x < end - 8);
    const at = x < 8 ? 0 : x > end - 8 ? Infinity : x + shelf.clientWidth / 2;
    const on = [...shelf.children].findLast((s) => s.offsetLeft <= at) ?? shelf.children[0];
    wrap.querySelectorAll('[data-to]').forEach((b) => b.classList.toggle('on', b.dataset.to === on.dataset.sec));
  };
  shelf.addEventListener('scroll', light, { passive: true });

  draw();
  light();
  new ResizeObserver(light).observe(shelf);
}
