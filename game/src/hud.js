// hud.js — instruments that look flown: compass tape, altitude and speed tapes,
// attitude ball, throttle/fuel/water/hull gauges, mission card, minimap of the
// Terraced Isles, target bracket, warnings and the title/end overlays.
import { ISLANDS, RUNWAY } from './world.js';
import { knots, feet, headingDeg } from './flight.js';
import { MISSIONS, medalFor } from './missions.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const INK = '#0d2b45';

function panel(ctx, x, y, w, h, r = 12) {
  ctx.fillStyle = 'rgba(8,34,58,0.72)';
  ctx.strokeStyle = 'rgba(160,220,255,0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
}
function label(ctx, text, x, y, size = 12, color = '#bfe6ff', align = 'left', weight = 700) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

function drawCompassTape(ctx, W, plane) {
  const w = Math.min(520, W * 0.44), x = W / 2 - w / 2, y = 14;
  panel(ctx, x, y, w, 40, 10);
  const hdg = headingDeg(plane);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 3, y + 3, w - 6, 34, 8); ctx.clip();
  for (let d = -70; d <= 70; d += 5) {
    const deg = ((Math.round(hdg / 5) * 5 + d) % 360 + 360) % 360;
    const px = W / 2 + (deg - hdg + (deg - hdg > 180 ? -360 : deg - hdg < -180 ? 360 : 0)) * (w / 130);
    const major = deg % 30 === 0;
    ctx.strokeStyle = major ? '#ffe9a8' : 'rgba(191,230,255,0.6)';
    ctx.lineWidth = major ? 2.2 : 1.2;
    ctx.beginPath(); ctx.moveTo(px, y + 30); ctx.lineTo(px, y + (major ? 16 : 23)); ctx.stroke();
    if (major) {
      const name = { 0: 'N', 30: '03', 60: '06', 90: 'E', 120: '12', 150: '15', 180: 'S', 210: '21', 240: '24', 270: 'W', 300: '30', 330: '33' }[deg];
      label(ctx, name, px, y + 14, 13, deg % 90 === 0 ? '#ffd34d' : '#eaf6ff', 'center');
    }
  }
  ctx.restore();
  ctx.fillStyle = '#ff5d5d';
  ctx.beginPath();
  ctx.moveTo(W / 2 - 7, y + 2); ctx.lineTo(W / 2 + 7, y + 2); ctx.lineTo(W / 2, y + 13);
  ctx.closePath(); ctx.fill();
  label(ctx, `${String(Math.round(hdg)).padStart(3, '0')}°`, W / 2, y + 52, 15, '#ffffff', 'center', 800);
}

function drawTape(ctx, x, y, h, value, step, title, unit, dangerLow) {
  panel(ctx, x, y, 74, h, 10);
  label(ctx, title, x + 37, y + 19, 12, '#ffd34d', 'center', 800);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 3, y + 24, 68, h - 52, 6); ctx.clip();
  const midY = y + h / 2 + 6;
  for (let i = -6; i <= 6; i++) {
    const v = Math.round(value / step) * step + i * step;
    const py = midY - (v - value) * (h / (step * 9));
    ctx.strokeStyle = 'rgba(191,230,255,0.65)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(x + 46, py); ctx.lineTo(x + 64, py); ctx.stroke();
    label(ctx, String(v), x + 42, py + 4, 12, '#eaf6ff', 'right', 600);
  }
  ctx.restore();
  ctx.fillStyle = dangerLow ? '#ff5d5d' : '#ffb703';
  ctx.beginPath(); ctx.roundRect(x + 8, midY - 14, 58, 28, 7); ctx.fill();
  label(ctx, String(Math.round(value)), x + 37, midY + 6, 17, INK, 'center', 900);
  label(ctx, unit, x + 37, y + h - 9, 11, '#bfe6ff', 'center', 700);
}

function gauge(ctx, x, y, r, frac, title, color, text) {
  ctx.fillStyle = 'rgba(6,26,44,0.9)';
  ctx.strokeStyle = 'rgba(160,220,255,0.6)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.strokeStyle = i >= 8 ? '#ff8a7a' : '#bfe6ff'; ctx.lineWidth = i % 5 === 0 ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - 7), y + Math.sin(a) * (r - 7));
    ctx.lineTo(x + Math.cos(a) * (r - 2), y + Math.sin(a) * (r - 2));
    ctx.stroke();
  }
  const a = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = color; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(a) * (r - 11), y + Math.sin(a) * (r - 11)); ctx.stroke();
  ctx.fillStyle = '#eaf6ff';
  ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
  label(ctx, title, x, y + r * 0.52, 10.5, '#ffd34d', 'center', 800);
  label(ctx, text, x, y + r * 0.52 + 14, 12.5, '#ffffff', 'center', 800);
}

function drawAttitude(ctx, x, y, r, plane) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(-plane.roll);
  const pitchPx = plane.pitch * r * 1.5;
  ctx.fillStyle = '#3f9be0'; ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = '#8a6a48'; ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = '#5da85f'; ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, 7);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.6;
  for (const d of [-30, -15, 15, 30]) {
    const py = pitchPx - d * r * 0.026;
    ctx.beginPath(); ctx.moveTo(-r * 0.34, py); ctx.lineTo(r * 0.34, py); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(160,220,255,0.7)'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.62, y); ctx.lineTo(x - r * 0.2, y); ctx.lineTo(x - r * 0.2, y + 7);
  ctx.moveTo(x + r * 0.62, y); ctx.lineTo(x + r * 0.2, y); ctx.lineTo(x + r * 0.2, y + 7);
  ctx.stroke();
  ctx.fillStyle = '#ffd34d';
  ctx.beginPath(); ctx.arc(x, y, 3.6, 0, Math.PI * 2); ctx.fill();
  label(ctx, 'ATTITUDE', x, y + r + 15, 10.5, '#ffd34d', 'center', 800);
}

function drawMinimap(ctx, W, state) {
  const w = 178, h = 178, x = W - w - 16, y = 66;
  panel(ctx, x, y, w, h, 14);
  label(ctx, 'TERRACED ISLES', x + w / 2, y + 19, 11.5, '#ffd34d', 'center', 800);
  const scale = (w - 24) / 9600;
  const mx = (wx) => x + w / 2 + wx * scale;
  const mz = (wz) => y + h / 2 + 8 - wz * scale;
  ctx.fillStyle = 'rgba(38,110,160,0.55)';
  ctx.beginPath(); ctx.roundRect(x + 8, y + 26, w - 16, h - 34, 10); ctx.fill();
  for (const isl of ISLANDS) {
    ctx.fillStyle = isl.volcano ? '#9a7a68' : isl.terraces ? '#69b96a' : '#7cc47f';
    ctx.beginPath();
    ctx.ellipse(mx(isl.x), mz(isl.z), isl.r * scale, isl.r * scale * 0.92, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(mx(RUNWAY.x - 310), mz(RUNWAY.z)); ctx.lineTo(mx(RUNWAY.x + 310), mz(RUNWAY.z));
  ctx.stroke();
  for (const c of state.clouds) {
    ctx.fillStyle = c.seeded > 0.15 ? '#7be0a3' : '#ffb703';
    ctx.beginPath(); ctx.arc(mx(c.x), mz(c.z), 3.4, 0, Math.PI * 2); ctx.fill();
  }
  if (state.target) {
    ctx.strokeStyle = '#ff5d8f'; ctx.lineWidth = 2;
    const tx = mx(state.target.x), ty = mz(state.target.z);
    ctx.beginPath(); ctx.arc(tx, ty, 8 + Math.sin(state.t * 5) * 2, 0, Math.PI * 2); ctx.stroke();
  }
  const p = state.plane;
  ctx.save();
  ctx.translate(mx(p.x), mz(p.z));
  ctx.rotate(p.heading);
  ctx.fillStyle = '#ffdf5e';
  ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3.4); ctx.lineTo(-6, 7);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  label(ctx, 'N ↑', x + w - 30, y + 19, 11, '#bfe6ff', 'center', 800);
}

function drawMissionCard(ctx, state) {
  const { campaign } = state;
  const m = MISSIONS[Math.min(campaign.mission, MISSIONS.length - 1)];
  const x = 16, y = 66, w = 318;
  panel(ctx, x, y, w, campaign.won ? 86 : 128, 14);
  label(ctx, campaign.won ? '☀ THE MONSOON HAS COME' : m.title, x + 16, y + 27, 16.5, '#ffd34d', 'left', 900);
  ctx.fillStyle = '#eaf6ff';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const words = (campaign.won ? 'Every terrace is green. Free flight — keep seeding, or land at Kala Bay.' : m.brief).split(' ');
  let line = '', ly = y + 49;
  for (const word of words) {
    if (ctx.measureText(line + word).width > w - 32) { ctx.fillText(line, x + 16, ly); ly += 17; line = ''; }
    line += word + ' ';
  }
  ctx.fillText(line, x + 16, ly);
  if (!campaign.won) {
    for (let i = 0; i < m.need; i++) {
      const px = x + 24 + i * 34, py = y + 108;
      ctx.fillStyle = i < campaign.progress ? '#7be0a3' : 'rgba(191,230,255,0.25)';
      ctx.strokeStyle = '#bfe6ff'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(px, py, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      label(ctx, i < campaign.progress ? '✓' : String(i + 1), px, py + 4.5, 12, INK, 'center', 900);
    }
    label(ctx, `+${m.reward} pts`, x + w - 16, y + 113, 14, '#ffe9a8', 'right', 800);
  }
}

export function drawHud(ctx, W, H, state, camera) {
  const { plane, campaign, weather, target, t } = state;
  drawCompassTape(ctx, W, plane);
  drawTape(ctx, 16, H * 0.405, 216, knots(plane.speed), 20, 'SPEED', 'KNOTS', knots(plane.speed) < 58);
  drawTape(ctx, W - 90, H * 0.405, 216, feet(Math.max(0, plane.y)), 500, 'ALTITUDE', 'FEET', plane.y < 90);
  drawMissionCard(ctx, state);
  drawMinimap(ctx, W, state);

  // Score, clock, wind and stores summary, top centre under the compass.
  const mins = Math.floor(state.elapsed / 60), secs = Math.floor(state.elapsed % 60);
  panel(ctx, W / 2 - 238, 66, 476, 34, 10);
  label(ctx, `SCORE ${campaign.score}`, W / 2 - 224, 88, 15, '#ffe9a8', 'left', 900);
  label(ctx, `⏱ ${mins}:${String(secs).padStart(2, '0')}`, W / 2 - 52, 88, 15, '#eaf6ff', 'left', 800);
  label(ctx, `WIND ${Math.round(Math.hypot(weather.wind.x, weather.wind.z) * 1.94)} kt`, W / 2 + 34, 88, 15, '#bfe6ff', 'left', 800);
  label(ctx, `☁ ${campaign.seededTotal} seeded`, W / 2 + 224, 88, 15, '#7be0a3', 'right', 800);

  // Bottom instrument panel.
  const pw = Math.min(760, W * 0.72), px = W / 2 - pw / 2, py = H - 128;
  panel(ctx, px, py, pw, 114, 16);
  drawAttitude(ctx, px + 72, py + 50, 42, plane);
  gauge(ctx, px + 176, py + 50, 40, plane.throttle, 'THROTTLE', '#ffd34d', `${Math.round(plane.throttle * 100)}%`);
  gauge(ctx, px + 272, py + 50, 40, plane.fuel / 100, 'FUEL', plane.fuel < 22 ? '#ff5d5d' : '#ffb703', `${Math.round(plane.fuel)}%`);
  gauge(ctx, px + 368, py + 50, 40, plane.water / 100, 'SEED WATER', '#38c8e8', `${Math.round(plane.water)}%`);
  gauge(ctx, px + 464, py + 50, 40, plane.hull / 100, 'HULL', plane.hull < 35 ? '#ff5d5d' : '#7be0a3', `${Math.round(plane.hull)}%`);
  // Vertical speed + G + tank state readout.
  const rx = px + pw - 128;
  label(ctx, 'VERT SPEED', rx, py + 30, 11, '#ffd34d', 'left', 800);
  label(ctx, `${plane.vy >= 0 ? '▲' : '▼'} ${Math.abs(Math.round(plane.vy * 197))} ft/min`, rx, py + 50, 15, '#ffffff', 'left', 800);
  label(ctx, `G ${plane.gForce.toFixed(1)} · ${plane.onGround ? 'ON GROUND' : plane.skim ? 'SKIMMING!' : plane.thermal ? 'THERMAL LIFT' : 'AIRBORNE'}`, rx, py + 72, 13.5, plane.skim || plane.thermal ? '#7be0a3' : '#bfe6ff', 'left', 800);
  label(ctx, plane.water < 18 ? 'TANK LOW — SKIM THE SEA' : 'TANK READY TO SEED', rx, py + 92, 12.5, plane.water < 18 ? '#ff8a7a' : '#7be0a3', 'left', 800);

  // Target bracket with distance, or an edge arrow when it is off-screen.
  if (target && camera) {
    const p = camera.project(target.x, target.y, target.z);
    const dist = `${(target.dist / 1000).toFixed(1)} km`;
    if (p && p.x > 30 && p.x < W - 30 && p.y > 60 && p.y < H - 150) {
      const r = 30 + Math.sin(t * 5) * 4;
      ctx.strokeStyle = '#ff5d8f'; ctx.lineWidth = 3;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        ctx.beginPath();
        ctx.moveTo(p.x + sx * r, p.y + sy * r - sy * 14);
        ctx.lineTo(p.x + sx * r, p.y + sy * r);
        ctx.lineTo(p.x + sx * r - sx * 14, p.y + sy * r);
        ctx.stroke();
      }
      label(ctx, `${target.label} · ${dist}`, p.x, p.y - r - 10, 14, '#ffffff', 'center', 900);
    } else {
      const ang = Math.atan2(target.x - plane.x, target.z - plane.z) - plane.heading;
      const ex = W / 2 + Math.sin(ang) * (W * 0.36);
      const ey = H * 0.44 - Math.cos(ang) * (H * 0.26);
      ctx.save(); ctx.translate(ex, ey); ctx.rotate(ang);
      ctx.fillStyle = '#ff5d8f';
      ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(13, 12); ctx.lineTo(0, 4); ctx.lineTo(-13, 12);
      ctx.closePath(); ctx.fill(); ctx.restore();
      label(ctx, `${target.label} ${dist}`, ex, ey + 34, 13.5, '#ffffff', 'center', 900);
    }
  }

  // Warnings, stacked where a pilot cannot miss them.
  const warnings = [];
  if (plane.stalled) warnings.push(['⚠ STALL — NOSE DOWN, ADD POWER', '#ff5d5d']);
  if (plane.fuel < 18 && !plane.onGround) warnings.push(['⚠ LOW FUEL — LAND AT KALA BAY', '#ffb703']);
  if (plane.hull < 35) warnings.push(['⚠ HULL CRITICAL', '#ff5d5d']);
  if (plane.y < 70 && plane.vy < -4 && !plane.onGround) warnings.push(['⚠ TERRAIN — PULL UP', '#ff5d5d']);
  warnings.forEach(([text, color], i) => {
    if (Math.sin(t * 7) > -0.55) label(ctx, text, W / 2, H * 0.30 + i * 30, 21, color, 'center', 900);
  });

  if (state.banner && t < state.bannerUntil) {
    panel(ctx, W / 2 - 330, H * 0.252, 660, 52, 14);
    label(ctx, state.banner, W / 2, H * 0.252 + 34, 19, '#ffe9a8', 'center', 900);
  }
  label(ctx, '←→ bank · ↑↓ pitch · W/S throttle · A/D rudder · SPACE spray · C camera · P pause',
    W / 2, H - 8, 12, 'rgba(234,246,255,0.85)', 'center', 600);
}

export function drawTitle(ctx, W, H, state) {
  ctx.fillStyle = 'rgba(7,32,56,0.34)';
  ctx.fillRect(0, 0, W, H);
  const cx = W / 2;
  label(ctx, 'RAINMAKER', cx, H * 0.20, 84, '#ffffff', 'center', 900);
  label(ctx, 'S E E D   T H E   M O N S O N', cx, H * 0.20 + 44, 24, '#ffd34d', 'center', 900);
  label(ctx, 'Fly the seaplane Kestrel PK-RAIN over the Terraced Isles. Seed dry clouds through their',
    cx, H * 0.20 + 84, 17, '#eaf6ff', 'center', 600);
  label(ctx, 'golden rings, skim the sea to refill, ride the volcano thermal — and break BARUNA, the Rain Tyrant.',
    cx, H * 0.20 + 108, 17, '#eaf6ff', 'center', 600);
  const bw = 640, bx = cx - bw / 2, by = H * 0.52;
  panel(ctx, bx, by, bw, 196, 18);
  const rows = [
    ['← →  or mouse', 'bank and turn'], ['↑ ↓', 'pitch (↑ climbs)'],
    ['W / S', 'throttle up / down'], ['A / D', 'rudder'],
    ['SPACE', 'spray seed water'], ['P · R', 'pause · restart sortie'],
  ];
  rows.forEach(([k, v], i) => {
    const col = i % 2, row = Math.floor(i / 2);
    label(ctx, k, bx + 36 + col * 320, by + 42 + row * 38, 16, '#ffd34d', 'left', 900);
    label(ctx, v, bx + 150 + col * 320, by + 42 + row * 38, 15, '#eaf6ff', 'left', 600);
  });
  label(ctx, '6 sorties · fuel, water and hull all matter · land at Kala Bay to refuel and repair',
    cx, by + 168, 14.5, '#bfe6ff', 'center', 700);
  if (Math.sin(state.t * 3.4) > -0.3) {
    label(ctx, '▶  PRESS ENTER OR CLICK TO FLY', cx, by + 248, 25, '#7be0a3', 'center', 900);
  }
}

export function drawEnd(ctx, W, H, state) {
  const { plane, campaign } = state;
  ctx.fillStyle = plane.crashed ? 'rgba(60,16,12,0.45)' : 'rgba(7,44,32,0.42)';
  ctx.fillRect(0, 0, W, H);
  const cx = W / 2;
  label(ctx, plane.crashed ? '💥 DOWN IN THE ISLES' : '☀ THE MONSOON HAS COME',
    cx, H * 0.30, 52, '#ffffff', 'center', 900);
  label(ctx, plane.crashed ? plane.crashReason : 'Every terrace runs green and BARUNA is broken.',
    cx, H * 0.30 + 42, 19, '#ffe9a8', 'center', 700);
  const bw = 520, bx = cx - bw / 2, by = H * 0.44;
  panel(ctx, bx, by, bw, 176, 18);
  const mins = Math.floor(state.elapsed / 60), secs = Math.floor(state.elapsed % 60);
  const rows = [
    ['Score', String(campaign.score)],
    ['Clouds seeded', String(campaign.seededTotal)],
    ['Rings threaded', String(campaign.ringsTotal)],
    ['Sortie time', `${mins}:${String(secs).padStart(2, '0')}`],
    ['Medal', medalFor(campaign.score, state.elapsed)],
  ];
  rows.forEach(([k, v], i) => {
    label(ctx, k, bx + 44, by + 40 + i * 30, 16.5, '#bfe6ff', 'left', 700);
    label(ctx, v, bx + bw - 44, by + 40 + i * 30, 16.5, '#ffffff', 'right', 900);
  });
  label(ctx, 'PRESS R TO FLY AGAIN', cx, by + 228, 22, '#7be0a3', 'center', 900);
}
