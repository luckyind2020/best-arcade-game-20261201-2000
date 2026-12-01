// All drawing: the neon arena, the ship, every enemy shape, bullets, drops,
// particles, popups and the HUD — plus the title, pause and game-over screens.
// The renderer only reads the world; it never changes it.
import { CONFIG as C } from './config.js';

export function drawWorld(ctx, world) {
  const w = C.width;
  const h = C.height;
  ctx.save();
  if (world.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }

  // Deep-space backdrop: a vertical gradient with two soft nebula glows.
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#070818');
  bg.addColorStop(0.55, '#0d1030');
  bg.addColorStop(1, '#05060f');
  ctx.fillStyle = bg;
  ctx.fillRect(-20, -20, w + 40, h + 40);
  nebula(ctx, 210, 150, 260, 'rgba(76, 201, 240, 0.10)');
  nebula(ctx, 760, 470, 300, 'rgba(255, 77, 109, 0.08)');
  nebula(ctx, 520, 90, 200, 'rgba(255, 159, 28, 0.06)');

  // Parallax starfield.
  for (const s of world.stars) {
    ctx.globalAlpha = 0.35 + s.z * 0.6;
    ctx.fillStyle = '#dfe8ff';
    ctx.fillRect(s.x, s.y, s.size, s.size);
  }
  ctx.globalAlpha = 1;

  // Arena frame.
  ctx.strokeStyle = 'rgba(128, 237, 153, 0.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(6, 6, w - 12, h - 12);

  if (world.state === 'title') { drawTitle(ctx, world); ctx.restore(); return; }

  drawDrops(ctx, world);
  drawEnemies(ctx, world);
  drawBullets(ctx, world);
  if (world.player.alive) drawPlayer(ctx, world);
  drawParticles(ctx, world);
  drawPopups(ctx, world);
  drawHud(ctx, world);

  if (world.state === 'paused') drawPaused(ctx, world);
  if (world.state === 'over') drawGameOver(ctx, world);

  // Damage flash.
  if (world.flash > 0) {
    ctx.fillStyle = `rgba(255, 45, 85, ${world.flash * 0.9})`;
    ctx.fillRect(-20, -20, w + 40, h + 40);
  }
  ctx.restore();
}

function nebula(ctx, x, y, r, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function poly(ctx, x, y, radius, sides, angle, color, fill) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = angle + (i / sides) * Math.PI * 2;
    const px = x + Math.cos(a) * radius;
    const py = y + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  if (fill) { ctx.fillStyle = color; ctx.fill(); }
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawPlayer(ctx, world) {
  const p = world.player;
  ctx.save();
  ctx.translate(p.x, p.y);
  // Blink while invulnerable after a hit.
  if (p.invulnerable > 0 && Math.floor(world.time * 14) % 2 === 0) ctx.globalAlpha = 0.35;
  ctx.rotate(p.angle);
  ctx.shadowColor = '#4cc9f0';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#caf0f8';
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(12, 12);
  ctx.lineTo(4, 7);
  ctx.lineTo(-4, 7);
  ctx.lineTo(-12, 12);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ff4d6d';
  ctx.beginPath();
  ctx.arc(0, -2, 3.5, 0, Math.PI * 2);
  ctx.fill();
  // Thruster flame, sized by speed.
  const flame = 8 + p.thrust * 12 + Math.random() * 4;
  ctx.fillStyle = '#ff9f1c';
  ctx.beginPath();
  ctx.moveTo(-5, 10);
  ctx.lineTo(0, 10 + flame);
  ctx.lineTo(5, 10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Shield ring.
  if (p.shield > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(76, 201, 240, 0.8)';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = '#4cc9f0';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius + 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // Dash cooldown arc under the ship.
  if (p.dashCooldown > 0) {
    const frac = 1 - p.dashCooldown / C.player.dashCooldown;
    ctx.save();
    ctx.strokeStyle = 'rgba(128, 237, 153, 0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius + 16, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawEnemies(ctx, world) {
  for (const e of world.enemies) {
    const def = C.enemies[e.kind];
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.shadowColor = def.color;
    ctx.shadowBlur = 14;
    if (e.kind === 'drone') {
      ctx.rotate(e.t * 1.5);
      poly(ctx, 0, 0, e.radius, 3, 0, def.color, true);
      ctx.fillStyle = '#0b0b18';
      ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
    } else if (e.kind === 'weaver') {
      ctx.rotate(e.t * 3);
      poly(ctx, 0, 0, e.radius, 4, 0, def.color, true);
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill();
    } else if (e.kind === 'kamikaze') {
      const pulse = 1 + Math.sin(e.t * 10) * 0.15;
      ctx.fillStyle = def.color;
      ctx.beginPath(); ctx.arc(0, 0, e.radius * pulse, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(0, 0, e.radius * 0.55, 0, Math.PI * 2); ctx.stroke();
    } else if (e.kind === 'tank') {
      ctx.rotate(e.angle * 0.2);
      poly(ctx, 0, 0, e.radius, 6, 0, def.color, true);
      ctx.fillStyle = '#0b0b18';
      ctx.beginPath(); ctx.arc(0, 0, e.radius * 0.45, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff4d6d';
      ctx.beginPath(); ctx.arc(0, 0, e.radius * 0.22, 0, Math.PI * 2); ctx.fill();
      // Health pips above the hull.
      ctx.shadowBlur = 0;
      for (let i = 0; i < e.maxHp; i++) {
        ctx.fillStyle = i < e.hp ? '#4cc9f0' : 'rgba(255,255,255,0.25)';
        ctx.fillRect(-18 + i * 10, -e.radius - 14, 8, 4);
      }
    } else { // rock
      ctx.rotate(e.angle);
      poly(ctx, 0, 0, e.radius, 7, 0, def.color, false);
      ctx.fillStyle = 'rgba(141, 153, 174, 0.35)';
      ctx.beginPath(); ctx.arc(0, 0, e.radius * 0.7, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}

function drawBullets(ctx, world) {
  ctx.save();
  ctx.shadowBlur = 10;
  for (const b of world.bullets) {
    ctx.shadowColor = '#ffe66d';
    ctx.fillStyle = '#ffe66d';
    ctx.beginPath(); ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(b.x, b.y, 1.8, 0, Math.PI * 2); ctx.fill();
  }
  for (const b of world.enemyBullets) {
    ctx.shadowColor = '#ff4d6d';
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath(); ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawDrops(ctx, world) {
  for (const d of world.drops) {
    const bob = Math.sin(d.t * 5) * 3;
    ctx.save();
    ctx.translate(d.x, d.y + bob);
    ctx.shadowBlur = 14;
    if (d.kind === 'spread') {
      ctx.shadowColor = '#ff9f1c';
      ctx.fillStyle = '#ff9f1c';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('S', 0, 0);
      label(ctx, 'SPREAD', '#ff9f1c');
    } else if (d.kind === 'shield') {
      ctx.shadowColor = '#4cc9f0';
      ctx.strokeStyle = '#4cc9f0';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#4cc9f0';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('◈', 0, 0);
      label(ctx, 'SHIELD', '#4cc9f0');
    } else {
      ctx.shadowColor = '#80ed99';
      ctx.fillStyle = '#80ed99';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+', 0, 0);
      label(ctx, '1UP', '#80ed99');
    }
    ctx.restore();
  }
}

function label(ctx, text, color) {
  ctx.font = 'bold 10px sans-serif';
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 22);
}

function drawParticles(ctx, world) {
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
}

function drawPopups(ctx, world) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const pp of world.popups) {
    ctx.globalAlpha = Math.max(0, pp.life / pp.max);
    ctx.font = `bold ${pp.size}px sans-serif`;
    ctx.fillStyle = pp.color;
    ctx.shadowColor = pp.color;
    ctx.shadowBlur = 8;
    ctx.fillText(pp.text, pp.x, pp.y);
  }
  ctx.restore();
}

function drawHud(ctx, world) {
  const w = C.width;
  ctx.save();
  ctx.textBaseline = 'top';
  // Lives: little ships in the top-left corner.
  ctx.fillStyle = '#80ed99';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LIVES', 20, 18);
  for (let i = 0; i < world.lives; i++) {
    const x = 24 + i * 26;
    const y = 48;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#caf0f8';
    ctx.shadowColor = '#4cc9f0';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(0, -8); ctx.lineTo(7, 7); ctx.lineTo(-7, 7);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // Score at the top, centre.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.shadowColor = '#4cc9f0';
  ctx.shadowBlur = 12;
  ctx.fillText(String(world.score).padStart(6, '0'), w / 2, 14);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#8d99ae';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(`BEST ${world.best}`, w / 2, 52);
  // Wave number in the top-right corner.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffe66d';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(`WAVE ${world.wave}`, w - 20, 18);
  ctx.fillStyle = '#8d99ae';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(world.waveState === 'clear' ? 'WAVE CLEAR!' : `${world.enemies.length + world.spawnQueue.length} HOSTILES`, w - 20, 48);
  // Combo meter under the score, only while the chain is still alive.
  if (world.combo >= 2 && world.comboTimer > 0) {
    const frac = world.comboTimer / C.comboWindow;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff9f1c';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(`COMBO x${world.mult}  ·  ${world.combo} CHAIN`, w / 2, 74);
    ctx.fillStyle = 'rgba(255, 159, 28, 0.25)';
    ctx.fillRect(w / 2 - 70, 96, 140, 5);
    ctx.fillStyle = '#ff9f1c';
    ctx.fillRect(w / 2 - 70, 96, 140 * frac, 5);
  }
  // Active power-up timers, bottom-left.
  let py = C.height - 30;
  ctx.textAlign = 'left';
  ctx.font = 'bold 13px sans-serif';
  if (world.player.spreadTimer > 0) {
    ctx.fillStyle = '#ff9f1c';
    ctx.fillText(`SPREAD ${Math.ceil(world.player.spreadTimer)}s`, 20, py);
    py -= 20;
  }
  if (world.player.shield > 0) {
    ctx.fillStyle = '#4cc9f0';
    ctx.fillText('SHIELD ACTIVE', 20, py);
  }
  ctx.restore();
}

function dim(ctx) {
  ctx.fillStyle = 'rgba(3, 4, 12, 0.72)';
  ctx.fillRect(0, 0, C.width, C.height);
}

function drawTitle(ctx, world) {
  const w = C.width;
  const h = C.height;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Title with a glow pulse.
  const pulse = 0.75 + Math.sin(world.time * 2.4) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#4cc9f0';
  ctx.font = 'bold 72px sans-serif';
  ctx.shadowColor = '#4cc9f0';
  ctx.shadowBlur = 28;
  ctx.fillText('VOIDSTRIKE', w / 2, h / 2 - 150);
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ff4d6d';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('— NEON ARCADE —', w / 2, h / 2 - 102);
  ctx.fillStyle = '#dfe8ff';
  ctx.font = '18px sans-serif';
  ctx.fillText('Blast the swarm. Chain the combo. Survive the waves.', w / 2, h / 2 - 58);
  ctx.fillStyle = '#8d99ae';
  ctx.font = '16px sans-serif';
  ctx.fillText('ARROWS / WASD — steer      SPACE — dash      P — pause      M — mute', w / 2, h / 2 - 18);
  ctx.fillText('Touch: drag to steer, double-tap to dash. Grab S for spread, ◈ for shield, + for 1UP.', w / 2, h / 2 + 10);
  ctx.fillStyle = '#ffe66d';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(world.best > 0 ? `BEST SCORE  ${world.best}` : 'NO PILOT HAS FLOWN YET — BE THE FIRST', w / 2, h / 2 + 62);
  if (Math.floor(world.time * 1.6) % 2 === 0) {
    ctx.fillStyle = '#80ed99';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('PRESS ENTER OR TAP TO LAUNCH', w / 2, h / 2 + 116);
  }
  ctx.restore();
}

function drawPaused(ctx, world) {
  dim(ctx);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 48px sans-serif';
  ctx.fillText('PAUSED', C.width / 2, C.height / 2 - 20);
  ctx.fillStyle = '#8d99ae';
  ctx.font = '18px sans-serif';
  ctx.fillText('Press P to resume', C.width / 2, C.height / 2 + 30);
  ctx.restore();
}

function drawGameOver(ctx, world) {
  dim(ctx);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ff4d6d';
  ctx.font = 'bold 56px sans-serif';
  ctx.shadowColor = '#ff4d6d';
  ctx.shadowBlur = 22;
  ctx.fillText('GAME OVER', C.width / 2, C.height / 2 - 90);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`FINAL SCORE  ${world.score}`, C.width / 2, C.height / 2 - 28);
  ctx.fillStyle = '#ffe66d';
  ctx.font = 'bold 20px sans-serif';
  const isBest = world.score > 0 && world.score >= world.best;
  ctx.fillText(isBest ? '★ NEW BEST SCORE ★' : `BEST  ${world.best}`, C.width / 2, C.height / 2 + 10);
  ctx.fillStyle = '#8d99ae';
  ctx.font = '18px sans-serif';
  ctx.fillText(`WAVE ${world.wave}  ·  ${world.bestCombo} BEST CHAIN`, C.width / 2, C.height / 2 + 44);
  if (Math.floor(world.time * 1.6) % 2 === 0) {
    ctx.fillStyle = '#80ed99';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('PRESS ENTER TO FLY AGAIN', C.width / 2, C.height / 2 + 96);
  }
  ctx.restore();
}
