/** Small seeded generator so a city always comes out the same. */
export function seeded(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

const CELL = 1; // metres per occupancy cell

/**
 * The city plan: a grid of blocks separated by streets. Blocks hold one to
 * four buildings, a park or an open plaza. Buildings are the only thing that
 * blocks movement; everything walks on the ground at y = 0.
 */
export class City {
  constructor(level, seed = 1) {
    const rand = seeded(seed);
    this.level = level;
    this.half = level.size / 2;
    this.buildings = [];
    this.parks = [];
    this.plazas = [];
    this.blocks = [];
    const pitch = level.block + level.street;
    const n = Math.floor(level.size / pitch);
    const span = n * pitch - level.street;
    const start = -span / 2;
    const short = level.id === 'beach' || level.id === 'snow';
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const x0 = start + i * pitch;
        const z0 = start + j * pitch;
        const b = { x0, z0, x1: x0 + level.block, z1: z0 + level.block };
        this.blocks.push(b);
        const centre = i === Math.floor(n / 2) && j === Math.floor(n / 2);
        const r = rand();
        if (centre || r < 0.1) this.plazas.push(b);
        else if (r < 0.28) this.parks.push(b);
        else this.fillBlock(b, rand, short);
      }
    }
    this.buildGrid();
  }

  /** Splits a block into buildings with alleys between them. */
  fillBlock(b, rand, short) {
    const m = 1.6; // sidewalk
    const alley = 3.4;
    const x0 = b.x0 + m;
    const z0 = b.z0 + m;
    const x1 = b.x1 - m;
    const z1 = b.z1 - m;
    const splitX = rand() < 0.55;
    const splitZ = rand() < 0.45;
    const xs = splitX ? [[x0, (x0 + x1) / 2 - alley / 2], [(x0 + x1) / 2 + alley / 2, x1]] : [[x0, x1]];
    const zs = splitZ ? [[z0, (z0 + z1) / 2 - alley / 2], [(z0 + z1) / 2 + alley / 2, z1]] : [[z0, z1]];
    for (const [ax, bx] of xs) {
      for (const [az, bz] of zs) {
        const h = short ? 4 + rand() * 6 : 6 + rand() * rand() * 30;
        this.buildings.push({ x0: ax, z0: az, x1: bx, z1: bz, h, tint: Math.floor(rand() * this.level.buildings.length) });
      }
    }
  }

  buildGrid() {
    const size = Math.ceil(this.level.size / CELL) + 2;
    this.gridSize = size;
    this.grid = new Int16Array(size * size).fill(-1);
    this.buildings.forEach((b, k) => {
      for (let x = Math.floor(this.cell(b.x0)); x <= Math.floor(this.cell(b.x1)); x++) {
        for (let z = Math.floor(this.cell(b.z0)); z <= Math.floor(this.cell(b.z1)); z++) {
          if (x >= 0 && z >= 0 && x < size && z < size) this.grid[z * size + x] = k;
        }
      }
    });
  }

  cell(v) {
    return (v + this.half) / CELL + 1;
  }

  /** The building at a point, or -1. Off the map counts as solid (-2). */
  at(x, z) {
    const lim = this.half - 1;
    if (x < -lim || x > lim || z < -lim || z > lim) return -2;
    const k = this.grid[Math.floor(this.cell(z)) * this.gridSize + Math.floor(this.cell(x))];
    if (k < 0) return -1;
    const b = this.buildings[k];
    return x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 ? k : -1;
  }

  solid(x, z) {
    return this.at(x, z) !== -1;
  }

  /**
   * Moves a point of radius `r` out of any building it's in and back inside
   * the map. Returns true if it had to be moved.
   */
  pushOut(p, r = 0.35) {
    let moved = false;
    const lim = this.half - 1.2;
    if (p.x < -lim) (p.x = -lim), (moved = true);
    if (p.x > lim) (p.x = lim), (moved = true);
    if (p.z < -lim) (p.z = -lim), (moved = true);
    if (p.z > lim) (p.z = lim), (moved = true);
    for (const [ox, oz] of [
      [0, 0],
      [r, 0],
      [-r, 0],
      [0, r],
      [0, -r],
    ]) {
      const k = this.at(p.x + ox, p.z + oz);
      if (k < 0) continue;
      const b = this.buildings[k];
      // Out through the nearest face.
      const dl = p.x - (b.x0 - r);
      const dr = b.x1 + r - p.x;
      const dn = p.z - (b.z0 - r);
      const df = b.z1 + r - p.z;
      const m = Math.min(dl, dr, dn, df);
      if (m === dl) p.x = b.x0 - r;
      else if (m === dr) p.x = b.x1 + r;
      else if (m === dn) p.z = b.z0 - r;
      else p.z = b.z1 + r;
      moved = true;
    }
    return moved;
  }

  /** Is the straight line from (x, z) along (dx, dz) clear for `len` metres? */
  clear(x, z, dx, dz, len) {
    for (let d = 1; d <= len; d += 1) if (this.solid(x + dx * d, z + dz * d)) return false;
    return true;
  }

  /** A random walkable spot, optionally at least `away` metres from every point in `avoid`. */
  randomSpot(rand = Math.random, avoid = [], away = 0) {
    const lim = this.half - 3;
    for (let tries = 0; tries < 60; tries++) {
      const x = (rand() * 2 - 1) * lim;
      const z = (rand() * 2 - 1) * lim;
      if (this.solid(x, z)) continue;
      if (avoid.some((a) => Math.hypot(a.x - x, a.z - z) < away)) continue;
      return { x, z };
    }
    return { x: 0, z: 0 };
  }
}
