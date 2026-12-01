// VOIDLIGHT SALVAGE — every tunable number lives here, so balancing is one file.
// The arena is a fixed logical field; the canvas scales it to the window.
export const FIELD = { width: 960, height: 640 };
export const STEP = 1 / 60;
export const BEST_KEY = 'voidlight-salvage-best';

export const PLAYER = {
  radius: 14,
  speed: 270,
  fireInterval: 0.16,
  bulletSpeed: 560,
  bulletRadius: 4,
  dashSpeed: 720,
  dashTime: 0.16,
  dashCooldown: 1.5,
  invulnTime: 1.4,
};

export const LIVES = 3;
export const COMBO_WINDOW = 3.5;
export const COMBO_MAX = 3.0;
export const RISK_RANGE = 150;
export const RISK_BONUS = 1.5;
export const SHARD_VALUE = 25;
export const SHARD_MAGNET = 100;
export const GRAZE_RANGE = 32;
export const GRAZE_VALUE = 15;

// Enemy kinds: chaser, spinner (shoots), splitter (bursts into mites), elite (wave boss).
export const ENEMY = {
  mite: { radius: 13, speed: 105, hp: 1, score: 100, shards: 1, color: '#ff5d8f' },
  spinner: { radius: 15, speed: 62, hp: 2, score: 150, shards: 2, color: '#ff9f2e' },
  splitter: { radius: 22, speed: 48, hp: 3, score: 200, shards: 2, color: '#b678ff' },
  elite: { radius: 40, speed: 42, hp: 40, score: 1000, shards: 8, color: '#ff3d5e' },
};
export const ORB = { radius: 6, speed: 170 };
export const PICKUP = { radius: 11, shieldTime: 12 };

/** How many enemies a wave throws at the player, and how fast they arrive. */
export function waveBudget(wave) {
  return 6 + wave * 4;
}
export function spawnInterval(wave) {
  return Math.max(0.35, 1.15 - wave * 0.07);
}
/** Which kinds a wave may spawn: mites always, spinners from wave 2, splitters from 3. */
export function waveKinds(wave) {
  const kinds = ['mite'];
  if (wave >= 2) kinds.push('spinner');
  if (wave >= 3) kinds.push('splitter');
  return kinds;
}
export function isEliteWave(wave) {
  return wave % 5 === 0;
}
