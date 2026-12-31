// Stone physics: sliding, curling, sweeping and collisions on the ice.
// Pure maths with no DOM access, so the same code drives the live game,
// the aim preview, the AI's shot search and the headless tests.

import { SHEET, STONE_R, PHYSICS } from './config.js';

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++,
    team,
    x, y,
    vx: 0, vy: 0,
    spin: 0,             // rad/s, sign picks the curl direction
    angle: 0,            // handle orientation, for drawing
    inPlay: true,
    moving: false,
    touched: false,      // has made contact during this delivery
  };
}

export function cloneStones(stones) {
  return stones.map((s) => ({ ...s }));
}

export function stoneSpeed(s) {
  return Math.hypot(s.vx, s.vy);
}

export function distanceToTee(s) {
  return Math.hypot(s.x - SHEET.teeX, s.y);
}

// A stone counts in the house if any part of it touches the 12-foot ring.
export function inHouse(s) {
  return s.inPlay && distanceToTee(s) < SHEET.houseR + STONE_R;
}

// Between the far hog line and the house: the free guard zone.
export function inFreeGuardZone(s) {
  return s.inPlay && s.x > SHEET.farHogX && !inHouse(s) && s.x < SHEET.teeX;
}

// Release a stone from the hack. angle is radians off the centre line
// (positive aims toward +y), curl is -1, 0 or +1.
export function deliverStone(stone, angle, speed, curl) {
  stone.x = SHEET.hackX;
  stone.y = 0;
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = curl * PHYSICS.deliverySpin;
  stone.angle = curl >= 0 ? -0.6 : 0.6;
  stone.inPlay = true;
  stone.moving = true;
  stone.touched = false;
}

// Advance every stone by dt. sweepTeam is the team whose sweepers are
// working the delivered stone right now, or -1 for nobody; sweeping only
// helps the stone that was just delivered (the moving one with spin on it
// that belongs to that team and is still short of the house... in practice
// the game passes the delivered stone itself).
// Returns a list of collision events {a, b, strength} for sound and toasts.
export function stepStones(stones, dt, sweptStone) {
  const events = [];
  for (const s of stones) {
    if (!s.inPlay || !s.moving) continue;
    const speed = stoneSpeed(s);
    if (speed <= 0) { s.moving = false; continue; }

    const swept = s === sweptStone;
    const friction = PHYSICS.friction * (swept ? PHYSICS.sweepFriction : 1);
    const curlScale = swept ? PHYSICS.sweepCurl : 1;

    // Curl: sideways acceleration from the spin, growing as the stone
    // slows — the late break every curler plays for.
    const ux = s.vx / speed;
    const uy = s.vy / speed;
    const curlAccel = (PHYSICS.curlK * s.spin * curlScale) / (speed + PHYSICS.curlSoft);
    // Perpendicular to travel; positive spin curls toward the left of travel
    // when viewed from behind the hack, i.e. toward -y for a stone going +x
    // with clockwise spin seen from above. We define spin > 0 = curl to +y
    // (down-screen) so the A/D keys read naturally.
    let ax = -uy * curlAccel;
    let ay = ux * curlAccel;

    // Ice friction opposes travel.
    ax -= ux * friction;
    ay -= uy * friction;

    s.vx += ax * dt;
    s.vy += ay * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt;
    s.spin *= Math.exp(-PHYSICS.spinDecay * dt);

    if (stoneSpeed(s) < PHYSICS.restSpeed) {
      s.vx = 0; s.vy = 0; s.moving = false;
    }
    // Off the sheet sideways or through the back: out of play at once.
    if (Math.abs(s.y) > SHEET.width / 2 + STONE_R * 0.4 || s.x - STONE_R > SHEET.backX) {
      s.inPlay = false;
      s.moving = false;
      s.vx = 0; s.vy = 0;
    }
  }

  // Collisions: equal masses, mostly elastic, a whisper of tangential drag
  // so thin hits still move the target and the shooter rolls off line.
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (!a.inPlay) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (!b.inPlay) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distSq = dx * dx + dy * dy;
      const minDist = STONE_R * 2;
      if (distSq >= minDist * minDist || distSq === 0) continue;
      const dist = Math.sqrt(distSq);
      const nx = dx / dist;
      const ny = dy / dist;
      // Separate the overlap so stones never sit inside each other.
      const push = (minDist - dist) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;

      const rvx = b.vx - a.vx;
      const rvy = b.vy - a.vy;
      const closing = rvx * nx + rvy * ny;
      if (closing >= 0) continue; // already parting
      const impulse = (-(1 + PHYSICS.restitution) * closing) / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      // Tangential grip: a little of the sideways motion transfers, and
      // both stones pick up a touch of spin from the rub.
      const tx = -ny;
      const ty = nx;
      const slide = (rvx * tx + rvy * ty) * PHYSICS.tangentGrip;
      a.vx += slide * tx; a.vy += slide * ty;
      b.vx -= slide * tx; b.vy -= slide * ty;
      a.spin += slide * 0.4;
      b.spin -= slide * 0.4;
      a.moving = stoneSpeed(a) >= PHYSICS.restSpeed;
      b.moving = stoneSpeed(b) >= PHYSICS.restSpeed;
      a.touched = true;
      b.touched = true;
      events.push({ a, b, strength: Math.min(1, Math.abs(closing) / 3) });
    }
  }
  return events;
}

export function anyMoving(stones) {
  return stones.some((s) => s.inPlay && s.moving);
}

// Run a delivery to rest on a cloned set of stones. Used for the aim
// preview and by the AI to grade candidate shots. sweepPlan, if given, is
// called each step with the delivered stone and returns true while the
// sweepers should work. Returns { stones, delivered, path, seconds } where
// path samples the delivered stone's line for drawing.
export function simulateDelivery(stones, team, angle, speed, curl, sweepPlan) {
  const sim = cloneStones(stones);
  const delivered = makeStone(team, SHEET.hackX, 0);
  delivered.id = -1;
  sim.push(delivered);
  deliverStone(delivered, angle, speed, curl);
  const path = [{ x: delivered.x, y: delivered.y }];
  let t = 0;
  let sampleAt = 0;
  while (anyMoving(sim) && t < 30) {
    const swept = sweepPlan && sweepPlan(delivered, t) ? delivered : null;
    stepStones(sim, PHYSICS.step, swept);
    t += PHYSICS.step;
    if (t >= sampleAt) {
      path.push({ x: delivered.x, y: delivered.y });
      sampleAt = t + 0.12;
    }
  }
  path.push({ x: delivered.x, y: delivered.y });
  return { stones: sim, delivered, path, seconds: t };
}
