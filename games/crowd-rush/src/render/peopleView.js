import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NEUTRAL, POWERUPS } from '../sim/data.js';

// Proportions of one person, in metres, standing at the origin facing +z.
const HIP = 0.58;
const SHOULDER = 1.1;
const SHOULDER_X = 0.29;
const HIP_X = 0.11;
const HEAD_Y = 1.4;
const LEADER_SCALE = 1.35;

/** Torso and head in one piece; arms and legs are separate so they can swing. */
function bodyGeometry() {
  const body = new THREE.CapsuleGeometry(0.23, 0.34, 4, 12).translate(0, 0.88, 0);
  const head = new THREE.SphereGeometry(0.22, 14, 10).translate(0, HEAD_Y, 0);
  const g = mergeGeometries([body.toNonIndexed(), head.toNonIndexed()]);
  body.dispose();
  head.dispose();
  return g;
}

/**
 * Writes a 4x4 matrix (column-major, at `o` in `e`) for yaw `h`, then pitch
 * `a`, then roll `b`, uniform scale `s`, placed at (px, py, pz).
 */
function writeMatrix(e, o, h, a, b, s, px, py, pz) {
  const c = Math.cos(h);
  const sn = Math.sin(h);
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const cb = Math.cos(b);
  const sb = Math.sin(b);
  e[o] = (c * cb + sn * sa * sb) * s;
  e[o + 1] = ca * sb * s;
  e[o + 2] = (-sn * cb + c * sa * sb) * s;
  e[o + 3] = 0;
  e[o + 4] = (-c * sb + sn * sa * cb) * s;
  e[o + 5] = ca * cb * s;
  e[o + 6] = (sn * sb + c * sa * cb) * s;
  e[o + 7] = 0;
  e[o + 8] = sn * ca * s;
  e[o + 9] = -sa * s;
  e[o + 10] = c * ca * s;
  e[o + 11] = 0;
  e[o + 12] = px;
  e[o + 13] = py;
  e[o + 14] = pz;
  e[o + 15] = 1;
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
    // Limbs hang down from their joint, so swinging them is a rotation about the origin.
    this.legGeo = new THREE.CapsuleGeometry(0.1, 0.38, 3, 8).translate(0, -0.27, 0);
    this.armGeo = new THREE.CapsuleGeometry(0.075, 0.36, 3, 8).translate(0, -0.24, 0);
    this.mat = new THREE.MeshLambertMaterial();
    this.bodies = new THREE.InstancedMesh(this.bodyGeo, this.mat, cap);
    this.legs = new THREE.InstancedMesh(this.legGeo, this.mat, cap * 2);
    this.arms = new THREE.InstancedMesh(this.armGeo, this.mat, cap * 2);
    for (const m of [this.bodies, this.legs, this.arms]) {
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.setColorAt(0, new THREE.Color());
      m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    }
    this.shown = new Int16Array(cap).fill(-99);
    this.group = new THREE.Group();
    // Anyone behind a building shows through it as a see-through silhouette.
    this.ghostMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthFunc: THREE.GreaterDepth, depthWrite: false });
    this.ghost = new THREE.InstancedMesh(this.bodyGeo, this.ghostMat, cap);
    this.ghost.instanceMatrix = this.bodies.instanceMatrix;
    this.ghost.instanceColor = this.bodies.instanceColor;
    this.ghost.frustumCulled = false;
    this.ghost.renderOrder = 2;
    this.group.add(this.bodies, this.legs, this.arms, this.ghost);
    this.leaders = world.crowds.map((c) => this.leaderKit(c));
    this.powerMeshes = new Map();
    stage.scene.add(this.group);
    this.colors = new Map();
  }

  leaderKit(c) {
    const g = new THREE.Group();
    const hat = makeHat(c.hat);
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
    const ae = this.arms.instanceMatrix.array;
    let recolor = false;
    for (let i = 0; i < this.cap; i++) {
      const o = i * 16;
      if (!w.alive[i]) {
        if (be[o + 15] !== 0) {
          be.fill(0, o, o + 16);
          le.fill(0, o * 2, o * 2 + 32);
          ae.fill(0, o * 2, o * 2 + 32);
        }
        continue;
      }
      const owner = w.owner[i];
      const crowd = owner >= 0 ? w.crowds[owner] : null;
      let s = crowd && crowd.leader === i ? LEADER_SCALE : 1;
      const pop = w.pop[i];
      if (pop > 0) s *= 1 + Math.sin((pop / 0.35) * Math.PI) * 0.4;
      const sp = Math.min(1, Math.hypot(w.vx[i], w.vz[i]) / 4);
      const ph = w.phase[i];
      const swing = Math.sin(ph);
      const bob = Math.abs(Math.cos(ph)) * 0.07 * sp;
      const lean = 0.16 * sp; // leans into the run
      const h = w.heading[i];
      const c = Math.cos(h);
      const sn = Math.sin(h);
      const x = w.x[i];
      const z = w.z[i];
      const y = bob * s;
      // The body tips forward about the hips.
      const sl = Math.sin(lean);
      const cl = Math.cos(lean);
      const hip = HIP * s;
      writeMatrix(be, o, h, lean, 0, s, x - sn * sl * hip, y + hip - cl * hip, z - c * sl * hip);
      // Legs swing from the hips, arms from the shoulders, opposite each other.
      for (let k = 0; k < 2; k++) {
        const side = k ? -1 : 1;
        const q = o * 2 + k * 16;
        const lx = side * HIP_X * s;
        writeMatrix(le, q, h, swing * 0.9 * sp * side, 0, s, x + c * lx, y + hip, z - sn * lx);
        // Shoulder position on the leaning body.
        const ax = side * SHOULDER_X * s;
        const ay = (SHOULDER - HIP) * s;
        writeMatrix(ae, q, h, -swing * 0.85 * sp * side + lean, side * 0.12, s, x + c * ax + sn * sl * ay, y + hip + cl * ay, z - sn * ax + c * sl * ay);
      }
      if (this.shown[i] !== owner) {
        this.shown[i] = owner;
        const col = this.colorOf(owner);
        const leg = this.colors.get(`leg${owner}`);
        this.bodies.setColorAt(i, col);
        this.arms.setColorAt(i * 2, col);
        this.arms.setColorAt(i * 2 + 1, col);
        this.legs.setColorAt(i * 2, leg);
        this.legs.setColorAt(i * 2 + 1, leg);
        recolor = true;
      }
    }
    for (const m of [this.bodies, this.legs, this.arms]) {
      m.instanceMatrix.needsUpdate = true;
      if (recolor) m.instanceColor.needsUpdate = true;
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
      const sp = Math.min(1, Math.hypot(w.vx[i], w.vz[i]) / 4);
      const bob = Math.abs(Math.cos(w.phase[i])) * 0.07 * sp;
      const lean = 0.16 * sp;
      const h = w.heading[i];
      kit.g.position.set(w.x[i], bob * LEADER_SCALE, w.z[i]);
      // The hat rides on the head, which tips forward with the body.
      const up = (HEAD_Y + 0.17 - HIP) * LEADER_SCALE;
      kit.hat.position.set(Math.sin(h) * Math.sin(lean) * up, HIP * LEADER_SCALE + Math.cos(lean) * up, Math.cos(h) * Math.sin(lean) * up);
      kit.hat.rotation.set(lean, h, 0, 'YXZ');
      kit.hat.scale.setScalar(LEADER_SCALE);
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
      if (o.isMesh && !o.isInstancedMesh) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
    this.bodyGeo.dispose();
    this.legGeo.dispose();
    this.armGeo.dispose();
    this.mat.dispose();
    this.ghostMat.dispose();
    this.bodies.dispose();
    this.legs.dispose();
    this.arms.dispose();
  }
}
