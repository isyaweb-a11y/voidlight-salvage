// The game itself: one state object, one fixed-step update, no DOM and no rendering here.
// The player flies a salvage skiff through waves of void mites. Kills build a combo that
// pays more the longer it runs; kills made up close pay a risk bonus; dead enemies drop
// salvage shards worth points. Three hull hits end the run.
import {
  COMBO_MAX, COMBO_WINDOW, ENEMY, FIELD, GRAZE_RANGE, GRAZE_VALUE, isEliteWave,
  LIVES, ORB, PICKUP, PLAYER, RISK_BONUS, RISK_RANGE, SHARD_MAGNET, SHARD_VALUE,
  spawnInterval, waveBudget, waveKinds,
} from './config.js';
import { createParticles } from './particles.js';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_WAVE_CLEAR = 4;
export const EVENT_ELITE = 8;

let nextId = 1;

function edgeSpawn(rng) {
  const side = rng.int(0, 3);
  const margin = 30;
  if (side === 0) return { x: rng.range(margin, FIELD.width - margin), y: -margin };
  if (side === 1) return { x: rng.range(margin, FIELD.width - margin), y: FIELD.height + margin };
  if (side === 2) return { x: -margin, y: rng.range(margin, FIELD.height - margin) };
  return { x: FIELD.width + margin, y: rng.range(margin, FIELD.height - margin) };
}

export function createWorld(rng) {
  const particles = createParticles();
  const state = freshState();

  function freshState() {
    return {
      time: 0,
      score: 0,
      best: 0,
      lives: LIVES,
      wave: 1,
      combo: 0,
      comboTimer: 0,
      comboBest: 0,
      kills: 0,
      waveKills: 0,
      waveTotal: waveBudget(1),
      spawnTimer: 0.6,
      spawned: 0,
      waveBanner: 0,
      shake: 0,
      particles,
      player: {
        x: FIELD.width / 2, y: FIELD.height / 2 + 80,
        vx: 0, vy: 0, angle: -Math.PI / 2,
        fireTimer: 0, dashTimer: 0, dashCooldown: 0, dashDx: 0, dashDy: -1,
        invuln: 0, shield: 0, thrust: 0,
      },
      bullets: [],
      enemies: [],
      orbs: [],
      shards: [],
      pickups: [],
      grazed: new Set(),
      elite: null,
    };
  }

  function spawnEnemy(kind) {
    const def = ENEMY[kind];
    const at = edgeSpawn(rng);
    const speedScale = 1 + (state.wave - 1) * 0.045;
    const enemy = {
      id: nextId, kind,
      x: at.x, y: at.y,
      vx: 0, vy: 0,
      radius: def.radius,
      hp: def.hp + Math.floor((state.wave - 1) / 4),
      maxHp: def.hp + Math.floor((state.wave - 1) / 4),
      speed: def.speed * speedScale * rng.range(0.9, 1.15),
      score: def.score,
      shards: def.shards,
      color: def.color,
      angle: rng.angle(),
      spin: rng.range(-1.6, 1.6),
      fireTimer: rng.range(1.2, 2.4),
      spawnTimer: rng.range(2.5, 4),
      grazeAt: 0,
    };
    nextId += 1;
    state.enemies.push(enemy);
    return enemy;
  }

  function dropShards(x, y, count) {
    for (let i = 0; i < count; i += 1) {
      const a = rng.angle();
      state.shards.push({
        x, y,
        vx: Math.cos(a) * rng.range(40, 130),
        vy: Math.sin(a) * rng.range(40, 130),
        value: SHARD_VALUE,
        age: 0,
      });
    }
  }

  function addScore(base, x, y, label) {
    const mult = 1 + Math.min(state.combo, 30) * 0.1;
    const capped = Math.min(mult, COMBO_MAX);
    const dist = Math.hypot(x - state.player.x, y - state.player.y);
    const risk = dist <= RISK_RANGE ? RISK_BONUS : 1;
    const gained = Math.round(base * capped * risk);
    state.score += gained;
    particles.text(x, y - 14, `+${gained}${risk > 1 ? ' RISKY!' : ''}`, risk > 1 ? '#ffd94d' : '#e8f6ff');
    return gained;
  }

  function bumpCombo() {
    state.combo += 1;
    state.comboTimer = COMBO_WINDOW;
    if (state.combo > state.comboBest) state.comboBest = state.combo;
  }

  function killEnemy(enemy, index) {
    state.enemies.splice(index, 1);
    state.kills += 1;
    state.waveKills += 1;
    bumpCombo();
    addScore(enemy.score, enemy.x, enemy.y);
    particles.burst(enemy.x, enemy.y, enemy.color, enemy.kind === 'elite' ? 46 : 18, 240);
    dropShards(enemy.x, enemy.y, enemy.shards);
    if (enemy.kind === 'splitter') {
      for (let i = 0; i < 2; i += 1) {
        const mite = spawnEnemy('mite');
        mite.x = enemy.x + rng.range(-16, 16);
        mite.y = enemy.y + rng.range(-16, 16);
      }
      state.waveTotal += 2;
    }
    if (enemy.kind === 'elite') {
      state.elite = null;
      state.pickups.push({ x: enemy.x, y: enemy.y, kind: 'shield', age: 0 });
      particles.text(enemy.x, enemy.y - 44, 'BROODMOTHER DOWN!', '#ffd94d');
    }
    if (enemy.kind === 'splitter' && rng.next() < 0.12) {
      state.pickups.push({ x: enemy.x, y: enemy.y, kind: 'shield', age: 0 });
    }
  }

  function hurtPlayer(fromX, fromY) {
    const p = state.player;
    if (state.lives <= 0) return EVENT_OVER;
    if (p.invuln > 0 || p.dashTimer > 0) return EVENT_NONE;
    if (p.shield > 0) {
      p.shield = 0;
      p.invuln = 1.0;
      state.shake = 10;
      particles.burst(p.x, p.y, '#7fe7ff', 22, 260);
      particles.text(p.x, p.y - 26, 'SHIELD DOWN', '#7fe7ff');
      return EVENT_HIT;
    }
    state.lives -= 1;
    state.combo = 0;
    state.comboTimer = 0;
    p.invuln = PLAYER.invulnTime;
    state.shake = 14;
    particles.burst(p.x, p.y, '#ff5d5d', 30, 300);
    const dx = p.x - fromX;
    const dy = p.y - fromY;
    const len = Math.hypot(dx, dy) || 1;
    p.vx = (dx / len) * 320;
    p.vy = (dy / len) * 320;
    if (state.lives <= 0) return EVENT_HIT | EVENT_OVER;
    return EVENT_HIT;
  }

  function stepPlayer(dt, input) {
    const p = state.player;
    p.fireTimer -= dt;
    p.dashCooldown -= dt;
    p.invuln -= dt;
    p.shield -= dt;
    p.thrust = 0;

    const moving = input.mx !== 0 || input.my !== 0;
    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.x += p.dashDx * PLAYER.dashSpeed * dt;
      p.y += p.dashDy * PLAYER.dashSpeed * dt;
      particles.trail(p.x, p.y, '#7fe7ff');
    } else if (moving) {
      p.vx = input.mx * PLAYER.speed;
      p.vy = input.my * PLAYER.speed;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.thrust = 1;
      if (Math.random() < 0.5) particles.trail(p.x - Math.cos(p.angle) * 16, p.y - Math.sin(p.angle) * 16, '#2e9db8');
    } else {
      p.vx *= 0.8;
      p.vy *= 0.8;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    p.x = Math.max(PLAYER.radius, Math.min(FIELD.width - PLAYER.radius, p.x));
    p.y = Math.max(PLAYER.radius, Math.min(FIELD.height - PLAYER.radius, p.y));
    p.angle = Math.atan2(input.ay - p.y, input.ax - p.x);

    if (input.dash && p.dashCooldown <= 0 && p.dashTimer <= 0) {
      // Dash along the way the skiff is moving; standing still, dash away from the aim.
      if (moving) {
        p.dashDx = input.mx;
        p.dashDy = input.my;
      } else {
        p.dashDx = -Math.cos(p.angle);
        p.dashDy = -Math.sin(p.angle);
      }
      p.dashTimer = PLAYER.dashTime;
      p.dashCooldown = PLAYER.dashCooldown;
      p.invuln = Math.max(p.invuln, PLAYER.dashTime + 0.05);
    }

    if (input.firing && p.fireTimer <= 0) {
      p.fireTimer = PLAYER.fireInterval;
      const spread = 0.05;
      state.bullets.push({
        x: p.x + Math.cos(p.angle) * 20,
        y: p.y + Math.sin(p.angle) * 20,
        vx: Math.cos(p.angle + (rng.next() - 0.5) * spread) * PLAYER.bulletSpeed,
        vy: Math.sin(p.angle + (rng.next() - 0.5) * spread) * PLAYER.bulletSpeed,
        radius: PLAYER.bulletRadius,
        age: 0,
      });
    }
  }

  function stepEnemies(dt) {
    const p = state.player;
    for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
      const e = state.enemies[i];
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (e.kind === 'mite' || e.kind === 'elite') {
        e.vx = (dx / dist) * e.speed;
        e.vy = (dy / dist) * e.speed;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.angle = Math.atan2(dy, dx);
      } else if (e.kind === 'spinner') {
        const want = 230;
        const radial = dist < want - 20 ? -1 : dist > want + 20 ? 1 : 0;
        e.x += (dx / dist) * e.speed * radial * dt + (-dy / dist) * e.speed * 0.7 * dt;
        e.y += (dy / dist) * e.speed * radial * dt + (dx / dist) * e.speed * 0.7 * dt;
        e.angle += e.spin * dt;
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && dist < 520) {
          e.fireTimer = 2.3;
          state.orbs.push({
            x: e.x, y: e.y,
            vx: (dx / dist) * ORB.speed,
            vy: (dy / dist) * ORB.speed,
            radius: ORB.radius,
            age: 0,
          });
        }
      } else {
        e.vx = (dx / dist) * e.speed;
        e.vy = (dy / dist) * e.speed;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.angle += e.spin * dt;
      }
      if (e.kind === 'elite') {
        e.spawnTimer -= dt;
        if (e.spawnTimer <= 0 && state.enemies.length < 26) {
          e.spawnTimer = 3.2;
          const mite = spawnEnemy('mite');
          mite.x = e.x + Math.cos(rng.angle()) * 50;
          mite.y = e.y + Math.sin(rng.angle()) * 50;
          state.waveTotal += 1;
        }
      }
      // Graze: a near miss that never touches pays a little and keeps the nerves up.
      if (dist < PLAYER.radius + e.radius + GRAZE_RANGE && dist > PLAYER.radius + e.radius + 2) {
        if (state.time - e.grazeAt > 1) {
          e.grazeAt = state.time;
          state.score += GRAZE_VALUE;
          particles.text(p.x, p.y - 24, `GRAZE +${GRAZE_VALUE}`, '#9be8ff');
        }
      }
    }
  }

  function stepBullets(dt) {
    for (let i = state.bullets.length - 1; i >= 0; i -= 1) {
      const b = state.bullets[i];
      b.age += dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.age > 1.4 || b.x < -20 || b.x > FIELD.width + 20 || b.y < -20 || b.y > FIELD.height + 20) {
        state.bullets.splice(i, 1);
        continue;
      }
      for (let j = state.enemies.length - 1; j >= 0; j -= 1) {
        const e = state.enemies[j];
        if (Math.hypot(b.x - e.x, b.y - e.y) < b.radius + e.radius) {
          state.bullets.splice(i, 1);
          e.hp -= 1;
          particles.burst(b.x, b.y, '#ffd94d', 5, 140);
          if (e.hp <= 0) killEnemy(e, j);
          break;
        }
      }
    }
  }

  function stepOrbs(dt) {
    const p = state.player;
    for (let i = state.orbs.length - 1; i >= 0; i -= 1) {
      const o = state.orbs[i];
      o.age += dt;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      if (o.age > 5 || o.x < -20 || o.x > FIELD.width + 20 || o.y < -20 || o.y > FIELD.height + 20) {
        state.orbs.splice(i, 1);
        continue;
      }
      if (Math.hypot(o.x - p.x, o.y - p.y) < o.radius + PLAYER.radius - 2) {
        state.orbs.splice(i, 1);
        const event = hurtPlayer(o.x, o.y);
        if (event !== EVENT_NONE) return event;
      }
    }
    return EVENT_NONE;
  }

  function stepShards(dt) {
    const p = state.player;
    for (let i = state.shards.length - 1; i >= 0; i -= 1) {
      const s = state.shards[i];
      s.age += dt;
      const dx = p.x - s.x;
      const dy = p.y - s.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist < SHARD_MAGNET) {
        s.vx += (dx / dist) * 900 * dt;
        s.vy += (dy / dist) * 900 * dt;
      } else {
        s.vx *= 0.94;
        s.vy *= 0.94;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (dist < PLAYER.radius + 10) {
        state.shards.splice(i, 1);
        state.score += s.value;
        bumpCombo();
        particles.text(s.x, s.y - 10, `+${s.value}`, '#ffd94d');
      } else if (s.age > 9) {
        state.shards.splice(i, 1);
      }
    }
    for (let i = state.pickups.length - 1; i >= 0; i -= 1) {
      const u = state.pickups[i];
      u.age += dt;
      if (Math.hypot(u.x - p.x, u.y - p.y) < PLAYER.radius + PICKUP.radius + 4) {
        state.pickups.splice(i, 1);
        p.shield = PICKUP.shieldTime;
        particles.text(p.x, p.y - 26, 'SHIELD UP', '#7fe7ff');
        particles.burst(p.x, p.y, '#7fe7ff', 20, 220);
      } else if (u.age > 12) {
        state.pickups.splice(i, 1);
      }
    }
  }

  function stepCollisions() {
    const p = state.player;
    for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
      const e = state.enemies[i];
      if (Math.hypot(e.x - p.x, e.y - p.y) < e.radius + PLAYER.radius - 2) {
        const event = hurtPlayer(e.x, e.y);
        if (event !== EVENT_NONE) {
          // A mite that lands a hit burns itself out; bigger ones bounce off.
          if (e.kind === 'mite') {
            state.enemies.splice(i, 1);
            particles.burst(e.x, e.y, e.color, 14, 200);
          }
          return event;
        }
      }
    }
    return EVENT_NONE;
  }

  function stepSpawning(dt) {
    if (state.spawned >= state.waveTotal) return;
    state.spawnTimer -= dt;
    if (state.spawnTimer > 0) return;
    state.spawnTimer = spawnInterval(state.wave);
    if (isEliteWave(state.wave) && !state.elite && state.spawned === 0) {
      state.elite = spawnEnemy('elite');
      state.elite.x = FIELD.width / 2;
      state.elite.y = -50;
      state.spawned += 1;
      return EVENT_ELITE;
    }
    spawnEnemy(rng.pick(waveKinds(state.wave)));
    state.spawned += 1;
    return EVENT_NONE;
  }

  function step(dt, input, attract) {
    state.time += dt;
    state.shake = Math.max(0, state.shake - dt * 40);
    state.waveBanner = Math.max(0, state.waveBanner - dt);
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }
    particles.step(dt);

    if (attract) {
      // Title screen: drift a few mites around so the backdrop is alive.
      if (state.enemies.length < 5 && Math.random() < 0.02) spawnEnemy('mite');
      for (const e of state.enemies) {
        e.angle += e.spin * dt * 0.4;
        e.x += Math.cos(e.angle) * e.speed * 0.35 * dt;
        e.y += Math.sin(e.angle) * e.speed * 0.35 * dt;
        if (e.x < -40) e.x = FIELD.width + 40;
        if (e.x > FIELD.width + 40) e.x = -40;
        if (e.y < -40) e.y = FIELD.height + 40;
        if (e.y > FIELD.height + 40) e.y = -40;
      }
      return EVENT_NONE;
    }

    stepPlayer(dt, input);
    let event = stepSpawning(dt) ?? EVENT_NONE;
    stepEnemies(dt);
    stepBullets(dt);
    event |= stepOrbs(dt);
    if (event & EVENT_OVER) return event;
    stepShards(dt);
    event |= stepCollisions();
    if (event & EVENT_OVER) return event;

    if (state.spawned >= state.waveTotal && state.enemies.length === 0 && state.orbs.length === 0) {
      const bonus = 100 * state.wave;
      state.score += bonus;
      state.wave += 1;
      state.waveKills = 0;
      state.waveTotal = waveBudget(state.wave);
      state.spawned = 0;
      state.spawnTimer = 1.2;
      state.waveBanner = 2.2;
      particles.text(FIELD.width / 2, FIELD.height / 2 - 60, `WAVE BONUS +${bonus}`, '#ffd94d');
      return event | EVENT_WAVE_CLEAR;
    }
    return event;
  }

  function reset(seed) {
    const keep = state.best;
    const next = freshState();
    next.best = keep;
    Object.assign(state, next);
    state.player = next.player;
    state.bullets = next.bullets;
    state.enemies = next.enemies;
    state.orbs = next.orbs;
    state.shards = next.shards;
    state.pickups = next.pickups;
    state.grazed = next.grazed;
    if (seed !== undefined) {
      // Re-seed by rebuilding the rng stream is the caller's job; reset keeps the stream.
    }
  }

  return { state, step, reset, particles, spawnEnemy, killEnemy };
}
