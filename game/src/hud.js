// The HUD: score top-centre, lives top-left, wave top-right, surge meter
// under the score, forecast strip under the wave, and the visual risk
// ring that only appears when the skiff is close enough to an ember
// for the bonus to pay. Plus the danger vignette and the nearest-threat
// arrow — the two things that make near-death readable in a screenshot.
// No floating text callouts over the playfield: no COMBO line, no storm
// banner, no RISK badge — the fixed HUD carries the facts.

import { padScore } from './utils.js';
import { PALETTE, VIEW, SURGE, CORE } from './config.js';
import { waveLabel, forecastLabel, isStormWave } from './waves.js';

function drawSkiffIcon(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = PALETTE.player;
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(7, 4);
  ctx.lineTo(-7, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawHud(ctx, s) {
  const { score, best, lives, wave, combo, surge, surgeActive, storm } = s;

  // Score, top centre, huge.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('S C O R E', 640, 30);
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(61, 243, 255, 0.7)';
  ctx.shadowBlur = 18;
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(padScore(score), 640, 82);
  ctx.shadowBlur = 0;

  // Surge meter under the score.
  const meterW = 220;
  const meterX = 640 - meterW / 2;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(meterX, 94, meterW, 9);
  ctx.fillStyle = surgeActive ? PALETTE.surge : PALETTE.player;
  ctx.fillRect(meterX, 94, meterW * Math.min(1, surge / SURGE.maxCharge), 9);
  ctx.fillStyle = surgeActive ? PALETTE.surge : PALETTE.dim;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText(
    surgeActive ? 'SURGE ACTIVE — 3x FIRE' : surge >= SURGE.maxCharge ? 'SURGE READY — PRESS SHIFT' : 'RIPTIDE SURGE',
    640, 118,
  );

  // Lives, top left, as skiff icons.
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('LIVES', 28, 30);
  for (let i = 0; i < lives; i++) drawSkiffIcon(ctx, 44 + i * 34, 52, 1.15);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText(`BEST ${padScore(best)}`, 28, 92);

  // Wave, top right, big; forecast strip beneath it.
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('WAVE', 1252, 30);
  ctx.fillStyle = storm ? PALETTE.darter : '#ffffff';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(String(wave), 1252, 82);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText(forecastLabel(wave), 1252, 108);
  ctx.fillText(`EMBERS LEFT ${s.embersLeft}`, 1252, 130);
  // No storm banner text: the storm reads from the amber wave number,
  // the rain, and the lightning — nothing floats over the playfield.
}

export function drawRiskBadge(ctx, player, nearestDist) {
  // Only when the skiff is inside risk range of an ember: a gold ring
  // pulses around the skiff instead of a text badge — the rule itself
  // stays on the title screen, the ring says "grab a core now".
  if (nearestDist > CORE.riskRadius + 40 || nearestDist === Infinity) return;
  const t = performance.now() / 1000;
  const pulse = 0.55 + 0.3 * Math.sin(t * 6);
  ctx.strokeStyle = `rgba(255, 210, 63, ${pulse})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(player.x, player.y, 46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(255, 210, 63, ${pulse * 0.5})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(player.x, player.y, 56, 0, Math.PI * 2);
  ctx.stroke();
}

export function drawDanger(ctx, nearestDist, time) {
  if (nearestDist > 150 || nearestDist === Infinity) return;
  const t = (1 - nearestDist / 150) * (0.32 + 0.14 * Math.sin(time * 8));
  const grad = ctx.createRadialGradient(640, 360, 380, 640, 360, 720);
  grad.addColorStop(0, 'rgba(255, 59, 48, 0)');
  grad.addColorStop(1, `rgba(255, 59, 48, ${t})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

export function drawThreatArrow(ctx, player, ember) {
  if (!ember) return;
  const dx = ember.x - player.x;
  const dy = ember.y - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 170 || d > 420) return;
  const ax = player.x + (dx / d) * 92;
  const ay = player.y + (dy / d) * 92;
  const a = Math.atan2(dy, dx);
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(a);
  ctx.fillStyle = PALETTE.danger;
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(-8, -8);
  ctx.lineTo(-8, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawWaveBanner(ctx, text, alpha) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(61, 243, 255, 0.8)';
  ctx.shadowBlur = 24;
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(text, 640, 150);
  ctx.restore();
}

export function drawDiveShade(ctx, diving) {
  if (!diving) return;
  const grad = ctx.createLinearGradient(0, 380, 0, 720);
  grad.addColorStop(0, 'rgba(5, 3, 15, 0)');
  grad.addColorStop(1, 'rgba(5, 3, 15, 0.45)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 380, VIEW.width, 340);
  // No text line here: the dive reads from the darkened lower screen,
  // the bubbles, and the doubled score popups.
}
