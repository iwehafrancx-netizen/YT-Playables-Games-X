import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NEUTRAL, POWERUPS } from '../sim/data.js';

const HIP = 0.44;
const LEADER_SCALE = 1.35;

/** One person, facing +z: a rounded body and a round head. */
function bodyGeometry() {
  const body = new THREE.CapsuleGeometry(0.25, 0.36, 4, 10).translate(0, 0.72, 0);
  const head = new THREE.SphereGeometry(0.22, 12, 10).translate(0, 1.27, 0);
  const g = mergeGeometries([body.toNonIndexed(), head.toNonIndexed()]);
  body.dispose();
  head.dispose();
  return g;
}

/** A leader's hat, sitting on a head at the origin. */
function makeHat(id) {
  const g = new THREE.Group();
  const m = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o });
  const add = (geo, mat, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    g.add(mesh);
    return mesh;
  };
  if (id === 'cap') {
    add(new THREE.SphereGeometry(0.235, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), m(0xff4d5e), 0, 0.02);
    add(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 12, 1, false, -Math.PI / 2, Math.PI), m(0xff4d5e), 0, 0.03, 0.08);
  } else if (id === 'crown') {
    const gold = m(0xffcc33, { emissive: 0x553300 });
    add(new THREE.CylinderGeometry(0.2, 0.2, 0.14, 14, 1, true), gold, 0, 0.2).material.side = THREE.DoubleSide;
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      add(new THREE.ConeGeometry(0.05, 0.14, 4), gold, Math.cos(a) * 0.18, 0.33, Math.sin(a) * 0.18);
    }
  } else if (id === 'cowboy') {
    const brown = m(0x9a6334);
    add(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 18), brown, 0, 0.16);
    add(new THREE.CylinderGeometry(0.17, 0.21, 0.26, 14), brown, 0, 0.3);
  } else if (id === 'party') {
    add(new THREE.ConeGeometry(0.17, 0.42, 14), m(0xff6fcf), 0, 0.38);
    add(new THREE.SphereGeometry(0.06, 8, 6), m(0xffee55), 0, 0.6);
  } else if (id === 'viking') {
    add(new THREE.SphereGeometry(0.24, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), m(0x9aa3ad), 0, 0.03);
    for (const s of [1, -1]) {
      const horn = add(new THREE.ConeGeometry(0.06, 0.3, 8), m(0xfff3d6), s * 0.26, 0.2);
      horn.rotation.z = -s * 0.9;
    }
  } else if (id === 'tophat') {
    const black = m(0x22232a);
    add(new THREE.CylinderGeometry(0.33, 0.33, 0.03, 18), black, 0, 0.16);
    add(new THREE.CylinderGeometry(0.19, 0.19, 0.38, 16), black, 0, 0.36);
    add(new THREE.CylinderGeometry(0.195, 0.195, 0.07, 16), m(0xff4d5e), 0, 0.22);
  } else if (id === 'halo') {
    const ring = add(new THREE.TorusGeometry(0.2, 0.035, 8, 24), new THREE.MeshBasicMaterial({ color: 0xffe066 }), 0, 0.42);
    ring.rotation.x = Math.PI / 2;
  }
  return g;
}

/**
 * Draws every person with two instanced meshes (bodies, legs), the leaders'
 * hats and power-up effects, and the power-ups lying in the street.
 */
export class PeopleView {
  constructor(stage, world) {
    this.stage = stage;
    this.world = world;
    const cap = world.x.length;
    this.cap = cap;
    this.bodyGeo = bodyGeometry();
    this.legGeo = new THREE.CapsuleGeometry(0.1, 0.24, 3, 6).translate(0, -0.22, 0);
    this.mat = new THREE.MeshLambertMaterial();
    this.bodies = new THREE.InstancedMesh(this.bodyGeo, this.mat, cap);
    this.legs = new THREE.InstancedMesh(this.legGeo, this.mat, cap * 2);
    for (const m of [this.bodies, this.legs]) {
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.setColorAt(0, new THREE.Color());
      m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    }
    this.shown = new Int16Array(cap).fill(-99);
    this.group = new THREE.Group();
    this.group.add(this.bodies, this.legs);
    this.leaders = world.crowds.map((c) => this.leaderKit(c));
    this.powerMeshes = new Map();
    stage.scene.add(this.group);
    this.colors = new Map();
  }

  leaderKit(c) {
    const g = new THREE.Group();
    const hat = makeHat(c.hat);
    hat.position.y = 1.27 + 0.18;
    g.add(hat);
    let ring = null;
    if (c.human) {
      ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.95, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }));
      ring.position.y = 0.05;
      g.add(ring);
    }
    const shield = new THREE.Mesh(new THREE.SphereGeometry(1.2, 20, 14), new THREE.MeshBasicMaterial({ color: 0x2ee6a8, transparent: true, opacity: 0.32, depthWrite: false }));
    shield.position.y = 0.8;
    const aura = new THREE.Mesh(new THREE.RingGeometry(1.8, 2.0, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff4d8d, transparent: true, opacity: 0.6, depthWrite: false }));
    aura.position.y = 0.06;
    g.add(shield, aura);
    this.group.add(g);
    return { g, hat, ring, shield, aura };
  }

  colorOf(owner) {
    let c = this.colors.get(owner);
    if (!c) {
      c = new THREE.Color(owner < 0 ? NEUTRAL : this.world.crowds[owner].color);
      this.colors.set(owner, c);
      this.colors.set(`leg${owner}`, c.clone().multiplyScalar(0.72));
    }
    return c;
  }

  update(time) {
    const w = this.world;
    const be = this.bodies.instanceMatrix.array;
    const le = this.legs.instanceMatrix.array;
    let recolor = false;
    for (let i = 0; i < this.cap; i++) {
      const o = i * 16;
      if (!w.alive[i]) {
        if (be[o + 15] !== 0) {
          be.fill(0, o, o + 16);
          le.fill(0, o * 2, o * 2 + 32);
        }
        continue;
      }
      const owner = w.owner[i];
      const crowd = owner >= 0 ? w.crowds[owner] : null;
      const leader = crowd && crowd.leader === i;
      let s = leader ? LEADER_SCALE : 1;
      const pop = w.pop[i];
      if (pop > 0) s *= 1 + Math.sin((pop / 0.35) * Math.PI) * 0.45;
      const sp = Math.min(1, Math.hypot(w.vx[i], w.vz[i]) / 3);
      const ph = w.phase[i];
      const bob = Math.abs(Math.sin(ph)) * 0.09 * sp;
      const h = w.heading[i];
      const c = Math.cos(h);
      const sn = Math.sin(h);
      const x = w.x[i];
      const z = w.z[i];
      // Body: yaw, uniform scale, a hop with every step.
      be[o] = c * s;
      be[o + 1] = 0;
      be[o + 2] = -sn * s;
      be[o + 3] = 0;
      be[o + 4] = 0;
      be[o + 5] = s;
      be[o + 6] = 0;
      be[o + 7] = 0;
      be[o + 8] = sn * s;
      be[o + 9] = 0;
      be[o + 10] = c * s;
      be[o + 11] = 0;
      be[o + 12] = x;
      be[o + 13] = bob * s;
      be[o + 14] = z;
      be[o + 15] = 1;
      // Legs swing from the hip, opposite each other.
      for (let k = 0; k < 2; k++) {
        const side = k ? -1 : 1;
        const a = Math.sin(ph) * 0.8 * sp * side;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const q = o * 2 + k * 16;
        const hx = side * 0.12 * s;
        le[q] = c * s;
        le[q + 1] = 0;
        le[q + 2] = -sn * s;
        le[q + 3] = 0;
        le[q + 4] = sn * sa * s;
        le[q + 5] = ca * s;
        le[q + 6] = c * sa * s;
        le[q + 7] = 0;
        le[q + 8] = sn * ca * s;
        le[q + 9] = -sa * s;
        le[q + 10] = c * ca * s;
        le[q + 11] = 0;
        le[q + 12] = x + c * hx;
        le[q + 13] = (HIP + bob) * s;
        le[q + 14] = z - sn * hx;
        le[q + 15] = 1;
      }
      if (this.shown[i] !== owner) {
        this.shown[i] = owner;
        const col = this.colorOf(owner);
        const leg = this.colors.get(`leg${owner}`);
        this.bodies.setColorAt(i, col);
        this.legs.setColorAt(i * 2, leg);
        this.legs.setColorAt(i * 2 + 1, leg);
        recolor = true;
      }
    }
    this.bodies.instanceMatrix.needsUpdate = true;
    this.legs.instanceMatrix.needsUpdate = true;
    if (recolor) {
      this.bodies.instanceColor.needsUpdate = true;
      this.legs.instanceColor.needsUpdate = true;
    }
    this.updateLeaders(time);
    this.updatePowerups(time);
  }

  updateLeaders(time) {
    const w = this.world;
    w.crowds.forEach((c, k) => {
      const kit = this.leaders[k];
      kit.g.visible = c.alive;
      if (!c.alive) return;
      const i = c.leader;
      const sp = Math.min(1, Math.hypot(w.vx[i], w.vz[i]) / 3);
      const bob = Math.abs(Math.sin(w.phase[i])) * 0.09 * sp;
      kit.g.position.set(w.x[i], bob * LEADER_SCALE, w.z[i]);
      kit.hat.rotation.y = w.heading[i];
      kit.hat.scale.setScalar(LEADER_SCALE);
      kit.hat.position.y = (1.27 + 0.18) * LEADER_SCALE;
      if (kit.ring) kit.ring.material.opacity = 0.6 + 0.3 * Math.sin(time * 5);
      kit.shield.visible = c.shield > 0;
      kit.shield.scale.setScalar(1 + Math.sqrt(c.size) * 0.18);
      kit.aura.visible = c.magnet > 0;
      kit.aura.scale.setScalar(1 + 0.15 * Math.sin(time * 8));
    });
  }

  powerMesh(type) {
    const color = POWERUPS[type].color;
    const g = new THREE.Group();
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.6, 0), new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.45, flatShading: true }));
    gem.position.y = 1.3;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.9, 10, 16, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = 5;
    const pad = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.25, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7 }));
    pad.position.y = 0.06;
    g.add(gem, beam, pad);
    g.userData.gem = gem;
    this.group.add(g);
    return g;
  }

  updatePowerups(time) {
    const live = new Set(this.world.powerups);
    for (const [p, g] of this.powerMeshes) {
      if (live.has(p)) continue;
      g.removeFromParent();
      g.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
      });
      this.powerMeshes.delete(p);
    }
    for (const p of live) {
      let g = this.powerMeshes.get(p);
      if (!g) {
        g = this.powerMesh(p.type);
        this.powerMeshes.set(p, g);
      }
      g.position.set(p.x, 0, p.z);
      const grow = Math.min(1, p.t * 3);
      g.scale.setScalar(grow);
      g.userData.gem.rotation.y = time * 2;
      g.userData.gem.position.y = 1.3 + Math.sin(time * 3 + p.x) * 0.2;
    }
  }

  dispose() {
    this.group.removeFromParent();
    this.group.traverse((o) => {
      if (o.isMesh && o !== this.bodies && o !== this.legs) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
    this.bodyGeo.dispose();
    this.legGeo.dispose();
    this.mat.dispose();
    this.bodies.dispose();
    this.legs.dispose();
  }
}
