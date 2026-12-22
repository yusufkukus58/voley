import * as THREE from 'three';
import { CONFIG } from '../config/config.js';
import { aimShot } from '../entities/player.js';
import { TutorialView } from '../ui/tutorialView.js';
import { L } from './i18n.js';
import { controls } from './controls.js';

// ÖĞRETİCİ (tutorial): five tiny drills that are played, not read, then a real mini match
// to 3 points. The world stops at the moment a button is needed and goes on when it is
// pressed; the second try of a drill runs without that help (only in slow motion).
// g: the Game. Game.step() asks tick() how fast time runs and hands every drill step to update().

export const TUTORIAL_SETUP = {
  p1: 'blue', p2: 'orange', arena: 'day', powerups: false, rule: 'points', aura1: 'none', aura2: 'none', ball: 'none',
};
export const TUTORIAL_REWARD = { coins: 150, chest: 'gold' };

const WIN_SCORE = 3;
const S = CONFIG.smash;
const PRAISE = 1.15;   // seconds of cheering between drills
const RETRY = 0.9;     // seconds before another try
const ACTION_KEYS = ['Space', 'Enter', 'TouchAction'];
const praise = () => {
  const all = [L('SÜPER!', 'GREAT!'), L('AYNEN BÖYLE!', 'JUST LIKE THAT!'), L('HARİKA!', 'AWESOME!')];
  return all[Math.floor(Math.random() * all.length)];
};

// reps: how often it has to work. ask(t): is this the moment to stop time and ask for the button?
const DRILLS = [
  {
    id: 'move',
    reps: 2,
    icon: '🏃',
    title: () => L('YÜRÜ', 'MOVE'),
    text: (t) => (t.touch
      ? L('Solda parmağını kaydır veya oklara bas', 'Slide on the left or hold an arrow')
      : L('Işıklı yere yürü', 'Walk to the light')),
    keys: ['A', 'D'],
    hint: 'move',
  },
  {
    id: 'dig',
    reps: 2,
    icon: '🤲',
    title: () => L('MANŞET', 'DIG'),
    text: (t) => (t.touch
      ? L('Top alçaktan geliyor: sağ tarafa dokun, topu havaya kaldır', 'A low ball is coming: tap the right side to pop it up')
      : L('Top alçaktan geliyor: bas, topu havaya kaldır', 'A low ball is coming: press to pop it up')),
    keys: ['SPACE'],
    hint: 'action',
    wants: ['dig', 'clutch'],
  },
  {
    id: 'jump',
    reps: 1,
    icon: '💥',
    title: () => L('KOLAY SMAÇ', 'EASY SMASH'),
    text: (t) => (t.touch
      ? L('Top yüksekte: sağ tarafa BASILI TUT, zıplar ve kendi vurur', 'The ball is high: HOLD the right side to jump and smash')
      : L('Top yüksekte: BASILI TUT, zıplar ve kendi vurur', 'The ball is high: HOLD it to jump and smash')),
    keys: ['SPACE'],
    hold: true,
    hint: 'action',
    wants: ['smash', 'perfect'],
    miss: () => L('Bırakma, basılı tut!', 'Do not let go, hold it!'),
  },
  {
    id: 'perfect',
    reps: 2,
    icon: '⚡',
    title: () => L('KUSURSUZ SMAÇ', 'PERFECT SMASH'),
    text: () => L('Bir kez bas: zıpla. Top kafanın üstündeyken bir daha bas!', 'Press once to jump. Press again with the ball over your head!'),
    now: () => L('ŞİMDİ BİR DAHA BAS!', 'PRESS AGAIN NOW!'),
    keys: ['SPACE', 'SPACE'],
    hint: 'action',
    wants: ['perfect'],
    miss: () => L('Az kaldı! Top tam kafanın üstündeyken bas', 'So close! Press when the ball is right over your head'),
  },
  {
    id: 'super',
    reps: 1,
    icon: '🌟',
    title: () => L('SÜPER GÜÇ', 'SUPER POWER'),
    text: (t) => (t.touch
      ? L('Barın doldu: SÜPER butonuna bas!', 'Your bar is full: tap SUPER!')
      : L('Barın doldu: süper gücünü kullan!', 'Your bar is full: use your super power!')),
    keys: ['S'],
    hint: 'super',
    wants: ['super'],
  },
];

export class Tutorial {
  constructor(g) {
    this.g = g;
    this.touch = !!g.touch;
    // First visit: get to the court quickly. Settings keeps all five lessons.
    this.lessons = g.profile.isNew
      ? DRILLS.slice(0, 3).map((d) => ({ ...d, reps: 1 }))
      : DRILLS;
    if (this.touch && controls === 'assist') {
      this.lessons = this.lessons.map(d => d.id !== 'jump' ? d : {
        ...d, hold: false,
        text: () => L('Sağa bir kez dokun. Zıplayıp smaç vurursun!', 'Tap the right side once to jump and smash!'),
        miss: () => L('Top yaklaşınca sağa dokun!', 'Tap when the ball gets close!'),
      });
    }
    this.drill = this.lessons[0];
    this.view = new TutorialView({
      portrait: () => g.menu.portraits[TUTORIAL_SETUP.p1],
      steps: this.lessons.length + 1,
      touch: this.touch,
      onSkip: () => { g.profile.skipTutorial(); g.openMenu(); },
    });

    // Where to walk in the first drill: a glowing ring on the sand with a bouncing arrow.
    this.marker = new THREE.Group();
    const glow = new THREE.MeshBasicMaterial({ color: 0xffcc2e, transparent: true, opacity: 0.95 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.09, 10, 40), glow);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.06;
    this.arrow = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.6, 20), glow);
    this.arrow.rotation.x = Math.PI;
    this.marker.add(ring, this.arrow);
    g.view.scene.add(this.marker);

    this.startDrill(0);
  }

  // ---- Flow ----

  startDrill(index) {
    this.index = index;
    this.drill = this.lessons[index] ?? null;
    this.rep = 0;
    this.help = true;   // stop time at the right moment
    if (!this.drill) { this.startMatch(); return; }
    this.show();
    this.setUp();
  }

  show(extra = {}) {
    const d = this.drill;
    this.view.show({
      step: this.index, icon: d.icon, title: d.title(), text: d.text(this), keys: d.keys?.map((k) => L(k, k)), hold: d.hold, hint: d.hint,
      ...extra,
    });
  }

  // Put everything in place for one try.
  setUp() {
    const { g } = this;
    const [me, rival] = g.players;
    const b = g.ball;
    g.players.forEach((p) => { p.reset(); p.clearEffects(); });
    g.freeze = 0;
    g.slowMo = 0;
    g.rally = 0;
    g.rallySide = 0;
    g.input.clearPressed();
    this.phase = 'play';
    this.t = 0;
    this.asked = 0;        // button presses asked for so far in this try
    this.frozen = false;

    b.reset(rival.x);
    b.hold = this.id === 'move' || this.id === 'super' ? 999 : 0;
    this.marker.visible = this.id === 'move';
    if (this.id === 'move') {
      this.goal = this.rep === 0 ? -1.9 : -5.7;
      if (this.rep > 0) me.x = me.prevX = -1.9;
      this.marker.position.x = this.goal;
    } else if (this.id === 'dig') {
      // The rival sends a friendly lob.
      b.y = b.prevY = 3;
      b.lastTouch = rival;
      aimShot(b, rival.side, -me.x - 0.7, 0);
    } else if (this.id === 'jump' || this.id === 'perfect') {
      b.x = b.prevX = me.x + 0.35;
      b.y = b.prevY = 3.6;
      b.vy = 8;
    } else if (this.id === 'super') {
      me.power = 1;
    }
  }

  get id() { return this.drill?.id; }

  succeed() {
    const { g } = this;
    const me = g.players[0];
    this.phase = 'praise';
    this.t = 0;
    this.frozen = false;
    this.rep++;
    this.help = false;
    this.marker.visible = false;
    this.view.praise(praise());
    g.sound('point');
    g.fx.confetti(me.x, 0xffcc2e);
  }

  fail() {
    this.phase = 'retry';
    this.t = 0;
    this.frozen = false;
    this.help = true;
    this.view.retry(this.drill.miss?.() ?? L('Olsun, bir daha!', 'No worries, once more!'));
  }

  // ---- Called by the game ----

  // How fast time runs right now: 0 = stopped, waiting for the button.
  tick() {
    if (!this.drill) return 1;
    const { g } = this;
    const me = g.players[0];
    const b = g.ball;
    if (this.frozen) {
      if (!this.pressed()) return 0;
      this.frozen = false;
      this.view.urgent(null);
      return 1;
    }
    if (this.phase !== 'play') return 1;

    const moment = this.moment(me, b);
    if (moment > this.asked) {
      this.asked = moment;
      if (this.help) {
        this.frozen = true;
        // Nothing may wobble between its last two positions while time stands still.
        for (const o of [b, ...g.players]) { o.prevX = o.x; o.prevY = o.y; }
        if (!this.drill.hold) g.input.clearPressed();
        this.view.urgent(moment === 2 ? this.drill.now()
          : this.drill.hold ? L('BASILI TUT!', 'HOLD IT!') : L('ŞİMDİ BAS!', 'PRESS NOW!'));
        return 0;
      }
    }
    if (!this.help && this.asked && this.id !== 'jump') return 0.45;
    return 1;
  }

  // Which press of this drill is due: 1, then 2 (the spike after the jump).
  moment(me, b) {
    const d = Math.hypot(b.x - me.x, b.y - me.capsuleTop);
    if (this.id === 'dig') {
      return me.onGround && b.vy < 0 && me.smartMove(b) === 'dig' && Math.hypot(b.x - me.x, b.y - me.y - 1) < 2.7 ? 1 : 0;
    }
    if (this.id === 'jump') return b.vy <= 0.5 ? 1 : 0;
    if (this.id === 'perfect') {
      if (!me.onGround) return d <= S.sweet * 0.9 && b.y >= CONFIG.court.netHeight ? 2 : 1;
      return b.vy <= 0.5 ? 1 : 0;
    }
    return 0;
  }

  pressed() {
    const { input } = this.g;
    if (ACTION_KEYS.some((k) => input.pressed.has(k))) return true;
    // "Hold it": somebody already holding the button has done it right.
    if (this.drill.hold && ACTION_KEYS.some((k) => input.down.has(k))) {
      input.pressed.add('Space');
      return true;
    }
    return false;
  }

  // Player 1's keys, limited to what the drill is about.
  controls() {
    const { g } = this;
    const all = g.input.get(0, true);
    if (!this.drill) return all;
    if (this.phase !== 'play') return {};
    if (this.id === 'move') return { left: all.left, right: all.right };
    if (this.id === 'super') return { left: all.left, right: all.right, super: all.super };
    const me = g.players[0];
    // Too early is ignored, not punished.
    const ready = this.asked > 0 && (this.id !== 'dig' || me.smartMove(g.ball) === 'dig')
      && !(this.help && this.id === 'perfect' && !me.onGround && this.asked < 2);
    const hold = this.id === 'jump' && all.actionHold;
    return { action: all.action && ready, touchAction: all.touchAction, actionHold: hold, jumpHold: hold };
  }

  // Something happened to player 1: a move ('dig', 'smash'...) or 'super'.
  see(events) {
    if (!this.drill || this.phase !== 'play' || !this.drill.wants) return;
    if (events.some((e) => this.drill.wants.includes(e))) this.succeed();
    else if (this.id === 'perfect' && events.includes('smash')) this.fail();
  }

  // One step of a drill, after everything moved.
  update(dt) {
    const { g } = this;
    const me = g.players[0];
    this.t += dt;
    if (this.id !== 'super') me.power = 0;
    if (g.ball.landed) {
      g.fx.dust(g.ball.x, 1);
      g.sound('sand');
    }
    if (this.phase === 'play') {
      if (this.id === 'move') {
        this.arrow.position.y = 2.5 + Math.sin(this.t * 6) * 0.2;
        if (Math.abs(me.x - this.goal) < 0.45) this.succeed();
      } else if (this.id !== 'super' && (g.ball.landed || this.t > 6)) this.fail();
      return;
    }
    if (g.ball.landed) { g.ball.vx = g.ball.vy = 0; g.ball.hold = 999; } // lies there until the next try
    const wait = this.phase === 'retry' ? RETRY : this.id === 'super' ? PRAISE * 1.8 : PRAISE;
    if (this.t < wait) return;
    if (this.phase === 'praise' && this.rep >= this.drill.reps) { this.startDrill(this.index + 1); return; }
    this.show(this.help ? {} : { text: this.drill.id === 'move' ? L('Şimdi de buraya!', 'Now over here!') : L('Bir kez daha, bu sefer sen yakala!', 'Once more, your timing this time!') });
    this.setUp();
  }

  // Last step: a short real match against the easy bot.
  startMatch() {
    const { g } = this;
    this.marker.visible = false;
    this.view.show({
      step: this.lessons.length,
      icon: '🏐',
      title: L('SIRA MAÇTA!', 'MATCH TIME!'),
      text: this.touch
        ? L(`${WIN_SCORE} sayı alan kazanır. Vururken ok tuşuyla köşe seçebilirsin.`, `First to ${WIN_SCORE} wins. Hold an arrow while smashing to pick a corner.`)
        : L(`${WIN_SCORE} sayı alan kazanır. Vururken yön tuşuyla köşe seçebilirsin.`, `First to ${WIN_SCORE} wins. Hold a direction while smashing to pick a corner.`),
      match: true,
    });
    g.controllers[1] = g.botController(1, 'easy', g.players[0]);
    g.match.rule = 'points';
    g.match.winScore = WIN_SCORE;
    g.players.forEach((p) => p.startMatch());
    g.match.reset();
    g.showScores();
    g.serve();
    g.countdown = CONFIG.rules.countdown;
  }

  stop() {
    this.view.remove();
    this.g.view.scene.remove(this.marker);
    this.marker.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  }
}
