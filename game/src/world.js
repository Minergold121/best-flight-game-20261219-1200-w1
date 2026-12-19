// world.js — the Terraced Isles: terrain heightfield, islands, runway, clouds, rings.
// Coordinates are metres: x east, z north, y up. Sea level is y = 0.

export function makeSeededRandom(seed) {
  let s = seed >>> 0;
  return function nextRandom() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Island peaks: [x, z, radius, height, name]. Sawahterra carries the rice terraces,
// Gunung Api is the volcano with the thermal, Kala Bay holds the home strip.
export const ISLANDS = [
  { x: 0, z: 0, r: 1500, h: 150, name: 'Sawahterra', terraces: true },
  { x: -2600, z: 1900, r: 1100, h: 520, name: 'Gunung Api', volcano: true },
  { x: 2500, z: 1500, r: 1200, h: 84, name: 'Kala Bay', strip: true },
  { x: 1900, z: -2100, r: 950, h: 210, name: 'Bukit Angin' },
  { x: -2300, z: -1900, r: 1050, h: 170, name: 'Pulau Kelapa' },
  { x: 300, z: 3400, r: 900, h: 190, name: 'Tanjung Layar' },
  { x: -3600, z: -300, r: 700, h: 130, name: 'Batu Kecil' },
  { x: 3700, z: -600, r: 760, h: 150, name: 'Pulau Pasir' },
];

function islandHeight(isl, x, z) {
  const dx = x - isl.x, dz = z - isl.z;
  const d = Math.sqrt(dx * dx + dz * dz) / isl.r;
  if (d >= 1.35) return -60;
  let h = isl.h * Math.pow(Math.max(0, 1 - d * d), 1.35);
  if (isl.volcano) {
    // Cone with a crater bowl at the summit.
    h = isl.h * Math.max(0, 1 - d * 1.05);
    if (d < 0.16) h -= 90 * (1 - d / 0.16);
  }
  if (isl.strip) {
    // Flatten the Kala Bay plateau so the runway sits level.
    const flat = 30;
    const t = Math.min(1, Math.max(0, (d - 0.58) / 0.34));
    h = flat * (1 - t) + h * t;
  }
  // Gentle rolling detail so slopes never look machined.
  h += 7 * Math.sin(x * 0.004 + z * 0.0021) * Math.cos(z * 0.0034 - x * 0.0016);
  h += 3.5 * Math.sin(x * 0.013) * Math.sin(z * 0.011);
  if (isl.terraces && h > 18 && h < 128) {
    // Quantise Sawahterra's flanks into flooded rice-terrace steps.
    const step = 9;
    const q = Math.floor(h / step) * step;
    h = q + Math.min(step * 0.92, (h - q) * 2.6);
  }
  return h - 14; // sink the rim below the sea so every island has a shoreline
}

export function terrainHeight(x, z) {
  let h = -46; // open-sea floor
  for (const isl of ISLANDS) h = Math.max(h, islandHeight(isl, x, z));
  return h;
}

export function isTerraceBand(x, z, h) {
  const dx = x, dz = z;
  return h > 16 && h < 130 && dx * dx + dz * dz < 1500 * 1500;
}

// The home strip on Kala Bay: a grass-and-gravel runway heading east-west.
export const RUNWAY = { x: 2500, z: 1500, y: 25, heading: Math.PI / 2, length: 620, width: 46 };

export function runwayLocal(x, z) {
  const dx = x - RUNWAY.x, dz = z - RUNWAY.z;
  const along = dx * Math.sin(RUNWAY.heading) + dz * Math.cos(RUNWAY.heading);
  const across = dx * Math.cos(RUNWAY.heading) - dz * Math.sin(RUNWAY.heading);
  return { along, across, onStrip: Math.abs(along) < RUNWAY.length / 2 && Math.abs(across) < RUNWAY.width / 2 };
}

// Seed clouds drift over the dry fields. Flying a ring inside one with a full
// water tank seeds it: the cloud darkens, rains, and the fields below turn green.
export function buildClouds(rand) {
  const spots = [
    [-420, 330, 260], [520, 380, -180], [90, 350, 780], [-780, 400, -620],
    [860, 360, 640], [-150, 420, -980], [1250, 390, -420], [-1250, 370, 420],
    [2050, 410, -1650], [-1980, 395, -1500], [330, 430, 2950], [-2250, 450, 1500],
    [2900, 380, 2300], [1750, 360, 900], [-650, 460, 1250], [640, 440, -1350],
  ];
  return spots.map(([x, y, z], i) => ({
    id: i, x, y, z,
    radius: 190 + rand() * 130,
    puffs: Array.from({ length: 16 }, () => ({
      dx: (rand() - 0.5) * 380, dy: (rand() - 0.5) * 58, dz: (rand() - 0.5) * 220,
      r: 38 + rand() * 58,
    })),
    seeded: 0, // 0 dry, counts up to 1 while it rains
    drift: 2.2 + rand() * 2.4,
  }));
}

// Precision rings for the chain and the storm-heart finale.
export function buildRings() {
  const chain = [
    [-900, 240, 300], [-1450, 300, 850], [-1950, 380, 1350], [-2350, 470, 1750],
    [-2600, 580, 2050], [-2150, 520, 2450], [-1500, 430, 2700],
  ].map(([x, y, z], i) => ({ id: 'chain' + i, x, y, z, r: 42, kind: 'chain', done: false }));
  const heart = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    heart.push({
      id: 'heart' + i, x: 300 + Math.cos(a) * 620, y: 520 + Math.sin(i * 2.1) * 90,
      z: 3400 + Math.sin(a) * 620, r: 46, kind: 'heart', done: false, orbit: a,
    });
  }
  return [...chain, ...heart];
}

// Villages, palms, boats and the lighthouse: set dressing placed once, seeded.
export function buildDressing(rand) {
  const houses = [], palms = [], boats = [];
  const villages = [[-620, 520], [700, -520], [2380, 1180], [-2050, -1650], [1650, -1850]];
  for (const [vx, vz] of villages) {
    for (let i = 0; i < 16; i++) {
      const x = vx + (rand() - 0.5) * 420, z = vz + (rand() - 0.5) * 420;
      const h = terrainHeight(x, z);
      if (h > 4 && h < 90) houses.push({ x, z, y: h, rot: rand() * Math.PI, hue: rand() });
    }
  }
  for (let i = 0; i < 340; i++) {
    const isl = ISLANDS[Math.floor(rand() * ISLANDS.length)];
    const a = rand() * Math.PI * 2, d = isl.r * (0.55 + rand() * 0.42);
    const x = isl.x + Math.cos(a) * d, z = isl.z + Math.sin(a) * d;
    const h = terrainHeight(x, z);
    if (h > 2 && h < 70) palms.push({ x, z, y: h, lean: (rand() - 0.5) * 0.5, s: 0.8 + rand() * 0.7 });
  }
  for (let i = 0; i < 14; i++) {
    const x = (rand() - 0.5) * 7600, z = (rand() - 0.5) * 7600;
    if (terrainHeight(x, z) < -6) boats.push({ x, z, rot: rand() * Math.PI * 2, hue: rand() });
  }
  return { houses, palms, boats, lighthouse: { x: 3350, z: 2050, y: Math.max(6, terrainHeight(3350, 2050)) } };
}

export const WORLD = { name: 'The Terraced Isles', boss: 'BARUNA, the Rain Tyrant', plane: 'Kestrel PK-RAIN' };
