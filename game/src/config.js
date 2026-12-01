// VOIDSTRIKE tuning: every number the game balances on lives here, so a tweak
// never means hunting through the simulation. Units are pixels and seconds;
// the arena is a fixed logical 960x640 that the renderer scales to the window.
export const CONFIG = {
  width: 960,
  height: 640,
  player: {
    radius: 14,
    accel: 2400,
    maxSpeed: 420,
    drag: 0.86,
    fireInterval: 0.14,
    bulletSpeed: 720,
    dashSpeed: 950,
    dashTime: 0.16,
    dashCooldown: 1.4,
    invulnerableTime: 2.0,
    lives: 3,
    maxLives: 5,
  },
  // Combo: each kill refreshes this window; every 5 chained kills raise the
  // multiplier one step, up to x5.
  comboWindow: 2.5,
  comboStep: 5,
  comboMaxMult: 5,
  // Waves: spawned over time, not all at once; the interval tightens and the
  // mix gets meaner as the wave number climbs.
  wave: {
    baseCount: 7,
    perWave: 3,
    spawnIntervalStart: 1.15,
    spawnIntervalMin: 0.34,
    spawnTighten: 0.055,
    clearBonus: 250,
    surgeEvery: 5,
  },
  // Enemy table: kind -> shape, hit points, speed, score, behaviour.
  enemies: {
    drone:    { hp: 1, speed: 95,  score: 100, radius: 15, color: '#ff4d6d' },
    weaver:   { hp: 1, speed: 170, score: 150, radius: 13, color: '#ff9f1c' },
    kamikaze: { hp: 1, speed: 150, score: 200, radius: 12, color: '#e0aaff' },
    tank:     { hp: 4, speed: 55,  score: 300, radius: 26, color: '#4cc9f0' },
    rock:     { hp: 2, speed: 70,  score: 50,  radius: 20, color: '#8d99ae' },
  },
  // Drop chance per kill, and how long each power-up lasts.
  drops: { chance: 0.14, spreadTime: 9, shieldHits: 1, lifeChance: 0.18 },
  particles: { explosion: 26, thrust: 2, cap: 420 },
  shake: { hit: 9, kill: 3, max: 16 },
  bestKey: 'voidstrike-best-score',
};
