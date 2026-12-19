// main.js — RAINMAKER: Seed the Monsoon. Game loop and rules glue: sorties,
// cloud seeding, ring threading, storm-heart lightning, particles, weather,
// title/pause/end states. Rendering lives in render.js, plane.js and hud.js.
import { makeSeededRandom, buildClouds, buildRings, buildDressing, terrainHeight } from './world.js';
import { freshPlane, stepFlight } from './flight.js';
import { MISSIONS, freshCampaign, noteEvent } from './missions.js';
import { drawWorld, ringTarget } from './render.js';
import { drawKestrel } from './plane.js';
import { drawHud, drawTitle, drawEnd } from './hud.js';
import { makeInput } from './input.js';
import { RainmakerAudio } from './audio.js';
import { applyShotPose } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = makeInput(canvas);
const audio = new RainmakerAudio();
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const rand = makeSeededRandom(20261219);

function freshState() {
  return {
    mode: 'title', t: 0, elapsed: 0, green: 0.12,
    plane: freshPlane(), campaign: freshCampaign(),
    clouds: buildClouds(rand), rings: buildRings(), dressing: buildDressing(rand),
    weather: { wind: { x: 2, z: -1 }, gust: 0.15, storm: 0, lightning: 0, t: 0 },
    particles: [], target: null, banner: '', bannerUntil: 0,
    lightningTimer: 3, stallBeep: 0, wasLanded: false, sprayCooldown: 0,
  };
}
let state = freshState();
if (shotName) {
  state.t = 24.6;
  applyShotPose(state, shotName);
  state.weather.t = state.t;
}

function resize() {
  const dpr = Math.min(1.5, window.devicePixelRatio || 1);
  canvas.width = Math.round(canvas.clientWidth * dpr);
  canvas.height = Math.round(canvas.clientHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

function banner(text, seconds = 3.6) {
  state.banner = text;
  state.bannerUntil = state.t + seconds;
}

function burst(x, y, z, color, n, spread = 26, up = 7) {
  for (let i = 0; i < n; i++) {
    state.particles.push({
      x, y, z, color, r: 2.4 + rand() * 3.4, life: 0.9 + rand() * 0.7,
      vx: (rand() - 0.5) * spread, vy: rand() * up, vz: (rand() - 0.5) * spread,
    });
  }
}

function completeCheck(event) {
  const done = noteEvent(state.campaign, event);
  if (done) {
    banner(done, 5);
    audio.missionFanfare();
    burst(state.plane.x, state.plane.y + 8, state.plane.z, '#ffd34d', 46, 44, 16);
    burst(state.plane.x, state.plane.y + 8, state.plane.z, '#7be0a3', 34, 38, 13);
    if (state.campaign.won) state.mode = 'end';
  }
}

function seedCloud(cloud) {
  const p = state.plane;
  if (p.water < 16) {
    banner('TANK TOO LOW — SKIM THE SEA TO REFILL', 2.6);
    audio.stallBuzzer();
    return;
  }
  p.water -= 16;
  p.spray = 0.9;
  cloud.seeded = 0.12;
  state.campaign.seededTotal += 1;
  state.campaign.score += 150;
  state.green = Math.min(1, 0.12 + state.campaign.seededTotal * 0.09);
  banner(`☁ CLOUD SEEDED — RAIN FALLS · +150 (tank ${Math.round(p.water)}%)`);
  audio.seededChime();
  burst(cloud.x, cloud.y - 34, cloud.z, '#bfe9ff', 40, 90, 4);
  completeCheck('seeded');
}

function threadRing(ring) {
  ring.done = true;
  state.campaign.ringsTotal += 1;
  const pts = ring.kind === 'heart' ? 300 : 200;
  state.campaign.score += pts;
  banner(ring.kind === 'heart'
    ? `💗 STORM-HEART RING SEEDED · +${pts} — BARUNA SHUDDERS`
    : `◎ RING THREADED · +${pts}`);
  audio.ringChime();
  burst(ring.x, ring.y, ring.z, ring.kind === 'heart' ? '#ff9ec0' : '#9be8ff', 34, 52, 10);
  completeCheck(ring.kind);
}

function update(dt) {
  const p = state.plane;
  const mission = MISSIONS[Math.min(state.campaign.mission, MISSIONS.length - 1)];
  state.t += dt;
  state.weather.t = state.t;

  // Weather follows the sortie: the monsoon builds to BARUNA, then eases home.
  const nearBoss = Math.hypot(p.x - 300, p.z - 3400) < 1900;
  const stormGoal = mission.boss || nearBoss ? 0.85 : mission.id === 'monsoon-wall' ? 0.45 : 0.05;
  state.weather.storm += (stormGoal - state.weather.storm) * dt * 0.35;
  state.weather.gust += ((mission.gust ?? 0.2) - state.weather.gust) * dt * 0.5;
  const windSpeed = mission.wind ?? 3;
  state.weather.wind.x = windSpeed * 0.92;
  state.weather.wind.z = -windSpeed * 0.38;

  // Lightning forks near the storm heart; a near strike rattles the hull.
  state.weather.lightning = Math.max(0, state.weather.lightning - dt * 3.2);
  state.lightningTimer -= dt;
  if (state.weather.storm > 0.4 && state.lightningTimer <= 0) {
    state.weather.lightning = 1;
    state.lightningTimer = 1.6 + rand() * 3.4;
    audio.thunder();
    if (nearBoss && Math.hypot(p.x - 300, p.z - 3400) < 780 && state.mode === 'play') {
      p.hull = Math.max(1, p.hull - 4);
      banner('⚡ LIGHTNING GRAZED THE KESTREL — HULL -4', 2.2);
      burst(p.x, p.y, p.z, '#fff3a0', 22, 40, 6);
    }
  }

  // Clouds drift with the monsoon; seeded ones rain, green the fields, fade.
  for (const cloud of state.clouds) {
    cloud.x += (state.weather.wind.x * 0.4 + cloud.drift * 0.3) * dt;
    if (cloud.x > 4600) cloud.x = -4600;
    if (cloud.seeded > 0 && cloud.seeded < 1) cloud.seeded = Math.min(1, cloud.seeded + dt * 0.16);
  }
  // Storm-heart rings orbit BARUNA's core, never sitting still.
  for (const ring of state.rings) {
    if (ring.kind !== 'heart' || ring.done) continue;
    ring.orbit += dt * 0.045;
    ring.x = 300 + Math.cos(ring.orbit) * 620;
    ring.z = 3400 + Math.sin(ring.orbit) * 620;
    ring.y = 520 + Math.sin(state.t * 0.7 + ring.orbit * 3) * 46;
  }

  if (state.mode === 'title') {
    // Attract flight: the Kestrel circles Sawahterra behind the title.
    p.heading += dt * 0.11;
    p.roll = 0.34; p.pitch = 0.03; p.speed = 58; p.throttle = 0.66;
    p.x += Math.sin(p.heading) * p.speed * dt;
    p.z += Math.cos(p.heading) * p.speed * dt;
    p.y = 360 + Math.sin(state.t * 0.4) * 26;
    state.clouds[0].seeded = 0.9;
    state.green = 0.55;
    return;
  }
  if (state.mode !== 'play') return;

  state.elapsed += dt;
  const axes = input.axes();
  if (axes.spray && p.water > 2 && !p.onGround) p.spray = Math.max(p.spray, 0.22);
  stepFlight(p, axes, dt, state.weather);

  if (p.skim) {
    completeCheck('skim');
    if (rand() < 0.55) burst(p.x, 3, p.z, '#e8f8ff', 3, 30, 13);
  }
  if (p.thermal && rand() < 0.3) {
    burst(p.x + (rand() - 0.5) * 160, p.y - 60, p.z + (rand() - 0.5) * 160, '#ffe9a8', 2, 6, 22);
  }
  if (p.stalled) {
    state.stallBeep -= dt;
    if (state.stallBeep <= 0) { audio.stallBuzzer(); state.stallBeep = 0.55; }
  }

  // Seeding: cross a dry cloud's golden ring with water aboard.
  state.sprayCooldown = Math.max(0, state.sprayCooldown - dt);
  for (const cloud of state.clouds) {
    if (cloud.seeded >= 0.15) continue;
    const d = Math.hypot(p.x - cloud.x, p.y - (cloud.y - 30), p.z - cloud.z);
    if (d < 52 && state.sprayCooldown <= 0) {
      state.sprayCooldown = 1.4;
      seedCloud(cloud);
    }
    // Flying through a raining cloud tops the tank up slowly.
    if (cloud.seeded > 0.5 && d < cloud.radius) p.water = Math.min(100, p.water + dt * 6);
  }
  for (const ring of state.rings) {
    if (ring.done) continue;
    const active = (mission.kind === 'chain' && ring.kind === 'chain') ||
      (mission.kind === 'heart' && ring.kind === 'heart');
    if (!active) continue;
    if (Math.hypot(p.x - ring.x, p.y - ring.y, p.z - ring.z) < ring.r * 0.92) threadRing(ring);
  }

  if (p.landed && !state.wasLanded && p.speed < 16) {
    banner('🛬 TOUCHDOWN AT KALA BAY — REFUELLED & PATCHED');
    audio.thud();
    completeCheck('landed');
  }
  state.wasLanded = p.landed && p.speed < 16;

  if (p.crashed) {
    state.mode = 'end';
    audio.thud();
    burst(p.x, Math.max(p.y, terrainHeight(p.x, p.z) + 6), p.z, '#ffb37a', 60, 60, 20);
  }

  // Particles drift, fall a little, and fade.
  for (const pt of state.particles) {
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.z += pt.vz * dt;
    pt.vy -= 5.5 * dt; pt.life -= dt * 0.75;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);

  const raining = state.clouds.some((c) => c.seeded > 0.4 &&
    Math.hypot(p.x - c.x, p.z - c.z) < c.radius * 1.3);
  audio.update(p, raining);
}

function draw() {
  const W = canvas.width, H = canvas.height;
  const mission = MISSIONS[Math.min(state.campaign.mission, MISSIONS.length - 1)];
  state.target = state.mode === 'play'
    ? ringTarget(state.clouds, state.rings, state.plane, mission.kind) : null;
  const camera = drawWorld(ctx, W, H, { ...state, missionKind: mission.kind });
  drawKestrel(ctx, W, H, state.plane, state.t);
  if (state.mode === 'title') drawTitle(ctx, W, H, state);
  else {
    drawHud(ctx, W, H, state, camera);
    if (state.mode === 'pause') {
      ctx.fillStyle = 'rgba(7,32,56,0.45)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 54px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⏸ PAUSED — P TO RESUME', W / 2, H / 2);
    }
    if (state.mode === 'end') drawEnd(ctx, W, H, state);
  }
}

function startGame() {
  const keepT = state.t;
  state = freshState();
  state.t = keepT;
  state.mode = 'play';
  audio.start();
  banner('MISSION 1 · FIRST RAIN — SEED 2 CLOUDS OVER SAWAH TERRA', 4.5);
}

canvas.addEventListener('click', () => {
  if (state.mode === 'title') startGame();
  else audio.start();
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (const code of input.takePressed()) {
    if (code === 'Enter' && state.mode === 'title') startGame();
    else if (code === 'KeyP' && (state.mode === 'play' || state.mode === 'pause')) {
      state.mode = state.mode === 'play' ? 'pause' : 'play';
    } else if (code === 'KeyR' && state.mode !== 'title') startGame();
    else if (code === 'KeyM') banner(audio.toggleMute() ? '🔇 SOUND OFF' : '🔊 SOUND ON', 1.6);
  }
  if (!shotName && state.mode !== 'pause') update(dt);
  else if (shotName) state.weather.t = state.t;
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
