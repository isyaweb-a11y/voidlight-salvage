// Every pixel the player sees: the starfield, the ships, the HUD and the four screens.
// The HUD never moves: score dead centre at the top, hull hearts top-left, wave top-right,
// so a single glance tells you the whole run.
import { FIELD, PLAYER, PICKUP } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const FONT = '"Trebuchet MS", "Segoe UI", Verdana, sans-serif';
const MONO = '"Courier New", ui-monospace, monospace';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const scale = { x: 1, y: 1 };
  let back = null;

  function buildBackground() {
    back = document.createElement('canvas');
    back.width = FIELD.width;
    back.height = FIELD.height;
    const b = back.getContext('2d');
    const g = b.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, '#070b1e');
    g.addColorStop(0.55, '#0b1030');
    g.addColorStop(1, '#120a24');
    b.fillStyle = g;
    b.fillRect(0, 0, FIELD.width, FIELD.height);
    // Nebula blobs: three soft radial washes, fixed so the field never shifts.
    const blobs = [
      [220, 150, 260, 'rgba(64, 40, 140, 0.35)'],
      [760, 420, 300, 'rgba(16, 90, 120, 0.30)'],
      [520, 560, 220, 'rgba(140, 40, 90, 0.22)'],
    ];
    for (const [x, y, r, color] of blobs) {
      const rg = b.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, color);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      b.fillStyle = rg;
      b.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Stars in three depths; the brightest few get a cross sparkle.
    const stars = [
      [150, '#ffffff', 1.6], [90, '#cfe8ff', 1.1], [60, '#ffe9b0', 0.8],
    ];
    let seed = 1234567;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    for (const [count, color, size] of stars) {
      b.fillStyle = color;
      for (let i = 0; i < count; i += 1) {
        const x = rnd() * FIELD.width;
        const y = rnd() * FIELD.height;
        b.globalAlpha = 0.35 + rnd() * 0.65;
        b.fillRect(x, y, size, size);
      }
    }
    b.globalAlpha = 1;
    // Faint grid so motion reads at a glance.
    b.strokeStyle = 'rgba(120, 170, 255, 0.05)';
    b.lineWidth = 1;
    for (let x = 0; x <= FIELD.width; x += 80) {
      b.beginPath(); b.moveTo(x, 0); b.lineTo(x, FIELD.height); b.stroke();
    }
    for (let y = 0; y <= FIELD.height; y += 80) {
      b.beginPath(); b.moveTo(0, y); b.lineTo(FIELD.width, y); b.stroke();
    }
  }
  buildBackground();

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = FIELD.width * dpr;
    canvas.height = FIELD.height * dpr;
    scale.x = canvas.width / FIELD.width;
    scale.y = canvas.height / FIELD.height;
    // Letterbox the field into the window so the game never stretches: the canvas
    // keeps its 3:2 shape and centres on the page background.
    const fit = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    canvas.style.width = `${Math.floor(FIELD.width * fit)}px`;
    canvas.style.height = `${Math.floor(FIELD.height * fit)}px`;
    canvas.style.left = `${Math.floor((window.innerWidth - FIELD.width * fit) / 2)}px`;
    canvas.style.top = `${Math.floor((window.innerHeight - FIELD.height * fit) / 2)}px`;
  }
  resize();
  window.addEventListener('resize', resize);

  function drawShip(x, y, angle, radius, color, thrust) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(radius + 6, 0);
    ctx.lineTo(-radius * 0.7, radius * 0.75);
    ctx.lineTo(-radius * 0.35, 0);
    ctx.lineTo(-radius * 0.7, -radius * 0.75);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0b1030';
    ctx.beginPath();
    ctx.arc(2, 0, radius * 0.32, 0, Math.PI * 2);
    ctx.fill();
    if (thrust) {
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.moveTo(-radius * 0.7, 5);
      ctx.lineTo(-radius - 12 - Math.random() * 8, 0);
      ctx.lineTo(-radius * 0.7, -5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawMite(e) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.angle);
    ctx.shadowColor = e.color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = e.color;
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const r = i % 2 === 0 ? e.radius : e.radius * 0.55;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#1a0512';
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(e.radius * 0.2, -e.radius * 0.15, 2, 0, Math.PI * 2);
    ctx.arc(e.radius * 0.2, e.radius * 0.15, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSpinner(e) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.angle);
    ctx.shadowColor = e.color;
    ctx.shadowBlur = 12;
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i += 1) {
      ctx.rotate((Math.PI * 2) / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(e.radius, 0);
      ctx.stroke();
      ctx.fillStyle = e.color;
      ctx.beginPath();
      ctx.arc(e.radius + 3, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#2a1503';
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSplitter(e) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.angle);
    ctx.shadowColor = e.color;
    ctx.shadowBlur = 14;
    ctx.fillStyle = e.color;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(-e.radius * 0.3, -e.radius * 0.2, 3, 0, Math.PI * 2);
    ctx.arc(e.radius * 0.3, e.radius * 0.25, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawElite(e) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.angle);
    ctx.shadowColor = e.color;
    ctx.shadowBlur = 22;
    ctx.fillStyle = e.color;
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      const r = i % 2 === 0 ? e.radius : e.radius * 0.72;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#2b0208';
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Health bar above the elite.
    const w = 90;
    const ratio = Math.max(0, e.hp / e.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(e.x - w / 2, e.y - e.radius - 18, w, 7);
    ctx.fillStyle = '#ff3d5e';
    ctx.fillRect(e.x - w / 2, e.y - e.radius - 18, w * ratio, 7);
  }

  function drawEnemy(e) {
    if (e.kind === 'mite') drawMite(e);
    else if (e.kind === 'spinner') drawSpinner(e);
    else if (e.kind === 'splitter') drawSplitter(e);
    else drawElite(e);
  }

  function drawHeart(x, y, filled) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = filled ? '#ff5d7a' : 'rgba(255,93,122,0.22)';
    ctx.shadowColor = '#ff5d7a';
    ctx.shadowBlur = filled ? 8 : 0;
    ctx.beginPath();
    ctx.moveTo(0, 5);
    ctx.bezierCurveTo(-9, -3, -5, -10, 0, -5);
    ctx.bezierCurveTo(5, -10, 9, -3, 0, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawHud(s, best) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    // Hull hearts, top-left.
    ctx.font = `700 13px ${FONT}`;
    ctx.fillStyle = '#9fb6d8';
    ctx.fillText('HULL', 18, 12);
    for (let i = 0; i < 3; i += 1) drawHeart(30 + i * 26, 40, i < s.lives);
    // Score, dead centre at the top.
    ctx.textAlign = 'center';
    ctx.font = `700 30px ${MONO}`;
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#4db8ff';
    ctx.shadowBlur = 10;
    ctx.fillText(String(s.score).padStart(6, '0'), FIELD.width / 2, 8);
    ctx.shadowBlur = 0;
    ctx.font = `700 12px ${FONT}`;
    ctx.fillStyle = '#9fb6d8';
    ctx.fillText('SCORE', FIELD.width / 2, 40);
    if (s.combo >= 2) {
      const mult = Math.min(1 + s.combo * 0.1, 3).toFixed(1);
      ctx.font = `700 15px ${MONO}`;
      ctx.fillStyle = '#ffd94d';
      ctx.fillText(`COMBO x${mult}  (${s.combo} CHAIN)`, FIELD.width / 2, 56);
    }
    // Wave, top-right.
    ctx.textAlign = 'right';
    ctx.font = `700 22px ${MONO}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`WAVE ${s.wave}`, FIELD.width - 18, 12);
    ctx.font = `700 12px ${FONT}`;
    ctx.fillStyle = '#9fb6d8';
    const left = Math.max(0, s.waveTotal - s.spawned) + s.enemies.length;
    ctx.fillText(`${left} HOSTILES LEFT`, FIELD.width - 18, 38);
    if (best > 0) {
      ctx.font = `700 12px ${MONO}`;
      ctx.fillStyle = '#7f93b5';
      ctx.fillText(`BEST ${best}`, FIELD.width - 18, 56);
    }
    // Dash recharge, bottom centre.
    const p = s.player;
    const ratio = Math.max(0, Math.min(1, 1 - p.dashCooldown / PLAYER.dashCooldown));
    ctx.textAlign = 'center';
    ctx.font = `700 11px ${FONT}`;
    ctx.fillStyle = '#9fb6d8';
    ctx.fillText(p.dashCooldown > 0 ? 'DASH…' : 'DASH READY  [SHIFT]', FIELD.width / 2, FIELD.height - 30);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(FIELD.width / 2 - 60, FIELD.height - 16, 120, 6);
    ctx.fillStyle = p.dashCooldown > 0 ? '#4db8ff' : '#7fe7ff';
    ctx.fillRect(FIELD.width / 2 - 60, FIELD.height - 16, 120 * ratio, 6);
    if (p.shield > 0) {
      ctx.font = `700 12px ${FONT}`;
      ctx.fillStyle = '#7fe7ff';
      ctx.fillText(`SHIELD ${Math.ceil(p.shield)}s`, FIELD.width / 2, FIELD.height - 48);
    }
  }

  function drawWorld(s) {
    ctx.drawImage(back, 0, 0, FIELD.width, FIELD.height);
    // Shards: small gold diamonds that drift and glint.
    for (const sh of s.shards) {
      ctx.save();
      ctx.translate(sh.x, sh.y);
      ctx.rotate(sh.age * 3);
      ctx.fillStyle = '#ffd94d';
      ctx.shadowColor = '#ffd94d';
      ctx.shadowBlur = 8;
      ctx.fillRect(-4, -4, 8, 8);
      ctx.restore();
    }
    for (const u of s.pickups) {
      const pulse = 1 + Math.sin(u.age * 5) * 0.15;
      ctx.save();
      ctx.translate(u.x, u.y);
      ctx.scale(pulse, pulse);
      ctx.strokeStyle = '#7fe7ff';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = '#7fe7ff';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(0, 0, PICKUP.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#7fe7ff';
      ctx.font = `700 13px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('S', 0, 1);
      ctx.restore();
    }
    for (const o of s.orbs) {
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.fillStyle = '#ff9f2e';
      ctx.shadowColor = '#ff9f2e';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(0, 0, o.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    for (const e of s.enemies) drawEnemy(e);
    const p = s.player;
    const blink = p.invuln > 0 && Math.floor(p.invuln * 12) % 2 === 0;
    if (!blink) {
      drawShip(p.x, p.y, p.angle, PLAYER.radius, '#37e0ff', p.thrust > 0);
      if (p.shield > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(127, 231, 255, 0.8)';
        ctx.lineWidth = 2;
        ctx.shadowColor = '#7fe7ff';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(p.x, p.y, PLAYER.radius + 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
    for (const b of s.bullets) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.fillStyle = '#bfefff';
      ctx.shadowColor = '#4db8ff';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    for (const part of s.particles.sparks) {
      ctx.globalAlpha = 1 - part.age / part.life;
      ctx.fillStyle = part.color;
      ctx.fillRect(part.x - part.size / 2, part.y - part.size / 2, part.size, part.size);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const t of s.particles.texts) {
      ctx.globalAlpha = 1 - t.age / t.life;
      ctx.font = `700 14px ${MONO}`;
      ctx.fillStyle = t.color;
      ctx.fillText(t.message, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(5, 8, 20, 0.82)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(120, 190, 255, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
  }

  function drawTitle(s, best) {
    drawWorld(s);
    ctx.fillStyle = 'rgba(4, 6, 16, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(FIELD.width / 2 - 330, 92, 660, 420);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#37e0ff';
    ctx.shadowColor = '#37e0ff';
    ctx.shadowBlur = 18;
    ctx.font = `700 58px ${FONT}`;
    ctx.fillText('VOIDLIGHT', FIELD.width / 2, 160);
    ctx.fillStyle = '#ffd94d';
    ctx.font = `700 58px ${FONT}`;
    ctx.fillText('SALVAGE', FIELD.width / 2, 222);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#dfeaff';
    ctx.font = `400 17px ${FONT}`;
    ctx.fillText('Blast the void mites. Grab the salvage. Do not get touched.', FIELD.width / 2, 282);
    ctx.fillStyle = '#9fb6d8';
    ctx.font = `400 15px ${FONT}`;
    ctx.fillText('WASD / arrows — fly      Mouse — aim      Hold click — fire', FIELD.width / 2, 322);
    ctx.fillText('SHIFT / SPACE — dash through danger      P — pause', FIELD.width / 2, 346);
    ctx.fillStyle = '#ffd94d';
    ctx.font = `700 15px ${FONT}`;
    ctx.fillText('Close kills pay a RISKY bonus. Chains build your combo.', FIELD.width / 2, 384);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 20px ${FONT}`;
    const blink = Math.floor(performance.now() / 500) % 2 === 0;
    if (blink) ctx.fillText('PRESS SPACE OR CLICK TO LAUNCH', FIELD.width / 2, 436);
    if (best > 0) {
      ctx.fillStyle = '#9fb6d8';
      ctx.font = `700 15px ${MONO}`;
      ctx.fillText(`BEST SCORE  ${best}`, FIELD.width / 2, 474);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(4, 6, 16, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(FIELD.width / 2 - 200, FIELD.height / 2 - 70, 400, 140);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 34px ${FONT}`;
    ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 22);
    ctx.fillStyle = '#9fb6d8';
    ctx.font = `400 15px ${FONT}`;
    ctx.fillText('Press P or Space to keep flying', FIELD.width / 2, FIELD.height / 2 + 22);
  }

  function drawOver(s, best) {
    ctx.fillStyle = 'rgba(10, 2, 6, 0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(FIELD.width / 2 - 300, 118, 600, 400);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ff5d7a';
    ctx.shadowColor = '#ff5d7a';
    ctx.shadowBlur = 16;
    ctx.font = `700 52px ${FONT}`;
    ctx.fillText('GAME OVER', FIELD.width / 2, 176);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 20px ${FONT}`;
    ctx.fillText('FINAL SCORE', FIELD.width / 2, 240);
    ctx.font = `700 46px ${MONO}`;
    ctx.fillStyle = '#ffd94d';
    ctx.fillText(String(s.score), FIELD.width / 2, 292);
    ctx.fillStyle = '#dfeaff';
    ctx.font = `400 16px ${FONT}`;
    ctx.fillText(`Wave ${s.wave}  •  ${s.kills} mites destroyed  •  Best combo x${Math.min(1 + s.comboBest * 0.1, 3).toFixed(1)}`, FIELD.width / 2, 348);
    ctx.fillStyle = '#9fb6d8';
    ctx.font = `700 15px ${MONO}`;
    ctx.fillText(`BEST  ${best}`, FIELD.width / 2, 384);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 18px ${FONT}`;
    const blink = Math.floor(performance.now() / 500) % 2 === 0;
    if (blink) ctx.fillText('PRESS SPACE OR CLICK TO FLY AGAIN', FIELD.width / 2, 440);
  }

  function drawBanner(s) {
    if (s.waveBanner <= 0) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, s.waveBanner);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd94d';
    ctx.shadowColor = '#ffd94d';
    ctx.shadowBlur = 16;
    ctx.font = `700 40px ${FONT}`;
    ctx.fillText(`WAVE ${s.wave}`, FIELD.width / 2, FIELD.height / 2 - 40);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#dfeaff';
    ctx.font = `400 16px ${FONT}`;
    ctx.fillText(isEliteWaveText(s.wave), FIELD.width / 2, FIELD.height / 2 + 2);
    ctx.restore();
  }

  function isEliteWaveText(wave) {
    return wave % 5 === 0 ? 'Something big is coming…' : 'Hostiles inbound — hold the line!';
  }

  return {
    draw(s, screen, best) {
      ctx.setTransform(scale.x, 0, 0, scale.y, 0, 0);
      const shake = s.shake > 0 ? s.shake : 0;
      if (shake > 0) {
        ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }
      if (screen === SCREEN_TITLE) {
        drawTitle(s, best);
        return;
      }
      drawWorld(s);
      drawHud(s, best);
      drawBanner(s);
      if (screen === SCREEN_PAUSED) drawPaused();
      else if (screen === SCREEN_OVER) drawOver(s, best);
    },
  };
}
