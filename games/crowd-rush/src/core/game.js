import { platform } from '../platform/index.js';
import { World } from '../sim/world.js';
import { think } from '../sim/bots.js';
import { LEVELS, COLORS, HATS } from '../sim/data.js';
import { CityView } from '../render/cityView.js';
import { PeopleView } from '../render/peopleView.js';

const STEP = 1 / 60;
const PLACE_BONUS = [60, 35, 20];

/** Top-level flow: title → countdown → round → results, plus ads and the frame loop. */
export class Game {
  constructor({ stage, ui, audio, save, input }) {
    this.stage = stage;
    this.ui = ui;
    this.audio = audio;
    this.save = save;
    this.input = input;
    this.world = null;
    this.views = null;
    this.state = 'title';
    this.paused = false;
    this.acc = 0;
    this.last = performance.now();
    this.time = 0;
    this.joinSound = 0;
    this.combo = 0;

    ui.onSettingsChanged = () => this.applySettings();
    this.applySettings();
    input.onStart = () => this.ui.hideHint();

    platform.onPause(() => this.pause(true));
    platform.onResume(() => !this.adPlaying && this.audio.resume());
    platform.onAudioEnabledChange((on) => this.audio.setEnabled(on));
    this.audio.setEnabled(platform.isAudioEnabled());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pause(true);
      else if (!this.adPlaying) this.audio.resume();
    });
    window.addEventListener('pointerdown', () => this.unlockAudio(), { capture: true });
    window.addEventListener('keydown', () => this.unlockAudio(), { capture: true });
  }

  unlockAudio() {
    this.audio.unlock();
    if (this.save.data.music) this.audio.startMusic();
  }

  applySettings() {
    this.audio.setSfx(this.save.data.sfx);
    this.audio.setMusic(this.save.data.music);
    if (this.save.data.music) this.audio.startMusic();
  }

  /** Swaps the city and everyone in it. */
  load(world) {
    this.views?.city.dispose();
    this.views?.people.dispose();
    this.ui.clearTags();
    this.world = world;
    this.stage.setLevel(world.level);
    this.views = { city: new CityView(this.stage, world.city), people: new PeopleView(this.stage, world) };
    const c = this.focus();
    this.stage.follow(world.x[c.leader], world.z[c.leader], world.spectate ? 900 : c.size, 0, true);
    this.acc = 0;
  }

  /** The crowd the camera follows. */
  focus() {
    const w = this.world;
    if (w.spectate || !w.player.alive) return w.ranking()[0] ?? w.player;
    return w.player;
  }

  // ---------- title ----------

  showTitle() {
    platform.gameplayStop();
    this.state = 'title';
    this.paused = false;
    this.input.enabled = false;
    this.input.reset();
    this.ui.clearHud();
    this.ui.closeModal();
    const d = this.save.data;
    if (!this.world?.spectate || this.world.level !== LEVELS[d.level]) this.load(new World(LEVELS[d.level], { spectate: true }));
    this.ui.title({
      coins: d.coins,
      mode: d.mode,
      level: d.level,
      unlocked: d.unlocked,
      onPlay: () => this.startRound(),
      onMode: (m) => {
        this.save.set('mode', m);
        this.showTitle();
      },
      onLevel: (dir) => {
        this.save.set('level', Math.max(0, Math.min(LEVELS.length - 1, d.level + dir)));
        this.showTitle();
      },
      onShop: () => this.openShop(() => this.showTitle()),
      onSettings: () => this.ui.settings({ save: this.save, onClose: () => this.ui.closeModal() }),
    });
  }

  openShop(onClose) {
    const d = this.save.data;
    this.ui.shop({
      save: this.save,
      onBuy: (kind, id) => {
        const list = kind === 'color' ? COLORS : HATS;
        const owned = kind === 'color' ? d.colors : d.hats;
        const item = list.find((x) => x.id === id);
        if (!owned.includes(id)) {
          if (d.coins < item.price) {
            this.ui.toast('Not enough coins yet!');
            return false;
          }
          d.coins -= item.price;
          owned.push(id);
          this.audio.coin(5);
        }
        d[kind] = id;
        this.save.flush();
        return true;
      },
      onClose,
    });
  }

  // ---------- a round ----------

  startRound() {
    const d = this.save.data;
    if (d.level >= d.unlocked) return;
    this.ui.clearScreens();
    this.ui.closeModal();
    this.load(new World(LEVELS[d.level], { mode: d.mode, color: d.color, hat: d.hat }));
    this.ui.hud({ color: this.world.player.color, timed: d.mode === 'classic', onPause: () => this.pause() });
    this.swallowed = 0;
    this.lostT = 0;
    this.state = 'countdown';
    this.countT = 3;
    this.ui.countdown(3);
    this.audio.ding(0);
    this.input.reset();
    platform.levelEvent('level_started');
  }

  go() {
    this.state = 'play';
    this.input.enabled = true;
    this.ui.countdown('GO!');
    this.audio.ding(7);
    platform.gameplayStart();
  }

  /** The round is over: count up, pay out, unlock, then the ad and the results card. */
  async endRound() {
    this.state = 'ending';
    this.input.enabled = false;
    this.input.reset();
    platform.gameplayStop();
    const w = this.world;
    const p = w.player;
    const d = this.save.data;
    const total = w.crowds.length;
    const won = p.alive;
    const coins = Math.floor(p.peak / 4) + (won ? PLACE_BONUS[p.place - 1] ?? 5 : 0) + this.swallowed * 10;
    const first = won && p.place === 1;
    let unlockedName = null;
    if (first && d.level === d.unlocked - 1 && d.unlocked < LEVELS.length) {
      d.unlocked++;
      unlockedName = LEVELS[d.unlocked - 1].name;
    }
    d.coins += coins;
    d.played++;
    if (first) d.wins++;
    d.best = Math.max(d.best, p.peak);
    this.save.flush();
    platform.sendScore(d.best);
    platform.levelEvent(first ? 'level_completed' : 'level_failed');
    if (first) {
      this.audio.win();
      platform.happy();
      this.ui.banner('WINNER!', 1600);
    } else {
      this.audio.lose();
      this.ui.banner(won ? `#${p.place}` : 'SWALLOWED!', 1600);
    }
    await new Promise((r) => setTimeout(r, 1800));
    // An ad after every match, where the platform runs them.
    if (platform.ads) await this.showAd('interstitial');
    this.state = 'result';
    this.ui.result({
      place: p.place,
      total,
      won,
      size: p.size,
      peak: p.peak,
      swallowed: this.swallowed,
      coins,
      color: p.color,
      ads: platform.ads,
      unlockedName,
      canNext: Boolean(unlockedName),
      onDouble: async () => {
        if (!(await this.earn('double your coins', 'double-coins'))) return false;
        d.coins += coins;
        this.save.flush();
        return true;
      },
      onAgain: () => this.startRound(),
      onNext: () => {
        this.save.set('level', d.unlocked - 1);
        this.startRound();
      },
      onHome: () => this.showTitle(),
    });
  }

  // ---------- ads ----------

  async preroll() {
    if (platform.ads) await this.showAd('interstitial');
  }

  async showAd(kind, reward) {
    this.adPlaying = true;
    this.ui.modalEl.classList.add('ad-hold');
    this.audio.suspend();
    platform.gameplayStop();
    const outcome = kind === 'rewarded' ? await platform.rewarded(reward) : (await platform.interstitial(), 'done');
    this.adPlaying = false;
    this.ui.modalEl.classList.remove('ad-hold');
    this.last = performance.now();
    this.audio.resume();
    return outcome;
  }

  /** Rewards are only for a finished ad; if none can be served the player gets it anyway. */
  async earn(reason, reward) {
    if (!platform.ads) return true;
    const outcome = await this.showAd('rewarded', reward);
    if (outcome === 'skipped') {
      this.ui.toast(`Watch the whole ad to ${reason}`);
      return false;
    }
    return true;
  }

  // ---------- pause ----------

  pause(fromSystem = false) {
    if (this.adPlaying) return;
    if (fromSystem) this.audio.suspend();
    if (this.paused || (this.state !== 'play' && this.state !== 'countdown') || this.ui.modalOpen) return;
    this.paused = true;
    this.input.enabled = false;
    this.input.reset();
    platform.gameplayStop();
    this.ui.pause({
      save: this.save,
      onResume: () => {
        this.paused = false;
        this.ui.closeModal();
        this.input.enabled = this.state === 'play';
        if (this.state === 'play') platform.gameplayStart();
        this.audio.resume();
        this.last = performance.now();
      },
      onQuit: () => this.showTitle(),
    });
  }

  // ---------- the loop ----------

  tick(dt) {
    const w = this.world;
    if (this.state === 'countdown') {
      const before = Math.ceil(this.countT);
      this.countT -= dt;
      const now = Math.ceil(this.countT);
      if (now !== before && now > 0) {
        this.ui.countdown(now);
        this.audio.ding(0);
      }
      if (this.countT <= 0) this.go();
    }
    const running = this.state === 'play' || this.state === 'title' || this.state === 'ending';
    if (running) {
      this.acc += dt;
      let n = 0;
      while (this.acc >= STEP && n < 4) {
        this.stepWorld();
        this.acc -= STEP;
        n++;
      }
      if (n >= 4) this.acc = 0;
    }
    this.handleEvents();
    // The title backdrop starts over once only a few crowds are left.
    if (this.state === 'title' && w.crowds.filter((c) => c.alive).length < 3) this.load(new World(w.level, { spectate: true }));
  }

  stepWorld() {
    const w = this.world;
    for (const c of w.crowds) if (c.alive && (!c.human || w.over)) think(w, c, STEP);
    if (!w.spectate && w.player.alive) {
      w.player.dirX = this.state === 'play' ? this.input.dir.x : 0;
      w.player.dirZ = this.state === 'play' ? this.input.dir.y : 0;
    }
    w.step(STEP);
  }

  handleEvents() {
    const w = this.world;
    const me = w.player;
    for (const e of w.events) {
      if (w.spectate) continue;
      if (e.type === 'join' && e.crowd === me) this.joinSound++;
      else if (e.type === 'steal') {
        if (e.crowd === me) this.joinSound++;
        else if (e.from === me) this.lostT = 0.4;
      } else if (e.type === 'out') {
        if (e.by === me) {
          this.swallowed++;
          this.ui.feed(`You swallowed <b>${e.crowd.name}</b>!`);
          this.audio.boom();
          this.ui.banner(`${e.crowd.name} eaten!`, 1000);
        } else if (e.crowd === me) {
          this.ui.feed(`<b>${e.by.name}</b> swallowed you!`);
        } else this.ui.feed(`<b>${e.by.name}</b> swallowed <b>${e.crowd.name}</b>`);
      } else if (e.type === 'power' && e.crowd === me) {
        this.audio.ding(5);
        this.ui.feed(`${{ speed: 'Speed boost!', magnet: 'Magnet!', shield: 'Shield up!', crowd: '+20 people!' }[e.kind]}`);
      } else if (e.type === 'end' && this.state === 'play') this.endRound();
    }
    w.events.length = 0;
    if (w.spectate) return;
    // One pop per frame at most, climbing in pitch while the crowd keeps growing.
    if (this.joinSound > 0) {
      this.combo = Math.min(14, this.combo + 1);
      this.audio.pop(this.combo);
      this.joinSound = 0;
      this.comboT = 0.6;
    }
  }

  draw(dt) {
    const w = this.world;
    const c = this.focus();
    // The title screen looks down on the whole neighbourhood.
    this.stage.follow(w.x[c.leader], w.z[c.leader], w.spectate ? 900 : c.size, dt);
    this.views.people.update(this.time);
    this.drawTags();
    if (!w.spectate && this.ui.hudApi) this.updateHud(dt);
    this.stage.render();
  }

  drawTags() {
    const w = this.world;
    const at = {};
    const st = this.stage;
    for (const c of w.crowds) {
      const i = c.leader;
      const visible = c.alive && (!w.spectate || c.size > 3);
      if (visible) st.toScreen(w.x[i], 2.7, w.z[i], at);
      const on = visible && !at.behind && at.x > -40 && at.x < st.width + 40 && at.y > -40 && at.y < st.height + 40;
      const scale = Math.max(0.75, Math.min(1.15, 0.8 + Math.sqrt(c.size) * 0.02));
      this.ui.tag(c.id, { name: c.name, size: c.size, color: c.color, you: c.human, x: at.x, y: at.y, visible: on, scale });
    }
  }

  updateHud(dt) {
    this.hudT = (this.hudT ?? 0) - dt;
    this.lostT = Math.max(0, (this.lostT ?? 0) - dt);
    this.comboT = Math.max(0, (this.comboT ?? 0) - dt);
    if (this.comboT <= 0) this.combo = 0;
    this.ui.warn(this.lostT > 0);
    if (this.hudT > 0) return;
    this.hudT = 0.1;
    const w = this.world;
    const me = w.player;
    const order = w.ranking();
    const rank = order.indexOf(me);
    const top = order.slice(0, 5).map((c, k) => ({ rank: k + 1, name: c.name, color: c.color, size: c.size, you: c === me }));
    if (rank >= 5) top.push({ sep: true }, { rank: rank + 1, name: me.name, color: me.color, size: me.size, you: true });
    const powers = ['speed', 'magnet', 'shield'].filter((k) => me[k] > 0).map((k) => ({ kind: k, t: me[k] }));
    this.ui.hudApi.update({ size: me.alive ? me.size : 0, time: w.timeLeft, board: top, powers, left: order.length });
  }

  frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.stage.resize();
    if (!this.world) return;
    if (!this.paused && !this.adPlaying) {
      this.time += dt;
      this.tick(dt);
    }
    this.draw(this.paused ? 0 : dt);
  }

  run() {
    const loop = (now) => {
      requestAnimationFrame(loop);
      try {
        this.frame(now);
      } catch (err) {
        platform.logError(err);
      }
    };
    requestAnimationFrame(loop);
  }
}
