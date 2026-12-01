// Screenshot scenes behind ?shot=start|play|end. Each scene plays the real
// rules forward from a fresh world for a fixed number of steps, driven by a
// simple autopilot, so the frame is a genuine view of the game — and the same
// seed always yields the same frame.
import { FIELD_W, STEP } from './config.js';
import { createWorld, startGame, stepWorld } from './world.js';
import { SCREENS } from './render.js';

// Autopilot: predict each enemy bullet's crossing point at the player's
// height and sidestep it, dodge ships diving close above, else chase the
// lowest enemy's x while staying low (y 560-650). Always firing. Mouse off.
function autopilotInput(world) {
  const p = world.player;
  let dodgeX = 0;
  // Enemy bullets: where will this one be when it reaches the player's y?
  for (const b of world.enemyBullets) {
    if (b.vy <= 0) continue;
    const dy = p.y - b.y;
    if (dy <= 0 || dy > 320) continue;
    const xAt = b.x + (b.vx * dy) / b.vy;
    const d = xAt - p.x;
    if (Math.abs(d) < 48) dodgeX += d >= 0 ? -1 : 1;
  }
  // Ships diving close above the player.
  for (const e of world.enemies) {
    const dy = p.y - e.y;
    const dx = e.x - p.x;
    if (dy > 0 && dy < 140 && Math.abs(dx) < 72) dodgeX += dx >= 0 ? -1 : 1;
  }
  let moveX = 0;
  let moveY = 0;
  if (dodgeX !== 0) {
    moveX = Math.sign(dodgeX);
    // Do not dodge into a wall: turn back when the edge is near.
    if (moveX < 0 && p.x < 140) moveX = 1;
    if (moveX > 0 && p.x > FIELD_W - 140) moveX = -1;
  } else if (world.enemies.length > 0) {
    let lowest = world.enemies[0];
    for (const e of world.enemies) {
      if (e.y > lowest.y) lowest = e;
    }
    const dx = lowest.x - p.x;
    if (Math.abs(dx) > 12) moveX = dx > 0 ? 1 : -1;
  }
  if (p.y < 560) moveY = 1;
  else if (p.y > 650) moveY = -1;
  return {
    moveX, moveY,
    firing: true,
    mouseX: p.x,
    mouseY: p.y,
    mouseActive: false,
  };
}

function stepFor(world, seconds, inputFn) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    stepWorld(world, inputFn(world));
    if (world.over) break;
  }
}

// Runs one named scene and returns { world, screen, best } for the renderer.
export function stageShot(name, seed) {
  if (name === 'start') {
    const world = createWorld(seed, true);
    stepFor(world, 6, () => ({
      moveX: 0, moveY: 0, firing: false,
      mouseX: 640, mouseY: 620, mouseActive: false,
    }));
    return { world, screen: SCREENS.TITLE, best: 0 };
  }

  if (name === 'play') {
    const world = createWorld(seed, false);
    startGame(world);
    // Play waves 1 and 2 for real; once wave 3 starts and its banner is done,
    // play 5 more seconds so the wave-3 sky is full, then freeze the frame.
    // Cap: 240 seconds of steps, never a step count computed the wrong way.
    const maxSteps = Math.round(240 / STEP);
    let steps = 0;
    let wave3Played = 0;
    while (steps < maxSteps && !world.over) {
      stepWorld(world, autopilotInput(world));
      steps++;
      if (world.wave >= 3 && world.waveState !== 'banner') {
        wave3Played++;
        if (wave3Played >= Math.round(5 / STEP)) break;
      }
    }
    const screen = world.over ? SCREENS.OVER : SCREENS.PLAY;
    return { world, screen, best: world.score };
  }

  if (name === 'end') {
    const world = createWorld(seed, false);
    startGame(world);
    stepFor(world, 12, autopilotInput);
    // Stop firing and sit still until the swarm finishes the ship.
    const maxSteps = Math.round(600 / STEP);
    let steps = 0;
    while (steps < maxSteps && !world.over) {
      stepWorld(world, {
        moveX: 0, moveY: 0, firing: false,
        mouseX: world.player.x, mouseY: world.player.y, mouseActive: false,
      });
      steps++;
    }
    return { world, screen: SCREENS.OVER, best: world.score };
  }

  throw new Error(`unknown shot: ${name}`);
}
