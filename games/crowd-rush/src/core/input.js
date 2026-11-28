const DEAD = 6; // px of drag before the leader moves
const REACH = 46; // px of drag for full speed

/**
 * One-finger steering: put a finger (or the mouse) down anywhere and drag
 * the way you want to run; the further the drag, the faster, up to full
 * speed. Arrow keys and WASD work too. `dir` is in screen terms: x right,
 * y down.
 */
export class Input {
  constructor(el, ui) {
    this.ui = ui;
    this.dir = { x: 0, y: 0 };
    this.keys = new Set();
    this.pointer = null;
    this.enabled = false;
    el.addEventListener('pointerdown', (e) => {
      if (this.pointer) return;
      this.pointer = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY };
      if (this.enabled) this.onStart?.();
      this.update();
    });
    window.addEventListener('pointermove', (e) => {
      if (this.pointer?.id !== e.pointerId) return;
      this.pointer.x = e.clientX;
      this.pointer.y = e.clientY;
      this.update();
    });
    const up = (e) => {
      if (this.pointer?.id !== e.pointerId) return;
      this.pointer = null;
      this.update();
    };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    window.addEventListener('blur', () => {
      this.pointer = null;
      this.keys.clear();
      this.update();
    });
    window.addEventListener('keydown', (e) => {
      if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) return;
      e.preventDefault();
      this.keys.add(e.code);
      if (this.enabled) this.onStart?.();
      this.update();
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      this.update();
    });
  }

  /** Drops keys held over from before; a finger already down keeps steering once play starts. */
  reset() {
    this.keys.clear();
    this.update();
  }

  update() {
    let x = 0;
    let y = 0;
    const k = this.keys;
    if (k.has('ArrowLeft') || k.has('KeyA')) x -= 1;
    if (k.has('ArrowRight') || k.has('KeyD')) x += 1;
    if (k.has('ArrowUp') || k.has('KeyW')) y -= 1;
    if (k.has('ArrowDown') || k.has('KeyS')) y += 1;
    const p = this.pointer;
    if (p && this.enabled) {
      let dx = p.x - p.x0;
      let dy = p.y - p.y0;
      const d = Math.hypot(dx, dy);
      // The ring follows the finger if it drags past the edge, so turning back is instant.
      if (d > REACH) {
        p.x0 = p.x - (dx / d) * REACH;
        p.y0 = p.y - (dy / d) * REACH;
        dx = p.x - p.x0;
        dy = p.y - p.y0;
      }
      if (d > DEAD) {
        const s = Math.min(1, d / REACH);
        x = (dx / Math.hypot(dx, dy)) * s;
        y = (dy / Math.hypot(dx, dy)) * s;
      }
      this.ui.stick(true, p.x0, p.y0, dx, dy);
    } else this.ui.stick(false);
    const l = Math.hypot(x, y);
    this.dir.x = l > 1 ? x / l : x;
    this.dir.y = l > 1 ? y / l : y;
  }
}
