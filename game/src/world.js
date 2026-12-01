// NOVA DRIFT — pure game logic. No drawing, no browser APIs, no sound.
// The world holds all state; stepWorld advances it one fixed step and returns
// event bit flags so the caller can react (sound, announcements) without the
// world knowing about the screen.
import {
  FIELD_W, FIELD_H, STEP, PLAYER, ENEMY_BULLET, ENEMIES,
  ENEMY_SPEED_PER_WAVE, WAVE, COMBO, POWERUP, PARTICLES,
} from './config.js';
import { mulberry32, randRange, shuffle } from './random.js';

export const EV = {
  SHOT: 1,
  ENEMY_SHOT: 2,
  KILL: 4,
  HIT: 8,
  POWERUP: 16,
  WAVE: 32,
  GAMEOVER: 64,
  BOSS: 128,
  CLEAR: 256,
};

export function createWorld(seed, attract = false) {
  const rng = mulberry32(seed >>> 0);
  const world = {
    rng,
    seed: seed >>> 0,
    time: 0,
    attract,
    over: false,
    score: 0,
    lives: PLAYER.livesStart,
    wave: 0,
    combo: 0,
    comboTimer: 0,
    mult: 1,
    kills: 0,
    player: freshPlayer(),
    enemies: [],
    playerBullets: [],
    enemyBullets: [],
    powerups: [],
    particles: [],
    waveState: 'idle', // idle | banner | spawning | fighting | clear
    waveTimer: 0,
    spawnQueue: [],
    spawnTimer: 0,
    bossWarned: false,
    clearBonusShown: 0,
    attractTimer: 0,
  };
  if (attract) {
    world.waveState = 'idle';
    world.player.alive = false;
  }
  return world;
}

function freshPlayer() {
  return {
    x: PLAYER.startX,
    y: PLAYER.startY,
    alive: true,
    fireTimer: 0,
    invuln: 0,
    rapid: 0,
    spread: 0,
    shield: 0,
  };
}

export function startGame(world) {
  world.attract = false;
  world.over = false;
  world.score = 0;
  world.lives = PLAYER.livesStart;
  world.wave = 0;
  world.combo = 0;
  world.comboTimer = 0;
  world.mult = 1;
  world.kills = 0;
  world.player = freshPlayer();
  world.enemies = [];
  world.playerBullets = [];
  world.enemyBullets = [];
  world.powerups = [];
  world.particles = [];
  world.bossWarned = false;
  world.clearBonusShown = 0;
  startWave(world, 1);
  return EV.WAVE;
}

function startWave(world, n) {
  world.wave = n;
  world.waveState = 'banner';
  world.waveTimer = WAVE.bannerTime;
  world.bossWarned = false;
  world.clearBonusShown = 0;
  const count = WAVE.shipCount(n);
  const queue = [];
  for (let i = 0; i < count; i++) {
    const roll = world.rng();
    let type = 'drone';
    if (n >= WAVE.tankFromWave && roll < WAVE.tankChance) type = 'tank';
    else if (n >= WAVE.weaverFromWave && roll < WAVE.weaverChance) type = 'weaver';
    queue.push(type);
  }
  if (n % WAVE.bossEvery === 0) queue.push('elite');
  world.spawnQueue = shuffle(world.rng, queue);
  world.spawnTimer = WAVE.firstSpawnDelay;
}

function spawnEnemy(world, type) {
  const def = ENEMIES[type];
  const speed = def.speed + ENEMY_SPEED_PER_WAVE * world.wave;
  const enemy = {
    type,
    x: randRange(world.rng, 60, FIELD_W - 60),
    y: -50,
    hp: type === 'elite' ? def.hpBase + world.wave : def.hp,
    maxHp: type === 'elite' ? def.hpBase + world.wave : def.hp,
    radius: def.radius,
    speed,
    score: def.score,
    color: def.color,
    t: 0,
    phase: world.rng() * Math.PI * 2,
    baseX: 0,
    hoverY: type === 'tank' ? randRange(world.rng, 130, 190) : 0,
    hovering: false,
    fireTimer: randRange(world.rng, 2.4, 3.8),
    burstLeft: 0,
    burstTimer: 0,
    eliteTimer: 1.7,
  };
  enemy.baseX = enemy.x;
  world.enemies.push(enemy);
  return enemy;
}

function firePlayerBullet(world, angle, speed) {
  const p = world.player;
  world.playerBullets.push({
    x: p.x,
    y: p.y - PLAYER.radius - 2,
    vx: Math.sin(angle) * speed,
    vy: -Math.cos(angle) * speed,
    radius: PLAYER.bulletRadius,
  });
}

function fireEnemyBullet(world, fromX, fromY, angle, speed) {
  world.enemyBullets.push({
    x: fromX,
    y: fromY,
    vx: Math.sin(angle) * speed,
    vy: Math.cos(angle) * speed,
    radius: ENEMY_BULLET.radius,
  });
}

function aimAtPlayer(world, fromX, fromY) {
  const p = world.player;
  return Math.atan2(p.x - fromX, p.y - fromY);
}

function burstParticles(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = world.rng() * Math.PI * 2;
    const v = speed * (0.4 + world.rng() * 0.8);
    const life = PARTICLES.lifeMin + world.rng() * (PARTICLES.lifeMax - PARTICLES.lifeMin);
    world.particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life, maxLife: life,
      color,
      size: 1.5 + world.rng() * 2,
    });
  }
}

function dropPowerup(world, x, y) {
  if (world.rng() >= POWERUP.dropChance) return;
  const roll = world.rng();
  let type = 'shield';
  if (roll < POWERUP.lifeChance) type = 'life';
  else if (roll < POWERUP.rapidChance) type = 'rapid';
  else if (roll < POWERUP.spreadChance) type = 'spread';
  world.powerups.push({ x, y, type, t: 0 });
}

function applyPowerup(world, type) {
  const p = world.player;
  if (type === 'life') {
    if (world.lives < PLAYER.livesMax) world.lives += 1;
    else world.score += POWERUP.lifeScoreWhenFull;
  } else if (type === 'rapid') {
    p.rapid = POWERUP.rapidDuration;
  } else if (type === 'spread') {
    p.spread = POWERUP.spreadDuration;
  } else if (type === 'shield') {
    p.shield = POWERUP.shieldCharges;
  }
}

function killEnemy(world, enemy, index) {
  world.enemies.splice(index, 1);
  world.combo += 1;
  world.comboTimer = COMBO.window;
  world.mult = Math.min(world.combo, COMBO.maxMult);
  world.score += enemy.score * world.mult;
  world.kills += 1;
  const isElite = enemy.type === 'elite';
  burstParticles(
    world, enemy.x, enemy.y, enemy.color,
    isElite ? PARTICLES.eliteKillCount : PARTICLES.killCount,
    isElite ? PARTICLES.eliteKillSpeed : PARTICLES.killSpeed,
  );
  dropPowerup(world, enemy.x, enemy.y);
  return EV.KILL | (isElite ? EV.CLEAR : 0);
}

// Damage the player: shield absorbs first, otherwise a life is lost.
// Returns EV.HIT, plus EV.GAMEOVER when lives run out.
function damagePlayer(world) {
  const p = world.player;
  if (p.invuln > 0 || !p.alive) return 0;
  world.combo = 0;
  world.mult = 1;
  world.comboTimer = 0;
  if (p.shield > 0) {
    p.shield -= 1;
    p.invuln = PLAYER.invulnAfterShield;
    burstParticles(world, p.x, p.y, '#37e6ff', PARTICLES.shieldCount, PARTICLES.shieldSpeed);
    return EV.HIT;
  }
  world.lives -= 1;
  p.invuln = PLAYER.invulnAfterHit;
  burstParticles(world, p.x, p.y, '#ff5c8a', PARTICLES.hitCount, PARTICLES.hitSpeed);
  if (world.lives <= 0) {
    p.alive = false;
    world.over = true;
    return EV.HIT | EV.GAMEOVER;
  }
  return EV.HIT;
}

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function updateEnemy(world, enemy, dt) {
  const def = ENEMIES[enemy.type];
  enemy.t += dt;
  const sway = Math.sin(enemy.t * def.swayFreq + enemy.phase) * def.sway;
  if (enemy.type === 'drone' || enemy.type === 'weaver') {
    enemy.y += enemy.speed * dt;
    enemy.x = enemy.baseX + sway;
  } else if (enemy.type === 'tank') {
    if (!enemy.hovering) {
      enemy.y += enemy.speed * dt;
      if (enemy.y >= enemy.hoverY) {
        enemy.y = enemy.hoverY;
        enemy.hovering = true;
      }
    } else {
      enemy.x = enemy.baseX + sway;
      enemy.y = enemy.hoverY + Math.sin(enemy.t * 1.1 + enemy.phase) * 8;
    }
  } else if (enemy.type === 'elite') {
    if (enemy.y < 110) {
      enemy.y += enemy.speed * dt;
      if (enemy.y >= 110) enemy.y = 110;
    } else {
      enemy.x = FIELD_W / 2 + sway;
      enemy.y = 110 + Math.sin(enemy.t * 0.9 + enemy.phase) * 10;
    }
  }
  enemy.x = Math.max(20, Math.min(FIELD_W - 20, enemy.x));

  // Boss warning the first time the elite becomes visible.
  if (enemy.type === 'elite' && !world.bossWarned && enemy.y > 0) {
    world.bossWarned = true;
    return EV.BOSS;
  }
  return 0;
}

function enemyFire(world, enemy, dt) {
  if (world.attract) return 0;
  let events = 0;
  const bulletSpeed = ENEMY_BULLET.baseSpeed + ENEMY_BULLET.speedPerWave * world.wave;
  if (enemy.type === 'drone') {
    if (enemy.y < 40 || enemy.y > 420) return 0;
    enemy.fireTimer -= dt;
    if (enemy.fireTimer <= 0) {
      fireEnemyBullet(world, enemy.x, enemy.y + enemy.radius, aimAtPlayer(world, enemy.x, enemy.y), bulletSpeed);
      enemy.fireTimer = randRange(world.rng, 2.4, 3.8);
      events |= EV.ENEMY_SHOT;
    }
  } else if (enemy.type === 'tank') {
    if (!enemy.hovering) return 0;
    if (enemy.burstLeft > 0) {
      enemy.burstTimer -= dt;
      if (enemy.burstTimer <= 0) {
        const base = aimAtPlayer(world, enemy.x, enemy.y);
        const spread = (2 - enemy.burstLeft) * 0.1 - 0.1;
        fireEnemyBullet(world, enemy.x, enemy.y + enemy.radius, base + spread, bulletSpeed);
        enemy.burstLeft -= 1;
        enemy.burstTimer = 0.22;
        events |= EV.ENEMY_SHOT;
      }
    } else {
      enemy.fireTimer -= dt;
      if (enemy.fireTimer <= 0) {
        enemy.burstLeft = 3;
        enemy.burstTimer = 0;
        enemy.fireTimer = randRange(world.rng, 3.0, 3.8);
      }
    }
  } else if (enemy.type === 'elite') {
    if (enemy.y < 110) return 0;
    enemy.eliteTimer -= dt;
    if (enemy.eliteTimer <= 0) {
      const base = aimAtPlayer(world, enemy.x, enemy.y);
      for (let i = -2; i <= 2; i++) {
        fireEnemyBullet(world, enemy.x, enemy.y + enemy.radius, base + i * 0.14, bulletSpeed);
      }
      enemy.eliteTimer = 1.7;
      events |= EV.ENEMY_SHOT;
    }
  }
  return events;
}

// input: { moveX, moveY, firing, mouseX, mouseY, mouseActive }
export function stepWorld(world, input) {
  const dt = STEP;
  let events = 0;
  world.time += dt;

  // Combo timer.
  if (world.comboTimer > 0) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) {
      world.combo = 0;
      world.mult = 1;
    }
  }

  // Particles always animate.
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const pt = world.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= PARTICLES.drag;
    pt.vy *= PARTICLES.drag;
    pt.life -= dt;
    if (pt.life <= 0) world.particles.splice(i, 1);
  }

  if (world.attract) {
    // Title-screen drift: slow drones float down, never shoot, never score.
    world.attractTimer -= dt;
    if (world.attractTimer <= 0) {
      const drone = spawnEnemy(world, 'drone');
      drone.speed *= 0.6;
      drone.y = -50;
      world.attractTimer = randRange(world.rng, 0.7, 1.4);
    }
    for (let i = world.enemies.length - 1; i >= 0; i--) {
      const e = world.enemies[i];
      updateEnemy(world, e, dt);
      if (e.y - e.radius > FIELD_H + 40) world.enemies.splice(i, 1);
    }
    return 0;
  }

  if (world.over) return 0;

  const p = world.player;

  // --- Player movement ---
  if (p.alive) {
    let mx = input.moveX || 0;
    let my = input.moveY || 0;
    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }
    p.x += mx * PLAYER.speed * dt;
    p.y += my * PLAYER.speed * dt;
    if (input.mouseActive) {
      const dx = input.mouseX - p.x;
      const dy = input.mouseY - p.y;
      const d = Math.hypot(dx, dy);
      if (d > 2) {
        const step = Math.min(d, PLAYER.mouseSpeed * dt);
        p.x += (dx / d) * step;
        p.y += (dy / d) * step;
      }
    }
    p.x = Math.max(PLAYER.radius, Math.min(FIELD_W - PLAYER.radius, p.x));
    p.y = Math.max(PLAYER.minY, Math.min(FIELD_H - PLAYER.radius - 8, p.y));

    if (p.invuln > 0) p.invuln -= dt;
    if (p.rapid > 0) p.rapid -= dt;
    if (p.spread > 0) p.spread -= dt;

    // --- Player fire ---
    p.fireTimer -= dt;
    if (input.firing && p.fireTimer <= 0) {
      const interval = p.rapid > 0 ? PLAYER.rapidFireInterval : PLAYER.fireInterval;
      p.fireTimer = interval;
      if (p.spread > 0) {
        firePlayerBullet(world, -PLAYER.spreadAngle, PLAYER.bulletSpeed);
        firePlayerBullet(world, 0, PLAYER.bulletSpeed);
        firePlayerBullet(world, PLAYER.spreadAngle, PLAYER.bulletSpeed);
      } else {
        firePlayerBullet(world, 0, PLAYER.bulletSpeed);
      }
      events |= EV.SHOT;
    }
  }

  // --- Wave state machine ---
  if (world.waveState === 'banner') {
    world.waveTimer -= dt;
    if (world.waveTimer <= 0) {
      world.waveState = 'spawning';
      world.spawnTimer = 0;
    }
  } else if (world.waveState === 'spawning') {
    world.spawnTimer -= dt;
    if (world.spawnTimer <= 0 && world.spawnQueue.length > 0) {
      spawnEnemy(world, world.spawnQueue.shift());
      world.spawnTimer = WAVE.spawnInterval(world.wave);
    }
    if (world.spawnQueue.length === 0) world.waveState = 'fighting';
  } else if (world.waveState === 'fighting') {
    if (world.enemies.length === 0) {
      world.waveState = 'clear';
      world.waveTimer = WAVE.clearTime;
      const bonus = WAVE.clearBonus(world.wave);
      world.clearBonusShown = bonus;
      world.score += bonus;
      events |= EV.CLEAR;
    }
  } else if (world.waveState === 'clear') {
    world.waveTimer -= dt;
    if (world.waveTimer <= 0) {
      startWave(world, world.wave + 1);
      events |= EV.WAVE;
    }
  }

  // --- Enemies: move, fire, cull escapees ---
  for (let i = world.enemies.length - 1; i >= 0; i--) {
    const e = world.enemies[i];
    events |= updateEnemy(world, e, dt);
    events |= enemyFire(world, e, dt);
    if (e.y - e.radius > FIELD_H + 40) world.enemies.splice(i, 1);
  }

  // --- Player bullets ---
  for (let i = world.playerBullets.length - 1; i >= 0; i--) {
    const b = world.playerBullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.y < -20 || b.x < -20 || b.x > FIELD_W + 20) {
      world.playerBullets.splice(i, 1);
      continue;
    }
    for (let j = world.enemies.length - 1; j >= 0; j--) {
      const e = world.enemies[j];
      const rr = b.radius + e.radius;
      if (dist2(b.x, b.y, e.x, e.y) < rr * rr) {
        world.playerBullets.splice(i, 1);
        e.hp -= 1;
        burstParticles(world, b.x, b.y, e.color, PARTICLES.sparkCount, 120);
        if (e.hp <= 0) events |= killEnemy(world, e, j);
        break;
      }
    }
  }

  // --- Enemy bullets ---
  for (let i = world.enemyBullets.length - 1; i >= 0; i--) {
    const b = world.enemyBullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.y > FIELD_H + 20 || b.y < -20 || b.x < -20 || b.x > FIELD_W + 20) {
      world.enemyBullets.splice(i, 1);
      continue;
    }
    if (p.alive && p.invuln <= 0) {
      const rr = b.radius + PLAYER.radius;
      if (dist2(b.x, b.y, p.x, p.y) < rr * rr) {
        world.enemyBullets.splice(i, 1);
        events |= damagePlayer(world);
        if (world.over) events |= EV.GAMEOVER;
      }
    }
  }

  // --- Enemy ships colliding with the player ---
  if (p.alive && p.invuln <= 0) {
    for (let j = world.enemies.length - 1; j >= 0; j--) {
      const e = world.enemies[j];
      const rr = PLAYER.radius + e.radius;
      if (dist2(p.x, p.y, e.x, e.y) < rr * rr) {
        if (e.type !== 'elite') {
          events |= killEnemy(world, e, j);
        }
        events |= damagePlayer(world);
        if (world.over) events |= EV.GAMEOVER;
        break;
      }
    }
  }

  // --- Power-ups: fall, bob, pickup ---
  for (let i = world.powerups.length - 1; i >= 0; i--) {
    const pu = world.powerups[i];
    pu.t += dt;
    pu.y += POWERUP.fallSpeed * dt;
    if (pu.y > FIELD_H + 20) {
      world.powerups.splice(i, 1);
      continue;
    }
    if (p.alive) {
      const rr = PLAYER.radius + 18;
      if (dist2(pu.x, pu.y, p.x, p.y) < rr * rr) {
        world.powerups.splice(i, 1);
        applyPowerup(world, pu.type);
        events |= EV.POWERUP;
      }
    }
  }

  return events;
}
