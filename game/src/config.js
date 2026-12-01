// NOVA DRIFT — all tuning numbers and colours live here, and nowhere else.
// This file holds constants only; there is no logic in it.
export const FIELD_W = 1280;
export const FIELD_H = 720;
export const STEP = 1 / 60;

export const PLAYER = {
  speed: 470,
  mouseSpeed: 640,
  radius: 14,
  startX: 640,
  startY: 620,
  fireInterval: 0.17,
  rapidFireInterval: 0.085,
  invulnAfterHit: 2.0,
  invulnAfterShield: 0.6,
  bulletSpeed: 760,
  bulletRadius: 4,
  spreadAngle: 0.16,
  livesStart: 3,
  livesMax: 5,
  minY: 90,
  color: '#37e6ff',
};

export const ENEMY_BULLET = {
  baseSpeed: 270,
  speedPerWave: 6,
  radius: 5,
  color: '#ff5c8a',
};

export const ENEMIES = {
  drone: { hp: 1, radius: 16, speed: 78, score: 100, color: '#ff4fd8', sway: 42, swayFreq: 2.0 },
  weaver: { hp: 1, radius: 14, speed: 165, score: 150, color: '#37e6ff', sway: 130, swayFreq: 1.8 },
  tank: { hp: 3, radius: 24, speed: 52, score: 300, color: '#ffb02e', sway: 90, swayFreq: 1.2 },
  elite: { hpBase: 22, radius: 42, speed: 58, score: 1000, color: '#ff3b3b', sway: 380, swayFreq: 0.7 },
};

// Enemy speed grows +3 px/s per wave on top of the base speed.
export const ENEMY_SPEED_PER_WAVE = 3;

export const WAVE = {
  shipCount: (n) => 6 + 2 * n,
  spawnInterval: (n) => Math.max(0.34, 0.72 * Math.pow(0.94, n - 1)),
  firstSpawnDelay: 0.4,
  bannerTime: 1.4,
  clearTime: 1.8,
  clearBonus: (n) => 100 * n,
  bossEvery: 5,
  weaverFromWave: 2,
  weaverChance: 0.42,
  tankFromWave: 3,
  tankChance: 0.16,
};

export const COMBO = {
  window: 2.5,
  maxMult: 5,
};

export const POWERUP = {
  dropChance: 0.14,
  fallSpeed: 125,
  // Roll bands for the type picked when a drop happens.
  lifeChance: 0.1,
  rapidChance: 0.4,
  spreadChance: 0.7,
  rapidDuration: 10,
  spreadDuration: 10,
  shieldCharges: 2,
  lifeScoreWhenFull: 500,
};

export const COLORS = {
  bg: '#04040f',
  panelBg: 'rgba(8,12,34,0.88)',
  gold: '#ffd75e',
  white: '#ffffff',
  playerCore: '#ffffff',
  bulletPlayer: '#7df3ff',
  shield: '#37e6ff',
  hitPink: '#ff5c8a',
  panelBorder: '#37e6ff',
  gameOverBorder: '#ff3b3b',
  nebula: ['#2a0a4a', '#061e3d', '#032b2b', '#1a0a2e'],
};

export const FONTS = {
  title: '"Arial Black", "Segoe UI", system-ui, sans-serif',
  body: 'system-ui, -apple-system, "Segoe UI", sans-serif',
};

export const BEST_KEY = 'nova-drift.best';

// Starfield parallax: three layers, far / mid / near.
export const STARS = [
  { count: 90, speed: 12, size: 1.2, alpha: 0.5 },
  { count: 55, speed: 30, size: 1.8, alpha: 0.75 },
  { count: 28, speed: 62, size: 2.6, alpha: 1.0 },
];
export const STAR_SEED = 1337;

// Fixed nebula blobs: [x, y, radius, colour].
export const NEBULAE = [
  [240, 170, 320, '#2a0a4a'],
  [1010, 120, 300, '#061e3d'],
  [1120, 560, 340, '#032b2b'],
  [180, 590, 300, '#1a0a2e'],
];

export const PARTICLES = {
  killCount: 16,
  eliteKillCount: 42,
  killSpeed: 220,
  eliteKillSpeed: 320,
  hitCount: 26,
  hitSpeed: 280,
  shieldCount: 10,
  shieldSpeed: 160,
  sparkCount: 3,
  drag: 0.985,
  lifeMin: 0.4,
  lifeMax: 0.8,
};
