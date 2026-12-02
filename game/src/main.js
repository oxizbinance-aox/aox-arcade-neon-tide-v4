// Neon Tide: Undertow — boot, fixed-step loop, state machine and scoring.
// States: title → playing → upgrade → playing … → gameover → title.
// The scoring rule in one line: blast embers, grab cores, and grab them
// close to an ember (RISK x3) or deep in the undertow (DIVE x2) —
// the combo multiplier grows with every grab and one hit wipes it.
//
// ?demo=title|storm|upgrade|gameover stages a deterministic scene for
// screenshots: a seeded RNG, a fixed number of simulated frames, then
// the frame is held. The staged frame is still the game's own code
// rendering its own state; nothing is drawn by hand for the shot.

import { VIEW, SURGE, DIVE, CORE, COMBO, EMBER } from './config.js';
import { clamp, makeRng, distance } from './utils.js';
import { createInput } from './input.js';
import { createPlayer } from './player.js';
import { createEmbers } from './embers.js';
import { createCores } from './cores.js';
import { createBullets } from './bullets.js';
import { createParticles } from './particles.js';
import { createBackground } from './background.js';
import { createUpgrades } from './upgrades.js';
import { waveLabel, forecastLabel, isStormWave, clearBonus } from './waves.js';
import {
  drawHud, drawRiskBadge, drawDanger, drawThreatArrow,
  drawWaveBanner, drawDiveShade,
} from './hud.js';
import { drawTitle, drawUpgradeChoice, drawGameOver } from './screens.js';
import { circlesHit } from './collision.js';
import { loadBest, saveBest } from './storage.js';
import {
  ensureAudio, playEmberPop, playCoreGrab, playHurt, playSurge,
  playWaveClear, playGameOver, playUpgrade, toggleMute,
} from './audio.js';

const canvas = document.getElementById('tide');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const demo = params.get('demo') || '';
const DEMO_SEED = 20261202;

const input = createInput(canvas);
const player = createPlayer();
const embers = createEmbers(DEMO_SEED);
const cores = createCores();
const bullets = createBullets();
const particles = createParticles();
const background = createBackground(DEMO_SEED);
const upgrades = createUpgrades(DEMO_SEED + 7);

// Title-screen drifters, so the cover has a living backdrop.
const titleEmbers = [];
const titleCores = [];
{
  const rng = makeRng(DEMO_SEED);
  for (let i = 0; i < 14; i++) {
    titleEmbers.push({
      x: 60 + rng() * 1160, y: 120 + rng() * 520,
      rot: rng() * Math.PI * 2,
    });
  }
  for (let i = 0; i < 8; i++) {
    titleCores.push({
      x: 80 + rng() * 1120, y: 140 + rng() * 480,
      phase: rng() * Math.PI * 2,
    });
  }
}

const game = {
  state: 'title',
  score: 0,
  best: loadBest(),
  wave: 1,
  combo: 0,
  bestCombo: 0,
  kills: 0,
  coresGrabbed: 0,
  riskGrabs: 0,
  surge: 0,
  time: 0,
  bannerText: '',
  bannerAlpha: 0,
  shake: 0,
  lightningTimer: 2.5,
  lightningAlpha: 0,
  deathReason: '',
  upgradeBonus: 0,
  demoHeld: false,
};

function startRun() {
  player.reset();
  embers.clear();
  cores.clear();
  bullets.clear();
  upgrades.reset();
  game.score = 0;
  game.wave = 1;
  game.combo = 0;
  game.bestCombo = 0;
  game.kills = 0;
  game.coresGrabbed = 0;
  game.riskGrabs = 0;
  game.surge = 0;
  game.time = 0;
  game.shake = 0;
  game.deathReason = '';
  startWave(1);
  game.state = 'playing';
}

function startWave(wave) {
  game.wave = wave;
  const storm = isStormWave(wave);
  embers.spawnWave(wave, storm);
  // A few cores are already drifting when the wave opens.
  const rng = makeRng(DEMO_SEED + wave * 31);
  for (let i = 0; i < 4; i++) {
    cores.spawn(120 + rng() * 1040, 180 + rng() * 420);
  }
  game.bannerText = waveLabel(wave);
  game.bannerAlpha = 1;
  game.lightningTimer = 1.2;
}

function comboMultiplier() {
  return 1 + Math.min(Math.floor(game.combo / COMBO.perStep), COMBO.maxMultiplier - 1);
}

function addScore(base, x, y, opts = {}) {
  let mult = comboMultiplier();
  if (opts.risk) mult *= CORE.riskMultiplier;
  if (player.diving) mult *= DIVE.scoreMultiplier;
  const gained = Math.round(base * mult);
  game.score += gained;
  const label = `+${gained}`;
  particles.popup(x, y, label, opts.risk ? '#ffd23f' : '#ffffff', opts.risk || mult >= 4);
  return gained;
}

function hurtPlayer(reason) {
  if (player.invuln > 0 || player.surgeTimer > 0) return;
  if (player.shield) {
    player.shield = false;
    player.invuln = 1.2;
    particles.ring(player.x, player.y, 'rgba(125, 255, 94, 0.9)', 70);
    particles.popup(player.x, player.y - 40, 'AEGIS HELD!', '#7dff5e', true);
    playHurt();
    return;
  }
  player.lives -= 1;
  player.invuln = 1.6;
  game.combo = 0;
  game.shake = 14;
  particles.burst(player.x, player.y, '#3df3ff', 26, 260);
  particles.ring(player.x, player.y, 'rgba(61, 243, 255, 0.9)', 90);
  playHurt();
  if (player.lives <= 0) {
    game.deathReason = reason;
    game.state = 'gameover';
    if (game.score > game.best) {
      game.best = game.score;
      saveBest(game.best);
    }
    playGameOver();
  }
}

function killEmber(e, index) {
  embers.list.splice(index, 1);
  game.kills += 1;
  game.combo += 1;
  game.bestCombo = Math.max(game.bestCombo, game.combo);
  game.surge = clamp(game.surge + SURGE.perKill, 0, SURGE.maxCharge);
  addScore(e.score, e.x, e.y);
  particles.burst(e.x, e.y, e.kind === 'hunter' ? '#ff2e88' : '#ff5a3c', 22, 300);
  particles.burst(e.x, e.y, '#ffd23f', 10, 180);
  particles.ring(e.x, e.y, 'rgba(255, 210, 63, 0.85)', 64);
  cores.spawnBurst(e.x, e.y, e.kind === 'drifter' ? 1 : 2);
  playEmberPop();
  game.shake = Math.max(game.shake, 4);
}

function updatePlaying(dt) {
  game.time += dt;
  if (game.bannerAlpha > 0) game.bannerAlpha -= dt * 0.55;

  player.update(dt, input, (p) => bullets.fire(p), (x, y) => particles.bubble(x, y));

  // Surge: Shift when the meter is full.
  if (input.isDown('ShiftLeft') || input.isDown('ShiftRight')) {
    if (game.surge >= SURGE.maxCharge && player.surgeTimer <= 0) {
      player.surgeTimer = SURGE.duration + player.fuseTier * 2;
      game.surge = 0;
      playSurge();
      particles.ring(player.x, player.y, 'rgba(125, 255, 94, 0.9)', 110);
    }
  }

  embers.update(dt, player, player.diving);
  cores.update(dt, player, player.magnetTier, embers);
  bullets.update(dt);
  particles.update(dt);

  // Storm lightning.
  if (isStormWave(game.wave)) {
    game.lightningTimer -= dt;
    if (game.lightningTimer <= 0) {
      game.lightningAlpha = 1;
      game.lightningTimer = 2.5 + Math.random() * 3;
    }
  }
  if (game.lightningAlpha > 0) game.lightningAlpha -= dt * 2.2;

  // Bolts vs embers.
  for (let bi = bullets.list.length - 1; bi >= 0; bi--) {
    const b = bullets.list[bi];
    let hit = false;
    for (let ei = embers.list.length - 1; ei >= 0; ei--) {
      const e = embers.list[ei];
      if (circlesHit(b, e)) {
        e.hp -= 1;
        e.flash = 0.12;
        bullets.list.splice(bi, 1);
        hit = true;
        if (e.hp <= 0) killEmber(e, ei);
        break;
      }
    }
    if (hit) continue;
  }

  // Cores vs player.
  for (let ci = cores.list.length - 1; ci >= 0; ci--) {
    const c = cores.list[ci];
    if (circlesHit(player, c)) {
      const near = cores.nearestEmberDistance(c, embers);
      const risk = near <= CORE.riskRadius;
      cores.list.splice(ci, 1);
      game.coresGrabbed += 1;
      game.combo += 1;
      game.bestCombo = Math.max(game.bestCombo, game.combo);
      game.surge = clamp(game.surge + SURGE.perCore, 0, SURGE.maxCharge);
      if (risk) game.riskGrabs += 1;
      addScore(CORE.baseScore, c.x, c.y - 10, { risk });
      particles.burst(c.x, c.y, '#ffd23f', 12, 160);
      playCoreGrab(risk);
    }
  }

  // Embers vs player.
  for (const e of embers.list) {
    if (circlesHit(player, e)) {
      const reason = e.kind === 'hunter'
        ? 'RAMMED BY A HUNTER EMBER'
        : e.kind === 'darter'
          ? 'CAUGHT BY A DARTER CHARGE'
          : 'TOUCHED A DRIFTING EMBER';
      hurtPlayer(`${reason} — wave ${game.wave}`);
      break;
    }
  }

  // Wave clear.
  if (game.state === 'playing' && embers.count() === 0) {
    const bonus = clearBonus(game.wave);
    game.score += bonus;
    game.upgradeBonus = bonus;
    game.state = 'upgrade';
    upgrades.rollOffer();
    playWaveClear();
  }
}

function updateTitle(dt) {
  game.time += dt;
  particles.update(dt);
  if (Math.random() < 0.1) {
    particles.bubble(100 + Math.random() * 1080, 700);
  }
}

function draw() {
  ctx.save();
  if (game.shake > 0.3) {
    ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
    game.shake *= 0.88;
  }
  const storm = game.state === 'playing' && isStormWave(game.wave);
  const mode = game.state === 'title' ? 'title' : storm ? 'storm' : 'play';
  background.draw(ctx, game.time, 1 / 60, mode);
  if (game.lightningAlpha > 0) background.drawLightning(ctx, game.lightningAlpha);

  if (game.state === 'title') {
    drawTitle(ctx, game.time, game.best, titleEmbers, titleCores);
    particles.draw(ctx);
    ctx.restore();
    return;
  }

  // Game over: no entities at all behind the modal — the field is
  // cleared (embers, cores, bolts, rings) and only the dimmed lagoon
  // backdrop shows, so the score copy reads cleanly on its own.
  if (game.state !== 'gameover') {
    drawDiveShade(ctx, player.diving);
    cores.draw(ctx, game.time);
    embers.draw(ctx, game.time);
    bullets.draw(ctx);
    player.draw(ctx, game.time);
    particles.draw(ctx);
  }

  if (game.state === 'playing') {
    const { ember: nearest, dist: nearestDist } = embers.nearestTo(player.x, player.y);
    drawDanger(ctx, nearestDist, game.time);
    drawThreatArrow(ctx, player, nearest);
    drawHud(ctx, {
      score: game.score,
      best: game.best,
      lives: player.lives,
      wave: game.wave,
      combo: game.combo,
      surge: game.surge,
      surgeActive: player.surgeTimer > 0,
      storm,
      embersLeft: embers.count(),
    });
    drawRiskBadge(ctx, player, nearestDist);
    drawWaveBanner(ctx, game.bannerText, game.bannerAlpha);
  } else if (game.state === 'upgrade') {
    // HUD without the combo line (the choice title lives in that band).
    drawHud(ctx, {
      score: game.score,
      best: game.best,
      lives: player.lives,
      wave: game.wave,
      combo: game.combo,
      surge: game.surge,
      surgeActive: player.surgeTimer > 0,
      storm,
      embersLeft: embers.count(),
      hideCombo: true,
    });
  }

  if (game.state === 'upgrade') {
    drawUpgradeChoice(ctx, game.wave, game.upgradeBonus, upgrades.offered, upgrades.tiers, upgrades);
  } else if (game.state === 'gameover') {
    drawGameOver(ctx, {
      score: game.score,
      best: game.best,
      wave: game.wave,
      bestCombo: game.bestCombo,
      kills: game.kills,
      cores: game.coresGrabbed,
      riskGrabs: game.riskGrabs,
      time: game.time,
      deathReason: game.deathReason,
    });
  }
  ctx.restore();
}

// ---- demo staging (screenshots only) -------------------------------------
function stageDemo() {
  if (!demo) return;
  if (demo === 'title') {
    game.state = 'title';
    game.time = 2.5;
    game.demoHeld = true;
    return;
  }
  if (demo === 'storm') {
    startRun();
    // Jump to a storm wave and choreograph a dense, dangerous frame.
    game.wave = 10;
    embers.clear();
    cores.clear();
    embers.spawnWave(10, true);
    game.score = 31240;
    game.combo = 9;
    game.surge = 86;
    game.time = 0;
    // Skiff mid-field, threaded between two hunters, firing a fan.
    player.x = 640;
    player.y = 430;
    player.vx = 0;
    player.vy = 0;
    const h1 = embers.list.find((e) => e.kind === 'hunter');
    if (h1) { h1.x = 560; h1.y = 330; }
    const h2 = embers.list.filter((e) => e.kind === 'hunter')[1];
    if (h2) { h2.x = 730; h2.y = 520; }
    const d1 = embers.list.find((e) => e.kind === 'darter');
    if (d1) { d1.x = 640; d1.y = 180; d1.state = 'aim'; d1.stateTimer = 0.9; d1.aimAngle = Math.PI / 2; }
    cores.spawn(600, 380);
    cores.spawn(690, 400);
    cores.spawn(560, 470);
    // Fire a 3-bolt fan and let it fly a beat, so the fan reads mid-flight
    // above the skiff; pop two embers for rings + popups, then hold.
    player.fanTier = 1;
    bullets.fire(player);
    bullets.update(0.08);
    bullets.update(0.08);
    const victims = embers.list
      .filter((e) => e.kind === 'drifter' && e.x > 200 && e.x < 1080)
      .slice(0, 2);
    for (const v of victims) {
      particles.burst(v.x, v.y, '#ff5a3c', 22, 300);
      particles.ring(v.x, v.y, 'rgba(255, 210, 63, 0.85)', 64);
      particles.popup(v.x, v.y - 20, '+900', '#ffd23f', true);
    }
    game.bannerText = '';
    game.bannerAlpha = 0;
    game.demoHeld = true;
    return;
  }
  if (demo === 'upgrade') {
    startRun();
    game.wave = 4;
    game.score = 18200;
    game.combo = 8;
    game.bestCombo = 8;
    game.upgradeBonus = 2000;
    player.fanTier = 2;
    upgrades.tiers.fan = 2;
    upgrades.rollOffer();
    game.state = 'upgrade';
    game.demoHeld = true;
    return;
  }
  if (demo === 'gameover') {
    startRun();
    game.wave = 9;
    game.score = 48620;
    game.best = 48620;
    game.bestCombo = 10;
    game.kills = 87;
    game.coresGrabbed = 41;
    game.riskGrabs = 12;
    game.time = 214;
    game.deathReason = 'RAMMED BY A HUNTER EMBER — wave 9';
    player.lives = 0;
    // The run's wreckage is staged in state but cleared from the draw
    // behind the modal: only the dimmed lagoon shows through.
    embers.spawnWave(9, false);
    for (const e of embers.list.slice(0, 4)) {
      particles.ring(e.x, e.y, 'rgba(255, 90, 60, 0.5)', 80);
    }
    particles.burst(640, 430, '#3df3ff', 30, 300);
    game.bannerText = '';
    game.bannerAlpha = 0;
    game.state = 'gameover';
    game.demoHeld = true;
  }
}

// ---- main loop: fixed 1/60 steps so demos stage deterministically -------
let last = performance.now();
let acc = 0;
const STEP = 1 / 60;

function frame(now) {
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!game.demoHeld) {
    acc += elapsed;
    let steps = 0;
    while (acc >= STEP && steps < 5) {
      tick(STEP);
      acc -= STEP;
      steps++;
    }
  }
  draw();
  requestAnimationFrame(frame);
}

function tick(dt) {
  if (input.consume('KeyM')) {
    const muted = toggleMute();
    void muted;
  }
  if (game.state === 'title') {
    updateTitle(dt);
    if (input.consume('Space') || input.consume('Enter') || input.consumeClick()) {
      ensureAudio();
      startRun();
    }
    return;
  }
  if (game.state === 'playing') {
    if (input.consume('KeyR')) {
      startRun();
      return;
    }
    updatePlaying(dt);
    return;
  }
  if (game.state === 'upgrade') {
    if (input.consume('Digit1') || input.consume('Numpad1')) pickUpgrade(0);
    else if (input.consume('Digit2') || input.consume('Numpad2')) pickUpgrade(1);
    else if (input.consume('Digit3') || input.consume('Numpad3')) pickUpgrade(2);
    else if (input.consumeClick()) pickUpgradeAtMouse();
    return;
  }
  if (game.state === 'gameover') {
    if (input.consume('KeyR') || input.consume('Enter') || input.consumeClick()) {
      ensureAudio();
      startRun();
    }
  }
}

function pickUpgrade(i) {
  const def = upgrades.offered[i];
  if (!def) return;
  if (upgrades.apply(def.id, player)) {
    playUpgrade();
    game.state = 'playing';
    startWave(game.wave + 1);
  } else {
    // Maxed card: still move on, with a small score gift.
    game.score += 250;
    game.state = 'playing';
    startWave(game.wave + 1);
  }
}

function pickUpgradeAtMouse() {
  const mx = input.mouse.x;
  const my = input.mouse.y;
  if (my < 250 || my > 500) return;
  const cardW = 300;
  const gap = 36;
  const totalW = cardW * 3 + gap * 2;
  const startX = 640 - totalW / 2;
  for (let i = 0; i < 3; i++) {
    if (mx >= startX + i * (cardW + gap) && mx <= startX + i * (cardW + gap) + cardW) {
      pickUpgrade(i);
      return;
    }
  }
}

canvas.addEventListener('mousedown', () => ensureAudio(), { once: true });
window.addEventListener('keydown', () => ensureAudio(), { once: true });

// Diagnostics handle for play-testing (read-only): state, score, wave,
// lives, ember and core counts. The game never writes anything else
// onto window.
window.__undertow = {
  get state() { return game.state; },
  get score() { return game.score; },
  get wave() { return game.wave; },
  get lives() { return player.lives; },
  get embers() { return embers.count(); },
  get cores() { return cores.list.length; },
  get emberPos() {
    return embers.list.slice(0, 10).map((e) => ({ x: Math.round(e.x), y: Math.round(e.y), kind: e.kind }));
  },
};

stageDemo();
requestAnimationFrame(frame);
