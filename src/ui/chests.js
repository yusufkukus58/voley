import { CONFIG } from '../config/config.js';
import { coinSvg, chestSvg } from './icons.js';
import { L, rarityName, chestName, chestDesc, blobName, ballName, auraName } from '../core/i18n.js';

const RARITIES = CONFIG.rarities;
const CHEST_ORDER = ['bronze', 'gold', 'mega'];

// Chest shop + dramatic Kafa Topu 2-style Spotlight Card-by-Card pack opening!
export function showChests(parent, profile, portraits, sound) {
  const wrap = document.createElement('div');
  wrap.className = 'panel-wrap';
  wrap.innerHTML = `
    <div class="panel chest-panel">
      <h3>${chestSvg('gold', 34)} ${L('SANDIKLAR & KARTLAR', 'CHESTS & CARDS')}</h3>
      <button class="panel-x">✕</button>
      <div class="panel-body"></div>
    </div>`;
  parent.appendChild(wrap);
  const body = wrap.querySelector('.panel-body');

  const close = () => { wrap.remove(); removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.code === 'Escape') close(); };
  addEventListener('keydown', onKey);
  wrap.addEventListener('click', (e) => {
    if (e.target === wrap || e.target.classList.contains('panel-x')) close();
  });

  const drawShop = () => {
    const ownedText = profile.totalChests
      ? L(
          `Açılmamış <b>${profile.totalChests}</b> sandığın var! Daha fazlası için maç kazan.`,
          `You have <b>${profile.totalChests}</b> unopened chest${profile.totalChests > 1 ? 's' : ''}! Win matches to earn more.`,
        )
      : L(
          'Bot, 2v2 veya Turnuva maçları kazanarak ücretsiz sandık kap ya da aşağıdan al!',
          'Win matches vs Bots, 2v2, or Tournaments to earn free chests, or buy one below!',
        );
    body.innerHTML = `
      <div class="chest-top"><span>${ownedText}</span><b class="coin-pill">${coinSvg(20)} ${profile.coins}</b></div>
      <div class="chest-grid">
        ${CHEST_ORDER.map((id) => {
          const c = CONFIG.chests[id];
          const have = profile.chests[id] ?? 0;
          const afford = profile.coins >= c.price;
          const enDesc = id === 'bronze' ? '2 Card Stacks · Rare Hero Chance'
            : id === 'gold' ? '3 Card Stacks · Epic Hero Chance'
              : '4 Card Stacks · Legendary Hero!';
          const btn = have > 0
            ? `<button class="chest-btn free" data-open="${id}">${L(`ÜCRETSİZ AÇ (${have})`, `OPEN FREE (${have})`)}</button>`
            : `<button class="chest-btn ${afford ? 'afford' : 'locked'}" data-buy="${id}">${L('AL', 'BUY')} ${c.price} ${coinSvg(16)}</button>`;
          return `<div class="chest-card" style="--cc:${c.color}">
            <div class="chest-ico">${chestSvg(id, 78)}</div>
            <div class="chest-name">${chestName(id, c.name)}</div>
            <div class="chest-desc">${chestDesc(id, enDesc)}</div>
            ${btn}
          </div>`;
        }).join('')}
      </div>
      <div class="chest-hint">${L('🃏 Kahraman kartları yükseltmeyi yarı fiyatına kadar ucuzlatır!', '🃏 Hero cards make upgrades up to half price!')}</div>`;
  };

  // Full-screen spotlight card-by-card reveal overlay (like Kafa Topu 2 156s!)
  const playSpotlightReveal = ({ chest, rewards }) => {
    const stage = document.createElement('div');
    stage.className = 'pack-stage';
    let step = -1; // -1 = shaking chest waiting for first tap, 0..rewards.length-1 = single card, rewards.length = summary

    const cardMarkup = (r, big = false) => {
      const rar = RARITIES[r.rarity] ?? RARITIES.common;
      const rName = rarityName(r.rarity, rar.name);
      const cls = `rcard ${big ? 'spot-card' : ''} ${r.kind === 'unlock' || r.kind === 'ball' ? 'new' : ''}`;
      if (r.kind === 'coins') {
        return `<div class="${cls}" style="--rc:#ffcc2e">
          <div class="rcard-tag">${L('ALTIN', 'COINS')}</div>
          <div class="rcard-art">${coinSvg(big ? 92 : 64)}</div>
          <div class="rcard-val">+${r.amount}</div>
        </div>`;
      }
      if (r.kind === 'ball') {
        const nm = r.ball.id.startsWith('aura_') ? auraName(r.ball) : ballName(r.ball);
        return `<div class="${cls}" style="--rc:${rar.color}">
          <div class="rcard-tag">${L('✨ YENİ KOZMETİK!', '✨ NEW COSMETIC!')}</div>
          <div class="rcard-big">${nm.split(' ')[0]}</div>
          <div class="rcard-val">${nm.split(' ').slice(1).join(' ')}</div>
        </div>`;
      }
      const img = portraits[r.blob.id]
        ? `<img src="${portraits[r.blob.id]}" alt="">`
        : `<div class="rcard-big">⭐</div>`;
      if (r.kind === 'unlock') {
        return `<div class="${cls}" style="--rc:${rar.color}">
          <div class="rcard-tag">${L(`✨ YENİ ${rName} KAHRAMAN!`, `✨ NEW ${rName} HERO!`)}</div>
          ${img}
          <div class="rcard-val">${blobName(r.blob)}</div>
        </div>`;
      }
      const have = profile.blobCards(r.blob.id);
      const need = profile.upgradeCards(r.blob.id);
      return `<div class="${cls}" style="--rc:${rar.color}">
        <div class="rcard-tag">${rName} ${L('KARTI', 'CARD')}</div>
        ${img}
        <div class="rcard-val">${blobName(r.blob)} <b>+${r.amount} 🃏</b></div>
        <div class="rcard-sub">${need ? L(`${Math.min(have, need)}/${need} · yükseltme ucuzladı`, `${Math.min(have, need)}/${need} · cheaper upgrade`) : L('MAKS SV', 'MAX LV')}</div>
      </div>`;
    };

    const renderStep = () => {
      if (step < 0) {
        sound('whoosh');
        stage.innerHTML = `
          <div class="pack-beam" style="--bc:${chest.color}"></div>
          <button class="pack-skip" data-skip="1">${L('ATLA ⏭', 'SKIP ⏭')}</button>
          <div class="pack-chest">${chestSvg(chest.id, 150)}</div>
          <div class="pack-tap">${L(`✨ AÇMAK İÇİN DOKUN! (${rewards.length} ÖDÜL)`, `✨ TAP CHEST TO OPEN! (${rewards.length} ITEMS)`)}</div>`;
        return;
      }
      if (step < rewards.length) {
        const r = rewards[step];
        const rar = RARITIES[r.rarity] ?? RARITIES.common;
        sound(r.rarity === 'legendary' || r.kind === 'unlock' ? 'win' : 'super');
        stage.innerHTML = `
          <div class="pack-beam" style="--bc:${rar.color}"></div>
          <button class="pack-skip" data-skip="1">${L('ATLA ⏭', 'SKIP ⏭')}</button>
          <div class="pack-count">${L('ÖDÜL', 'ITEM')} ${step + 1} / ${rewards.length}</div>
          ${cardMarkup(r, true)}
          <div class="pack-tap">${L('SONRAKİ İÇİN DOKUN ▶', 'TAP FOR NEXT ▶')}</div>`;
        return;
      }
      sound('powerup');
      stage.innerHTML = `
        <div class="pack-beam" style="--bc:${chest.color}"></div>
        <div class="reveal-head">${chestSvg(chest.id, 44)} ${chestName(chest.id, chest.name)} ${L('ÖZETİ', 'SUMMARY')}</div>
        <div class="reveal-grid">${rewards.map((r) => cardMarkup(r, false)).join('')}</div>
        <button class="claim big" data-done="1">${L('HEPSİNİ TOPLA ✔', 'COLLECT ALL ✔')}</button>`;
    };

    stage.addEventListener('click', (e) => {
      e.stopPropagation();
      if (e.target.closest('[data-done]')) {
        stage.remove();
        drawShop();
        return;
      }
      if (e.target.closest('[data-skip]')) {
        step = rewards.length;
        renderStep();
        return;
      }
      if (step < rewards.length) {
        step++;
        renderStep();
      }
    });

    document.body.appendChild(stage);
    renderStep();
  };

  body.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.open) {
      const res = profile.openChest(b.dataset.open, false);
      if (res) playSpotlightReveal(res);
      return;
    }
    if (b.dataset.buy) {
      const res = profile.openChest(b.dataset.buy, true);
      if (res) { playSpotlightReveal(res); return; }
      b.classList.remove('nope');
      void b.offsetWidth;
      b.classList.add('nope');
    }
  });

  drawShop();
}
