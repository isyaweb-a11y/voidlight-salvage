// Screenshot scenes behind ?shot=start|play|elite|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by an autopilot that
// reads the same state a player sees, so every frame is what a real game looks like and
// the same seed always gives the same frame.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 14;
const END_LIMIT_SECONDS = 900;
const SAMPLE = 1 / 30;

/** The autopilot's input for this step: flee every nearby mite at once, kite spinners at range, fire at the nearest. */
function autopilot(state, skillful) {
  const p = state.player;
  let mx = 0;
  let my = 0;
  let aim = null;
  let firing = false;
  let dash = false;

  if (!skillful) return { mx: 0, my: 0, ax: p.x, ay: p.y - 100, firing: false, dash: false };

  let nearest = null;
  let nearestDist = Infinity;
  for (const e of state.enemies) {
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < nearestDist) {
      nearestDist = d;
      nearest = e;
    }
    // Flee vector: every enemy inside 240 px pushes the skiff away, closer ones harder.
    if (d < 240) {
      const w = (240 - d) / 240;
      mx += ((p.x - e.x) / (d || 1)) * w;
      my += ((p.y - e.y) / (d || 1)) * w;
    }
  }
  // Dodge incoming orbs the same way.
  for (const o of state.orbs) {
    const d = Math.hypot(o.x - p.x, o.y - p.y);
    if (d < 130) {
      const w = (130 - d) / 130;
      mx += ((p.x - o.x) / (d || 1)) * w;
      my += ((p.y - o.y) / (d || 1)) * w;
    }
  }
  let shard = null;
  let shardDist = Infinity;
  for (const s of state.shards) {
    const d = Math.hypot(s.x - p.x, s.y - p.y);
    if (d < shardDist) {
      shardDist = d;
      shard = s;
    }
  }

  if (nearest) {
    aim = { x: nearest.x, y: nearest.y };
    firing = nearestDist < 480;
    if (nearestDist < 80 && p.dashCooldown <= 0) dash = true;
  }
  // Chase a shard only when nothing is close enough to punish it.
  if (shard && shardDist < 130 && nearestDist > 170) {
    const dx = shard.x - p.x;
    const dy = shard.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    mx += (dx / len) * 0.7;
    my += (dy / len) * 0.7;
  }
  // Never hug a wall: drift back toward the middle when close to an edge.
  if (p.x < 70) mx = Math.max(mx, 0.6);
  if (p.x > FIELD.width - 70) mx = Math.min(mx, -0.6);
  if (p.y < 70) my = Math.max(my, 0.6);
  if (p.y > FIELD.height - 70) my = Math.min(my, -0.6);
  const len = Math.hypot(mx, my);
  if (len < 0.05) {
    // Nothing pressing: drift toward the centre and keep firing at the nearest mite.
    mx = (FIELD.width / 2 - p.x) / FIELD.width;
    my = (FIELD.height / 2 - p.y) / FIELD.height;
  }
  const norm = Math.hypot(mx, my) || 1;
  return {
    mx: mx / norm,
    my: my / norm,
    ax: aim ? aim.x : p.x,
    ay: aim ? aim.y : p.y - 100,
    firing,
    dash,
  };
}

function playForward(world, seconds, skillful) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(STEP, autopilot(world.state, skillful), false);
    if (events & EVENT_OVER) return true;
  }
  return false;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best score
 * to show. start: the title over a drifting field. play: mid-wave action with a combo
 * running. elite: wave 5, the broodmother on screen. end: a run played well, then given up,
 * so the game-over panel shows a real final score. A play or elite scene that ends with
 * the skiff dead is replayed shorter, so the frame always shows a run still alive.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    for (const seconds of [PLAY_SECONDS, 18, 12]) {
      world.reset();
      const died = playForward(world, seconds, true);
      if (died || world.state.lives <= 0) continue;
      // A wave boundary is a lull: keep playing a second at a time until the field is
      // busy again, so the cover shows a real fight, not an empty arena.
      for (let extra = 0; extra < 8 && world.state.enemies.length < 5; extra += 1) {
        if (playForward(world, 1, true)) break;
      }
      if (world.state.lives > 0) break;
    }
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'elite') {
    // Stage wave 5 just long enough for the broodmother to arrive and fill the frame,
    // but not so long the pilot finishes it: the shot must show the elite alive.
    for (const seconds of [8, 12, 18, 25]) {
      world.reset();
      world.state.wave = 5;
      world.state.waveTotal = 6 + 5 * 4;
      world.state.spawned = 0;
      world.state.spawnTimer = 0.1;
      const died = playForward(world, seconds, true);
      if (!died && world.state.lives > 0 && world.state.elite) break;
    }
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'end') {
    const diedEarly = playForward(world, 46, true);
    if (diedEarly || world.state.lives <= 0) {
      return { screen: SCREEN_OVER, best: world.state.score };
    }
    // The pilot gives up: stand still and stop firing until the mites finish the run.
    const limit = Math.floor(END_LIMIT_SECONDS / STEP);
    for (let i = 0; i < limit; i += 1) {
      const events = world.step(STEP, autopilot(world.state, false), false);
      if (events & EVENT_OVER) break;
    }
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  for (let i = 0; i < Math.floor(START_SECONDS / STEP); i += 1) {
    world.step(STEP, { mx: 0, my: 0, ax: 0, ay: 0, firing: false, dash: false }, true);
  }
  return { screen: SCREEN_TITLE, best: 0 };
}
