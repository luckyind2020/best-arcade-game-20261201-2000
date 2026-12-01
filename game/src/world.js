// The simulation: player, bullets, enemies, drops, particles and popups, plus
// waves, scoring and the combo chain. It knows nothing about drawing or sound
// — it reports events (kill, hit, pickup, wave clear) and main.js turns them
// into particles, shake and noise.
import { CONFIG as C } from './config.js';
import { clamp, dist2, mulberry32, pick, range } from './random.js';

export function newWorld(seed) {
  const rng = mulberry32(seed >>> 0 || 1);
  return {
    rng,
    time: 0,
    state: 'title', // title | playing | paused | over
    score: 0,
    best: 0,
    lives: C.player.lives,
    wave: 0,
    combo: 0,
    comboTimer: 0,
    bestCombo: 0,
    mult: 1,
    shake: 0,
    hitStop: 0,
    flash: 0,
    waveState: 'idle', // idle | spawning | fighting | clear
    spawnQueue: [],
    spawnTimer: 0,
    spawnInterval: 1,
    waveClearTimer: 0,
    player: freshPlayer(),
    bullets: [],
    enemyBullets: [],
    enemies: [],
    drops: [],
    particles: [],
    popups: [],
    stars: makeStars(rng),
    events: [],
  };
}

function freshPlayer() {
  return {
    x: C.width / 2, y: C.height - 90, vx: 0, vy: 0,
    angle: 0, radius: C.player.radius,
    fireTimer: 0, dashTimer: 0, dashCooldown: 0, dashDirX: 0, dashDirY: -1,
    invulnerable: 0, spreadTimer: 0, shield: 0, alive: true,
    thrust: 0,
  };
}

function makeStars(rng) {
  const stars = [];
  for (let i = 0; i < 110; i++) {
    stars.push({ x: rng() * C.width, y: rng() * C.height, z: 0.25 + rng() * 0.75, size: 0.6 + rng() * 1.8 });
  }
  return stars;
}

export function startRun(world) {
  world.state = 'playing';
  world.score = 0;
  world.lives = C.player.lives;
  world.wave = 0;
  world.combo = 0;
  world.comboTimer = 0;
  world.bestCombo = 0;
  world.mult = 1;
  world.player = freshPlayer();
  world.bullets = [];
  world.enemyBullets = [];
  world.enemies = [];
  world.drops = [];
  world.particles = [];
  world.popups = [];
  world.waveState = 'idle';
  world.spawnQueue = [];
  world.waveClearTimer = 0;
  nextWave(world);
}

export function nextWave(world) {
  world.wave++;
  const n = C.wave.baseCount + (world.wave - 1) * C.wave.perWave;
  const queue = [];
  for (let i = 0; i < n; i++) {
    // The mix shifts with the wave: rocks and drones early, weavers and
    // kamikazes join from wave 2, tanks from wave 3, and every 5th wave is a
    // kamikaze surge.
    let kind;
    const r = world.rng();
    if (world.wave % C.wave.surgeEvery === 0) kind = r < 0.55 ? 'kamikaze' : pick(world.rng, ['drone', 'weaver']);
    else if (world.wave >= 3 && r < 0.14) kind = 'tank';
    else if (world.wave >= 2 && r < 0.36) kind = pick(world.rng, ['weaver', 'kamikaze']);
    else if (r < 0.62) kind = 'drone';
    else kind = 'rock';
    queue.push(kind);
  }
  world.spawnQueue = queue;
  world.spawnInterval = Math.max(
    C.wave.spawnIntervalMin,
    C.wave.spawnIntervalStart - (world.wave - 1) * C.wave.spawnTighten,
  );
  world.spawnTimer = 0.6;
  world.waveState = 'spawning';
  world.events.push({ type: 'wave', wave: world.wave });
}

function spawnEnemy(world, kind) {
  const def = C.enemies[kind];
  const margin = 40;
  const x = margin + world.rng() * (C.width - margin * 2);
  const speedJitter = 0.85 + world.rng() * 0.35;
  world.enemies.push({
    kind, x, y: -30,
    vx: 0, vy: def.speed * speedJitter,
    hp: def.hp, maxHp: def.hp,
    radius: def.radius, score: def.score,
    t: world.rng() * Math.PI * 2,
    fireTimer: 1.2 + world.rng() * 1.6,
    spin: (world.rng() - 0.5) * 2.4,
    angle: world.rng() * Math.PI * 2,
  });
}

export function addScore(world, base, x, y, label) {
  const gained = base * world.mult;
  world.score += gained;
  world.popups.push({ x, y, text: `+${gained}`, life: 0.9, max: 0.9, color: '#ffe66d', size: label ? 20 : 15 });
  return gained;
}

function burst(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    if (world.particles.length >= C.particles.cap) return;
    const a = world.rng() * Math.PI * 2;
    const s = speed * (0.3 + world.rng() * 0.7);
    world.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: 0.5 + world.rng() * 0.5, max: 1,
      size: 1.5 + world.rng() * 2.5, color,
    });
  }
}

function killEnemy(world, enemy, index) {
  const def = C.enemies[enemy.kind];
  burst(world, enemy.x, enemy.y, def.color, C.particles.explosion, 260);
  burst(world, enemy.x, enemy.y, '#ffffff', 8, 160);
  world.shake = Math.min(C.shake.max, world.shake + C.shake.kill);
  world.hitStop = Math.max(world.hitStop, 0.045);
  // Combo: a kill inside the window chains; every 5 chained kills raise the
  // multiplier one step.
  world.combo++;
  world.comboTimer = C.comboWindow;
  world.bestCombo = Math.max(world.bestCombo, world.combo);
  world.mult = Math.min(C.comboMaxMult, 1 + Math.floor(world.combo / C.comboStep));
  addScore(world, enemy.score, enemy.x, enemy.y);
  world.events.push({ type: 'kill', kind: enemy.kind, big: enemy.kind === 'tank' });
  world.enemies.splice(index, 1);
  // Drops: a small chance per kill; a rare extra life only while below max.
  if (world.rng() < C.drops.chance) {
    let kind = pick(world.rng, ['spread', 'shield', 'spread', 'shield']);
    if (world.rng() < C.drops.lifeChance && world.lives < C.player.maxLives) kind = 'life';
    world.drops.push({ x: enemy.x, y: enemy.y, vy: 70, kind, t: 0 });
  }
}

function damagePlayer(world) {
  const p = world.player;
  if (p.invulnerable > 0 || p.dashTimer > 0 || !p.alive) return;
  if (p.shield > 0) {
    p.shield--;
    p.invulnerable = 1.2;
    burst(world, p.x, p.y, '#4cc9f0', 18, 220);
    world.events.push({ type: 'shieldBlock' });
    return;
  }
  world.lives--;
  world.combo = 0;
  world.mult = 1;
  world.comboTimer = 0;
  p.invulnerable = C.player.invulnerableTime;
  world.shake = C.shake.hit;
  world.flash = 0.25;
  burst(world, p.x, p.y, '#ff4d6d', 30, 320);
  world.events.push({ type: 'playerHit', lives: world.lives });
  if (world.lives <= 0) {
    p.alive = false;
    burst(world, p.x, p.y, '#ffe66d', 60, 420);
    burst(world, p.x, p.y, '#ff4d6d', 40, 300);
    world.events.push({ type: 'gameOver', score: world.score });
    world.state = 'over';
  }
}

function firePlayer(world) {
  const p = world.player;
  const spread = p.spreadTimer > 0;
  const shots = spread ? [-0.16, 0, 0.16] : [0];
  for (const a of shots) {
    world.bullets.push({
      x: p.x + Math.sin(a) * 10, y: p.y - 16,
      vx: Math.sin(a) * C.player.bulletSpeed, vy: -C.player.bulletSpeed,
      radius: 4, friendly: true,
    });
  }
  world.events.push({ type: 'shoot' });
}

export function update(world, input, dt) {
  world.time += dt;
  world.events = [];
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 26);
  if (world.flash > 0) world.flash = Math.max(0, world.flash - dt);
  if (world.hitStop > 0) { world.hitStop -= dt; return; }

  // Starfield drifts down, faster for nearer stars.
  for (const s of world.stars) {
    s.y += dt * (14 + s.z * 46);
    if (s.y > C.height) { s.y = -2; s.x = world.rng() * C.width; }
  }

  if (world.state !== 'playing') {
    updateFx(world, dt);
    return;
  }

  const p = world.player;

  // --- steering: keyboard, or the ship chases the pointer/touch ---
  if (input.touch) {
    const dx = input.touch.x - p.x;
    const dy = input.touch.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d > 6) {
      const sp = Math.min(C.player.maxSpeed, d * 6);
      p.vx = (dx / d) * sp;
      p.vy = (dy / d) * sp;
      p.angle = Math.atan2(p.vy, p.vx) + Math.PI / 2;
    }
  } else {
    let ax = 0;
    let ay = 0;
    if (input.left) ax -= 1;
    if (input.right) ax += 1;
    if (input.up) ay -= 1;
    if (input.down) ay += 1;
    const len = Math.hypot(ax, ay) || 1;
    p.vx += (ax / len) * C.player.accel * dt;
    p.vy += (ay / len) * C.player.accel * dt;
    p.vx *= Math.pow(C.player.drag, dt * 60);
    p.vy *= Math.pow(C.player.drag, dt * 60);
    const speed = Math.hypot(p.vx, p.vy);
    if (speed > C.player.maxSpeed) { p.vx *= C.player.maxSpeed / speed; p.vy *= C.player.maxSpeed / speed; }
    if (speed > 40) p.angle = Math.atan2(p.vy, p.vx) + Math.PI / 2;
  }

  // --- dash: a short burst with brief invulnerability ---
  p.dashCooldown = Math.max(0, p.dashCooldown - dt);
  if (input.consumeDash() && p.dashCooldown <= 0 && p.alive) {
    p.dashTimer = C.player.dashTime;
    p.dashCooldown = C.player.dashCooldown;
    const len = Math.hypot(p.vx, p.vy);
    if (len > 10) { p.dashDirX = p.vx / len; p.dashDirY = p.vy / len; }
    else { p.dashDirX = 0; p.dashDirY = -1; }
    world.events.push({ type: 'dash' });
  }
  if (p.dashTimer > 0) {
    p.dashTimer -= dt;
    p.vx = p.dashDirX * C.player.dashSpeed;
    p.vy = p.dashDirY * C.player.dashSpeed;
    burst(world, p.x, p.y, '#4cc9f0', 2, 60);
  }

  p.x = clamp(p.x + p.vx * dt, 16, C.width - 16);
  p.y = clamp(p.y + p.vy * dt, 16, C.height - 16);
  p.invulnerable = Math.max(0, p.invulnerable - dt);
  p.spreadTimer = Math.max(0, p.spreadTimer - dt);
  p.thrust = Math.min(1, Math.hypot(p.vx, p.vy) / C.player.maxSpeed);
  if (p.thrust > 0.25 && world.rng() < 0.6) {
    world.particles.push({
      x: p.x - Math.sin(p.angle) * 14, y: p.y + Math.cos(p.angle) * 14,
      vx: (world.rng() - 0.5) * 40, vy: 90 + world.rng() * 60,
      life: 0.35, max: 0.35, size: 2, color: '#ff9f1c',
    });
  }

  // --- autofire ---
  p.fireTimer -= dt;
  if (p.alive && p.fireTimer <= 0) {
    firePlayer(world);
    p.fireTimer = C.player.fireInterval;
  }

  // --- combo decay ---
  if (world.comboTimer > 0) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) { world.combo = 0; world.mult = 1; }
  }

  // --- spawning ---
  if (world.waveState === 'spawning') {
    world.spawnTimer -= dt;
    if (world.spawnTimer <= 0 && world.spawnQueue.length > 0) {
      spawnEnemy(world, world.spawnQueue.shift());
      world.spawnTimer = world.spawnInterval * (0.7 + world.rng() * 0.6);
    }
    if (world.spawnQueue.length === 0) world.waveState = 'fighting';
  }

  // --- enemies ---
  for (let i = world.enemies.length - 1; i >= 0; i--) {
    const e = world.enemies[i];
    e.t += dt;
    if (e.kind === 'weaver') {
      e.x += Math.sin(e.t * 4.2) * 190 * dt;
      e.y += e.vy * dt;
    } else if (e.kind === 'kamikaze') {
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      const steer = 260 * dt;
      e.vx += (dx / d) * steer;
      e.vy += (dy / d) * steer;
      const sp = Math.hypot(e.vx, e.vy);
      const max = C.enemies.kamikaze.speed * 1.5;
      if (sp > max) { e.vx *= max / sp; e.vy *= max / sp; }
      e.x += e.vx * dt;
      e.y += e.vy * dt;
    } else if (e.kind === 'rock') {
      e.angle += e.spin * dt;
      e.y += e.vy * dt;
      e.x += Math.sin(e.t * 1.4) * 24 * dt;
    } else {
      e.y += e.vy * dt;
    }
    if (e.kind === 'tank') {
      e.fireTimer -= dt;
      if (e.fireTimer <= 0 && e.y > 0 && e.y < C.height * 0.6 && p.alive) {
        const dx = p.x - e.x;
        const dy = p.y - e.y;
        const d = Math.hypot(dx, dy) || 1;
        world.enemyBullets.push({ x: e.x, y: e.y + e.radius, vx: (dx / d) * 240, vy: (dy / d) * 240, radius: 5 });
        e.fireTimer = 1.8 + world.rng();
        world.events.push({ type: 'enemyShoot' });
      }
    }
    if (e.y > C.height + 50 || e.x < -60 || e.x > C.width + 60) {
      world.enemies.splice(i, 1);
    }
  }

  // --- bullets ---
  for (let i = world.bullets.length - 1; i >= 0; i--) {
    const b = world.bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.y < -20 || b.x < -20 || b.x > C.width + 20) world.bullets.splice(i, 1);
  }
  for (let i = world.enemyBullets.length - 1; i >= 0; i--) {
    const b = world.enemyBullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.y < -20 || b.y > C.height + 20 || b.x < -20 || b.x > C.width + 20) world.enemyBullets.splice(i, 1);
  }

  // --- drops ---
  for (let i = world.drops.length - 1; i >= 0; i--) {
    const d = world.drops[i];
    d.t += dt;
    d.y += d.vy * dt;
    if (d.y > C.height + 20) world.drops.splice(i, 1);
  }

  // --- bullet vs enemy ---
  for (let i = world.bullets.length - 1; i >= 0; i--) {
    const b = world.bullets[i];
    let consumed = false;
    for (let j = world.enemies.length - 1; j >= 0; j--) {
      const e = world.enemies[j];
      const rr = e.radius + b.radius;
      if (dist2(b.x, b.y, e.x, e.y) < rr * rr) {
        e.hp--;
        burst(world, b.x, b.y, '#ffffff', 4, 120);
        world.events.push({ type: 'hit' });
        consumed = true;
        if (e.hp <= 0) killEnemy(world, e, j);
        break;
      }
    }
    if (consumed) world.bullets.splice(i, 1);
  }

  // --- enemy / enemy bullet vs player ---
  if (p.alive) {
    for (let i = world.enemies.length - 1; i >= 0; i--) {
      const e = world.enemies[i];
      const rr = e.radius + p.radius - 4;
      if (dist2(p.x, p.y, e.x, e.y) < rr * rr) {
        // Ramming destroys the enemy too, but it still costs a life.
        killEnemy(world, e, i);
        damagePlayer(world);
        break;
      }
    }
    if (p.alive) {
      for (let i = world.enemyBullets.length - 1; i >= 0; i--) {
        const b = world.enemyBullets[i];
        const rr = b.radius + p.radius - 3;
        if (dist2(p.x, p.y, b.x, b.y) < rr * rr) {
          world.enemyBullets.splice(i, 1);
          damagePlayer(world);
          break;
        }
      }
    }
    for (let i = world.drops.length - 1; i >= 0; i--) {
      const d = world.drops[i];
      const rr = 22 + p.radius;
      if (dist2(p.x, p.y, d.x, d.y) < rr * rr) {
        world.drops.splice(i, 1);
        if (d.kind === 'spread') { p.spreadTimer = C.drops.spreadTime; world.events.push({ type: 'pickup', kind: 'spread' }); }
        else if (d.kind === 'shield') { p.shield = C.drops.shieldHits; world.events.push({ type: 'pickup', kind: 'shield' }); }
        else if (d.kind === 'life') {
          world.lives = Math.min(C.player.maxLives, world.lives + 1);
          world.events.push({ type: 'pickup', kind: 'life' });
        }
        addScore(world, 50, d.x, d.y, true);
        burst(world, d.x, d.y, '#ffe66d', 14, 200);
      }
    }
  }

  // --- wave clear ---
  if (world.waveState === 'fighting' && world.enemies.length === 0) {
    world.waveState = 'clear';
    world.waveClearTimer = 1.6;
    const bonus = C.wave.clearBonus * world.wave;
    world.score += bonus;
    world.popups.push({ x: C.width / 2, y: C.height / 2 - 40, text: `WAVE ${world.wave} CLEAR  +${bonus}`, life: 1.6, max: 1.6, color: '#80ed99', size: 26 });
    world.events.push({ type: 'waveClear', wave: world.wave });
  }
  if (world.waveState === 'clear') {
    world.waveClearTimer -= dt;
    if (world.waveClearTimer <= 0) nextWave(world);
  }

  updateFx(world, dt);
}

function updateFx(world, dt) {
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const pt = world.particles[i];
    pt.life -= dt;
    if (pt.life <= 0) { world.particles.splice(i, 1); continue; }
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 0.98;
    pt.vy *= 0.98;
  }
  for (let i = world.popups.length - 1; i >= 0; i--) {
    const pp = world.popups[i];
    pp.life -= dt;
    pp.y -= 34 * dt;
    if (pp.life <= 0) world.popups.splice(i, 1);
  }
}
