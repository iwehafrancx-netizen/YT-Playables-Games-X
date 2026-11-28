import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { seeded } from '../sim/city.js';

const WINDOW_W = 3; // metres per window column
const WINDOW_H = 3.2; // metres per floor

/** A tileable facade: one window per tile, some lit at night. */
function windowTexture(night, glow = false) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  // The glow map is black except the window; at night it lights them up.
  g.fillStyle = glow ? '#000000' : '#ffffff';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = night ? '#ffd66b' : '#5a6f8f';
  g.globalAlpha = night ? 0.9 : 0.55;
  g.fillRect(14, 14, 36, 30);
  g.globalAlpha = 1;
  if (!glow) {
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.fillRect(16, 16, 10, 26);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Collects quads into one geometry with positions, normals, uvs and colours. */
class Builder {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.uv = [];
    this.col = [];
  }

  quad(a, b, c, d, n, uv, color) {
    for (const [p, t] of [
      [a, uv[0]],
      [b, uv[1]],
      [c, uv[2]],
      [a, uv[0]],
      [c, uv[2]],
      [d, uv[3]],
    ]) {
      this.pos.push(...p);
      this.nor.push(...n);
      this.uv.push(...t);
      this.col.push(color.r, color.g, color.b);
    }
  }

  /** A box's four walls and its top. */
  box(x0, z0, x1, z1, y0, y1, wall, top, { tile = true } = {}) {
    const w = x1 - x0;
    const d = z1 - z0;
    const h = y1 - y0;
    const u = (len) => (tile ? len / WINDOW_W : 1);
    const v = tile ? h / WINDOW_H : 1;
    const shade = (k) => wall.clone().multiplyScalar(k);
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], [[0, 0], [u(w), 0], [u(w), v], [0, v]], shade(1));
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], [[0, 0], [u(w), 0], [u(w), v], [0, v]], shade(0.78));
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], [[0, 0], [u(d), 0], [u(d), v], [0, v]], shade(0.9));
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], [[0, 0], [u(d), 0], [u(d), v], [0, v]], shade(0.84));
    if (top) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], [[0, 0], [0, 0], [0, 0], [0, 0]], top);
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    return g;
  }
}

/**
 * Everything static in a city: ground, water, pavements, road markings,
 * buildings with lit windows, parks with trees, plazas with fountains.
 */
export class CityView {
  constructor(stage, city) {
    this.group = new THREE.Group();
    this.disposables = [];
    const L = city.level;
    const rand = seeded(7);
    const col = (hex) => new THREE.Color(hex);
    const mat = (o) => {
      const m = new THREE.MeshLambertMaterial(o);
      this.disposables.push(m);
      return m;
    };
    const add = (geo, material, { cast = false, receive = true } = {}) => {
      const m = new THREE.Mesh(geo, material);
      m.castShadow = cast;
      m.receiveShadow = receive;
      this.disposables.push(geo);
      this.group.add(m);
      return m;
    };

    // Water or snowfield round the edge, then the city floor.
    const outside = L.edge === 'water' ? (L.night ? 0x1d3a6b : 0x3fa9e0) : 0xf4f8fc;
    add(new THREE.PlaneGeometry(L.size * 5, L.size * 5).rotateX(-Math.PI / 2).translate(0, -0.6, 0), mat({ color: outside }));
    add(new THREE.BoxGeometry(L.size, 0.6, L.size).translate(0, -0.3, 0), mat({ color: L.ground }));
    // Kerb round the edge.
    const kerb = new Builder();
    const hs = L.size / 2;
    const kc = col(L.walk).multiplyScalar(0.85);
    kerb.box(-hs - 0.6, -hs - 0.6, hs + 0.6, -hs, -0.6, 0.5, kc, kc, { tile: false });
    kerb.box(-hs - 0.6, hs, hs + 0.6, hs + 0.6, -0.6, 0.5, kc, kc, { tile: false });
    kerb.box(-hs - 0.6, -hs, -hs, hs, -0.6, 0.5, kc, kc, { tile: false });
    kerb.box(hs, -hs, hs + 0.6, hs, -0.6, 0.5, kc, kc, { tile: false });

    // Pavement, park and plaza slabs.
    for (const b of city.blocks) {
      const park = city.parks.includes(b);
      const top = col(park ? L.park : L.walk);
      kerb.box(b.x0, b.z0, b.x1, b.z1, 0, 0.12, top.clone().multiplyScalar(0.8), top, { tile: false });
    }
    add(kerb.geometry(), mat({ vertexColors: true }));

    // Dashed centre lines down every street.
    const lines = [];
    const xs = [...new Set(city.blocks.map((b) => b.x0))].sort((a, c) => a - c);
    const span = hs - 2;
    for (let k = 1; k < xs.length; k++) {
      const mid = xs[k] - L.street / 2;
      for (let s = -span; s < span; s += 4) {
        lines.push(new THREE.PlaneGeometry(0.22, 1.8).rotateX(-Math.PI / 2).translate(mid, 0.02, s));
        lines.push(new THREE.PlaneGeometry(1.8, 0.22).rotateX(-Math.PI / 2).translate(s, 0.02, mid));
      }
    }
    if (lines.length) add(mergeGeometries(lines), mat({ color: L.night ? 0x8f86c8 : 0xffffff, transparent: true, opacity: 0.75 }));
    lines.forEach((g) => g.dispose());

    // Buildings: one geometry for every wall in the city, windows from a tiled texture.
    const walls = new Builder();
    const roofs = new Builder();
    const roof = col(L.roof);
    for (const b of city.buildings) {
      const c = col(L.buildings[b.tint]);
      walls.box(b.x0, b.z0, b.x1, b.z1, 0.12, b.h, c, null);
      roofs.box(b.x0 - 0.15, b.z0 - 0.15, b.x1 + 0.15, b.z1 + 0.15, b.h, b.h + 0.4, roof.clone().multiplyScalar(0.85), roof, { tile: false });
      // A little rooftop clutter.
      if (b.h > 8 && rand() < 0.7) {
        const cx = b.x0 + (b.x1 - b.x0) * (0.25 + rand() * 0.4);
        const cz = b.z0 + (b.z1 - b.z0) * (0.25 + rand() * 0.4);
        const unit = col(0xc9ced6);
        roofs.box(cx, cz, cx + 1.6, cz + 1.2, b.h + 0.4, b.h + 1.4, unit.clone().multiplyScalar(0.85), unit, { tile: false });
      }
      if (L.night && rand() < 0.5) {
        // Neon signs on the street side.
        const sign = col([0xff3df2, 0x3df2ff, 0xfff23d, 0x3dff8b][Math.floor(rand() * 4)]);
        const y = 3 + rand() * Math.min(8, b.h - 4);
        this.signs ??= new Builder();
        this.signs.box(b.x0 + 1, b.z1, Math.min(b.x1 - 1, b.x0 + 5), b.z1 + 0.25, y, y + 1.4, sign, sign, { tile: false });
      }
    }
    const wallTex = windowTexture(L.night);
    this.disposables.push(wallTex);
    const lit = L.night ? windowTexture(true, true) : null;
    if (lit) this.disposables.push(lit);
    add(walls.geometry(), mat({ vertexColors: true, map: wallTex, ...(lit && { emissive: 0xffffff, emissiveMap: lit, emissiveIntensity: 0.85 }) }), { cast: true });
    add(roofs.geometry(), mat({ vertexColors: true }), { cast: true });
    if (this.signs) {
      const m = new THREE.MeshBasicMaterial({ vertexColors: true });
      this.disposables.push(m);
      add(this.signs.geometry(), m);
    }

    // Trees in parks and along plazas.
    const trees = [];
    for (const p of city.parks) {
      for (let k = 0; k < 7; k++) trees.push([p.x0 + 2 + rand() * (p.x1 - p.x0 - 4), p.z0 + 2 + rand() * (p.z1 - p.z0 - 4)]);
    }
    for (const p of city.plazas) {
      for (const [fx, fz] of [
        [0.12, 0.12],
        [0.88, 0.12],
        [0.12, 0.88],
        [0.88, 0.88],
      ])
        trees.push([p.x0 + (p.x1 - p.x0) * fx, p.z0 + (p.z1 - p.z0) * fz]);
    }
    this.trees(trees, L, rand);

    // A fountain in the middle of each plaza.
    const fountain = [];
    for (const p of city.plazas) {
      const cx = (p.x0 + p.x1) / 2;
      const cz = (p.z0 + p.z1) / 2;
      fountain.push(new THREE.CylinderGeometry(3, 3.2, 0.6, 20).translate(cx, 0.4, cz));
      fountain.push(new THREE.CylinderGeometry(0.4, 0.5, 2, 10).translate(cx, 1.1, cz));
    }
    if (fountain.length) {
      add(mergeGeometries(fountain), mat({ color: 0xe8edf3 }), { cast: true });
      const water = city.plazas.map((p) => new THREE.CylinderGeometry(2.7, 2.7, 0.1, 20).translate((p.x0 + p.x1) / 2, 0.68, (p.z0 + p.z1) / 2));
      add(mergeGeometries(water), mat({ color: 0x6fd0ff }));
      fountain.forEach((g) => g.dispose());
      water.forEach((g) => g.dispose());
    }
    stage.scene.add(this.group);
  }

  trees(spots, L, rand) {
    if (!spots.length) return;
    const trunk = [];
    const leaves = [];
    for (const [x, z] of spots) {
      const s = 0.8 + rand() * 0.5;
      if (L.palms) {
        trunk.push(new THREE.CylinderGeometry(0.15 * s, 0.25 * s, 5 * s, 6).translate(x, 2.5 * s, z));
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2;
          leaves.push(new THREE.BoxGeometry(2.4 * s, 0.1, 0.6 * s).translate(1.1 * s, 0, 0).rotateZ(-0.35).rotateY(a).translate(x, 5 * s, z));
        }
      } else if (L.id === 'snow') {
        trunk.push(new THREE.CylinderGeometry(0.2 * s, 0.25 * s, 1.2 * s, 6).translate(x, 0.6 * s, z));
        leaves.push(new THREE.ConeGeometry(1.6 * s, 3.2 * s, 7).translate(x, 2.6 * s, z));
        leaves.push(new THREE.ConeGeometry(1.1 * s, 2.2 * s, 7).translate(x, 3.9 * s, z));
      } else {
        trunk.push(new THREE.CylinderGeometry(0.2 * s, 0.28 * s, 1.8 * s, 6).translate(x, 0.9 * s, z));
        leaves.push(new THREE.IcosahedronGeometry(1.6 * s, 0).translate(x, 2.9 * s, z));
      }
    }
    const t = mergeGeometries(trunk);
    const l = mergeGeometries(leaves);
    trunk.forEach((g) => g.dispose());
    leaves.forEach((g) => g.dispose());
    const mt = new THREE.MeshLambertMaterial({ color: 0x8a5a3b });
    const ml = new THREE.MeshLambertMaterial({ color: L.tree, flatShading: true });
    this.disposables.push(t, l, mt, ml);
    for (const [g, m] of [
      [t, mt],
      [l, ml],
    ]) {
      const mesh = new THREE.Mesh(g, m);
      mesh.castShadow = true;
      this.group.add(mesh);
    }
  }

  dispose() {
    this.group.removeFromParent();
    for (const d of this.disposables) d.dispose();
  }
}
