// flight.js — the Kestrel's flight model: throttle, pitch, bank, stall, gusts,
// thermals, sea-skim refills, fuel, water tank and hull. Pure state, no drawing.
import { terrainHeight, runwayLocal } from './world.js';

export function freshPlane() {
  return {
    x: 1750, y: 320, z: 1500,          // airborne west of Kala Bay, heading east
    heading: Math.PI / 2, pitch: 0, roll: 0,
    speed: 62,                          // metres per second (~120 kt)
    throttle: 0.62, vy: 0,
    fuel: 100, water: 100, hull: 100,
    stalled: false, onGround: false, crashed: false, landed: false,
    skim: 0, thermal: 0, gust: 0, gForce: 1, spray: 0,
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// One physics step. `ctl` holds -1..1 pitch/roll/rudder and throttle nudges.
export function stepFlight(p, ctl, dt, weather) {
  if (p.crashed) return;
  p.throttle = clamp(p.throttle + ctl.throttle * dt * 0.55, 0, 1);
  const authority = clamp(p.speed / 46, 0.25, 1.15); // controls bite with airspeed
  p.roll += (ctl.roll * 1.9 * authority - p.roll * 2.4) * dt;
  p.roll = clamp(p.roll, -1.25, 1.25);
  p.pitch += (ctl.pitch * 0.85 * authority - p.pitch * 1.7) * dt;
  p.pitch = clamp(p.pitch, -0.62, 0.62);

  p.stalled = p.speed < 27 && !p.onGround;
  if (p.stalled) p.pitch = clamp(p.pitch - dt * 0.55, -0.62, 0.62); // nose drops

  // Coordinated turn from bank, plus a whisper of rudder.
  p.heading += (Math.tan(p.roll) * 9.81 / Math.max(24, p.speed) + ctl.rudder * 0.22) * dt;

  // Energy: thrust, drag, and gravity trading speed for height.
  const thrust = p.throttle * 15.5 * (p.fuel > 0 ? 1 : 0);
  const drag = 0.0031 * p.speed * p.speed + Math.abs(p.roll) * 1.7;
  p.speed = clamp(p.speed + (thrust - drag - Math.sin(p.pitch) * 9.81) * dt, 0, 118);
  p.gForce = 1 / Math.max(0.42, Math.cos(p.roll)) + Math.abs(ctl.pitch) * 0.5;

  // Weather: monsoon gusts shove the airframe; the volcano thermal lifts it.
  p.gust = weather.gust * Math.sin(weather.t * 1.7 + p.x * 0.001);
  p.thermal = 0;
  const dvx = p.x + 2600, dvz = p.z - 1900;
  if (dvx * dvx + dvz * dvz < 620 * 620 && p.y < 980) p.thermal = 7.5;
  p.vy = Math.sin(p.pitch) * p.speed * (p.stalled ? 0.35 : 1) + p.thermal
    + p.gust * 2.6 - (p.stalled ? 9 : 0);

  const wind = weather.wind; // {x, z} m/s, the monsoon breathing on the isles
  p.x += (Math.sin(p.heading) * p.speed * Math.cos(p.pitch) + wind.x) * dt;
  p.z += (Math.cos(p.heading) * p.speed * Math.cos(p.pitch) + wind.z) * dt;
  p.y += p.vy * dt;
  p.x = clamp(p.x, -5200, 5200);
  p.z = clamp(p.z, -5200, 5200);
  p.y = Math.min(p.y, 1500);

  // Stores: fuel burns with throttle; spraying seed water drains the tank.
  if (!p.onGround) p.fuel = Math.max(0, p.fuel - dt * (0.16 + p.throttle * 0.5));
  if (p.spray > 0) {
    p.water = Math.max(0, p.water - dt * 26);
    p.spray = Math.max(0, p.spray - dt);
  }

  // Sea-skim: belly within 9 m of open water scoops the tank full again.
  const ground = terrainHeight(p.x, p.z);
  p.skim = 0;
  if (ground < -4 && p.y > 1.5 && p.y < 10 && p.speed > 34) {
    p.skim = 1;
    p.water = Math.min(100, p.water + dt * 34);
    p.hull = Math.max(0, p.hull - dt * 0.55); // spray and chop are not free
  }

  // Touchdown, landing roll, or a crash that reads as what happened.
  const strip = runwayLocal(p.x, p.z);
  const floorY = strip.onStrip ? 27.2 : Math.max(ground, 0) + 2.2;
  p.landed = false;
  if (p.y <= floorY) {
    const gentle = p.vy > -6.5 && Math.abs(p.roll) < 0.34 && p.speed < 72;
    const onWater = ground < -4 && p.speed < 58 && p.vy > -5;
    if (strip.onStrip && gentle) {
      p.y = floorY; p.onGround = true; p.landed = true;
      p.speed = Math.max(0, p.speed - dt * (p.throttle > 0.55 ? -9 : 13));
      if (p.speed > 30 && p.throttle > 0.6) { p.onGround = false; p.y += dt * 4; } // rotate away
      p.fuel = Math.min(100, p.fuel + dt * 7);   // the strip crew refuels and patches
      p.hull = Math.min(100, p.hull + dt * 5);
      p.water = Math.min(100, p.water + dt * 9);
    } else if (onWater && !strip.onStrip) {
      p.y = 2.4; p.onGround = true; p.landed = true; // pontoons settle on the swell
      p.speed = Math.max(0, p.speed - dt * 10);
      p.water = Math.min(100, p.water + dt * 22);
      if (p.throttle > 0.72 && p.speed > 30) { p.onGround = false; p.y += dt * 5; }
    } else if (!p.onGround || p.vy < -7) {
      p.crashed = true;
      p.crashReason = ground < -4 ? 'Ditched too hard on the swell'
        : strip.onStrip ? 'Hard arrival on the Kala Bay strip'
        : 'Flew into the hillside';
      p.hull = 0;
    } else {
      p.y = floorY;
    }
  } else if (p.y > floorY + 6) {
    p.onGround = false;
  }
  if (p.hull <= 0 && !p.crashed) {
    p.crashed = true;
    p.crashReason = 'The airframe gave up';
  }
}

export const knots = (ms) => ms * 1.94384;
export const feet = (m) => m * 3.28084;
export function headingDeg(p) {
  let d = (p.heading * 180) / Math.PI;
  return ((d % 360) + 360) % 360;
}
