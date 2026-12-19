// shots.js — deterministic screenshot poses (?shot=cover|ring|storm|landing).
// Each pose is a real moment of the game set up exactly: same renderer, same
// HUD, same flight state a player would have — only the clock is held still.

export function applyShotPose(state, name) {
  const { plane, campaign, weather } = state;
  state.mode = 'play';
  state.elapsed = 372;
  campaign.score = 2450;
  campaign.seededTotal = 6;
  campaign.ringsTotal = 5;
  state.green = 0.72;
  weather.wind = { x: 5, z: -2 };
  weather.gust = 0.5;
  weather.storm = 0;
  weather.lightning = 0;
  plane.fuel = 68; plane.water = 74; plane.hull = 92;
  plane.throttle = 0.78; plane.speed = 64; plane.spray = 0; plane.skim = 0;

  if (name === 'cover') {
    // Banking onto a golden seed ring over the Sawahterra rice terraces,
    // rain already falling from the last cloud seeded, volcano on the horizon.
    campaign.mission = 2; campaign.progress = 2;
    plane.x = -120; plane.y = 322; plane.z = -330;
    plane.heading = -0.44; plane.pitch = 0.05; plane.roll = 0.40;
    plane.spray = 0.6; plane.water = 58;
    weather.storm = 0.06; weather.gust = 0.4;
    state.banner = '☁ CLOUD SEEDED — RAIN OVER THE TERRACES · +150';
    state.bannerUntil = state.t + 99;
    state.clouds[2].seeded = 1; state.clouds[5].seeded = 0.9; state.clouds[3].seeded = 0.8;
    state.clouds[1].seeded = 0.9; state.clouds[4].seeded = 0.85;
  } else if (name === 'ring') {
    // Lined up on a golden seed ring over the Sawahterra terraces.
    campaign.mission = 0; campaign.progress = 1;
    plane.x = -760; plane.y = 318; plane.z = 60;
    plane.heading = 1.32; plane.pitch = 0.04; plane.roll = 0.30;
    plane.spray = 0.5;
    state.banner = 'CLOUD SEEDED — RAIN OVER SAWAH TERRA +400';
    state.bannerUntil = state.t + 99;
    state.clouds[0].seeded = 0.62; state.clouds[3].seeded = 0.85;
  } else if (name === 'storm') {
    // Inside BARUNA's storm heart, lightning over Tanjung Layar.
    campaign.mission = 4; campaign.progress = 3;
    plane.x = -60; plane.y = 470; plane.z = 2380;
    plane.heading = 0.18; plane.pitch = 0.06; plane.roll = 0.44;
    plane.speed = 71; plane.throttle = 0.9; plane.hull = 81;
    weather.storm = 0.8; weather.gust = 1.0; weather.lightning = 1;
    weather.wind = { x: 11, z: -4 };
    state.banner = '💗 STORM HEART 3 OF 5 — BARUNA RAGES';
    state.bannerUntil = state.t + 99;
    state.clouds[10].seeded = 1; state.clouds[2].seeded = 0.7;
  } else if (name === 'landing') {
    // Short final for Kala Bay 09, strip lights ahead, village below.
    campaign.mission = 5; campaign.progress = 0;
    plane.x = 1700; plane.y = 112; plane.z = 1330;
    plane.heading = Math.PI / 2 - 0.16; plane.pitch = -0.07; plane.roll = -0.14;
    plane.speed = 41; plane.throttle = 0.34; plane.fuel = 31; plane.water = 22;
    weather.wind = { x: 1, z: 2 }; weather.gust = 0.2;
    state.banner = 'KALA BAY 09 · WIND CALM · CLEARED TO LAND';
    state.bannerUntil = state.t + 99;
    state.clouds[12].seeded = 0.9;
  }
  return state;
}
