// Button & Brush — boot, the game loop, and the glue between input,
// physics, the match rules, the rival skip and the renderer. Also hosts
// the scripted screenshot scenes (?shot=cover|aim|takeout|scoreboard|menu)
// so the entry's screenshots are real renders of this exact code.

import { SHEET, STONE_R, PHYSICS, WEIGHTS, TEAMS } from './config.js';
import {
  anyMoving, deliverStone, distanceToTee, inFreeGuardZone, inHouse,
  makeStone, simulateDelivery, stepStones, stoneSpeed,
} from './physics.js';
import {
  advanceAfterEnd, isExtraEnd, makeMatch, settleDelivery, snapshotBeforeDelivery,
} from './match.js';
import { aiShouldSweep, chooseAiShot } from './ai.js';
import { makeAudio } from './audio.js';
import { makeInput, pointInRect } from './input.js';
import { makeRandom } from './random.js';
import {
  CURL_BUTTONS, MENU_BUTTONS, OVERLAY_BUTTONS, STAGE_H, STAGE_W,
  drawBottomBar, drawEndSummary, drawHouseInset, drawMatchOver, drawMenu,
  drawSheet, drawToast, drawTopBar, screenToWorld,
} from './render.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261228;
const rng = makeRandom(seed);
const audio = makeAudio();

const canvas = document.getElementById('game');
canvas.width = STAGE_W;
canvas.height = STAGE_H;
const g = canvas.getContext('2d');

const game = {
  screen: 'menu',
  menu: { difficulty: 'club', ends: 8, hover: null },
  showHowTo: false,
  match: null,
  aim: null,
  delivered: null,
  snapshot: null,
  intent: null,          // the AI's plan for its stone, for sweeping calls
  sweeping: false,
  trail: [],
  track: [],
  toast: null,
  time: 0,
  aiTimer: 0,
  summaryTimer: 0,
  sweepCheckAt: 0,
  trailAt: 0,
  trackAt: 0,
  frozen: false,         // screenshot scenes hold the physics still
  statusLine: '',
  hintLine: '',
};

function freshAim() {
  return {
    angle: 0, fine: 0, curl: 1, speed: WEIGHTS.draw,
    charging: false, chargeDir: 1, preview: null, stopLabel: '',
  };
}

function startMatch(demo) {
  game.match = makeMatch({
    ends: game.menu.ends,
    difficulty: game.menu.difficulty,
    demo,
  });
  game.screen = 'game';
  game.aim = freshAim();
  game.delivered = null;
  game.trail = [];
  game.track = [];
  game.toast = null;
  game.aiTimer = 0.8;
  showToast(demo ? 'Demo match — Crimson vs Gold' : 'Good curling!');
  refreshPreview();
}

function showToast(text) {
  game.toast = { text, at: game.time };
}

function isAiTurn() {
  const m = game.match;
  return m && m.phase === 'aim' && (m.demo || m.turn === 1);
}

function isPlayerAim() {
  const m = game.match;
  return m && m.phase === 'aim' && !m.demo && m.turn === 0;
}

// The dotted line and stop ring: a full simulation of the shot as set,
// collisions included, so the weight on the meter is the shot played.
function refreshPreview() {
  if (!isPlayerAim()) {
    if (game.aim) game.aim.preview = null;
    return;
  }
  const aim = game.aim;
  aim.preview = simulateDelivery(
    game.match.stones, 0, aim.angle + aim.fine, aim.speed, aim.curl,
  );
  aim.stopLabel = describeStop(aim.preview.delivered);
}

function describeStop(s) {
  if (!s.inPlay) return s.touched ? 'stops: contact, then out' : 'stops: through and out';
  if (s.x < SHEET.farHogX && !s.touched) return 'stops: short — hogged';
  const d = distanceToTee(s);
  if (d < SHEET.buttonR + STONE_R) return 'stops: on the button';
  if (d < SHEET.ring4R + STONE_R) return 'stops: in the four-foot';
  if (d < SHEET.ring8R + STONE_R) return 'stops: in the eight-foot';
  if (inHouse(s)) return 'stops: in the twelve-foot';
  if (inFreeGuardZone(s)) return 'stops: guard weight';
  return s.touched ? 'stops: after contact' : 'stops: in front of the house';
}

function throwStone(team, angle, speed, curl, intent) {
  const match = game.match;
  game.snapshot = snapshotBeforeDelivery(match);
  const stone = makeStone(team, SHEET.hackX, 0);
  match.stones.push(stone);
  match.thrown[team]++;
  deliverStone(stone, angle, speed, curl);
  game.delivered = stone;
  game.intent = intent || null;
  game.track = [{ x: stone.x, y: stone.y }];
  game.sweeping = false;
  match.phase = 'sliding';
  audio.release();
}

function settle() {
  const match = game.match;
  const result = settleDelivery(match, game.delivered, game.snapshot);
  if (result.text) showToast(result.text);
  game.delivered = null;
  game.intent = null;
  game.sweeping = false;
  audio.setBrush(false, 0);
  if (match.phase === 'endSummary') {
    const r = match.endResult;
    if (!match.demo) audio.chime(r.team === 0);
    game.summaryTimer = match.demo ? 2.4 : Infinity;
  } else if (isAiTurn()) {
    game.aiTimer = match.demo ? 0.55 : 0.85 + rng.next() * 0.5;
  }
  if (game.aim) {
    game.aim.speed = WEIGHTS.draw;
    game.aim.charging = false;
  }
  refreshPreview();
}

function continueAfterEnd() {
  advanceAfterEnd(game.match);
  game.trail = [];
  game.track = [];
  if (game.match.phase === 'aim' && isAiTurn()) game.aiTimer = 0.8;
  refreshPreview();
}

// --------------------------------------------------------------- input ----
const input = makeInput(canvas, {
  onMove(x, y) {
    if (game.screen === 'menu') {
      game.menu.hover = MENU_BUTTONS.find((b) => pointInRect(x, y, b))?.id || null;
    } else if (game.match?.phase === 'matchOver') {
      game.menu.hover = OVERLAY_BUTTONS.find((b) => pointInRect(x, y, b))?.id || null;
    }
    if (isPlayerAim() && !game.aim.charging) {
      const w = screenToWorld(x, y);
      const angle = Math.atan2(w.y, Math.max(w.x, 1.5));
      game.aim.angle = Math.max(-0.105, Math.min(0.105, angle));
      refreshPreview();
    }
  },
  onPress(x, y) {
    audio.unlock();
    if (game.screen === 'menu') {
      if (game.showHowTo) { game.showHowTo = false; return; }
      const btn = MENU_BUTTONS.find((b) => pointInRect(x, y, b));
      if (!btn) return;
      audio.click();
      if (btn.id === 'play') startMatch(false);
      else if (btn.id === 'demo') startMatch(true);
      else if (btn.id === 'difficulty') {
        game.menu.difficulty = game.menu.difficulty === 'pro' ? 'club' : 'pro';
      } else if (btn.id === 'ends') {
        game.menu.ends = game.menu.ends === 4 ? 8 : game.menu.ends === 8 ? 10 : 4;
      } else if (btn.id === 'howto') game.showHowTo = true;
      return;
    }
    const match = game.match;
    if (!match) return;
    if (match.phase === 'matchOver') {
      const btn = OVERLAY_BUTTONS.find((b) => pointInRect(x, y, b));
      if (btn?.id === 'again') { audio.click(); startMatch(match.demo); }
      else if (btn?.id === 'menu') { audio.click(); game.screen = 'menu'; }
      return;
    }
    if (match.phase === 'endSummary' && !match.demo) {
      audio.click();
      continueAfterEnd();
      return;
    }
    if (isPlayerAim()) {
      const curlBtn = CURL_BUTTONS.find((b) => pointInRect(x, y, b));
      if (curlBtn) {
        game.aim.curl = curlBtn.id === 'curlLeft' ? -1 : 1;
        audio.click();
        refreshPreview();
        return;
      }
      // Begin the weight charge.
      game.aim.charging = true;
      game.aim.chargeDir = 1;
      game.aim.speed = WEIGHTS.min;
      refreshPreview();
    }
  },
  onRelease() {
    if (isPlayerAim() && game.aim.charging) {
      game.aim.charging = false;
      const aim = game.aim;
      throwStone(0, aim.angle + aim.fine, aim.speed, aim.curl, null);
    }
  },
  onSpaceDown() {
    audio.unlock();
    if (isPlayerAim() && !game.aim.charging) {
      game.aim.charging = true;
      game.aim.chargeDir = 1;
      game.aim.speed = WEIGHTS.min;
      refreshPreview();
    }
  },
  onSpaceUp() {
    if (isPlayerAim() && game.aim.charging) {
      game.aim.charging = false;
      const aim = game.aim;
      throwStone(0, aim.angle + aim.fine, aim.speed, aim.curl, null);
    }
  },
  onKey(key) {
    if (key === 'm') {
      const muted = audio.toggleMute();
      showToast(muted ? 'Sound off' : 'Sound on');
      return;
    }
    if (game.screen !== 'game') return;
    if (key === 'r' || key === 'escape') {
      game.screen = 'menu';
      game.showHowTo = false;
      return;
    }
    if (key === 'enter' && game.match?.phase === 'endSummary' && !game.match.demo) {
      continueAfterEnd();
      return;
    }
    if (isPlayerAim()) {
      if (key === 'a') { game.aim.curl = -1; refreshPreview(); }
      if (key === 'd') { game.aim.curl = 1; refreshPreview(); }
      if (key === 'arrowleft') { game.aim.fine = Math.max(-0.03, game.aim.fine - 0.0016); refreshPreview(); }
      if (key === 'arrowright') { game.aim.fine = Math.min(0.03, game.aim.fine + 0.0016); refreshPreview(); }
      if (key === 'arrowup') { game.aim.speed = Math.min(WEIGHTS.max, game.aim.speed + 0.03); refreshPreview(); }
      if (key === 'arrowdown') { game.aim.speed = Math.max(WEIGHTS.min, game.aim.speed - 0.03); refreshPreview(); }
    }
  },
});

// ---------------------------------------------------------------- loop ----
let lastFrame = performance.now();
let accumulator = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  game.time += dt;
  if (!game.frozen) update(dt);
  draw();
}

function update(dt) {
  const match = game.match;
  if (game.screen !== 'game' || !match) return;

  // Weight charge: the meter fills and bounces at the top.
  if (isPlayerAim() && game.aim.charging) {
    const rate = (WEIGHTS.max - WEIGHTS.min) / 1.55;
    game.aim.speed += game.aim.chargeDir * rate * dt;
    if (game.aim.speed >= WEIGHTS.max) {
      game.aim.speed = WEIGHTS.max;
      game.aim.chargeDir = -1;
    } else if (game.aim.speed <= WEIGHTS.min) {
      game.aim.speed = WEIGHTS.min;
      game.aim.chargeDir = 1;
    }
    refreshPreview();
  }

  // The rival (or both sides, in the demo) takes its turn.
  if (isAiTurn()) {
    game.aiTimer -= dt;
    if (game.aiTimer <= 0) {
      const shot = chooseAiShot(match, match.turn, rng);
      throwStone(match.turn, shot.angle, shot.speed, shot.curl, shot);
    }
  }

  if (match.phase === 'sliding') {
    // Who is sweeping? The player calls their own sweepers; the rival
    // judges its stone's line and calls its own.
    const delivered = game.delivered;
    if (delivered && delivered.moving) {
      if (delivered.team === 0 && !match.demo) {
        game.sweeping = input.mouseDown || input.spaceDown;
      } else {
        game.sweepCheckAt -= dt;
        if (game.sweepCheckAt <= 0) {
          game.sweepCheckAt = 0.22;
          game.sweeping = aiShouldSweep(match, delivered, game.intent);
        }
      }
    } else {
      game.sweeping = false;
    }

    // Physics runs a touch faster than real time so an end keeps moving;
    // the paths are identical, only the clock is kinder.
    accumulator += dt * 1.3;
    while (accumulator >= PHYSICS.step) {
      const swept = game.sweeping && delivered?.moving ? delivered : null;
      const events = stepStones(match.stones, PHYSICS.step, swept);
      for (const e of events) {
        if (e.strength > 0.04) audio.clack(e.strength);
      }
      accumulator -= PHYSICS.step;
    }

    // Brush trail and stone track for the picture.
    game.trailAt -= dt;
    if (game.sweeping && delivered?.moving && game.trailAt <= 0) {
      game.trailAt = 0.055;
      for (const side of [-1, 1]) {
        game.trail.push({
          x: delivered.x + 0.55,
          y: delivered.y + side * 0.34,
          at: game.time,
          angle: Math.atan2(delivered.vy, delivered.vx),
        });
      }
      if (game.trail.length > 420) game.trail.splice(0, game.trail.length - 420);
    }
    game.trackAt -= dt;
    if (delivered?.moving && game.trackAt <= 0) {
      game.trackAt = 0.1;
      game.track.push({ x: delivered.x, y: delivered.y });
    }

    if (!anyMoving(match.stones)) settle();
  }

  if (match.phase === 'endSummary' && match.demo) {
    game.summaryTimer -= dt;
    if (game.summaryTimer <= 0) continueAfterEnd();
  }

  // Sound follows the fastest stone and the brushes.
  const fastest = match.stones.reduce(
    (m, s) => (s.inPlay ? Math.max(m, stoneSpeed(s)) : m), 0,
  );
  audio.setRumble(fastest);
  audio.setBrush(game.sweeping && match.phase === 'sliding', 1);
}

function draw() {
  if (game.screen === 'menu') {
    drawMenu(g, { time: game.time, menu: game.menu, showHowTo: game.showHowTo });
    return;
  }
  const match = game.match;
  updateStatusLines();
  const view = {
    match,
    time: game.time,
    aim: isPlayerAim() ? game.aim : null,
    delivered: game.delivered,
    sweeping: game.sweeping,
    trail: game.trail,
    track: game.track,
    toast: game.toast,
    menu: game.menu,
    extraEnd: isExtraEnd(match),
    statusLine: game.statusLine,
    hintLine: game.hintLine,
  };
  drawSheet(g, view);
  drawHouseInset(g, view);
  drawTopBar(g, view);
  drawBottomBar(g, view);
  drawToast(g, view);
  if (match.phase === 'endSummary') drawEndSummary(g, view);
  if (match.phase === 'matchOver') drawMatchOver(g, view);
}

function updateStatusLines() {
  const match = game.match;
  if (!match) return;
  if (match.phase === 'aim') {
    if (match.demo) {
      game.statusLine = `${match.turn === 0 ? 'Crimson' : 'Gold'} to throw`;
      game.hintLine = 'Demo match · R for menu';
    } else if (match.turn === 0) {
      game.statusLine = game.aim.charging ? 'Setting the weight…' : 'Your stone';
      game.hintLine = 'Mouse aims · hold to charge · release to throw';
    } else {
      game.statusLine = 'Rival is reading the ice…';
      game.hintLine = 'Watch the guards — the hammer is coming';
    }
  } else if (match.phase === 'sliding') {
    const mine = game.delivered?.team === 0 && !match.demo;
    game.statusLine = game.sweeping ? 'Sweep! Sweep!' : (mine ? 'Stone away…' : 'Rival stone away…');
    game.hintLine = mine ? 'Hold mouse or SPACE to sweep it straighter and farther' : '';
  } else if (match.phase === 'endSummary') {
    game.statusLine = 'End complete';
    game.hintLine = match.demo ? '' : 'Click for the next end';
  } else {
    game.statusLine = 'Match over';
    game.hintLine = '';
  }
}

// ----------------------------------------------------- screenshot scenes ----
// Deterministic set pieces for the entry screenshots, reached with
// ?shot=cover|aim|takeout|scoreboard|menu. Each builds a real mid-match
// position and, where a stone is sliding, plays the delivery out in the
// physics until the moment worth photographing, then holds it there.
function placeStone(match, team, x, y, angle) {
  const s = makeStone(team, x, y);
  s.angle = angle;
  match.stones.push(s);
  return s;
}

function baseSceneMatch() {
  game.menu.ends = 8;
  game.menu.difficulty = 'pro';
  const match = makeMatch({ ends: 8, difficulty: 'pro', demo: false });
  game.match = match;
  game.screen = 'game';
  game.aim = freshAim();
  return match;
}

function playOutUntil(match, stone, stopWhen, sweeping) {
  let t = 0;
  while (stone.moving && t < 20 && !stopWhen(stone, t)) {
    stepStones(match.stones, PHYSICS.step, sweeping ? stone : null);
    t += PHYSICS.step;
    if (sweeping && Math.round(t / PHYSICS.step) % 13 === 0) {
      for (const side of [-1, 1]) {
        game.trail.push({
          x: stone.x + 0.55, y: stone.y + side * 0.34,
          at: game.time - (0) , angle: Math.atan2(stone.vy, stone.vx),
        });
      }
    }
    if (Math.round(t / PHYSICS.step) % 24 === 0) {
      game.track.push({ x: stone.x, y: stone.y });
    }
  }
  // Age the trail so it fades along its length in the still frame.
  game.trail.forEach((mark, i) => {
    mark.at = game.time - (game.trail.length - i) * 0.045;
  });
}

function shotScene(name) {
  if (name === 'menu') {
    game.screen = 'menu';
    return;
  }
  const match = baseSceneMatch();
  if (name === 'cover') {
    // End 5, you lead 4-3 with the hammer, house busy, your sixth stone
    // sliding in behind the guard with the sweepers working.
    match.end = 5;
    match.scores = [[1, 0, 2, 1], [0, 2, 0, 1]];
    match.totals = [4, 3];
    match.hammer = 0;
    match.thrown = [5, 6];
    match.turn = 0;
    placeStone(match, 1, 8.62, 0.18, 0.9);            // gold centre guard
    placeStone(match, 0, SHEET.teeX - 0.32, 0.42, -0.5); // crimson in the four
    placeStone(match, 1, SHEET.teeX + 0.55, -0.72, 1.8); // gold in the eight
    placeStone(match, 0, SHEET.teeX - 1.05, -1.02, 2.4); // crimson corner of twelve
    placeStone(match, 1, SHEET.teeX - 0.95, 1.18, -2.0); // gold corner of twelve
    placeStone(match, 0, 9.05, -0.85, 0.3);           // crimson corner guard
    placeStone(match, 1, SHEET.teeX + 1.25, 0.55, 1.1);  // gold back of house
    placeStone(match, 0, SHEET.teeX + 0.15, -1.55, -0.9);
    game.snapshot = snapshotBeforeDelivery(match);
    const stone = makeStone(0, SHEET.hackX, 0);
    match.stones.push(stone);
    match.thrown[0]++;
    deliverStone(stone, -0.032, WEIGHTS.draw - 0.04, 1);
    game.delivered = stone;
    match.phase = 'sliding';
    game.sweeping = true;
    game.track = [{ x: 0, y: 0 }];
    playOutUntil(match, stone, (s) => s.x > 8.35, true);
    showToast('Draw to the button');
    game.frozen = true;
  } else if (name === 'aim') {
    // End 3, reading the line with the weight set to draw weight.
    match.end = 3;
    match.scores = [[2, 0], [0, 1]];
    match.totals = [2, 1];
    match.hammer = 1;
    match.thrown = [3, 3];
    match.turn = 0;
    placeStone(match, 1, 8.7, -0.1, 0.4);
    placeStone(match, 0, SHEET.teeX - 0.4, -0.5, 1.9);
    placeStone(match, 1, SHEET.teeX + 0.3, 0.65, -0.8);
    placeStone(match, 0, 9.1, 0.9, 2.8);
    placeStone(match, 1, SHEET.teeX - 1.2, 0.4, 0.1);
    game.aim.angle = -0.045;
    game.aim.curl = 1;
    game.aim.speed = WEIGHTS.draw;
    game.aim.charging = true;
    refreshPreview();
    game.frozen = true;
  } else if (name === 'takeout') {
    // End 6: gold sits shot behind a guard; the crimson take-out has just
    // made contact and both stones are on the move.
    match.end = 6;
    match.scores = [[1, 0, 2, 0, 1], [0, 2, 0, 1, 0]];
    match.totals = [4, 3];
    match.hammer = 0;
    match.thrown = [6, 7];
    match.turn = 0;
    placeStone(match, 1, 8.66, 0.32, 1.2);
    placeStone(match, 1, SHEET.teeX - 0.18, 0.22, -0.4); // gold shot rock
    placeStone(match, 0, SHEET.teeX + 0.62, -0.4, 2.2);
    placeStone(match, 0, SHEET.teeX - 0.85, 1.05, 0.6);
    placeStone(match, 1, SHEET.teeX + 1.05, 0.9, -1.6);
    placeStone(match, 0, 9.0, -0.95, 1.4);
    game.snapshot = snapshotBeforeDelivery(match);
    const stone = makeStone(0, SHEET.hackX, 0);
    match.stones.push(stone);
    match.thrown[0]++;
    deliverStone(stone, 0.004, WEIGHTS.takeout, -1);
    game.delivered = stone;
    match.phase = 'sliding';
    game.track = [{ x: 0, y: 0 }];
    let contactAt = -1;
    playOutUntil(match, stone, (s, t) => {
      if (s.touched && contactAt < 0) contactAt = t;
      return contactAt > 0 && t > contactAt + 0.22;
    }, false);
    showToast('Take-out!');
    game.frozen = true;
  } else if (name === 'scoreboard') {
    // The end-summary panel over a finished end.
    match.end = 4;
    match.scores = [[2, 0, 1, 2], [0, 1, 0, 0]];
    match.totals = [5, 1];
    match.hammer = 1;
    match.thrown = [8, 8];
    match.turn = 1;
    match.phase = 'endSummary';
    match.endResult = { team: 0, count: 2 };
    placeStone(match, 0, SHEET.teeX - 0.2, 0.25, 0.8);
    placeStone(match, 0, SHEET.teeX + 0.45, -0.5, -1.9);
    placeStone(match, 1, SHEET.teeX - 0.9, 0.85, 2.6);
    placeStone(match, 1, 8.75, 0.1, 0.2);
    placeStone(match, 0, 9.15, -0.8, 1.5);
    game.frozen = true;
  }
}

const shot = params.get('shot');
if (shot) shotScene(shot);

// Hooks for headless verification: inspect state, throw a stone, and run
// the physics forward without waiting for real time.
window.__bb = {
  game,
  startMatch,
  throwStone,
  fastForward(seconds) {
    const match = game.match;
    let t = 0;
    while (t < seconds && match.phase === 'sliding') {
      stepStones(match.stones, PHYSICS.step, game.sweeping ? game.delivered : null);
      t += PHYSICS.step;
      if (!anyMoving(match.stones)) settle();
    }
    return t;
  },
  state() {
    const m = game.match;
    if (!m) return { screen: game.screen };
    return {
      screen: game.screen,
      phase: m.phase,
      end: m.end,
      turn: m.turn,
      hammer: m.hammer,
      thrown: [...m.thrown],
      totals: [...m.totals],
      scores: m.scores.map((s) => [...s]),
      stones: m.stones.map((s) => ({
        team: s.team, x: +s.x.toFixed(3), y: +s.y.toFixed(3),
        inPlay: s.inPlay, moving: s.moving,
      })),
    };
  },
};

requestAnimationFrame(frame);
