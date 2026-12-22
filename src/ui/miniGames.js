import { CONFIG } from '../config/config.js';
import { LAVA } from '../core/match.js';
import { coinSvg, chestSvg, wheelSvg } from './icons.js';
import { L, blobName, chestName } from '../core/i18n.js';

const getSlices = () => [
  { label: '+60', sub: L('ALTIN', 'COINS'), color: '#0284c7', kind: 'coins', val: 60 },
  { label: '+3 🃏', sub: L('KART', 'CARDS'), color: '#7c3aed', kind: 'cards', val: 3 },
  { label: L('BRONZ', 'BRONZE'), sub: L('SANDIK', 'CHEST'), color: '#d97706', kind: 'chest', val: 'bronze' },
  { label: '+120', sub: L('ALTIN', 'COINS'), color: '#16a34a', kind: 'coins', val: 120 },
  { label: '+4 🃏', sub: L('KART', 'CARDS'), color: '#db2777', kind: 'cards', val: 4 },
  { label: '+80', sub: L('ALTIN', 'COINS'), color: '#0891b2', kind: 'coins', val: 80 },
  { label: L('ALTIN', 'GOLD'), sub: L('SANDIK', 'CHEST'), color: '#f59e0b', kind: 'chest', val: 'gold' },
  { label: '+220', sub: L('BÜYÜK', 'JACKPOT'), color: '#dc2626', kind: 'coins', val: 220 },
];

// Mini-Games Hub (Kafa Topu 2 173s style): Lucky Spin Wheel + 30s Target Smash Challenge!
export function showMiniGames(parent, profile, sound, onStart) {
  const SLICES = getSlices();
  const wrap = document.createElement('div');
  wrap.className = 'panel-wrap';
  wrap.innerHTML = `
    <div class="panel mini-panel">
      <h3>${wheelSvg(30)} ${L('MİNİ OYUNLAR', 'MINI GAMES')}</h3>
      <button class="panel-x">✕</button>
      <div class="panel-body mini-body">
        <div class="wheel-box">
          <div class="wheel-stage">
            <div class="wheel-ptr">▼</div>
            <canvas width="520" height="520"></canvas>
          </div>
          <div class="wheel-msg">${L('Altın, Kart ve Sandık için çarkı çevir!', 'Spin for Coins, Cards & Chests!')}</div>
          <button class="claim wheel-btn"></button>
        </div>
        <div class="target-box">
          <button class="lava-play">
            <b>🔥 ${L('LAV TOPU', 'LAVA BALL')}</b>
            <span>${L(`${LAVA.lives} canla ${LAVA.goal} sayı al. Her rallide top hızlanır!`, `Score ${LAVA.goal} with ${LAVA.lives} lives. Rallies speed up!`)}</span>
          </button>
          <div class="tbox-ico">🎯</div>
          <div class="tbox-title">${L('HEDEF SMAÇ', 'TARGET SMASH')}</div>
          <div class="tbox-desc">${L('30sn solo nişan meydan okuması! File arkasındaki hedefleri vur, her isabette <b>+15 🪙</b> kazan!', '30s solo spike challenge! Smash glowing rings across the net for <b>+15 🪙</b> per bullseye!')}</div>
          <button class="claim tbox-btn">${L('HEDEF OYNA ▶', 'PLAY TARGETS ▶')}</button>
          <div class="tbox-coins coin-pill">${L('Bakiye:', 'Balance:')} ${coinSvg(18)} <span class="bal">${profile.coins}</span></div>
        </div>
      </div>
    </div>`;
  parent.appendChild(wrap);

  let spinning = false;
  let angle = 0;
  const canvas = wrap.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  ctx.scale(2, 2); // drawn at twice the size: sharp on phones
  const spinBtn = wrap.querySelector('.wheel-btn');
  const msgEl = wrap.querySelector('.wheel-msg');
  const balEl = wrap.querySelector('.bal');

  const close = () => { if (spinning) return; wrap.remove(); removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.code === 'Escape') close(); };
  addEventListener('keydown', onKey);
  wrap.addEventListener('click', (e) => {
    if (e.target === wrap || e.target.classList.contains('panel-x')) close();
  });

  const drawWheel = (rot) => {
    const cx = 130, cy = 130, r = 120;
    const arc = (Math.PI * 2) / SLICES.length;
    ctx.clearRect(0, 0, 260, 260);
    SLICES.forEach((s, i) => {
      const a0 = rot + i * arc - Math.PI / 2 - arc / 2;
      const a1 = a0 + arc;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, a0, a1);
      ctx.closePath();
      ctx.fillStyle = s.color;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a0 + arc / 2);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 17px Fredoka, system-ui, sans-serif';
      ctx.fillText(s.label, r - 14, 2);
      ctx.font = '700 13px Fredoka, system-ui, sans-serif';
      ctx.fillStyle = '#fef08a';
      ctx.fillText(s.sub, r - 14, 16);
      ctx.restore();
    });
    // Outer gold rim + center hub
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#fbbf24';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.fillStyle = '#14334a';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#fbbf24';
    ctx.stroke();
  };

  const refreshBtn = () => {
    balEl.textContent = profile.coins;
    if (profile.freeSpinReady) {
      spinBtn.innerHTML = L('🎡 ÜCRETSİZ GÜNLÜK ÇARK!', '🎡 FREE DAILY SPIN!');
      spinBtn.classList.remove('locked');
    } else {
      spinBtn.innerHTML = `${L('TEKRAR ÇEVİR · 100', 'SPIN AGAIN · 100')} ${coinSvg(16)}`;
      spinBtn.classList.toggle('locked', profile.coins < 100);
    }
  };

  spinBtn.addEventListener('click', () => {
    if (spinning) return;
    if (!profile.useSpin(100)) {
      spinBtn.classList.remove('nope');
      void spinBtn.offsetWidth;
      spinBtn.classList.add('nope');
      return;
    }
    spinning = true;
    refreshBtn();
    const winIdx = Math.floor(Math.random() * SLICES.length);
    const arc = (Math.PI * 2) / SLICES.length;
    const targetRot = angle + Math.PI * 2 * 5 + (Math.PI * 2 - ((winIdx * arc + angle) % (Math.PI * 2)));
    const startRot = angle;
    const dur = 2600;
    const t0 = performance.now();
    let lastSlice = -1;

    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur);
      const ease = 1 - (1 - k) ** 3;
      angle = startRot + (targetRot - startRot) * ease;
      drawWheel(angle);
      const curSlice = Math.floor(((angle % (Math.PI * 2)) / arc));
      if (curSlice !== lastSlice) { lastSlice = curSlice; sound('spinTick'); }
      if (k < 1) {
        requestAnimationFrame(step);
        return;
      }
      spinning = false;
      const prize = SLICES[winIdx];
      if (prize.kind === 'coins') {
        profile.add(prize.val);
        msgEl.innerHTML = L(`🎉 KAZANDIN: <b>+${prize.val} ALTIN!</b>`, `🎉 WON <b>+${prize.val} COINS!</b>`);
      } else if (prize.kind === 'chest') {
        profile.grantChest(prize.val);
        msgEl.innerHTML = L(`🎉 KAZANDIN: <b>+1 ${chestName(prize.val, prize.val.toUpperCase())}!</b>`, `🎉 WON <b>+1 ${prize.val.toUpperCase()} CHEST!</b>`);
      } else {
        const unlocked = CONFIG.blobs.filter((b) => profile.hasBlob(b.id));
        const b = unlocked[Math.floor(Math.random() * unlocked.length)] ?? CONFIG.blobs[0];
        profile.cards[b.id] = (profile.cards[b.id] ?? 0) + prize.val;
        profile.save();
        msgEl.innerHTML = L(`🎉 KAZANDIN: <b>+${prize.val} ${blobName(b)} KARTI!</b>`, `🎉 WON <b>+${prize.val} ${b.name} CARDS!</b>`);
      }
      sound('win');
      refreshBtn();
    };
    requestAnimationFrame(step);
  });

  const launch = (mode) => {
    if (spinning) return;
    close();
    onStart?.(mode);
  };
  wrap.querySelector('.tbox-btn').addEventListener('click', () => launch('targets'));
  wrap.querySelector('.lava-play').addEventListener('click', () => launch('lava'));

  drawWheel(0);
  refreshBtn();
}
