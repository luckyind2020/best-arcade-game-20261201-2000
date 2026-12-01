// VOIDSTRIKE's entry point: the game loop, the state machine (title, playing,
// paused, game over), best-score persistence, and the wiring between the
// simulation, the renderer, the input and the synthesised sound. When the page
// opens with ?shot=..., it renders one deterministic screenshot scene instead
// of starting the loop.
import { CONFIG as C } from './config.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { drawWorld } from './render.js';
import { newWorld, startRun, update } from './world.js';
import { shotFromUrl } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const input = new Input(canvas);
const sound = new Sound();
const world = newWorld((Date.now() % 2147483647) || 7);
world.best = loadBest();

function loadBest() {
  try {
    return Number(window.localStorage.getItem(C.bestKey) || '0') || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(C.bestKey, String(value));
  } catch {
    // Private mode or blocked storage: the best score just does not persist.
  }
}

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const rect = canvas.getBoundingClientRect();
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  const scale = Math.min(canvas.width / C.width, canvas.height / C.height);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - C.width * scale) / 2, (canvas.height - C.height * scale) / 2);
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

// Screenshot mode: one fixed scene, drawn once, no loop.
const shotWorld = shotFromUrl(new URL(window.location.href));
if (shotWorld) {
  shotWorld.best = Math.max(shotWorld.best, loadBest());
  drawWorld(ctx, shotWorld);
  announce(`VOIDSTRIKE screenshot: ${new URL(window.location.href).searchParams.get('shot')}`);
} else {
  let last = performance.now();
  let announcedState = '';

  function handleEvents() {
    for (const ev of world.events) {
      if (ev.type === 'shoot') sound.laser();
      else if (ev.type === 'enemyShoot') sound.enemyShot();
      else if (ev.type === 'hit') sound.hit();
      else if (ev.type === 'kill') sound.explosion(ev.big);
      else if (ev.type === 'pickup') sound.pickup();
      else if (ev.type === 'dash') sound.dash();
      else if (ev.type === 'waveClear') sound.waveClear();
      else if (ev.type === 'shieldBlock') sound.hit();
      else if (ev.type === 'playerHit') {
        sound.explosion(true);
        announce(`Hit! ${ev.lives} ${ev.lives === 1 ? 'life' : 'lives'} left.`);
      } else if (ev.type === 'gameOver') {
        sound.stopMusic();
        sound.gameOver();
        if (ev.score > world.best) {
          world.best = ev.score;
          saveBest(ev.score);
        }
        announce(`Game over. Final score ${ev.score}.`);
      } else if (ev.type === 'wave') {
        announce(`Wave ${ev.wave}.`);
      }
    }
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    if (input.consumeMute()) {
      sound.ensure();
      const muted = sound.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }

    if (world.state === 'title' && (input.consumeStart() || input.touch)) {
      sound.ensure();
      sound.startMusic();
      startRun(world);
      announce('Wave 1. Good hunting, pilot.');
    } else if (world.state === 'playing' && input.consumePause()) {
      world.state = 'paused';
      announce('Paused.');
    } else if (world.state === 'paused' && (input.consumePause() || input.consumeStart())) {
      world.state = 'playing';
      announce('Resumed.');
    } else if (world.state === 'over' && input.consumeStart()) {
      sound.ensure();
      sound.startMusic();
      startRun(world);
      announce('Wave 1. Good hunting, pilot.');
    }
    // A tap on the title or game-over screen also launches (touch handled
    // above via input.touch); Enter is the keyboard path.

    if (world.state !== 'paused') update(world, input, dt);
    handleEvents();
    drawWorld(ctx, world);

    if (world.state !== announcedState) {
      announcedState = world.state;
      if (world.state === 'title') announce('VOIDSTRIKE. Press Enter or tap to launch.');
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
