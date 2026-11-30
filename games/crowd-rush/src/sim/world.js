import { City, seeded } from './city.js';
import { COLORS, BOT_NAMES, POWERUPS, MODES } from './data.js';

const CAP = 2600; // most people the city ever holds
const HASH = 1.5; // spatial hash cell, metres
const SPACE = 0.66; // how close two people stand
const SPREAD = 6; // how hard crowded people step apart
const TOUCH = 0.8; // how close counts as bumping into someone
const MAGNET = 2.6;
const LEADER_SPEED = 7;
const MEMBER_SPEED = 8.8;
const WANDER_SPEED = 1.3;
const TRAIL_STEP = 0.8;
const TRAIL_LEN = 48;
const POWERUP_MAX = 6;

/**
 * The whole round: every person in the city, every crowd, and the rules.
 * People are kept in flat arrays (index = person); a crowd is a leader plus
 * everyone whose `owner` is that crowd's id. Grey people (owner -1) wander
 * until someone bumps into them; a crowd bumping into a smaller crowd takes
 * its people one by one, and catching the leader wipes that crowd out.
 */
export class World {
  constructor(level, { mode = 'classic', color = 'blue', hat = 'none', seed = Date.now() % 100000, botCount, spectate = false } = {}) {
    this.level = level;
    this.mode = mode;
    this.rand = seeded(seed);
    this.city = new City(level, (seed % 7) + 1);
    this.time = 0;
    this.limit = MODES[mode].time;
    this.over = false;
    this.events = [];
    this.x = new Float32Array(CAP);
    this.z = new Float32Array(CAP);
    this.vx = new Float32Array(CAP);
    this.vz = new Float32Array(CAP);
    this.owner = new Int16Array(CAP).fill(-1);
    this.alive = new Uint8Array(CAP);
    this.heading = new Float32Array(CAP);
    this.wanderT = new Float32Array(CAP);
    this.pop = new Float32Array(CAP); // join/spawn bounce timer
    this.phase = new Float32Array(CAP); // running animation
    this.nav = new Int16Array(CAP).fill(-1); // trail point a stuck member heads for
    this.navT = new Float32Array(CAP);
    this.sepX = new Float32Array(CAP); // how hard the neighbours are pushing, this step
    this.sepZ = new Float32Array(CAP);
    this.free = [];
    for (let i = CAP - 1; i >= 0; i--) this.free.push(i);
    this.count = 0;
    this.neutrals = 0;
    this.crowds = [];
    this.powerups = [];
    this.powerT = 3;
    this.spawnT = 0;
    this.hashW = Math.ceil(level.size / HASH) + 2;
    this.head = new Int32Array(this.hashW * this.hashW);
    this.next = new Int32Array(CAP);
    this.spectate = spectate;
    this.makeCrowds(color, hat, botCount ?? level.bots);
    for (let i = 0; i < level.neutrals; i++) this.spawnNeutral(false);
    this.buildHash();
  }

  // ---------- people ----------

  add(x, z, owner) {
    const i = this.free.pop();
    if (i === undefined) return -1;
    this.x[i] = x;
    this.z[i] = z;
    this.vx[i] = this.vz[i] = 0;
    this.owner[i] = owner;
    this.alive[i] = 1;
    this.heading[i] = this.rand() * Math.PI * 2;
    this.wanderT[i] = this.rand() * 3;
    this.pop[i] = 0.35;
    this.phase[i] = this.rand() * 10;
    this.nav[i] = -1;
    this.count++;
    if (owner < 0) this.neutrals++;
    return i;
  }

  spawnNeutral(animate = true) {
    if (this.count >= CAP - 40) return;
    const leaders = this.crowds.filter((c) => c.alive).map((c) => ({ x: this.x[c.leader], z: this.z[c.leader] }));
    const p = this.city.randomSpot(this.rand, leaders, 9);
    const i = this.add(p.x, p.z, -1);
    if (i >= 0 && !animate) this.pop[i] = 0;
  }

  setOwner(i, owner) {
    const was = this.owner[i];
    if (was === owner) return;
    if (was < 0) this.neutrals--;
    else this.crowds[was].size--;
    if (owner < 0) this.neutrals++;
    else {
      const c = this.crowds[owner];
      c.size++;
      c.peak = Math.max(c.peak, c.size);
    }
    this.owner[i] = owner;
    this.pop[i] = 0.3;
    this.nav[i] = -1;
  }

  // ---------- crowds ----------

  makeCrowds(color, hat, bots) {
    const names = [...BOT_NAMES].sort(() => this.rand() - 0.5);
    const palette = COLORS.filter((c) => c.id !== color).sort(() => this.rand() - 0.5);
    const spots = [];
    const total = bots + 1;
    for (let k = 0; k < total; k++) {
      // Spread the starting points out around the city.
      const p = this.city.randomSpot(this.rand, spots, this.level.size / 4.5);
      spots.push(p);
      // With `spectate` (the title screen) every crowd is a bot.
      const human = k === 0 && !this.spectate;
      const c = {
        id: k,
        human,
        name: human ? 'You' : names[k % names.length],
        color: human ? COLORS.find((x) => x.id === color).hex : palette[k % palette.length].hex,
        hat: human ? hat : ['none', 'cap', 'party', 'cowboy', 'none', 'tophat'][k % 6],
        alive: true,
        size: 0,
        peak: 0,
        dirX: 0,
        dirZ: 0,
        speed: 0,
        magnet: 0,
        shield: 0,
        trail: [],
        place: 0,
        ai: { t: 0, tx: p.x, tz: p.z, mood: 'roam', skill: 0.75 + this.rand() * 0.35 },
      };
      this.crowds.push(c);
      c.leader = this.add(p.x, p.z, k);
      c.size = 1;
      c.peak = 1;
      c.trail.push({ x: p.x, z: p.z });
    }
    this.player = this.crowds[0];
  }

  /** Living crowds, biggest first. */
  ranking() {
    return this.crowds.filter((c) => c.alive).sort((a, b) => b.size - a.size);
  }

  /** A crowd's leader was caught: it's out, and its people go grey. */
  eliminate(c, by) {
    if (!c.alive) return;
    c.alive = false;
    c.place = this.crowds.filter((x) => x.alive).length + 1;
    for (let i = 0; i < CAP; i++) if (this.alive[i] && this.owner[i] === c.id) this.setOwner(i, -1);
    this.events.push({ type: 'out', crowd: c, by });
  }

  // ---------- the step ----------

  step(dt) {
    if (this.over) return;
    this.time += dt;
    for (const c of this.crowds) {
      c.speed = Math.max(0, c.speed - dt);
      c.magnet = Math.max(0, c.magnet - dt);
      c.shield = Math.max(0, c.shield - dt);
    }
    this.moveLeaders(dt);
    this.buildHash();
    this.spacing();
    this.movePeople(dt);
    this.buildHash();
    this.contacts();
    this.respawn(dt);
    this.stepPowerups(dt);
    this.checkEnd();
  }

  moveLeaders(dt) {
    const p = { x: 0, z: 0 };
    for (const c of this.crowds) {
      if (!c.alive) continue;
      const i = c.leader;
      const len = Math.hypot(c.dirX, c.dirZ);
      // Bots are a touch slower than the player, and slower still while chasing,
      // so running away always works.
      const bot = c.ai.mood === 'chase' ? 0.86 : 0.94;
      const sp = (c.human ? LEADER_SPEED : LEADER_SPEED * bot) * (c.speed > 0 ? 1.45 : 1);
      const k = len > 0.05 ? Math.min(1, len) : 0;
      const tx = k ? (c.dirX / len) * sp * k : 0;
      const tz = k ? (c.dirZ / len) * sp * k : 0;
      const blend = 1 - Math.exp(-dt * 12);
      this.vx[i] += (tx - this.vx[i]) * blend;
      this.vz[i] += (tz - this.vz[i]) * blend;
      p.x = this.x[i] + this.vx[i] * dt;
      p.z = this.z[i] + this.vz[i] * dt;
      this.city.pushOut(p, 0.4);
      this.x[i] = p.x;
      this.z[i] = p.z;
      // Breadcrumbs, so stragglers can find their way round corners.
      const last = c.trail[c.trail.length - 1];
      if (Math.hypot(p.x - last.x, p.z - last.z) > TRAIL_STEP) {
        c.trail.push({ x: p.x, z: p.z });
        if (c.trail.length > TRAIL_LEN) c.trail.shift();
      }
    }
  }

  movePeople(dt) {
    const city = this.city;
    const p = { x: 0, z: 0 };
    const blend = 1 - Math.exp(-dt * 7);
    for (let i = 0; i < CAP; i++) {
      if (!this.alive[i]) continue;
      this.pop[i] = Math.max(0, this.pop[i] - dt);
      const o = this.owner[i];
      let tx;
      let tz;
      if (o >= 0) {
        const c = this.crowds[o];
        if (c.leader === i) {
          this.animate(i, dt);
          continue;
        }
        const L = c.leader;
        let dx = this.x[L] - this.x[i];
        let dz = this.z[L] - this.z[i];
        let d = Math.hypot(dx, dz);
        // Lost behind a building? Head for the leader's breadcrumbs instead.
        this.navT[i] -= dt;
        if (this.navT[i] <= 0) {
          this.navT[i] = 0.3 + this.rand() * 0.3;
          this.nav[i] = d > 2 && !city.clear(this.x[i], this.z[i], dx / d, dz / d, Math.min(d, 12)) ? this.findCrumb(c, i) : -1;
        }
        const crumb = this.nav[i] >= 0 ? c.trail[this.nav[i]] : null;
        const sp = (c.speed > 0 ? 1.45 : 1) * MEMBER_SPEED;
        if (crumb) {
          dx = crumb.x - this.x[i];
          dz = crumb.z - this.z[i];
          d = Math.hypot(dx, dz);
          if (d < 1.2 && this.nav[i] < c.trail.length - 1) this.nav[i]++;
          tx = (dx / (d || 1)) * sp;
          tz = (dz / (d || 1)) * sp;
        } else {
          // Move with the leader, and drift in towards him: fast from far away,
          // gently once inside the pack, so the crowd settles into one blob.
          const pack = 0.36 * Math.sqrt(c.size) + 0.5;
          const pull = d > pack ? Math.min(sp, (d - pack * 0.6) * 2.2) : d * 0.5;
          tx = this.vx[L] + (d > 0.01 ? (dx / d) * pull : 0);
          tz = this.vz[L] + (d > 0.01 ? (dz / d) * pull : 0);
          const l = Math.hypot(tx, tz);
          if (l > sp) {
            tx *= sp / l;
            tz *= sp / l;
          }
        }
      } else {
        // Wandering grey people.
        this.wanderT[i] -= dt;
        if (this.wanderT[i] <= 0) {
          this.wanderT[i] = 2 + this.rand() * 4;
          this.heading[i] = this.rand() * Math.PI * 2;
        }
        const walk = this.wanderT[i] > 1.2 ? WANDER_SPEED : 0;
        tx = Math.sin(this.heading[i]) * walk;
        tz = Math.cos(this.heading[i]) * walk;
      }
      // Neighbours nudge each other apart.
      tx += this.sepX[i] * SPREAD;
      tz += this.sepZ[i] * SPREAD;
      // Too little to bother with: stand still rather than shuffle on the spot.
      if (tx * tx + tz * tz < 0.36) tx = tz = 0;
      this.vx[i] += (tx - this.vx[i]) * blend;
      this.vz[i] += (tz - this.vz[i]) * blend;
      p.x = this.x[i] + this.vx[i] * dt;
      p.z = this.z[i] + this.vz[i] * dt;
      // Nobody walks through a wall, whatever pushed them.
      if (city.pushOut(p, 0.3) && o < 0) this.heading[i] += Math.PI * (0.5 + this.rand());
      this.x[i] = p.x;
      this.z[i] = p.z;
      this.animate(i, dt);
    }
  }

  animate(i, dt) {
    const s = Math.hypot(this.vx[i], this.vz[i]);
    // Legs only move while walking; standing still, they stand still.
    if (s > 0.25) this.phase[i] += dt * (1.5 + s * 2.1);
    if (s > 0.3) {
      const want = Math.atan2(this.vx[i], this.vz[i]);
      let d = want - this.heading[i];
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.heading[i] += d * Math.min(1, dt * 12);
    }
  }

  /** The newest breadcrumb a member can see from where it stands. */
  findCrumb(c, i) {
    const t = c.trail;
    for (let k = t.length - 1, n = 0; k >= 0 && n < 10; k -= 3, n++) {
      const dx = t[k].x - this.x[i];
      const dz = t[k].z - this.z[i];
      const d = Math.hypot(dx, dz);
      if (d < 0.5 || this.city.clear(this.x[i], this.z[i], dx / d, dz / d, d)) return k;
    }
    return 0;
  }

  // ---------- neighbours ----------

  buildHash() {
    this.head.fill(-1);
    const h = this.level.size / 2;
    const w = this.hashW;
    for (let i = 0; i < CAP; i++) {
      if (!this.alive[i]) continue;
      const cx = Math.floor((this.x[i] + h) / HASH) + 1;
      const cz = Math.floor((this.z[i] + h) / HASH) + 1;
      const k = cz * w + cx;
      this.next[i] = this.head[k];
      this.head[k] = i;
    }
  }

  /** Calls fn(j) for everyone within `r` of person i. */
  near(i, r, fn) {
    const h = this.level.size / 2;
    const w = this.hashW;
    const x = this.x[i];
    const z = this.z[i];
    const c0x = Math.max(0, Math.floor((x - r + h) / HASH) + 1);
    const c1x = Math.min(w - 1, Math.floor((x + r + h) / HASH) + 1);
    const c0z = Math.max(0, Math.floor((z - r + h) / HASH) + 1);
    const c1z = Math.min(w - 1, Math.floor((z + r + h) / HASH) + 1);
    const r2 = r * r;
    for (let cz = c0z; cz <= c1z; cz++) {
      for (let cx = c0x; cx <= c1x; cx++) {
        for (let j = this.head[cz * w + cx]; j !== -1; j = this.next[j]) {
          if (j === i) continue;
          const dx = this.x[j] - x;
          const dz = this.z[j] - z;
          if (dx * dx + dz * dz < r2) fn(j, dx, dz);
        }
      }
    }
  }

  /** How many grey people stand within `r` of a point. */
  neutralsNear(x, z, r) {
    const h = this.level.size / 2;
    const w = this.hashW;
    let n = 0;
    const c0x = Math.max(0, Math.floor((x - r + h) / HASH) + 1);
    const c1x = Math.min(w - 1, Math.floor((x + r + h) / HASH) + 1);
    const c0z = Math.max(0, Math.floor((z - r + h) / HASH) + 1);
    const c1z = Math.min(w - 1, Math.floor((z + r + h) / HASH) + 1);
    for (let cz = c0z; cz <= c1z; cz++) for (let cx = c0x; cx <= c1x; cx++) for (let j = this.head[cz * w + cx]; j !== -1; j = this.next[j]) if (this.owner[j] < 0) n++;
    return n;
  }

  /**
   * How hard each person's neighbours push them away, as a velocity nudge
   * used by movePeople. Leaders don't get pushed: the crowd makes way.
   */
  spacing() {
    this.sepX.fill(0);
    this.sepZ.fill(0);
    for (let i = 0; i < CAP; i++) {
      if (!this.alive[i]) continue;
      const o = this.owner[i];
      if (o >= 0 && this.crowds[o].leader === i) continue;
      let sx = 0;
      let sz = 0;
      this.near(i, SPACE, (j, dx, dz) => {
        const d = Math.hypot(dx, dz) || 0.01;
        const k = (SPACE - d) / SPACE / d;
        sx -= dx * k;
        sz -= dz * k;
      });
      this.sepX[i] = sx;
      this.sepZ[i] = sz;
    }
  }

  /** Bumping into people: grey ones join you, smaller crowds lose people to you. */
  contacts() {
    for (let i = 0; i < CAP; i++) {
      const o = this.owner[i];
      if (!this.alive[i] || o < 0) continue;
      const c = this.crowds[o];
      if (!c.alive) continue;
      const r = c.magnet > 0 ? MAGNET : TOUCH;
      this.near(i, r, (j, dx, dz) => {
        const q = this.owner[j];
        if (q === o || this.owner[i] !== o) return;
        if (q < 0) {
          if (r > TOUCH || dx * dx + dz * dz < TOUCH * TOUCH) {
            this.setOwner(j, o);
            this.events.push({ type: 'join', crowd: c });
          }
          return;
        }
        if (dx * dx + dz * dz > TOUCH * TOUCH) return;
        const other = this.crowds[q];
        if (!other.alive || c.size <= other.size || other.shield > 0) return;
        if (other.leader === j) {
          this.eliminate(other, c);
          return;
        }
        this.setOwner(j, o);
        this.events.push({ type: 'steal', crowd: c, from: other });
      });
    }
  }

  /** Keeps the streets topped up with grey people. In Last Standing the city slowly empties instead. */
  respawn(dt) {
    let target = this.level.neutrals;
    if (this.mode === 'last') target *= Math.max(0, 1 - this.time / 100);
    else target *= 0.7;
    this.spawnT -= dt;
    if (this.spawnT > 0 || this.neutrals >= target) return;
    this.spawnT = 0.05;
    for (let k = 0; k < 3; k++) this.spawnNeutral(true);
  }

  stepPowerups(dt) {
    this.powerT -= dt;
    if (this.powerT <= 0 && this.powerups.length < POWERUP_MAX) {
      this.powerT = 5 + this.rand() * 4;
      const types = Object.keys(POWERUPS);
      const p = this.city.randomSpot(this.rand);
      this.powerups.push({ ...p, type: types[Math.floor(this.rand() * types.length)], t: 0 });
    }
    for (const p of this.powerups) {
      p.t += dt;
      for (const c of this.crowds) {
        if (!c.alive || p.taken) continue;
        const i = c.leader;
        if (Math.hypot(this.x[i] - p.x, this.z[i] - p.z) > 1.8) continue;
        p.taken = true;
        this.apply(c, p);
      }
    }
    this.powerups = this.powerups.filter((p) => !p.taken);
  }

  apply(c, p) {
    const def = POWERUPS[p.type];
    if (p.type === 'crowd') {
      for (let k = 0; k < 20; k++) {
        const a = this.rand() * Math.PI * 2;
        const i = this.add(p.x + Math.cos(a) * 1.5, p.z + Math.sin(a) * 1.5, c.id);
        if (i < 0) break;
        c.size++;
        c.peak = Math.max(c.peak, c.size);
      }
    } else c[p.type] = def.time;
    this.events.push({ type: 'power', crowd: c, kind: p.type, x: p.x, z: p.z });
  }

  checkEnd() {
    if (this.spectate) return;
    const living = this.crowds.filter((c) => c.alive);
    if (!this.player.alive) return this.finish();
    if (this.mode === 'classic' && this.time >= this.limit) return this.finish();
    if (living.length === 1) return this.finish();
    // Last Standing can't go on for ever: after four minutes the biggest wins.
    if (this.mode === 'last' && this.time >= 240) this.finish();
  }

  finish() {
    this.over = true;
    const order = this.ranking();
    order.forEach((c, k) => (c.place = k + 1));
    this.events.push({ type: 'end' });
  }

  get timeLeft() {
    return this.limit ? Math.max(0, this.limit - this.time) : 0;
  }
}
