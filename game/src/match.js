// Match flow and the rules of the game: ends, hammer, scoring, the hog
// line and the free guard zone. No DOM here either — the renderer and the
// input layer read this state, the AI plans against it.

import { SHEET, STONE_R, STONES_PER_END } from './config.js';
import { cloneStones, distanceToTee, inFreeGuardZone, inHouse } from './physics.js';

export function makeMatch(options) {
  return {
    endsTotal: options.ends,
    difficulty: options.difficulty,      // 'club' | 'pro'
    demo: !!options.demo,                // AI plays both sides
    end: 1,
    scores: [[], []],                    // points per end, per team
    totals: [0, 0],
    hammer: 0,                           // team with last stone this end
    stones: [],                          // stones on the sheet this end
    thrown: [0, 0],                      // deliveries made this end
    turn: 1,                             // team to throw (non-hammer first)
    phase: 'aim',                        // aim | sliding | endSummary | matchOver
    lastShot: null,                      // description for toasts
    winner: -1,
  };
}

export function stonesLeft(match, team) {
  return STONES_PER_END - match.thrown[team];
}

export function deliveriesMade(match) {
  return match.thrown[0] + match.thrown[1];
}

// Who is counting right now, and for how many, if the end stopped here.
export function currentCount(stones) {
  const inPlay = stones.filter((s) => s.inPlay && inHouse(s));
  if (inPlay.length === 0) return { team: -1, count: 0, shot: null };
  const ranked = [...inPlay].sort((a, b) => distanceToTee(a) - distanceToTee(b));
  const shot = ranked[0];
  let count = 0;
  for (const s of ranked) {
    if (s.team !== shot.team) break;
    count++;
  }
  return { team: shot.team, count, shot };
}

// Snapshot taken just before a delivery, for the free-guard-zone ruling.
export function snapshotBeforeDelivery(match) {
  return {
    stones: cloneStones(match.stones),
    guardIds: match.stones
      .filter((s) => s.team !== match.turn && inFreeGuardZone(s))
      .map((s) => s.id),
  };
}

// Settle a delivery once every stone is at rest. Applies the hog line and
// the free guard zone, works out what the shot achieved, and moves the
// match on. Returns a result describing the shot for the toast line.
export function settleDelivery(match, delivered, snapshot) {
  const result = { kind: 'quiet', text: '' };
  const wasInHouseBefore = snapshot.stones.filter((s) => s.inPlay && inHouse(s));
  const countBefore = currentCount(snapshot.stones);

  // Free guard zone: until the fifth stone of the end, an opponent guard
  // may not be removed from play. Offending stones are restored and the
  // delivered stone is taken off.
  if (deliveriesMade(match) <= 4 && snapshot.guardIds.length > 0) {
    const removedGuard = snapshot.guardIds.some((id) => {
      const now = match.stones.find((s) => s.id === id);
      return !now || !now.inPlay;
    });
    if (removedGuard) {
      match.stones = snapshot.stones;
      result.kind = 'fgz';
      result.text = 'Free guard zone — stone removed';
      return finishTurn(match, result);
    }
  }

  // Hog line: a stone that never crosses the far hog line and touches
  // nothing is taken off.
  if (delivered.inPlay && !delivered.touched && delivered.x < SHEET.farHogX) {
    delivered.inPlay = false;
    result.kind = 'hogged';
    result.text = 'Hogged — short of the line';
    return finishTurn(match, result);
  }
  if (!delivered.inPlay && !delivered.touched) {
    result.kind = 'through';
    result.text = 'Through the house and out';
    return finishTurn(match, result);
  }

  const countAfter = currentCount(match.stones);
  const removedOpponent = wasInHouseBefore.some(
    (before) => before.team !== delivered.team &&
      !match.stones.find((s) => s.id === before.id)?.inPlay,
  );
  const dist = distanceToTee(delivered);

  if (removedOpponent && delivered.inPlay && inHouse(delivered)) {
    result.kind = 'hitAndStay';
    result.text = 'Hit and stay!';
  } else if (removedOpponent) {
    result.kind = 'takeout';
    result.text = 'Take-out!';
  } else if (delivered.inPlay && dist < SHEET.buttonR + STONE_R) {
    result.kind = 'button';
    result.text = 'Right on the button';
  } else if (delivered.inPlay && inHouse(delivered) &&
             countAfter.team === delivered.team && countBefore.team !== delivered.team) {
    result.kind = 'draw';
    result.text = 'Drawn in for shot';
  } else if (delivered.inPlay && inFreeGuardZone(delivered) &&
             Math.abs(delivered.y) < 0.55) {
    result.kind = 'guard';
    result.text = 'Centre guard up';
  } else if (delivered.inPlay && inHouse(delivered)) {
    result.kind = 'inHouse';
    result.text = 'In the house';
  } else if (!delivered.inPlay) {
    result.kind = 'out';
    result.text = 'Rolled out';
  }
  return finishTurn(match, result);
}

function finishTurn(match, result) {
  match.lastShot = result;
  if (deliveriesMade(match) >= STONES_PER_END * 2) {
    scoreEnd(match);
    match.phase = 'endSummary';
  } else {
    match.turn = 1 - match.turn;
    match.phase = 'aim';
  }
  return result;
}

// Score the finished end, hand the hammer over, and set up the next end
// (or the extra end, or the end of the match).
export function scoreEnd(match) {
  const { team, count } = currentCount(match.stones);
  match.scores[0].push(team === 0 ? count : 0);
  match.scores[1].push(team === 1 ? count : 0);
  match.totals[0] += team === 0 ? count : 0;
  match.totals[1] += team === 1 ? count : 0;
  match.endResult = { team, count };
  // The team that did not score takes the hammer; a blank end keeps it.
  if (team !== -1) match.hammer = 1 - team;
}

export function advanceAfterEnd(match) {
  const played = match.scores[0].length;
  const tied = match.totals[0] === match.totals[1];
  if (played >= match.endsTotal && !tied) {
    match.phase = 'matchOver';
    match.winner = match.totals[0] > match.totals[1] ? 0 : 1;
    return;
  }
  match.end = played + 1;
  match.stones = [];
  match.thrown = [0, 0];
  match.turn = 1 - match.hammer;
  match.phase = 'aim';
  match.lastShot = null;
}

export function isExtraEnd(match) {
  return match.scores[0].length >= match.endsTotal &&
    match.totals[0] === match.totals[1];
}
