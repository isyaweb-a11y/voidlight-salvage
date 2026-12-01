// Short-lived sparks and floating score text: the juice that makes a hit feel like a hit.
export function createParticles() {
  const sparks = [];
  const texts = [];

  return {
    burst(x, y, color, count, speed) {
      for (let i = 0; i < count; i += 1) {
        const a = Math.random() * Math.PI * 2;
        const v = speed * (0.3 + Math.random() * 0.7);
        sparks.push({
          x, y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          life: 0.45 + Math.random() * 0.35,
          age: 0,
          size: 2 + Math.random() * 3,
          color,
        });
      }
    },
    trail(x, y, color) {
      sparks.push({ x, y, vx: 0, vy: 0, life: 0.25, age: 0, size: 3, color });
    },
    text(x, y, message, color) {
      texts.push({ x, y, message, color, life: 0.9, age: 0 });
    },
    step(dt) {
      for (let i = sparks.length - 1; i >= 0; i -= 1) {
        const p = sparks[i];
        p.age += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.96;
        p.vy *= 0.96;
        if (p.age >= p.life) sparks.splice(i, 1);
      }
      for (let i = texts.length - 1; i >= 0; i -= 1) {
        const t = texts[i];
        t.age += dt;
        t.y -= 34 * dt;
        if (t.age >= t.life) texts.splice(i, 1);
      }
    },
    sparks,
    texts,
  };
}
