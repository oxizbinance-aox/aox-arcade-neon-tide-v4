// Ember hazards: the things that must never be touched.
// Three kinds, each readable at a glance:
//   drifter — orange sun-disc, slow sine drift, the bulk of every wave.
//   hunter  — magenta star-disc, chases the skiff, leaves a trail, and
//             wears a pulsing magenta aura ring — the visual tag, no text.
//   darter  — amber diamond, pauses, flashes a telegraph line, then
//             charges in a straight line. The telegraph is the warning.

import { clamp, distance, angleTo, makeRng } from './utils.js';
import { PALETTE, EMBER, DIVE } from './config.js';

export function createEmbers(rngSeed) {
  const rng = makeRng(rngSeed);
  const list = [];

  function spawnDrifter(x, y, wave) {
    list.push({
      kind: 'drifter',
      x, y,
      vx: (rng() - 0.5) * 40,
      vy: 0,
      radius: EMBER.drifterRadius,
      speed: EMBER.drifterSpeed * (1 + wave * 0.05),
      phase: rng() * Math.PI * 2,
      amp: 30 + rng() * 40,
      baseY: y,
      rot: rng() * Math.PI * 2,
      rotSpeed: (rng() - 0.5) * 1.4,
      hp: 1,
      flash: 0,
      score: EMBER.baseScore,
    });
  }

  function spawnHunter(x, y, wave) {
    list.push({
      kind: 'hunter',
      x, y,
      vx: 0,
      vy: 0,
      radius: EMBER.hunterRadius,
      speed: EMBER.hunterSpeed * (1 + wave * 0.04),
      phase: rng() * Math.PI * 2,
      rot: 0,
      rotSpeed: 2.2,
      hp: 2,
      flash: 0,
      score: EMBER.baseScore * 2,
      trail: [],
    });
  }

  function spawnDarter(x, y) {
    list.push({
      kind: 'darter',
      x, y,
      vx: 0,
      vy: 0,
      radius: EMBER.darterRadius,
      state: 'aim',
      stateTimer: 0.9 + rng() * 0.5,
      aimAngle: 0,
      rot: Math.PI / 4,
      rotSpeed: 0,
      hp: 1,
      flash: 0,
      score: EMBER.baseScore * 2,
    });
  }

  return {
    list,

    count() {
      return list.length;
    },

    clear() {
      list.length = 0;
    },

    spawnWave(wave, storm) {
      this.wave = wave;
      const count = Math.round((12 + wave * 2) * (storm ? 1.6 : 1));
      for (let i = 0; i < count; i++) {
        const x = 90 + rng() * 1100;
        const y = 150 + rng() * 480;
        const roll = rng();
        if (wave >= 4 && roll < 0.16) spawnDarter(x, y);
        else if (wave >= 2 && roll < 0.42) spawnHunter(x, y, wave);
        else spawnDrifter(x, y, wave);
      }
      if (storm) {
        // Ember rain: a second row drops in from the top of the screen.
        for (let i = 0; i < 6; i++) {
          const e = {
            kind: 'drifter', x: 80 + rng() * 1120, y: -30 - rng() * 120,
            vx: 0, vy: 0, radius: EMBER.drifterRadius,
            speed: EMBER.drifterSpeed * 2.2, phase: rng() * Math.PI * 2,
            amp: 20, baseY: -40, rot: 0, rotSpeed: 1.6, hp: 1, flash: 0,
            score: EMBER.baseScore,
          };
          list.push(e);
        }
      }
    },

    update(dt, player, diving) {
      const speedMul = diving ? DIVE.emberSpeedMultiplier : 1;
      for (const e of list) {
        if (e.flash > 0) e.flash -= dt;
        e.rot += e.rotSpeed * dt;
        if (e.kind === 'drifter') {
          e.phase += dt * 1.4;
          // Sine drift plus a slow tide-pull toward the skiff, growing
          // with the wave: the field always converges, so an idle player
          // is eventually caught and a wave can never stall on stragglers
          // — but wave 1 stays gentle enough to learn in.
          const pa = angleTo(e.x, e.y, player.x, player.y);
          // Straggler surge: when three or fewer embers are left, the
          // pull triples, so the last ones hunt the skiff down instead
          // of stalling the wave in a far corner.
          const stragglers = list.length <= 3;
          const pull = (10 + (this.wave || 1) * 3) * (stragglers ? 3 : 1);
          e.x += (e.vx + Math.sin(e.phase) * 26 + Math.cos(pa) * pull) * dt;
          e.x = clamp(e.x, 40, 1240);
          e.baseY += (Math.sin(pa) * pull + 10) * dt;
          e.baseY = clamp(e.baseY, 120, 680);
          e.y = e.baseY + Math.sin(e.phase * 0.7) * e.amp * 0.4;
        } else if (e.kind === 'hunter') {
          const a = angleTo(e.x, e.y, player.x, player.y);
          const sp = e.speed * speedMul;
          e.vx = Math.cos(a) * sp;
          e.vy = Math.sin(a) * sp;
          e.x += e.vx * dt;
          e.y += e.vy * dt;
          e.trail.push({ x: e.x, y: e.y, age: 0 });
          if (e.trail.length > 14) e.trail.shift();
          for (const t of e.trail) t.age += dt;
          e.x = clamp(e.x, 40, 1240);
          e.y = clamp(e.y, 130, 690);
        } else if (e.kind === 'darter') {
          e.stateTimer -= dt;
          if (e.state === 'aim') {
            e.aimAngle = angleTo(e.x, e.y, player.x, player.y);
            if (e.stateTimer <= 0) {
              e.state = 'charge';
              e.stateTimer = 0.55;
              e.vx = Math.cos(e.aimAngle) * EMBER.darterChargeSpeed;
              e.vy = Math.sin(e.aimAngle) * EMBER.darterChargeSpeed;
            }
          } else if (e.state === 'charge') {
            e.x += e.vx * dt;
            e.y += e.vy * dt;
            if (e.stateTimer <= 0 || e.x < 30 || e.x > 1250 || e.y < 120 || e.y > 700) {
              e.state = 'rest';
              e.stateTimer = 0.9;
              e.vx = 0;
              e.vy = 0;
            }
          } else if (e.stateTimer <= 0) {
            e.state = 'aim';
            e.stateTimer = 0.9;
          }
        }
      }
    },

    nearestTo(x, y) {
      let best = null;
      let bestD = Infinity;
      for (const e of list) {
        const d = distance(x, y, e.x, e.y);
        if (d < bestD) {
          bestD = d;
          best = e;
        }
      }
      return { ember: best, dist: bestD };
    },

    draw(ctx, time) {
      for (const e of list) {
        if (e.kind === 'hunter') {
          for (let i = 0; i < e.trail.length; i++) {
            const t = e.trail[i];
            const a = (i / e.trail.length) * 0.3;
            ctx.fillStyle = `rgba(255, 46, 136, ${a})`;
            ctx.beginPath();
            ctx.arc(t.x, t.y, 5 + (i / e.trail.length) * 9, 0, Math.PI * 2);
            ctx.fill();
          }
          // Pulsing magenta aura ring: the visual tag that replaces the
          // old HUNTER text badge — readable at a glance, no text over
          // the sprite or the playfield.
          const pulse = 0.45 + 0.25 * Math.sin(time * 5 + e.phase);
          ctx.strokeStyle = `rgba(255, 46, 136, ${pulse})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.radius + 16, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.save();
        ctx.translate(e.x, e.y);
        if (e.kind === 'darter' && e.state === 'aim') {
          // Telegraph: a thin warning line toward the skiff, then a flash.
          const flashing = Math.floor(time * 10) % 2 === 0;
          ctx.strokeStyle = flashing
            ? 'rgba(255, 159, 28, 0.9)'
            : 'rgba(255, 159, 28, 0.35)';
          ctx.lineWidth = 2;
          ctx.setLineDash([10, 8]);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(e.aimAngle) * 260, Math.sin(e.aimAngle) * 260);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.rotate(e.rot);
        const color = e.kind === 'hunter' ? PALETTE.hunter : e.kind === 'darter' ? PALETTE.darter : PALETTE.ember;
        const glow = e.kind === 'hunter' ? PALETTE.hunterGlow : e.kind === 'darter' ? PALETTE.darterGlow : PALETTE.emberGlow;
        ctx.shadowColor = glow;
        ctx.shadowBlur = 22;
        if (e.kind === 'darter') {
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.moveTo(0, -26);
          ctx.lineTo(20, 0);
          ctx.lineTo(0, 26);
          ctx.lineTo(-20, 0);
          ctx.closePath();
          ctx.fill();
        } else {
          // Spiked sun-disc: 8 points, bright core.
          ctx.fillStyle = color;
          ctx.beginPath();
          for (let i = 0; i < 16; i++) {
            const r = i % 2 === 0 ? e.radius + 9 : e.radius - 3;
            const a = (i / 16) * Math.PI * 2;
            const px = Math.cos(a) * r;
            const py = Math.sin(a) * r;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
        }
        ctx.shadowBlur = 0;
        ctx.fillStyle = e.flash > 0 ? '#ffffff' : PALETTE.emberCore;
        ctx.beginPath();
        ctx.arc(0, 0, e.kind === 'hunter' ? 10 : 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    },
  };
}
