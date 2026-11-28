import './style.css';
import { Stage } from './render/stage.js';
import { Audio } from './core/audio.js';
import { Input } from './core/input.js';
import { Save } from './core/save.js';
import { Game } from './core/game.js';
import { UI } from './ui/ui.js';
import { platform } from './platform/index.js';
import { COLORS, HATS, LEVELS, MODES } from './sim/data.js';

async function boot() {
  const app = document.getElementById('app');
  const canvas = document.getElementById('view');
  const audio = new Audio();
  const ui = new UI(app, audio);
  ui.loading(0.1, 'Filling the streets…');
  platform.firstFrameReady();
  await platform.init();

  let stage;
  try {
    stage = new Stage(canvas);
  } catch (err) {
    ui.error('This device could not start WebGL.');
    platform.logError(err);
    return;
  }
  ui.loading(0.4, 'Building the city…');
  const save = new Save();
  await Promise.all([save.load(), document.fonts?.ready]);
  const d = save.data;
  // Anything a save points at that no longer exists falls back to a default.
  if (!COLORS.some((c) => c.id === d.color)) d.color = 'blue';
  if (!HATS.some((h) => h.id === d.hat)) d.hat = 'none';
  if (!MODES[d.mode]) d.mode = 'classic';
  d.unlocked = Math.max(1, Math.min(LEVELS.length, d.unlocked));
  d.level = Math.max(0, Math.min(d.unlocked - 1, d.level));
  ui.loading(0.8, 'Gathering crowds…');

  const input = new Input(canvas, ui);
  const game = new Game({ stage, ui, audio, save, input });
  game.showTitle();
  game.frame(performance.now());
  ui.loading(1);
  game.run();
  setTimeout(() => ui.hideLoading(), 200);
  platform.gameReady();
  window.__game = game;
  game.preroll();
}

boot().catch((err) => {
  console.error(err);
  platform.logError(err);
  document.querySelector('#loading .load-text').textContent = 'Something went wrong while loading. Please reload.';
});
