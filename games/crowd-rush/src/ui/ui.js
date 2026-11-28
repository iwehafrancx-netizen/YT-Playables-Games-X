import { icon, HAT_ICONS } from './icons.js';
import { COLORS, HATS, LEVELS, MODES, POWERUPS } from '../sim/data.js';

const h = (html) => {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
};

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
const POWER_ICON = { speed: 'bolt', magnet: 'magnet', shield: 'shield', crowd: 'plus' };

/** Menus, HUD and cards over the 3D view. */
export class UI {
  constructor(root, audio) {
    this.root = root;
    this.audio = audio;
    this.screens = root.querySelector('#screens');
    this.hudEl = root.querySelector('#hud');
    this.modalEl = root.querySelector('#modal');
    this.tagsEl = root.querySelector('#tags');
    this.loadingEl = root.querySelector('#loading');
    this.tags = new Map();
    // Taps on buttons and cards never reach the game underneath.
    for (const el of [this.screens, this.hudEl, this.modalEl]) {
      el.addEventListener('pointerdown', (e) => {
        if (e.target.closest('button, .card')) e.stopPropagation();
      });
    }
  }

  loading(p, text) {
    this.loadingEl.querySelector('.load-bar i').style.width = `${Math.round(p * 100)}%`;
    if (text) this.loadingEl.querySelector('.load-text').textContent = text;
  }

  hideLoading() {
    this.loadingEl.classList.add('gone');
  }

  error(text) {
    this.loadingEl.classList.remove('gone');
    this.loadingEl.querySelector('.load-text').textContent = text;
  }

  bind(el, handlers) {
    el.querySelectorAll('[data-act]').forEach((b) =>
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        this.audio.unlock();
        this.audio.click();
        handlers[b.dataset.act]?.(b.dataset.arg, b);
      }),
    );
    return el;
  }

  clearScreens() {
    this.screens.innerHTML = '';
  }

  // ---------- title ----------

  title({ coins, mode, level, unlocked, onPlay, onMode, onLevel, onShop, onSettings }) {
    this.clearScreens();
    const L = LEVELS[level];
    const locked = level >= unlocked;
    const el = h(`
      <div class="title">
        <div class="title-top">
          <button class="btn round" data-act="settings" aria-label="Settings">${icon('gear')}</button>
          <span class="coins">${icon('coin')}<b>${coins}</b></span>
        </div>
        <div class="logo"><span>CROWD</span><span>RUSH</span></div>
        <div class="tag-line">Grab people. Grow huge. Swallow the rest.</div>
        <div class="title-bottom">
          <div class="modes">${Object.entries(MODES)
            .map(([id, m]) => `<button class="${id === mode ? 'on' : ''}" data-act="mode" data-arg="${id}">${esc(m.name)}</button>`)
            .join('')}</div>
          <div class="mode-blurb">${esc(MODES[mode].blurb)}</div>
          <div class="city-pick">
            <button class="btn round" data-act="level" data-arg="-1" aria-label="Previous city" ${level === 0 ? 'disabled' : ''}>${icon('back')}</button>
            <div class="city-card ${locked ? 'locked' : ''}">
              <span class="city-swatch" style="background:linear-gradient(135deg, ${hex(L.sky[0])}, ${hex(L.buildings[0])})">${locked ? icon('lock') : level + 1}</span>
              <span><b>${esc(L.name)}</b><small>${locked ? `Win in ${esc(LEVELS[level - 1].name)} to unlock` : esc(L.blurb)}</small></span>
            </div>
            <button class="btn round" data-act="level" data-arg="1" aria-label="Next city" ${level === LEVELS.length - 1 ? 'disabled' : ''}>${icon('next')}</button>
          </div>
          <div class="title-row">
            <button class="btn round" data-act="shop" aria-label="Shop">${icon('shop')}</button>
            <button class="btn go huge" data-act="play" ${locked ? 'disabled' : ''}>${icon('play')}<span>PLAY</span></button>
          </div>
        </div>
      </div>`);
    this.screens.appendChild(this.bind(el, { play: onPlay, mode: onMode, level: (d) => onLevel(Number(d)), shop: onShop, settings: onSettings }));
  }

  // ---------- HUD ----------

  hud({ color, timed, onPause }) {
    this.hudEl.innerHTML = '';
    const el = h(`
      <div class="hud">
        <div class="hud-row">
          <button class="btn round" data-act="pause" aria-label="Pause">${icon('pause')}</button>
          <div class="me" style="--c:${hex(color)}"><i>${icon('people')}</i><b>1</b></div>
        </div>
        ${timed ? `<div class="timer">${icon('clock')}<span>2:00</span></div>` : `<div class="timer">${icon('skull')}<span>0</span></div>`}
        <div class="board"><ol></ol></div>
        <div class="feed"></div>
        <div class="powers"></div>
        <div class="hint">Drag anywhere to run</div>
        <div class="edge-warn"></div>
      </div>`);
    this.hudEl.appendChild(this.bind(el, { pause: onPause }));
    const me = el.querySelector('.me');
    const meB = me.querySelector('b');
    const timer = el.querySelector('.timer');
    const timerT = timer.querySelector('span');
    const board = el.querySelector('.board ol');
    const powers = el.querySelector('.powers');
    this.feedEl = el.querySelector('.feed');
    this.hintEl = el.querySelector('.hint');
    this.warnEl = el.querySelector('.edge-warn');
    let last = { size: 1, board: '', time: '', powers: '' };
    this.hudApi = {
      update: ({ size, time, board: rows, powers: list, left }) => {
        if (size !== last.size) {
          if (size > last.size) {
            me.classList.remove('bump');
            void me.offsetWidth;
            me.classList.add('bump');
          }
          meB.textContent = size;
          last.size = size;
        }
        const t = timed ? `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')}` : `${left} left`;
        if (t !== last.time) {
          timerT.textContent = t;
          timer.classList.toggle('low', timed && time <= 10);
          last.time = t;
        }
        const b = rows.map((r) => `<li class="${r.you ? 'you' : ''} ${r.sep ? 'sep' : ''}">${r.sep ? '•••' : `<em>${r.rank}</em><i style="--c:${hex(r.color)}"></i><span>${esc(r.name)}</span><b>${r.size}</b>`}</li>`).join('');
        if (b !== last.board) {
          board.innerHTML = b;
          last.board = b;
        }
        const p = list.map((x) => `<div class="power" style="--c:${hex(POWERUPS[x.kind].color)}"><i>${icon(POWER_ICON[x.kind])}</i>${Math.ceil(x.t)}s</div>`).join('');
        if (p !== last.powers) {
          powers.innerHTML = p;
          last.powers = p;
        }
      },
    };
    return this.hudApi;
  }

  clearHud() {
    this.hudEl.innerHTML = '';
    this.hudApi = null;
    this.feedEl = null;
    this.clearTags();
  }

  hideHint() {
    this.hintEl?.classList.add('gone');
  }

  warn(on) {
    this.warnEl?.classList.toggle('on', on);
  }

  feed(text) {
    if (!this.feedEl) return;
    const d = h(`<div>${text}</div>`);
    this.feedEl.prepend(d);
    while (this.feedEl.children.length > 3) this.feedEl.lastElementChild.remove();
    setTimeout(() => d.classList.add('out'), 2200);
    setTimeout(() => d.remove(), 2600);
  }

  banner(text, ms = 1400) {
    const b = h(`<div class="banner">${esc(text)}</div>`);
    this.hudEl.appendChild(b);
    setTimeout(() => b.classList.add('out'), ms);
    setTimeout(() => b.remove(), ms + 400);
  }

  countdown(n) {
    const c = h(`<div class="countdown">${esc(n)}</div>`);
    this.hudEl.appendChild(c);
    setTimeout(() => c.remove(), 900);
  }

  /** The on-screen joystick ring, shown while a finger is down. */
  stick(on, x, y, dx = 0, dy = 0) {
    if (!on) {
      this.stickEl?.remove();
      this.stickEl = null;
      return;
    }
    if (!this.stickEl) {
      this.stickEl = h('<div class="stick"><i></i></div>');
      this.hudEl.appendChild(this.stickEl);
    }
    this.stickEl.style.left = `${x}px`;
    this.stickEl.style.top = `${y}px`;
    this.stickEl.firstChild.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  // ---------- tags over the leaders ----------

  tag(id, { name, size, color, you, x, y, visible, scale }) {
    let t = this.tags.get(id);
    if (!t) {
      const el = h(`<div class="tag ${you ? 'you' : ''}" style="--c:${hex(color)}"><b></b><span>${esc(name)}</span></div>`);
      this.tagsEl.appendChild(el);
      t = { el, b: el.querySelector('b'), size: -1 };
      this.tags.set(id, t);
    }
    t.el.style.display = visible ? '' : 'none';
    if (!visible) return;
    if (t.size !== size) {
      t.b.textContent = size;
      t.size = size;
    }
    t.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%) scale(${scale})`;
  }

  clearTags() {
    this.tagsEl.innerHTML = '';
    this.tags.clear();
  }

  // ---------- cards ----------

  modal(html, handlers, cls = '') {
    this.closeModal();
    const el = h(`<div class="modal-back ${cls}"><div class="card">${html}</div></div>`);
    this.modalEl.appendChild(this.bind(el, handlers));
    requestAnimationFrame(() => el.classList.add('in'));
    return el;
  }

  closeModal() {
    this.modalEl.innerHTML = '';
  }

  get modalOpen() {
    return this.modalEl.children.length > 0;
  }

  toggles(save) {
    return `<div class="toggles">
      <button class="toggle ${save.data.sfx ? 'on' : ''}" data-act="toggle" data-arg="sfx">${icon('sound')}<span>Sound</span></button>
      <button class="toggle ${save.data.music ? 'on' : ''}" data-act="toggle" data-arg="music">${icon('music')}<span>Music</span></button>
    </div>`;
  }

  flip(save, key, btn) {
    save.set(key, !save.data[key]);
    btn.classList.toggle('on', save.data[key]);
    this.onSettingsChanged?.();
  }

  pause({ save, onResume, onQuit }) {
    this.modal(
      `<h2>Paused</h2>
      ${this.toggles(save)}
      <div class="col">
        <button class="btn go" data-act="resume">${icon('play')}<span>Resume</span></button>
        <button class="btn" data-act="quit">${icon('home')}<span>Leave round</span></button>
      </div>`,
      { resume: onResume, quit: onQuit, toggle: (k, b) => this.flip(save, k, b) },
    );
  }

  settings({ save, onClose }) {
    this.modal(
      `<h2>Settings</h2>
      ${this.toggles(save)}
      <p>Crowd Rush v1.0</p>
      <button class="btn go" data-act="close">Done</button>`,
      { close: onClose, toggle: (k, b) => this.flip(save, k, b) },
    );
  }

  /** End of a round. */
  result({ place, total, won, size, peak, swallowed, coins, color, ads, unlockedName, canNext, onDouble, onAgain, onNext, onHome }) {
    const title = won ? (place === 1 ? 'You win!' : `${place}${['st', 'nd', 'rd'][place - 1] ?? 'th'} place`) : 'Swallowed!';
    const el = this.modal(
      `<div class="medal" style="--c:${won && place === 1 ? 'var(--sun)' : hex(color)}">${won && place === 1 ? icon('crown') : `#${place}`}</div>
      <div class="res-info">
        <h2>${esc(title)}</h2>
        <p>${won ? `Out of ${total} crowds` : `You finished #${place} of ${total}`}</p>
        <div class="result-stats">
          <div><b>${size}</b><small>Final crowd</small></div>
          <div><b>${peak}</b><small>Biggest</small></div>
          <div><b>${swallowed}</b><small>Crowds eaten</small></div>
        </div>
        <div class="earned">${icon('coin')}<span class="won">+${coins}</span></div>
        ${unlockedName ? `<div class="unlock">New city unlocked: ${esc(unlockedName)}!</div>` : ''}
      </div>
      <div class="col">
        ${ads && coins > 0 ? `<button class="btn hot" data-act="double">${icon('coin')}<span>Double coins</span><span class="ad">AD</span></button>` : ''}
        <button class="btn go" data-act="${canNext ? 'next' : 'again'}">${icon(canNext ? 'next' : 'retry')}<span>${canNext ? 'Next city' : 'Play again'}</span></button>
        <div class="row">
          <button class="btn round" data-act="home" aria-label="Home">${icon('home')}</button>
          ${canNext ? `<button class="btn" data-act="again">${icon('retry')}<span>Again</span></button>` : ''}
        </div>
      </div>`,
      {
        again: onAgain,
        next: onNext,
        home: onHome,
        double: async (_, b) => {
          if (!(await onDouble())) return;
          b.remove();
          el.querySelector('.won').textContent = `+${coins * 2}`;
          this.audio.coin(4);
        },
      },
      'result',
    );
  }

  /** Crowd colours and leader hats, bought with coins. */
  shop({ save, tab = 'colors', onBuy, onClose }) {
    const d = save.data;
    const items =
      tab === 'colors'
        ? COLORS.map((c) => {
            const own = d.colors.includes(c.id);
            return `<button class="item ${d.color === c.id ? 'sel' : ''}" data-act="buy" data-arg="color:${c.id}">
              <span class="swatch" style="--c:${hex(c.hex)}"></span>
              ${own ? (d.color === c.id ? `<span class="tick">Using</span>` : '<span>Owned</span>') : `<span class="price ${d.coins < c.price ? 'short' : ''}">${icon('coin')}${c.price}</span>`}
            </button>`;
          })
        : HATS.map((x) => {
            const own = d.hats.includes(x.id);
            return `<button class="item ${d.hat === x.id ? 'sel' : ''}" data-act="buy" data-arg="hat:${x.id}">
              <span class="hat">${HAT_ICONS[x.id]}</span>
              <span>${esc(x.name)}</span>
              ${own ? (d.hat === x.id ? `<span class="tick">Wearing</span>` : '') : `<span class="price ${d.coins < x.price ? 'short' : ''}">${icon('coin')}${x.price}</span>`}
            </button>`;
          });
    this.modal(
      `<div class="shop">
        <div class="shop-head"><h2>Shop</h2><span class="coins">${icon('coin')}<b>${d.coins}</b></span></div>
        <div class="tabs">
          <button class="${tab === 'colors' ? 'on' : ''}" data-act="tab" data-arg="colors">Colours</button>
          <button class="${tab === 'hats' ? 'on' : ''}" data-act="tab" data-arg="hats">Hats</button>
        </div>
        <div class="grid">${items.join('')}</div>
        <div class="col"><button class="btn go" data-act="close">Done</button></div>
      </div>`,
      {
        tab: (t) => this.shop({ save, tab: t, onBuy, onClose }),
        buy: (arg) => {
          const [kind, id] = arg.split(':');
          if (onBuy(kind, id)) this.shop({ save, tab, onBuy, onClose });
        },
        close: onClose,
      },
    );
  }

  toast(text, ms = 1800) {
    const t = h(`<div class="toast">${esc(text)}</div>`);
    this.root.appendChild(t);
    setTimeout(() => t.classList.add('out'), ms);
    setTimeout(() => t.remove(), ms + 400);
  }
}
