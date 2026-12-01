// Deterministic screenshot scenes: ?shot=start|play|action|end&seed=1 builds a
// fixed world and hands it to the renderer, so the screenshots are real
// renders of this game's own code. Live play never uses these builders.
import { CONFIG as C } from './config.js';
import { mulberry32, range } from './random.js';
import { newWorld } from './world.js';

function scatterEnemies(world, specs) {
  for (const [kind, x, y] of specs) {
    const def = C.enemies[kind];
    world.enemies.push({
      kind, x, y, vx: 0, vy: def.speed,
      hp: def.hp, maxHp: def.hp, radius: def.radius, score: def.score,
      t: world.rng() * Math.PI * 2, fireTimer: 1.5, spin: 1.2, angle: world.rng() * 6,
    });
  }
}

function scatterBullets(world, n) {
  for (let i = 0; i < n; i++) {
    world.bullets.push({
      x: 120 + world.rng() * (C.width - 240),
      y: 140 + world.rng() * 320,
      vx: (world.rng() - 0.5) * 60, vy: -C.player.bulletSpeed,
      radius: 4, friendly: true,
    });
  }
}

function scatterBursts(world) {
  for (let i = 0; i < 3; i++) {
    const x = 220 + i * 240;
    const y = 190 + (i % 2) * 110;
    const color = ['#ff4d6d', '#ff9f1c', '#4cc9f0'][i];
    for (let j = 0; j < 16; j++) {
      const a = world.rng() * Math.PI * 2;
      const s = 60 + world.rng() * 220;
      world.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: 0.4 + world.rng() * 0.5, max: 0.9,
        size: 1.5 + world.rng() * 2.5, color,
      });
    }
  }
}

export function buildShot(kind, seed) {
  const world = newWorld(seed);
  world.time = 4.2;
  if (kind === 'start') {
    world.state = 'title';
    world.best = 12450;
    return world;
  }
  if (kind === 'play') {
    world.state = 'playing';
    world.score = 12450;
    world.best = 31200;
    world.lives = 3;
    world.wave = 4;
    world.combo = 7;
    world.comboTimer = 1.8;
    world.mult = 2;
    world.waveState = 'fighting';
    world.player.x = 480;
    world.player.y = 520;
    world.player.spreadTimer = 4.5;
    scatterEnemies(world, [
      ['drone', 180, 150], ['drone', 330, 110], ['weaver', 520, 170],
      ['kamikaze', 700, 130], ['tank', 620, 260], ['rock', 260, 300],
      ['drone', 800, 220], ['weaver', 120, 240],
    ]);
    scatterBullets(world, 9);
    world.popups.push({ x: 520, y: 150, text: '+300', life: 0.7, max: 0.9, color: '#ffe66d', size: 15 });
    world.popups.push({ x: 330, y: 100, text: '+150', life: 0.5, max: 0.9, color: '#ffe66d', size: 15 });
    return world;
  }
  if (kind === 'action') {
    world.state = 'playing';
    world.score = 48200;
    world.best = 48200;
    world.lives = 2;
    world.wave = 7;
    world.combo = 23;
    world.comboTimer = 2.1;
    world.mult = 5;
    world.waveState = 'fighting';
    world.player.x = 470;
    world.player.y = 500;
    world.player.shield = 1;
    world.player.spreadTimer = 6;
    world.shake = 5;
    scatterEnemies(world, [
      ['tank', 300, 180], ['tank', 660, 200], ['kamikaze', 420, 120],
      ['kamikaze', 560, 90], ['weaver', 180, 260], ['weaver', 780, 280],
      ['drone', 250, 90], ['drone', 700, 120], ['rock', 480, 210],
    ]);
    scatterBullets(world, 16);
    world.enemyBullets.push(
      { x: 300, y: 220, vx: 60, vy: 200, radius: 5 },
      { x: 660, y: 240, vx: -50, vy: 210, radius: 5 },
    );
    world.drops.push({ x: 560, y: 380, vy: 70, kind: 'shield', t: 0.4 });
    scatterBursts(world);
    world.popups.push({ x: 420, y: 110, text: '+1500', life: 0.8, max: 0.9, color: '#ffe66d', size: 20 });
    return world;
  }
  // 'end'
  world.state = 'over';
  world.score = 48200;
  world.best = 48200;
  world.lives = 0;
  world.wave = 7;
  world.combo = 0;
  world.comboTimer = 0;
  world.bestCombo = 23;
  world.player.alive = false;
  world.player.x = 480;
  world.player.y = 480;
  for (let i = 0; i < 40; i++) {
    const a = world.rng() * Math.PI * 2;
    const s = 80 + world.rng() * 340;
    world.particles.push({
      x: 480, y: 480, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: 0.5 + world.rng() * 0.6, max: 1.1,
      size: 2 + world.rng() * 3, color: i % 2 ? '#ff4d6d' : '#ffe66d',
    });
  }
  scatterEnemies(world, [['drone', 200, 140], ['weaver', 760, 160], ['rock', 480, 130]]);
  return world;
}

export function shotFromUrl(url) {
  const params = new URLSearchParams(url.search);
  const shot = params.get('shot');
  if (!shot) return null;
  const seed = Number(params.get('seed') || '1');
  const rng = mulberry32(seed);
  void range;
  void rng;
  return buildShot(shot, seed);
}
