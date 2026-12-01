// Drawing only: world state + current screen in, pixels out. The logical
// field is always 1280x720, scaled to fit the window and centred.
import {
  FIELD_W, FIELD_H, COLORS, FONTS, STARS, STAR_SEED, NEBULAE,
  PLAYER, ENEMIES, POWERUP, WAVE,
} from './config.js';
import { mulberry32 } from './random.js';

export const SCREENS = {
  TITLE: 'title',
  PLAY: 'play',
  PAUSED: 'paused',
  OVER: 'over',
};

const POWERUP_STYLE = {
  shield: { letter: 'S', color: '#37e6ff' },
  rapid: { letter: 'R', color: '#ffd75e' },
  spread: { letter: '3', color: '#ff4fd8' },
  life: { letter: '+', color: '#4dff88' },
};

// Starfield is built once at load from a fixed seed so screenshots are stable.
function buildStars() {
  const rng = mulberry32(STAR_SEED);
  const layers = [];
  for (const layer of STARS) {
    const stars = [];
    for (let i = 0; i < layer.count; i++) {
      stars.push({
        x: rng() * FIELD_W,
        y: rng() * FIELD_H,
        phase: rng() * Math.PI * 2,
      });
    }
    layers.push({ ...layer, stars });
  }
  return layers;
}
const STAR_LAYERS = buildStars();

function drawBackground(ctx, time) {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, FIELD_W, FIELD_H);
  for (const [x, y, r, color] of NEBULAE) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(4,4,15,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (const layer of STAR_LAYERS) {
    for (const s of layer.stars) {
      const y = (s.y + layer.speed * time) % FIELD_H;
      const tw = 0.7 + 0.3 * Math.sin(time * 2 + s.phase);
      ctx.globalAlpha = layer.alpha * tw;
      ctx.fillStyle = '#cfe8ff';
      ctx.fillRect(s.x, y, layer.size, layer.size);
    }
  }
  ctx.globalAlpha = 1;
}

function drawPlayer(ctx, world) {
  const p = world.player;
  if (!p.alive || world.attract) return;
  // Blink while invulnerable: hidden on half the interval.
  if (p.invuln > 0 && Math.floor(world.time * 12) % 2 === 0) return;
  const t = world.time;
  ctx.save();
  ctx.translate(p.x, p.y);
  // Engine flame: a pure function of time (deterministic, no randomness).
  const flameLen = 10 + Math.sin(t * 31) * 5 + Math.sin(t * 47) * 2;
  ctx.fillStyle = '#ff9a3d';
  ctx.shadowColor = '#ff7b00';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.moveTo(-6, 12);
  ctx.lineTo(0, 12 + flameLen);
  ctx.lineTo(6, 12);
  ctx.closePath();
  ctx.fill();
  // Neon dart hull.
  ctx.shadowColor = PLAYER.color;
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#0b3a4a';
  ctx.strokeStyle = PLAYER.color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(15, 12);
  ctx.lineTo(5, 6);
  ctx.lineTo(0, 10);
  ctx.lineTo(-5, 6);
  ctx.lineTo(-15, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.playerCore;
  ctx.beginPath();
  ctx.arc(0, -2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Shield ring, pulsing while a shield charge is held.
  if (p.shield > 0) {
    ctx.strokeStyle = COLORS.shield;
    ctx.lineWidth = 2;
    ctx.shadowColor = COLORS.shield;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(0, 0, 24 + Math.sin(t * 6) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawEnemy(ctx, e) {
  const def = ENEMIES[e.type];
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.shadowColor = e.color;
  ctx.shadowBlur = 14;
  ctx.lineWidth = 2;
  if (e.type === 'drone') {
    ctx.fillStyle = '#3d0a33';
    ctx.strokeStyle = e.color;
    ctx.beginPath();
    ctx.moveTo(0, -17);
    ctx.lineTo(15, 0);
    ctx.lineTo(0, 17);
    ctx.lineTo(-15, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = e.color;
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.type === 'weaver') {
    ctx.fillStyle = '#062a33';
    ctx.strokeStyle = e.color;
    ctx.beginPath();
    ctx.moveTo(0, 15);
    ctx.lineTo(-14, -11);
    ctx.lineTo(14, -11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = e.color;
    ctx.beginPath();
    ctx.arc(0, -2, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.type === 'tank') {
    ctx.fillStyle = '#33200a';
    ctx.strokeStyle = e.color;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      const px = Math.cos(a) * 24;
      const py = Math.sin(a) * 24;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = e.color;
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Elite frigate: a big red-purple hull with a pink + yellow core.
    ctx.fillStyle = '#2e0a2e';
    ctx.strokeStyle = e.color;
    ctx.beginPath();
    ctx.moveTo(0, -40);
    ctx.lineTo(38, -8);
    ctx.lineTo(30, 26);
    ctx.lineTo(12, 34);
    ctx.lineTo(0, 22);
    ctx.lineTo(-12, 34);
    ctx.lineTo(-30, 26);
    ctx.lineTo(-38, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ff4fd8';
    ctx.beginPath();
    ctx.arc(0, -6, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd75e';
    ctx.beginPath();
    ctx.arc(0, 10, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Health bar above a wounded tank or elite.
  if ((e.type === 'tank' || e.type === 'elite') && e.hp < e.maxHp) {
    const w = e.type === 'elite' ? 84 : 44;
    const x = e.x - w / 2;
    const y = e.y - e.radius - 14;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x, y, w, 5);
    ctx.fillStyle = '#ff3b3b';
    ctx.fillRect(x, y, w * (e.hp / e.maxHp), 5);
  }
}

function drawBullets(ctx, world) {
  ctx.save();
  ctx.shadowColor = '#7df3ff';
  ctx.shadowBlur = 8;
  ctx.strokeStyle = '#7df3ff';
  ctx.lineWidth = 3;
  for (const b of world.playerBullets) {
    ctx.beginPath();
    ctx.moveTo(b.x, b.y + 8);
    ctx.lineTo(b.x, b.y - 8);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, b.y, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowColor = '#ff5c8a';
  ctx.shadowBlur = 10;
  for (const b of world.enemyBullets) {
    ctx.fillStyle = '#ff5c8a';
    ctx.beginPath();
    ctx.arc(b.x, b.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd7e6';
    ctx.beginPath();
    ctx.arc(b.x, b.y, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPowerups(ctx, world) {
  for (const pu of world.powerups) {
    const style = POWERUP_STYLE[pu.type];
    const bob = Math.sin(pu.t * 3) * 3;
    ctx.save();
    ctx.translate(pu.x, pu.y + bob);
    ctx.shadowColor = style.color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = 'rgba(4,8,20,0.9)';
    ctx.strokeStyle = style.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = style.color;
    ctx.font = `bold 16px ${FONTS.body}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(style.letter, 0, 1);
    ctx.restore();
  }
}

function drawParticles(ctx, world) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

// HUD text uses alphabetic baselines, so y is the foot of the text:
// never place HUD text above y = 38.
function drawHud(ctx, world) {
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  // Score, centred at the top.
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 30px ${FONTS.title}`;
  ctx.textAlign = 'center';
  ctx.shadowColor = '#37e6ff';
  ctx.shadowBlur = 12;
  ctx.fillText(`SCORE ${world.score}`, FIELD_W / 2, 44);
  ctx.shadowBlur = 0;
  if (world.mult > 1) {
    ctx.fillStyle = COLORS.gold;
    ctx.font = `bold 17px ${FONTS.body}`;
    ctx.fillText(`COMBO x${world.mult}`, FIELD_W / 2, 74);
  }
  // Lives, top left.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fd8ff';
  ctx.font = `bold 15px ${FONTS.body}`;
  ctx.fillText('LIVES', 20, 38);
  for (let i = 0; i < PLAYER.livesMax; i++) {
    const x = 34 + i * 30;
    const y = 58;
    ctx.globalAlpha = i < world.lives ? 1 : 0.25;
    ctx.fillStyle = PLAYER.color;
    ctx.beginPath();
    ctx.moveTo(x, y - 8);
    ctx.lineTo(x + 8, y + 6);
    ctx.lineTo(x, y + 2);
    ctx.lineTo(x - 8, y + 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (world.lives > 3) {
    ctx.fillStyle = COLORS.gold;
    ctx.font = `bold 15px ${FONTS.body}`;
    ctx.fillText(`+${world.lives - 3}`, 34 + PLAYER.livesMax * 30, 62);
  }
  // Wave, top right.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 26px ${FONTS.title}`;
  ctx.fillText(`${world.wave}`, FIELD_W - 20, 42);
  ctx.fillStyle = '#9fd8ff';
  ctx.font = `bold 13px ${FONTS.body}`;
  ctx.fillText('WAVE', FIELD_W - 20, 68);
  // Active power-up timers, bottom left, one row each going up.
  const timers = [];
  const p = world.player;
  if (p.rapid > 0) timers.push({ label: 'RAPID FIRE', frac: p.rapid / POWERUP.rapidDuration });
  if (p.spread > 0) timers.push({ label: 'SPREAD SHOT', frac: p.spread / POWERUP.spreadDuration });
  if (p.shield > 0) timers.push({ label: `SHIELD x${p.shield}`, frac: 1 });
  timers.forEach((t, i) => {
    const y = 690 - i * 30;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#9fd8ff';
    ctx.font = `bold 13px ${FONTS.body}`;
    ctx.fillText(t.label, 20, y);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(130, y - 10, 120, 5);
    ctx.fillStyle = COLORS.gold;
    ctx.fillRect(130, y - 10, 120 * Math.max(0, Math.min(1, t.frac)), 5);
  });
  ctx.restore();
}

function drawBanner(ctx, world) {
  if (world.waveState === 'banner') {
    const fade = Math.min(1, (WAVE.bannerTime - world.waveTimer) * 4);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 64px ${FONTS.title}`;
    ctx.shadowColor = '#37e6ff';
    ctx.shadowBlur = 24;
    ctx.fillText(`WAVE ${world.wave}`, FIELD_W / 2, 300);
    ctx.shadowBlur = 0;
    ctx.fillStyle = COLORS.gold;
    ctx.font = `20px ${FONTS.body}`;
    ctx.fillText(
      world.wave % WAVE.bossEvery === 0 ? 'ELITE FRIGATE INBOUND' : 'HOSTILES INBOUND',
      FIELD_W / 2, 350,
    );
    ctx.restore();
  } else if (world.waveState === 'clear') {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 44px ${FONTS.title}`;
    ctx.shadowColor = '#4dff88';
    ctx.shadowBlur = 20;
    ctx.fillText('WAVE CLEAR!', FIELD_W / 2, 290);
    ctx.shadowBlur = 0;
    ctx.fillStyle = COLORS.gold;
    ctx.font = `20px ${FONTS.body}`;
    ctx.fillText(`BONUS +${world.clearBonusShown}`, FIELD_W / 2, 340);
    ctx.restore();
  }
  if (world.bossWarned && world.waveState !== 'idle') {
    const elite = world.enemies.find((e) => e.type === 'elite');
    if (elite && elite.y > 0 && elite.y < 160) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff3b3b';
      ctx.font = `bold 22px ${FONTS.title}`;
      ctx.shadowColor = '#ff3b3b';
      ctx.shadowBlur = 16;
      ctx.fillText('!! ELITE FRIGATE !!', FIELD_W / 2, 200);
      ctx.restore();
    }
  }
}

function drawPanel(ctx, borderColor, title, titleColor, lines, prompt) {
  const w = 640;
  const h = 130 + lines.length * 34 + 70;
  const x = (FIELD_W - w) / 2;
  const y = (FIELD_H - h) / 2;
  ctx.save();
  ctx.fillStyle = COLORS.panelBg;
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = titleColor;
  ctx.font = `bold 52px ${FONTS.title}`;
  ctx.shadowColor = titleColor;
  ctx.shadowBlur = 20;
  ctx.fillText(title, FIELD_W / 2, y + 78);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#dfe9ff';
  ctx.font = `18px ${FONTS.body}`;
  lines.forEach((line, i) => {
    ctx.fillText(line, FIELD_W / 2, y + 122 + i * 34);
  });
  if (prompt) {
    ctx.fillStyle = COLORS.gold;
    ctx.font = `bold 17px ${FONTS.body}`;
    ctx.fillText(prompt, FIELD_W / 2, y + h - 26);
  }
  ctx.restore();
}

export function render(ctx, view) {
  const { world, screen, best } = view;
  // Fit the 1280x720 field into the canvas, centred; margins get the bg.
  const cw = ctx.canvas.width;
  const ch = ctx.canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, cw, ch);
  const scale = Math.min(cw / FIELD_W, ch / FIELD_H);
  const ox = (cw - FIELD_W * scale) / 2;
  const oy = (ch - FIELD_H * scale) / 2;
  ctx.setTransform(scale, 0, 0, scale, ox, oy);

  drawBackground(ctx, world.time);
  for (const e of world.enemies) drawEnemy(ctx, e);
  drawPowerups(ctx, world);
  drawBullets(ctx, world);
  drawPlayer(ctx, world);
  drawParticles(ctx, world);

  if (screen === SCREENS.PLAY || screen === SCREENS.PAUSED) {
    drawHud(ctx, world);
    drawBanner(ctx, world);
  }

  if (screen === SCREENS.TITLE) {
    drawPanel(ctx, COLORS.panelBorder, 'NOVA DRIFT', '#37e6ff', [
      'Neon arcade space shooter — blast the swarm, chain combos, survive.',
      'WASD / arrows or mouse to fly  •  SPACE or click to fire',
      'P pause  •  M mute  •  Grab S / R / 3 / + power-ups',
      `BEST ${best}`,
    ], 'PRESS ENTER OR CLICK TO LAUNCH');
  } else if (screen === SCREENS.PAUSED) {
    drawPanel(ctx, COLORS.panelBorder, 'PAUSED', '#ffffff', [
      'Take a breath, pilot.',
    ], 'PRESS P OR ENTER TO RESUME');
  } else if (screen === SCREENS.OVER) {
    drawPanel(ctx, COLORS.gameOverBorder, 'GAME OVER', '#ff3b3b', [
      `FINAL SCORE  ${world.score}`,
      `WAVE REACHED  ${world.wave}`,
      `SHIPS DESTROYED  ${world.kills}`,
      `BEST  ${best}`,
    ], 'PRESS ENTER OR CLICK TO FLY AGAIN');
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
