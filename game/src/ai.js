// The rival skip. It does not follow a script: for every turn it imagines
// a menu of real curling shots — centre and corner guards, draws to the
// button or behind cover, freezes, take-outs, peels and raises — plays
// each one out in the physics simulation a few times with execution
// error, grades the positions that result, and throws the best of them.
// Club level throws with a looser arm and sometimes picks the second-best
// idea; Pro level is steadier and greedier.

import { SHEET, STONE_R, PHYSICS, WEIGHTS, STONES_PER_END } from './config.js';
import {
  cloneStones, distanceToTee, inFreeGuardZone, inHouse, simulateDelivery,
  stepStones,
} from './physics.js';
import { currentCount, deliveriesMade } from './match.js';

const NOISE = {
  club: { angle: 0.0095, weight: 0.021, samples: 3, greed: 0.55 },
  pro: { angle: 0.0048, weight: 0.011, samples: 5, greed: 0.92 },
};

// How good a position is for `team`, in rough "points" units.
export function evaluatePosition(stones, team, match) {
  const progress = deliveriesMade(match) / (STONES_PER_END * 2);
  const count = currentCount(stones);
  let value = 0;
  const countWeight = 0.35 + 0.8 * progress;
  if (count.team === team) value += count.count * countWeight;
  else if (count.team !== -1) value -= count.count * countWeight;

  for (const s of stones) {
    if (!s.inPlay) continue;
    const mine = s.team === team;
    const sign = mine ? 1 : -1;
    if (inHouse(s)) {
      // Stones near the button are worth more than stones on the edge,
      // and a stone behind the tee is hard to shift.
      value += sign * (0.34 - 0.16 * (distanceToTee(s) / SHEET.houseR));
      if (s.x > SHEET.teeX) value += sign * 0.05;
    } else if (inFreeGuardZone(s)) {
      // Guards protect whatever sits behind them.
      const central = Math.abs(s.y) < 0.8;
      value += sign * (central ? 0.40 : 0.22);
      const behind = stones.some((o) => o.inPlay && o.team === s.team &&
        inHouse(o) && Math.abs(o.y - s.y) < 0.45 && o.x > s.x);
      if (behind) value += sign * 0.24;
    }
  }
  // With the hammer late in a blank end, keeping it blank has value.
  if (match.hammer === team && count.team === -1 && progress > 0.6) value += 0.12;
  return value;
}

// Solve the release angle and speed that stop a stone on a target point,
// by playing the shot on empty ice and correcting from where it ends up.
function solveDraw(target, curl) {
  let speed = Math.sqrt(2 * PHYSICS.friction * Math.max(target.x, 1));
  let angle = Math.atan2(target.y - 0.82 * curl, target.x);
  for (let i = 0; i < 3; i++) {
    const sim = simulateDelivery([], 0, angle, speed, curl);
    const end = sim.delivered;
    angle += Math.atan2(target.y - end.y, target.x);
    speed *= Math.sqrt(Math.max(target.x, 0.5) / Math.max(end.x, 0.5));
  }
  return { angle, speed, curl, target };
}

// Solve the release angle that runs the stone through a target stone's
// centre at a given weight (take-outs, peels, raises).
function solveHit(targetStone, speed, curl) {
  let angle = Math.atan2(targetStone.y - 0.35 * curl, targetStone.x);
  for (let i = 0; i < 3; i++) {
    const sim = simulateDelivery([], 0, angle, speed, curl);
    // Lateral error where the path crosses the target's x.
    let err = targetStone.y;
    for (let p = 1; p < sim.path.length; p++) {
      const a = sim.path[p - 1];
      const b = sim.path[p];
      if (a.x <= targetStone.x && b.x >= targetStone.x && b.x > a.x) {
        const f = (targetStone.x - a.x) / (b.x - a.x);
        err = targetStone.y - (a.y + (b.y - a.y) * f);
        break;
      }
    }
    angle += Math.atan2(err, targetStone.x);
  }
  return { angle, speed, curl, target: { x: targetStone.x, y: targetStone.y } };
}

// The menu of shots worth considering from this position.
function candidateShots(match, team) {
  const stones = match.stones;
  const shots = [];
  const add = (shot, kind) => shots.push({ ...shot, kind });

  // Draws: button, top of the four, back of the four, both sides of the
  // eight, and tucked behind any guard of ours.
  const drawTargets = [
    { x: SHEET.teeX, y: 0 },
    { x: SHEET.teeX - 0.55, y: 0 },
    { x: SHEET.teeX + 0.5, y: 0 },
    { x: SHEET.teeX - 0.2, y: 0.95 },
    { x: SHEET.teeX - 0.2, y: -0.95 },
  ];
  for (const guard of stones) {
    if (guard.inPlay && guard.team === team && inFreeGuardZone(guard)) {
      drawTargets.push({ x: SHEET.teeX - 0.35, y: guard.y });
    }
  }
  for (const target of drawTargets) {
    for (const curl of [-1, 1]) add(solveDraw(target, curl), 'draw');
  }

  // Guards: centre and both corners.
  for (const target of [
    { x: 8.55, y: 0 }, { x: 8.95, y: 0.8 }, { x: 8.95, y: -0.8 }, { x: 9.15, y: 0 },
  ]) {
    for (const curl of [-1, 1]) add(solveDraw(target, curl), 'guard');
  }

  // Freeze onto the opponent's shot stone.
  const count = currentCount(stones);
  if (count.team === 1 - team && count.shot) {
    const s = count.shot;
    for (const curl of [-1, 1]) {
      add(solveDraw({ x: s.x - STONE_R * 2 + 0.02, y: s.y }, curl), 'freeze');
    }
  }

  // Take-outs and peels on opponent stones in the house, peels on guards.
  // Early in the end the free guard zone protects guards, so hitting one
  // then would only lose the delivered stone — do not even consider it.
  const guardsProtected = deliveriesMade(match) <= 3;
  const targets = stones
    .filter((s) => s.inPlay && s.team !== team && (inHouse(s) ||
      (inFreeGuardZone(s) && !guardsProtected)))
    .sort((a, b) => distanceToTee(a) - distanceToTee(b))
    .slice(0, 4);
  for (const target of targets) {
    const curl = target.y >= 0 ? -1 : 1; // curl away from centre after contact
    if (inHouse(target)) {
      add(solveHit(target, WEIGHTS.takeout, curl), 'takeout');
      add(solveHit(target, WEIGHTS.hack + 0.35, curl), 'hitAndStay');
    }
    add(solveHit(target, WEIGHTS.peel, curl), 'peel');
  }

  // Raise one of our guards into the house.
  const ownGuard = stones.find(
    (s) => s.inPlay && s.team === team && inFreeGuardZone(s) && Math.abs(s.y) < 0.9,
  );
  if (ownGuard) add(solveHit(ownGuard, WEIGHTS.hack + 0.2, ownGuard.y >= 0 ? -1 : 1), 'raise');

  return shots;
}

// Pick and throw the AI's shot. Returns the delivery actually made, with
// the intent kept for its sweeping decisions.
export function chooseAiShot(match, team, rng) {
  const noise = NOISE[match.difficulty] || NOISE.club;
  const graded = [];
  for (const shot of candidateShots(match, team)) {
    let total = 0;
    for (let i = 0; i < noise.samples; i++) {
      const angle = shot.angle + rng.gauss(noise.angle);
      const speed = shot.speed * (1 + rng.gauss(noise.weight));
      const sim = simulateDelivery(match.stones, team, angle, speed, shot.curl);
      total += evaluatePosition(sim.stones, team, match);
    }
    graded.push({ shot, value: total / noise.samples });
  }
  // A guard's real worth is the shots it spoils later, which one-ply
  // grading cannot see, so opening guards get a nudge the way a skip
  // would call them: strong early, fading as the end fills up.
  const guardNudge = Math.max(0, 0.34 - 0.055 * deliveriesMade(match));
  for (const entry of graded) {
    if (entry.shot.kind === 'guard') entry.value += guardNudge;
  }
  graded.sort((a, b) => b.value - a.value);
  // Greed: Pro almost always takes the best idea; Club sometimes the
  // second or third, the way a club skip talks themselves into a shot.
  let pick = graded[0];
  if (rng.next() > noise.greed && graded.length > 2) {
    pick = graded[1 + Math.floor(rng.next() * 2)];
  }
  const thrown = {
    angle: pick.shot.angle + rng.gauss(noise.angle),
    speed: pick.shot.speed * (1 + rng.gauss(noise.weight)),
    curl: pick.shot.curl,
    kind: pick.shot.kind,
    target: pick.shot.target,
  };
  return thrown;
}

// Should the AI's sweepers work this stone right now? They judge by where
// the stone is headed: sweep a draw that is coming up short or curling
// wide of its target, and sweep a hit that is drifting off line.
export function aiShouldSweep(match, delivered, intent) {
  if (!delivered.moving || !intent) return false;
  const others = match.stones.filter((s) => s !== delivered);
  const sim = simulateDeliveryFrom(others, delivered);
  const end = sim.delivered;
  const short = intent.target.x - end.x;
  const wide = Math.abs(end.y - intent.target.y);
  if (intent.kind === 'draw' || intent.kind === 'guard' || intent.kind === 'freeze') {
    return short > 0.35 || (wide > 0.4 && delivered.x < SHEET.farHogX + 2);
  }
  // Hits: sweep early only if the line is wandering off the target.
  return delivered.x < intent.target.x - 2.5 && wide > 0.22;
}

// Continue a stone already in flight to rest, for sweeping judgements.
function simulateDeliveryFrom(others, delivered) {
  const sim = cloneStones(others);
  const stone = { ...delivered };
  sim.push(stone);
  let t = 0;
  while (stone.moving && t < 20) {
    stepStones(sim, PHYSICS.step, null);
    t += PHYSICS.step;
  }
  return { stones: sim, delivered: stone };
}
