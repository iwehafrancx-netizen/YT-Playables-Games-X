import * as THREE from 'three';

const _v = new THREE.Vector3();

/**
 * Renderer, scene, lights and the follow camera. The camera hangs above and
 * behind the player's leader and pulls back as the crowd grows, so a big
 * crowd always fits on screen.
 */
export class Stage {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // The city never moves, so its shadows are drawn once per level.
    this.renderer.shadowMap.autoUpdate = false;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.5, 600);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x8a8f99, 1.6);
    this.sun = new THREE.DirectionalLight(0xffffff, 2.2);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.02;
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.look = new THREE.Vector3();
    this.camPos = new THREE.Vector3(0, 40, 30);
    this.width = 0;
    this.height = 0;
    this.resize();
  }

  get portrait() {
    return this.height > this.width;
  }

  /** Colours, fog and shadow box for a city. */
  setLevel(level) {
    const [top, bottom] = level.sky;
    const c = document.createElement('canvas');
    c.width = 2;
    c.height = 256;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, `#${top.toString(16).padStart(6, '0')}`);
    grad.addColorStop(1, `#${bottom.toString(16).padStart(6, '0')}`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 2, 256);
    this.scene.background?.dispose?.();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.scene.background = tex;
    this.scene.fog = new THREE.Fog(level.fog, 90, 260);
    const night = level.night;
    this.hemi.intensity = night ? 1.5 : 1.6;
    this.hemi.color.set(night ? 0x9d8cff : 0xffffff);
    this.hemi.groundColor.set(night ? 0x251a40 : 0x8a8f99);
    this.sun.intensity = night ? 1.2 : 2.2;
    this.sun.color.set(night ? 0xb9a8ff : level.id === 'sunset' ? 0xffd2a8 : 0xffffff);
    const h = level.size / 2 + 10;
    this.sun.position.set(-h * 0.6, h * 1.4, h * 0.45);
    this.sun.target.position.set(0, 0, 0);
    const cam = this.sun.shadow.camera;
    cam.left = -h;
    cam.right = h;
    cam.top = h;
    cam.bottom = -h;
    cam.near = 1;
    cam.far = h * 4;
    cam.updateProjectionMatrix();
    this.renderer.shadowMap.needsUpdate = true;
  }

  resize() {
    const w = Math.max(1, this.renderer.domElement.clientWidth);
    const h = Math.max(1, this.renderer.domElement.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (w === this.width && h === this.height && dpr === this.dpr) return;
    this.width = w;
    this.height = h;
    this.dpr = dpr;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w < h ? 62 : 50;
    this.camera.updateProjectionMatrix();
  }

  /** Eases the camera towards a spot above (x, z), far enough back for a crowd of `size`. */
  follow(x, z, size, dt, snap = false) {
    // Close in on a small crowd; pull back slowly as it grows.
    const back = (this.portrait ? 13 : 10.5) + Math.sqrt(size) * (this.portrait ? 1.35 : 1.15);
    this.look.set(x, 0, z);
    // Steep, nearly top-down, so buildings rarely get between you and your crowd.
    _v.set(x, back, z + back * 0.42);
    if (snap) this.camPos.copy(_v);
    else this.camPos.lerp(_v, 1 - Math.exp(-dt * 4));
    const k = snap ? 1 : 1 - Math.exp(-dt * 6);
    this.camera.position.copy(this.camPos);
    this.target = this.target ? this.target.lerp(this.look, k) : this.look.clone();
    this.camera.lookAt(this.target);
  }

  /** Projects a world point to screen pixels; `behind` is true if it's behind the camera. */
  toScreen(x, y, z, out = {}) {
    _v.set(x, y, z).project(this.camera);
    out.x = ((_v.x + 1) / 2) * this.width;
    out.y = ((1 - _v.y) / 2) * this.height;
    out.behind = _v.z > 1;
    return out;
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
