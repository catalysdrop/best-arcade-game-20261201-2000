// NOVA DRIFT — boot + one game loop.
// ?seed=N picks the seed (random when absent); ?shot=start|play|end stages a
// screenshot scene instead of the live game. Fixed timestep: 60 updates a
// second whatever the display refresh; a frame delayed over 0.25s is clamped.
import { STEP, BEST_KEY } from './config.js';
import { createWorld, startGame, stepWorld, EV } from './world.js';
import { createInput, ACT } from './input.js';
import { render, SCREENS } from './render.js';
import { stageShot } from './shots.js';
import {
  sfxLaser, sfxExplosion, sfxHit, sfxPowerup, sfxWaveClear,
  sfxBossWarn, sfxGameOver, sfxClick, setMuted, isMuted,
} from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(window.location.search);

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

const seedParam = params.get('seed');
const seed = seedParam === null ? randomSeed() : parseInt(seedParam, 10) >>> 0;

// A non-gameplay seed for a fresh visit: crypto randomness, never the global
// random function (gameplay randomness must stay seeded — see random.js).
function randomSeed() {
  try {
    const buf = new Uint32Array(1);
    window.crypto.getRandomValues(buf);
    return buf[0];
  } catch {
    return (Date.now() % 0xffffffff) >>> 0;
  }
}
const shot = params.get('shot');

function loadBest() {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    return raw === null ? 0 : parseInt(raw, 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage may be unavailable; the best score then lasts only this visit.
  }
}

let best = loadBest();

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

// ---- Screenshot mode: stage the scene, draw twice, flag readiness. ----
if (shot) {
  const staged = stageShot(shot, seed);
  if (staged.world.score > best) best = staged.world.score;
  render(ctx, { world: staged.world, screen: staged.screen, best, muted: isMuted() });
  render(ctx, { world: staged.world, screen: staged.screen, best, muted: isMuted() });
  window.__shotReady = true;
  window.__nova = {
    score: staged.world.score,
    lives: staged.world.lives,
    wave: staged.world.wave,
    kills: staged.world.kills,
    screen: staged.screen,
  };
} else {
  runGame();
}

function runGame() {
  const input = createInput(canvas);
  let world = createWorld(seed, true);
  let screen = SCREENS.TITLE;
  let last = performance.now();
  let acc = 0;

  function react(events) {
    if (events & EV.SHOT) sfxLaser();
    if (events & EV.KILL) sfxExplosion(false);
    if (events & EV.HIT) sfxHit();
    if (events & EV.POWERUP) sfxPowerup();
    if (events & EV.CLEAR) sfxWaveClear();
    if (events & EV.BOSS) {
      sfxBossWarn();
      announce('Warning: elite frigate inbound.');
    }
    if (events & EV.WAVE) announce(`Wave ${world.wave}.`);
    if (events & EV.GAMEOVER) {
      sfxGameOver();
      if (world.score > best) {
        best = world.score;
        saveBest(best);
      }
      announce(`Game over. Final score ${world.score}.`);
    }
  }

  function start() {
    startGame(world);
    screen = SCREENS.PLAY;
    sfxClick();
    announce('Game started. Good luck, pilot.');
  }

  function frame(now) {
    const elapsed = Math.min(0.25, (now - last) / 1000);
    last = now;

    const actions = input.takeActions();
    if (actions & ACT.MUTE) {
      setMuted(!isMuted());
      announce(isMuted() ? 'Sound muted.' : 'Sound on.');
    }
    if (actions & ACT.PAUSE) {
      if (screen === SCREENS.PLAY) {
        screen = SCREENS.PAUSED;
        announce('Paused.');
      } else if (screen === SCREENS.PAUSED) {
        screen = SCREENS.PLAY;
        announce('Resumed.');
      }
    }
    if (actions & ACT.CONFIRM) {
      if (screen === SCREENS.TITLE || screen === SCREENS.OVER) start();
      else if (screen === SCREENS.PAUSED) {
        screen = SCREENS.PLAY;
        announce('Resumed.');
      }
    }

    if (screen === SCREENS.PLAY) {
      acc += elapsed;
      let guard = 0;
      while (acc >= STEP && guard < 8) {
        const move = input.move();
        const mouse = input.mouse();
        const events = stepWorld(world, {
          moveX: move.x,
          moveY: move.y,
          firing: input.firing(),
          mouseX: mouse.x,
          mouseY: mouse.y,
          mouseActive: mouse.active,
        });
        react(events);
        if (events & EV.HIT) {
          if (world.over) {
            screen = SCREENS.OVER;
          } else {
            announce(world.lives === 1 ? 'Hit. 1 life left.' : `Hit. ${world.lives} lives left.`);
          }
        }
        acc -= STEP;
        guard++;
      }
      if (guard >= 8) acc = 0;
    } else if (screen === SCREENS.TITLE) {
      // Attract mode drifts behind the title panel.
      acc += elapsed;
      let guard = 0;
      while (acc >= STEP && guard < 8) {
        stepWorld(world, {
          moveX: 0, moveY: 0, firing: false,
          mouseX: 640, mouseY: 620, mouseActive: false,
        });
        acc -= STEP;
        guard++;
      }
      if (guard >= 8) acc = 0;
    }

    render(ctx, { world, screen, best, muted: isMuted() });
    requestAnimationFrame(frame);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREENS.PLAY) {
      screen = SCREENS.PAUSED;
      announce('Paused.');
    }
  });

  // Small debug handle for smoke tests: score, lives, wave, kills, screen.
  window.__nova = {
    get score() { return world.score; },
    get lives() { return world.lives; },
    get wave() { return world.wave; },
    get kills() { return world.kills; },
    get screen() { return screen; },
  };

  requestAnimationFrame(frame);
}
