import { platform } from '../platform/index.js';

const SAVE_KEY = 'crowd-rush-save';
const VERSION = 1;

function blank() {
  return {
    v: VERSION,
    coins: 0,
    color: 'blue',
    hat: 'none',
    colors: ['blue', 'red'],
    hats: ['none'],
    unlocked: 1, // how many cities are open
    level: 0,
    mode: 'classic',
    played: 0,
    wins: 0,
    best: 0,
    sfx: true,
    music: true,
  };
}

/** Coins, unlocks and settings, kept through the platform's own save. */
export class Save {
  constructor() {
    this.data = blank();
    this.timer = 0;
  }

  async load() {
    let text = null;
    try {
      text = await platform.loadData(SAVE_KEY);
    } catch {
      text = null;
    }
    if (text) {
      try {
        const parsed = JSON.parse(text);
        if (parsed?.v === VERSION) this.data = { ...blank(), ...parsed };
      } catch {
        // A broken save starts fresh rather than crashing.
      }
    }
    return this.data;
  }

  set(key, value) {
    this.data[key] = value;
    this.flush();
  }

  flush() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.write(), 250);
  }

  async write() {
    try {
      await platform.saveData(SAVE_KEY, JSON.stringify(this.data));
    } catch (err) {
      console.warn('save failed', err);
    }
  }
}
