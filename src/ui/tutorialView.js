import { L } from '../core/i18n.js';

// The coach card of the tutorial: what to do now, which key, how far along, and SKIP.
// On touch screens the control to use glows instead of showing keys. Styles: index.html (#tut).
export class TutorialView {
  constructor({ portrait, steps, touch, onSkip }) {
    Object.assign(this, { portrait, steps, touch });
    this.el = document.createElement('div');
    this.el.id = 'tut';
    document.body.appendChild(this.el);
    this.skip = document.createElement('button');
    this.skip.id = 'tut-skip';
    this.skip.textContent = L('ATLA ✕', 'SKIP ✕');
    this.skip.addEventListener('click', () => onSkip());
    document.body.appendChild(this.skip);
  }

  show({ step, icon, title, text, keys = [], hold = false, hint = '', match = false }) {
    document.body.classList.toggle('tut-drill', !match);
    document.body.dataset.tut = this.touch ? hint : '';
    document.body.classList.toggle('tut-bar', hint === 'super');
    const caps = this.touch ? '' : keys.map((k) => `<kbd class="${hold ? 'hold' : ''}">${k}</kbd>`).join('');
    const dots = Array.from({ length: this.steps }, (_, i) => `<i class="${i < step ? 'done' : i === step ? 'on' : ''}"></i>`).join('');
    this.el.className = match ? 'match' : '';
    this.el.innerHTML = `
      <div class="tut-card">
        <img src="${this.portrait() ?? ''}" alt="">
        <div class="tut-main">
          <b>${icon} ${title}</b>
          <span class="tut-text">${text}</span>
        </div>
        ${caps ? `<div class="tut-keys">${caps}</div>` : ''}
      </div>
      <div class="tut-dots">${dots}</div>
      <div class="tut-now"></div>`;
  }

  // Big call in the middle of the screen while time stands still; null clears it.
  urgent(text) {
    const now = this.el.querySelector('.tut-now');
    now.textContent = text ?? '';
    this.el.classList.toggle('urgent', !!text);
    document.body.classList.toggle('tut-urgent', !!text);
  }

  praise(text) {
    this.urgent(null);
    this.el.classList.add('good');
    this.el.querySelector('.tut-text').textContent = `✔ ${text}`;
  }

  retry(text) {
    this.urgent(null);
    this.el.classList.add('miss');
    this.el.querySelector('.tut-text').textContent = text;
  }

  remove() {
    this.el.remove();
    this.skip.remove();
    document.body.classList.remove('tut-drill', 'tut-bar', 'tut-urgent');
    delete document.body.dataset.tut;
  }
}
