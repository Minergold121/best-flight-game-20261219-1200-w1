// render.js — a software-projected 3D view of the Terraced Isles on a 2D canvas:
// sky and sun, heightfield terrain with rice terraces, sea, runway, villages,
// palms, boats, seed clouds with rain, glowing rings and BARUNA's lightning.
import { terrainHeight, isTerraceBand, RUNWAY } from './world.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const mix = (a, b, t) => a + (b - a) * t;
function mixColor(c1, c2, t) {
  return `rgb(${Math.round(mix(c1[0], c2[0], t))},${Math.round(mix(c1[1], c2[1], t))},${Math.round(mix(c1[2], c2[2], t))})`;
}

// Chase camera behind and above the Kestrel, rolled with the airframe.
export function makeCamera(plane, W, H) {
  const back = 42, up = 12.5;
  const fx = Math.sin(plane.heading) * Math.cos(plane.pitch);
  const fz = Math.cos(plane.heading) * Math.cos(plane.pitch);
  const fy = Math.sin(plane.pitch);
  const cam = { x: plane.x - fx * back, y: plane.y - fy * back + up, z: plane.z - fz * back };
  // Basis: forward, right (rolled), up (rolled).
  let rx = Math.cos(plane.heading), rz = -Math.sin(plane.heading);
  const cr = Math.cos(plane.roll * 0.72), sr = Math.sin(plane.roll * 0.72);
  const right = { x: rx * cr, y: sr, z: rz * cr };
  const upv = { x: -rx * sr, y: cr, z: -rz * sr };
  const focal = H * 1.12;
  function project(x, y, z) {
    const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
    const depth = dx * fx + dy * fy + dz * fz;
    if (depth < 4) return null;
    const sx = dx * right.x + dy * right.y + dz * right.z;
    const sy = dx * upv.x + dy * upv.y + dz * upv.z;
    return { x: W / 2 + (sx / depth) * focal, y: H * 0.46 - (sy / depth) * focal, depth, scale: focal / depth };
  }
  return { cam, project, focal, forward: { x: fx, y: fy, z: fz } };
}

function drawSky(ctx, W, H, plane, weather) {
  const storm = weather.storm; // 0 bright day .. 1 BARUNA's heart
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, mixColor([38, 116, 214], [52, 74, 128], storm));
  g.addColorStop(0.42, mixColor([110, 186, 240], [104, 124, 168], storm));
  g.addColorStop(0.62, mixColor([196, 234, 252], [168, 184, 205], storm));
  g.addColorStop(1, mixColor([255, 243, 205], [214, 205, 190], storm));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Sun, placed by heading so it sweeps as you turn.
  const sunA = ((2.25 - plane.heading) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
  const sx = W / 2 + Math.sin(sunA) * W * 0.85;
  const sy = H * 0.16 + plane.pitch * H * 0.7;
  if (sx > -160 && sx < W + 160) {
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 190);
    glow.addColorStop(0, 'rgba(255,252,220,0.95)');
    glow.addColorStop(0.18, 'rgba(255,238,170,0.55)');
    glow.addColorStop(1, 'rgba(255,238,170,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 200, sy - 200, 400, 400);
    ctx.fillStyle = '#fffbe8';
    ctx.beginPath(); ctx.arc(sx, sy, 30, 0, Math.PI * 2); ctx.fill();
  }
  // High cirrus streaks.
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 5; ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 317 + weather.t * 6) % (W + 420)) - 210;
    const cy = 36 + i * 26 + Math.sin(i * 2.4) * 12;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + 150 + i * 22, cy - 7); ctx.stroke();
  }
}

function terrainColor(h, slope, x, z, green, depth) {
  let c;
  if (h < 1.5) c = [26, 128, 178];                                    // lagoon shallows
  else if (h < 5) c = [238, 220, 168];                                // sand
  else if (isTerraceBand(x, z, h)) {
    const band = Math.floor(h / 9) % 3;
    const dry = [[196, 178, 92], [176, 164, 78], [210, 190, 110]][band];
    const wet = [[86, 178, 92], [58, 156, 96], [128, 204, 110]][band];
    c = [mix(dry[0], wet[0], green), mix(dry[1], wet[1], green), mix(dry[2], wet[2], green)];
    if (band === 0 && green > 0.25) c = [150, 214, 220];             // flooded paddy mirror
  } else if (h < 90) c = [mix(150, 74, green), mix(168, 168, green), mix(84, 78, green)];
  else if (h < 240) c = [72, 148, 84];
  else if (h < 400) c = [96, 128, 92];
  else if (h < 470) c = [128, 116, 104];                              // volcano rock
  else c = [92, 84, 88];                                              // crater rim
  const shade = clamp(1 - slope * 0.55, 0.55, 1.08);
  const fog = clamp((depth - 1900) / 3400, 0, 0.78);
  return mixColor([c[0] * shade, c[1] * shade, c[2] * shade], [196, 232, 250], fog);
}

function drawTerrain(ctx, W, H, camera, plane, green) {
  // Far sea sheet so the horizon is water, not sky.
  const far = [[-9500, -9500], [9500, -9500], [9500, 9500], [-9500, 9500]]
    .map(([x, z]) => camera.project(plane.x + x, 0, plane.z + z));
  if (far.every(Boolean)) {
    const g = ctx.createLinearGradient(0, H * 0.4, 0, H);
    g.addColorStop(0, '#7cc4e8'); g.addColorStop(0.5, '#2f96c8'); g.addColorStop(1, '#17719f');
    ctx.fillStyle = g;
    ctx.beginPath();
    far.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath(); ctx.fill();
  }
  const N = 54, step = 102;
  const cx = Math.round(plane.x / step) * step, cz = Math.round(plane.z / step) * step;
  const heights = new Float32Array((N + 1) * (N + 1));
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    heights[j * (N + 1) + i] = terrainHeight(cx + (i - N / 2) * step, cz + (j - N / 2) * step);
  }
  const quads = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x0 = cx + (i - N / 2) * step, z0 = cz + (j - N / 2) * step;
    const h00 = heights[j * (N + 1) + i], h10 = heights[j * (N + 1) + i + 1];
    const h01 = heights[(j + 1) * (N + 1) + i], h11 = heights[(j + 1) * (N + 1) + i + 1];
    const pts = [
      camera.project(x0, Math.max(h00, 0), z0),
      camera.project(x0 + step, Math.max(h10, 0), z0),
      camera.project(x0 + step, Math.max(h11, 0), z0 + step),
      camera.project(x0, Math.max(h01, 0), z0 + step),
    ];
    if (pts.some((p) => !p)) continue;
    const depth = (pts[0].depth + pts[2].depth) / 2;
    if (depth > 5600) continue;
    const hAvg = (h00 + h10 + h01 + h11) / 4;
    const slope = Math.min(1.4, (Math.abs(h10 - h00) + Math.abs(h01 - h00)) / step);
    const vary = 0.94 + 0.1 * Math.abs(Math.sin(i * 12.9898 + j * 78.233));
    quads.push({ pts, depth, color: terrainColor(hAvg, slope * vary, x0 + step / 2, z0 + step / 2, green, depth), sea: hAvg < 1.5 });
  }
  quads.sort((a, b) => b.depth - a.depth);
  for (const q of quads) {
    ctx.fillStyle = q.color;
    ctx.strokeStyle = q.color;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    q.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath(); ctx.fill(); ctx.stroke();
    if (q.sea && q.depth < 1100 && ((Math.sin(q.pts[0].x * 12.9898 + q.pts[0].y * 78.233) * 43758.5) % 1 > 0.86)) {
      ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(q.pts[0].x + 6, (q.pts[0].y + q.pts[2].y) / 2);
      ctx.lineTo(q.pts[1].x - 6, (q.pts[1].y + q.pts[3].y) / 2);
      ctx.stroke();
    }
  }
}

function drawRunway(ctx, camera) {
  const { x, z, y, heading, length, width } = RUNWAY;
  const fx = Math.sin(heading), fz = Math.cos(heading);
  const rx = Math.cos(heading), rz = -Math.sin(heading);
  const corner = (along, across) => camera.project(x + fx * along + rx * across, y, z + fz * along + rz * across);
  const quad = [corner(-length / 2, -width / 2), corner(length / 2, -width / 2),
    corner(length / 2, width / 2), corner(-length / 2, width / 2)];
  if (quad.some((p) => !p)) return;
  ctx.fillStyle = '#5d6670';
  ctx.beginPath(); quad.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath(); ctx.fill();
  // Threshold bars, centreline dashes and edge lights.
  ctx.fillStyle = '#ffffff';
  for (let i = -3; i <= 3; i++) {
    const a = corner(-length / 2 + 16, i * 4.4), b = corner(-length / 2 + 44, i * 4.4);
    if (a && b) { ctx.lineWidth = Math.max(1, a.scale * 2.2); ctx.strokeStyle = '#fff';
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  }
  for (let d = -length / 2 + 70; d < length / 2 - 40; d += 62) {
    const a = corner(d, 0), b = corner(d + 30, 0);
    if (a && b) { ctx.lineWidth = Math.max(1, a.scale * 1.6); ctx.strokeStyle = '#ffe9a8';
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  }
  for (let d = -length / 2; d <= length / 2; d += 52) {
    for (const side of [-width / 2 - 3, width / 2 + 3]) {
      const p = corner(d, side);
      if (p) { ctx.fillStyle = '#ffd34d'; ctx.beginPath();
        ctx.arc(p.x, p.y, clamp(p.scale * 1.5, 1, 5), 0, Math.PI * 2); ctx.fill(); }
    }
  }
  const label = corner(-length / 2 - 60, 0);
  if (label && label.depth < 2600) {
    ctx.fillStyle = 'rgba(10,40,70,0.85)';
    ctx.font = `700 ${clamp(label.scale * 15, 11, 30)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('KALA BAY 09', label.x, label.y);
  }
}

function drawDressing(ctx, camera, dressing, t) {
  const items = [];
  for (const hse of dressing.houses) items.push({ kind: 'house', ...hse });
  for (const p of dressing.palms) items.push({ kind: 'palm', ...p });
  for (const b of dressing.boats) items.push({ kind: 'boat', ...b, y: 0 });
  const drawn = items.map((it) => ({ it, p: camera.project(it.x, it.y, it.z) }))
    .filter((d) => d.p && d.p.depth < 3400).sort((a, b) => b.p.depth - a.p.depth);
  for (const { it, p } of drawn) {
    const s = p.scale;
    if (it.kind === 'house') {
      const w = 15 * s, h = 10 * s;
      if (w < 1.2) continue;
      ctx.fillStyle = ['#fff3da', '#ffe3c2', '#e8f4ff', '#ffe9ec'][Math.floor(it.hue * 4)];
      ctx.fillRect(p.x - w / 2, p.y - h, w, h);
      ctx.fillStyle = ['#c94f38', '#a03d2e', '#7a4a2b'][Math.floor(it.hue * 3)];
      ctx.beginPath();
      ctx.moveTo(p.x - w * 0.62, p.y - h); ctx.lineTo(p.x, p.y - h - 7 * s);
      ctx.lineTo(p.x + w * 0.62, p.y - h); ctx.closePath(); ctx.fill();
    } else if (it.kind === 'palm') {
      const h = 17 * s * it.s;
      if (h < 2) continue;
      ctx.strokeStyle = '#7a5a38'; ctx.lineWidth = Math.max(1, 1.6 * s);
      ctx.beginPath(); ctx.moveTo(p.x, p.y);
      ctx.quadraticCurveTo(p.x + it.lean * h * 0.4, p.y - h * 0.6, p.x + it.lean * h, p.y - h);
      ctx.stroke();
      ctx.strokeStyle = '#2e9e57'; ctx.lineWidth = Math.max(1, 1.7 * s);
      const tx = p.x + it.lean * h, ty = p.y - h;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI - 0.2;
        ctx.beginPath(); ctx.moveTo(tx, ty);
        ctx.quadraticCurveTo(tx + Math.cos(a) * 9 * s, ty - Math.sin(a) * 6 * s - 2 * s,
          tx + Math.cos(a) * 13 * s, ty - Math.sin(a) * 3 * s + 4 * s);
        ctx.stroke();
      }
    } else {
      const w = 26 * s;
      if (w < 2) continue;
      ctx.fillStyle = ['#e4572e', '#2e86ab', '#f2b134'][Math.floor(it.hue * 3)];
      ctx.beginPath();
      ctx.moveTo(p.x - w / 2, p.y); ctx.lineTo(p.x + w / 2, p.y);
      ctx.lineTo(p.x + w * 0.34, p.y + 5 * s); ctx.lineTo(p.x - w * 0.34, p.y + 5 * s);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 1); ctx.lineTo(p.x, p.y - 17 * s); ctx.lineTo(p.x + 11 * s, p.y - 1);
      ctx.closePath(); ctx.fill();
    }
  }
  // Lighthouse on the point, striped and blinking.
  const lh = dressing.lighthouse;
  const p = camera.project(lh.x, lh.y, lh.z);
  if (p && p.depth < 4200) {
    const h = 46 * p.scale, w = 11 * p.scale;
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 ? '#e4572e' : '#ffffff';
      ctx.fillRect(p.x - w / 2 + i * w * 0.05, p.y - h + (i * h) / 4, w - i * w * 0.1, h / 4);
    }
    ctx.fillStyle = '#243447';
    ctx.fillRect(p.x - w * 0.42, p.y - h - 8 * p.scale, w * 0.84, 8 * p.scale);
    if (Math.sin(t * 2.2) > 0.55) {
      const glow = ctx.createRadialGradient(p.x, p.y - h, 2, p.x, p.y - h, 60 * p.scale);
      glow.addColorStop(0, 'rgba(255,240,170,0.9)'); glow.addColorStop(1, 'rgba(255,240,170,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(p.x - 60 * p.scale, p.y - h - 60 * p.scale, 120 * p.scale, 120 * p.scale);
    }
  }
}

export function ringTarget(clouds, rings, plane, missionKind) {
  // The next thing worth flying at, for the HUD bracket and guidance arrow.
  let best = null, bestD = Infinity;
  const consider = (x, y, z, label) => {
    const d = Math.hypot(x - plane.x, y - plane.y, z - plane.z);
    if (d < bestD) { bestD = d; best = { x, y, z, label, dist: d }; }
  };
  if (missionKind === 'chain') rings.filter((r) => r.kind === 'chain' && !r.done)
    .slice(0, 1).forEach((r) => consider(r.x, r.y, r.z, 'RING'));
  else if (missionKind === 'heart') rings.filter((r) => r.kind === 'heart' && !r.done)
    .forEach((r) => consider(r.x, r.y, r.z, 'STORM HEART'));
  else if (missionKind === 'land') consider(RUNWAY.x - 320, RUNWAY.y + 26, RUNWAY.z, 'KALA BAY 09');
  else clouds.filter((c) => c.seeded < 0.15).forEach((c) => consider(c.x, c.y - 26, c.z, 'SEED CLOUD'));
  return best;
}

function drawRing(ctx, camera, x, y, z, r, color, t, done) {
  const c = camera.project(x, y, z);
  if (!c || c.depth > 5200) return;
  const rad = r * c.scale;
  if (rad < 3) return;
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.globalAlpha = done ? 0.25 : 1;
  const pulse = 1 + Math.sin(t * 4) * 0.035;
  ctx.strokeStyle = color;
  ctx.lineWidth = clamp(rad * 0.09, 2, 13);
  ctx.shadowColor = color; ctx.shadowBlur = done ? 0 : 18;
  ctx.beginPath(); ctx.arc(0, 0, rad * pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = clamp(rad * 0.035, 1, 5);
  ctx.setLineDash([rad * 0.32, rad * 0.2]);
  ctx.lineDashOffset = -t * rad * 0.9;
  ctx.beginPath(); ctx.arc(0, 0, rad * 0.9 * pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = done ? 'rgba(120,220,150,0.10)' : 'rgba(255,230,150,0.13)';
  ctx.beginPath(); ctx.arc(0, 0, rad * 0.9, 0, Math.PI * 2); ctx.fill();
  // Four chevrons pointing pilots through the middle.
  ctx.fillStyle = color;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + t * 0.7;
    const cx = Math.cos(a) * rad * 1.14, cy = Math.sin(a) * rad * 1.14;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a + 2.5) * rad * 0.16, cy + Math.sin(a + 2.5) * rad * 0.16);
    ctx.lineTo(cx + Math.cos(a - 2.5) * rad * 0.16, cy + Math.sin(a - 2.5) * rad * 0.16);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawCloudsAndRings(ctx, camera, state) {
  const { clouds, rings, t, missionKind } = state;
  const sorted = [...clouds].map((c) => ({ c, p: camera.project(c.x, c.y, c.z) }))
    .filter((d) => d.p && d.p.depth < 6800).sort((a, b) => b.p.depth - a.p.depth);
  for (const { c } of sorted) {
    // Rain shaft first, so puffs cap it.
    if (c.seeded > 0.03) {
      const top = camera.project(c.x, c.y - 30, c.z);
      const bot = camera.project(c.x, Math.max(4, terrainHeight(c.x, c.z)), c.z);
      if (top && bot) {
        const w = c.radius * 1.25 * top.scale;
        const g = ctx.createLinearGradient(0, top.y, 0, bot.y);
        g.addColorStop(0, `rgba(90,140,190,${0.34 * c.seeded})`);
        g.addColorStop(1, `rgba(120,200,160,${0.10 * c.seeded})`);
        ctx.fillStyle = g;
        ctx.fillRect(top.x - w / 2, top.y, w, bot.y - top.y);
        ctx.strokeStyle = `rgba(210,240,255,${0.65 * c.seeded})`;
        ctx.lineWidth = 1.4;
        for (let i = 0; i < 26; i++) {
          const rx = top.x - w / 2 + ((i * 73 + t * 40) % Math.max(8, w));
          const ry = top.y + ((i * 131 + t * 620) % Math.max(10, bot.y - top.y));
          ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 3, ry + 15); ctx.stroke();
        }
      }
    }
    const puffs = c.puffs.map((pf) => ({ pf, p: camera.project(c.x + pf.dx, c.y + pf.dy, c.z + pf.dz) }))
      .filter((d) => d.p).sort((a, b) => b.p.depth - a.p.depth);
    for (const { pf, p } of puffs) {
      const r = pf.r * p.scale;
      if (r < 2) continue;
      const dark = c.seeded * 0.72;
      const g = ctx.createRadialGradient(p.x - r * 0.3, p.y - r * 0.42, r * 0.1, p.x, p.y, r);
      g.addColorStop(0, mixColor([255, 255, 255], [168, 182, 205], dark));
      g.addColorStop(0.72, mixColor([238, 248, 255], [104, 122, 156], dark));
      g.addColorStop(1, mixColor([205, 228, 248], [74, 92, 128], dark));
      ctx.globalAlpha = 0.94;
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 1.28, r * 0.72, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    // The seed ring hangs under every dry cloud, gold and unmissable.
    if (c.seeded < 0.15) drawRing(ctx, camera, c.x, c.y - 30, c.z, 44, '#ffb703', t, false);
    else if (c.seeded < 0.95) drawRing(ctx, camera, c.x, c.y - 30, c.z, 44, '#7be0a3', t, true);
  }
  for (const r of rings) {
    const active = (missionKind === 'chain' && r.kind === 'chain') ||
      (missionKind === 'heart' && r.kind === 'heart');
    if (!active) continue;
    drawRing(ctx, camera, r.x, r.y, r.z, r.r,
      r.kind === 'heart' ? '#ff5d8f' : '#22c3ee', t, r.done);
  }
}

function drawStorm(ctx, camera, state) {
  const { weather, t, plane } = state;
  if (weather.storm < 0.25) return;
  // BARUNA's heart: a towering anvil over Tanjung Layar.
  const cx = 300, cz = 3400;
  for (let i = 0; i < 22; i++) {
    const a = i * 2.39996, d = (i % 7) * 95;
    const p = camera.project(cx + Math.cos(a) * d, 640 + (i % 5) * 58, cz + Math.sin(a) * d);
    if (!p) continue;
    const r = (118 - (i % 5) * 11) * p.scale;
    const g = ctx.createRadialGradient(p.x, p.y - r * 0.3, r * 0.1, p.x, p.y, r);
    g.addColorStop(0, 'rgba(196,208,230,0.96)');
    g.addColorStop(0.7, 'rgba(104,120,158,0.96)');
    g.addColorStop(1, 'rgba(58,70,104,0.96)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 1.35, r * 0.66, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Lightning forks, seeded by the clock so screenshots can catch one.
  const flash = weather.lightning;
  if (flash > 0.02) {
    ctx.save();
    ctx.globalAlpha = clamp(flash, 0, 1);
    ctx.strokeStyle = '#fff7ae'; ctx.lineWidth = 3.4; ctx.shadowColor = '#ffe45e'; ctx.shadowBlur = 16;
    const top = camera.project(cx + 120, 640, cz - 60);
    const bot = camera.project(cx + 40, 190, cz + 30);
    if (top && bot) {
      ctx.beginPath(); ctx.moveTo(top.x, top.y);
      const segs = 9;
      for (let i = 1; i <= segs; i++) {
        const f = i / segs;
        ctx.lineTo(mix(top.x, bot.x, f) + Math.sin(i * 12.9898) * 34 * (1 - f),
          mix(top.y, bot.y, f));
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  // Rain streaks whipping past the canopy in the gust front.
  if (weather.gust > 0.55) {
    ctx.strokeStyle = 'rgba(220,242,255,0.5)'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 60; i++) {
      const x = ((i * 211 + t * 900) % 1400) - 60;
      const y = ((i * 167 + t * 1250) % 760) - 20;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 14 - weather.wind.x, y + 30); ctx.stroke();
    }
  }
  void plane;
}

function drawBirds(ctx, camera, t) {
  ctx.strokeStyle = 'rgba(30,50,80,0.75)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const a = t * 0.05 + i * 0.7;
    const p = camera.project(Math.cos(a) * 900 - 400, 300 + Math.sin(t + i) * 22, Math.sin(a) * 900 + 600);
    if (!p || p.depth > 2600) continue;
    const w = clamp(9 * p.scale, 3, 16), flap = Math.sin(t * 9 + i * 1.7) * w * 0.45;
    ctx.beginPath();
    ctx.moveTo(p.x - w, p.y - flap); ctx.quadraticCurveTo(p.x, p.y + w * 0.3, p.x, p.y);
    ctx.quadraticCurveTo(p.x, p.y + w * 0.3, p.x + w, p.y - flap);
    ctx.stroke();
  }
}

function drawParticles(ctx, camera, particles) {
  for (const pt of particles) {
    const p = camera.project(pt.x, pt.y, pt.z);
    if (!p) continue;
    const r = clamp(pt.r * p.scale, 0.7, 26);
    ctx.globalAlpha = clamp(pt.life, 0, 1) * 0.8;
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// The whole 3D scene. The aircraft and instruments are drawn over this.
export function drawWorld(ctx, W, H, state) {
  const camera = makeCamera(state.plane, W, H);
  drawSky(ctx, W, H, state.plane, state.weather);
  drawTerrain(ctx, W, H, camera, state.plane, state.green);
  drawRunway(ctx, camera);
  drawDressing(ctx, camera, state.dressing, state.t);
  drawStorm(ctx, camera, state);
  drawCloudsAndRings(ctx, camera, state);
  drawBirds(ctx, camera, state.t);
  drawParticles(ctx, camera, state.particles);
  return camera;
}
