// All drawing: the sheet from above with pebbled ice and painted rings,
// granite stones with coloured handles, the deliverer and sweepers, the
// scoreboard in the sport's own style, the house inset, menus and toasts.
// The canvas is a fixed 1280x720 stage, scaled by CSS to fit the window.

import { SHEET, STONE_R, TEAMS, WEIGHTS } from './config.js';
import { currentCount } from './match.js';
import { makeRandom } from './random.js';

export const STAGE_W = 1280;
export const STAGE_H = 720;

const TOP_BAR_H = 68;
const BOTTOM_BAR_Y = 636;
const SHEET_VIEW = { x: 16, y: 86, w: 1248, h: 542 };

// World metres -> stage pixels for the main sheet view.
export const SCALE = Math.min(
  SHEET_VIEW.w / (SHEET.viewMaxX - SHEET.viewMinX),
  SHEET_VIEW.h / (SHEET.viewHalfY * 2),
);
const ORIGIN_X = SHEET_VIEW.x + (SHEET_VIEW.w - (SHEET.viewMaxX - SHEET.viewMinX) * SCALE) / 2
  - SHEET.viewMinX * SCALE;
const ORIGIN_Y = SHEET_VIEW.y + SHEET_VIEW.h / 2;

export function worldToScreen(x, y) {
  return { x: ORIGIN_X + x * SCALE, y: ORIGIN_Y + y * SCALE };
}
export function screenToWorld(px, py) {
  return { x: (px - ORIGIN_X) / SCALE, y: (py - ORIGIN_Y) / SCALE };
}

const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';
const TITLE_FONT = 'Georgia, "Times New Roman", serif';

// ---------------------------------------------------------------- ice ----
let iceCanvas = null;

function buildIceTexture() {
  const c = document.createElement('canvas');
  c.width = STAGE_W;
  c.height = STAGE_H;
  const g = c.getContext('2d');
  const rng = makeRandom(20261228);

  // Rink surround: dark boards with painted panels and the club name.
  g.fillStyle = '#14243c';
  g.fillRect(0, 0, STAGE_W, STAGE_H);
  const sheetTL = worldToScreen(SHEET.viewMinX + 0.55, -SHEET.width / 2 - 0.62);
  const sheetBR = worldToScreen(SHEET.viewMaxX - 0.35, SHEET.width / 2 + 0.62);
  g.fillStyle = '#1d3557';
  roundRect(g, sheetTL.x - 14, sheetTL.y - 14, sheetBR.x - sheetTL.x + 28, sheetBR.y - sheetTL.y + 28, 18);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.16)';
  g.lineWidth = 2;
  g.stroke();

  // Board lettering along the top and bottom, original dressing only.
  g.fillStyle = 'rgba(255,255,255,0.55)';
  g.font = `700 15px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const words = ['BUTTON & BRUSH CURLING CLUB', 'EST. 2026', 'GOOD CURLING', 'BUTTON & BRUSH CURLING CLUB'];
  words.forEach((word, i) => {
    const x = 210 + i * 300;
    g.fillText(word, x, sheetTL.y - 26);
    g.fillText(word, x, sheetBR.y + 26);
  });

  // The ice itself.
  const iceTL = worldToScreen(SHEET.viewMinX + 0.55, -SHEET.width / 2);
  const iceBR = worldToScreen(SHEET.viewMaxX - 0.35, SHEET.width / 2);
  const grad = g.createLinearGradient(iceTL.x, iceTL.y, iceTL.x, iceBR.y);
  grad.addColorStop(0, '#e8f1f8');
  grad.addColorStop(0.5, '#f4f9fc');
  grad.addColorStop(1, '#ddeaf4');
  g.fillStyle = grad;
  g.fillRect(iceTL.x, iceTL.y, iceBR.x - iceTL.x, iceBR.y - iceTL.y);

  // Pebble: thousands of tiny frozen droplets catching the light.
  for (let i = 0; i < 9000; i++) {
    const x = iceTL.x + rng.next() * (iceBR.x - iceTL.x);
    const y = iceTL.y + rng.next() * (iceBR.y - iceTL.y);
    const r = 0.6 + rng.next() * 1.5;
    g.fillStyle = rng.next() < 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(150,180,205,0.35)';
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  // Faint skate scratches along the sheet.
  g.strokeStyle = 'rgba(170,195,220,0.35)';
  g.lineWidth = 1;
  for (let i = 0; i < 130; i++) {
    const x = iceTL.x + rng.next() * (iceBR.x - iceTL.x);
    const y = iceTL.y + rng.next() * (iceBR.y - iceTL.y);
    const len = 14 + rng.next() * 60;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + len, y + (rng.next() - 0.5) * 6);
    g.stroke();
  }

  const line = (x, colour, width) => {
    const p = worldToScreen(x, 0);
    g.fillStyle = colour;
    g.fillRect(p.x - width / 2, iceTL.y, width, iceBR.y - iceTL.y);
  };
  // Centre line and tee line under the house paint.
  const c0 = worldToScreen(SHEET.viewMinX + 0.55, 0);
  const c1 = worldToScreen(SHEET.viewMaxX - 0.35, 0);
  g.fillStyle = 'rgba(90,130,175,0.55)';
  g.fillRect(c0.x, c0.y - 1.5, c1.x - c0.x, 3);

  // The house: blue twelve, white eight, red four, white button.
  const tee = worldToScreen(SHEET.teeX, 0);
  const ring = (r, colour) => {
    g.fillStyle = colour;
    g.beginPath();
    g.arc(tee.x, tee.y, r * SCALE, 0, Math.PI * 2);
    g.fill();
  };
  ring(SHEET.houseR, '#2b5ea7');
  ring(SHEET.ring8R, '#f7fafc');
  ring(SHEET.ring4R, '#c22430');
  ring(SHEET.buttonR, '#f7fafc');
  g.strokeStyle = 'rgba(20,40,70,0.35)';
  g.lineWidth = 1.5;
  for (const r of [SHEET.houseR, SHEET.ring8R, SHEET.ring4R, SHEET.buttonR]) {
    g.beginPath();
    g.arc(tee.x, tee.y, r * SCALE, 0, Math.PI * 2);
    g.stroke();
  }

  // Hog lines (red), back line, tee line.
  line(SHEET.nearHogX, 'rgba(194,36,48,0.85)', 5);
  line(SHEET.farHogX, 'rgba(194,36,48,0.85)', 5);
  line(SHEET.backX, 'rgba(43,94,167,0.8)', 4);
  line(SHEET.teeX, 'rgba(90,130,175,0.5)', 3);

  // Side lines.
  g.fillStyle = 'rgba(43,94,167,0.75)';
  g.fillRect(iceTL.x, iceTL.y, iceBR.x - iceTL.x, 3);
  g.fillRect(iceTL.x, iceBR.y - 3, iceBR.x - iceTL.x, 3);

  // The hack: two rubber footholds at the delivery end.
  const hack = worldToScreen(SHEET.hackX, 0);
  g.fillStyle = '#33475f';
  for (const dy of [-0.16, 0.16]) {
    const p = worldToScreen(SHEET.hackX - 0.12, dy);
    roundRect(g, p.x - 16, p.y - 7, 32, 14, 5);
    g.fill();
  }
  g.fillStyle = 'rgba(51,71,95,0.8)';
  g.fillRect(hack.x - 1.5, iceTL.y + 6, 3, iceBR.y - iceTL.y - 12);

  return c;
}

export function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

// -------------------------------------------------------------- stones ----
export function drawStone(g, s, px, py, scale, time, isShot) {
  const r = STONE_R * scale;
  const team = TEAMS[s.team];
  // Shadow.
  g.fillStyle = 'rgba(25,45,75,0.30)';
  g.beginPath();
  g.ellipse(px + r * 0.16, py + r * 0.30, r * 1.02, r * 0.88, 0, 0, Math.PI * 2);
  g.fill();
  // Granite body with a running band.
  const body = g.createRadialGradient(px - r * 0.35, py - r * 0.4, r * 0.15, px, py, r);
  body.addColorStop(0, '#9aa4ae');
  body.addColorStop(0.55, '#6e7883');
  body.addColorStop(0.85, '#565f69');
  body.addColorStop(1, '#454d56');
  g.fillStyle = body;
  g.beginPath();
  g.arc(px, py, r, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(30,38,48,0.55)';
  g.lineWidth = Math.max(1, r * 0.06);
  g.stroke();
  // Speckle, fixed per stone so it does not swim.
  const rng = makeRandom(s.id * 7919);
  g.fillStyle = 'rgba(230,238,245,0.5)';
  for (let i = 0; i < 14; i++) {
    const a = rng.next() * Math.PI * 2;
    const d = rng.next() * r * 0.8;
    g.beginPath();
    g.arc(px + Math.cos(a) * d, py + Math.sin(a) * d, r * 0.05, 0, Math.PI * 2);
    g.fill();
  }
  // Coloured handle: a dome and a bar that turns with the stone.
  const dome = g.createRadialGradient(px - r * 0.2, py - r * 0.25, r * 0.1, px, py, r * 0.62);
  dome.addColorStop(0, team.handleLight);
  dome.addColorStop(0.6, team.handle);
  dome.addColorStop(1, team.handleDark);
  g.fillStyle = dome;
  g.beginPath();
  g.arc(px, py, r * 0.60, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.25)';
  g.lineWidth = Math.max(1, r * 0.05);
  g.stroke();
  const hx = Math.cos(s.angle) * r * 0.52;
  const hy = Math.sin(s.angle) * r * 0.52;
  g.strokeStyle = team.handleDark;
  g.lineWidth = r * 0.30;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(px - hx, py - hy);
  g.lineTo(px + hx, py + hy);
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.lineWidth = r * 0.10;
  g.beginPath();
  g.moveTo(px - hx * 0.9, py - hy * 0.9 - r * 0.05);
  g.lineTo(px + hx * 0.9, py + hy * 0.9 - r * 0.05);
  g.stroke();
  // Shot rock gets a gentle pulse so the count reads at a glance.
  if (isShot) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 3.2);
    g.strokeStyle = `rgba(255,214,64,${0.45 + 0.4 * pulse})`;
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(px, py, r + 4 + pulse * 2.5, 0, Math.PI * 2);
    g.stroke();
  }
}

// -------------------------------------------------------------- people ----
// Simple stylised figures seen from a high three-quarter angle: jacket,
// head with a cap, legs mid-stride and a brush that scrubs side to side.
function drawPerson(g, px, py, scale, team, pose, time) {
  const u = scale / 79; // figure unit, tuned at the main sheet scale
  const jacket = TEAMS[team].jacket;
  // Shadow.
  g.fillStyle = 'rgba(25,45,75,0.28)';
  g.beginPath();
  g.ellipse(px + 3 * u, py + 16 * u, 13 * u, 6 * u, 0, 0, Math.PI * 2);
  g.fill();
  const stride = pose.stride || 0;
  const lean = pose.lean || 0;
  // Legs.
  g.strokeStyle = '#26313f';
  g.lineWidth = 5.5 * u;
  g.lineCap = 'round';
  const hipY = py + 4 * u;
  g.beginPath();
  g.moveTo(px, hipY);
  g.lineTo(px - 8 * u + stride * 9 * u, py + 17 * u);
  g.moveTo(px, hipY);
  g.lineTo(px + 8 * u - stride * 9 * u, py + 17 * u);
  g.stroke();
  // Torso, leaning into the work.
  g.strokeStyle = jacket;
  g.lineWidth = 13 * u;
  g.beginPath();
  g.moveTo(px, hipY);
  g.lineTo(px + lean * 10 * u, py - 13 * u);
  g.stroke();
  // Head with a team cap.
  const headX = px + lean * 12 * u;
  const headY = py - 20 * u;
  g.fillStyle = TEAMS[team].skin;
  g.beginPath();
  g.arc(headX, headY, 6.5 * u, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = TEAMS[team].handle;
  g.beginPath();
  g.arc(headX, headY - 1.5 * u, 6.8 * u, Math.PI * 1.02, Math.PI * 1.98);
  g.fill();
  g.fillRect(headX + 2 * u, headY - 4 * u, 8 * u, 2.6 * u);
  // Arms to the brush, when sweeping or holding one.
  if (pose.brush) {
    const scrub = pose.scrubbing ? Math.sin(time * 26 + (pose.phase || 0)) * 7 * u : 0;
    const brushX = px + pose.brush.dx * u + scrub;
    const brushY = py + pose.brush.dy * u;
    g.strokeStyle = jacket;
    g.lineWidth = 4.5 * u;
    g.beginPath();
    g.moveTo(px + lean * 8 * u, py - 10 * u);
    g.lineTo(brushX - 6 * u, brushY - 8 * u);
    g.stroke();
    // Brush shaft and head.
    g.strokeStyle = '#7a5a34';
    g.lineWidth = 3 * u;
    g.beginPath();
    g.moveTo(brushX - 10 * u, brushY - 13 * u);
    g.lineTo(brushX, brushY);
    g.stroke();
    g.fillStyle = TEAMS[team].handle;
    roundRect(g, brushX - 11 * u, brushY - 3 * u, 22 * u, 6.5 * u, 3 * u);
    g.fill();
    return { brushX, brushY };
  }
  return null;
}

// ------------------------------------------------------------ the sheet ----
export function drawSheet(g, view) {
  if (!iceCanvas) iceCanvas = buildIceTexture();
  g.drawImage(iceCanvas, 0, 0);

  const { match, time } = view;

  // Brush trail: pale swept streaks that fade as the ice refreezes.
  for (const mark of view.trail) {
    const age = time - mark.at;
    if (age > 7) continue;
    const p = worldToScreen(mark.x, mark.y);
    g.fillStyle = `rgba(255,255,255,${0.52 * (1 - age / 7)})`;
    g.beginPath();
    g.ellipse(p.x, p.y, 19, 7, mark.angle || 0, 0, Math.PI * 2);
    g.fill();
  }
  // The delivered stone's track.
  if (view.track.length > 1) {
    g.strokeStyle = 'rgba(70,110,160,0.35)';
    g.lineWidth = 2;
    g.setLineDash([2, 5]);
    g.beginPath();
    view.track.forEach((pt, i) => {
      const p = worldToScreen(pt.x, pt.y);
      if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y);
    });
    g.stroke();
    g.setLineDash([]);
  }

  // Aim preview: the line the stone will actually take, faintly dotted,
  // with a ring where it is predicted to stop.
  if (view.aim && view.aim.preview) {
    const path = view.aim.preview.path;
    g.fillStyle = 'rgba(30,70,130,0.6)';
    for (let i = 2; i < path.length; i += 2) {
      const p = worldToScreen(path[i].x, path[i].y);
      g.beginPath();
      g.arc(p.x, p.y, 3.1, 0, Math.PI * 2);
      g.fill();
    }
    const end = view.aim.preview.delivered;
    const ep = worldToScreen(end.x, end.y);
    g.strokeStyle = 'rgba(30,70,130,0.85)';
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(ep.x, ep.y, STONE_R * SCALE, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.moveTo(ep.x - 5, ep.y); g.lineTo(ep.x + 5, ep.y);
    g.moveTo(ep.x, ep.y - 5); g.lineTo(ep.x, ep.y + 5);
    g.stroke();
  }

  const count = currentCount(match.stones);
  // Stones at rest first, the sliding one last so it rides on top.
  const ordered = [...match.stones].sort((a, b) => (a.moving ? 1 : 0) - (b.moving ? 1 : 0));
  for (const s of ordered) {
    if (!s.inPlay) continue;
    const p = worldToScreen(s.x, s.y);
    drawStone(g, s, p.x, p.y, SCALE, time, count.shot === s && !s.moving);
  }
  // The stone about to be delivered sits in the hack.
  if (view.aim && match.phase === 'aim') {
    const ghost = { id: 999, team: match.turn, angle: view.aim.curl >= 0 ? -0.6 : 0.6 };
    const p = worldToScreen(SHEET.hackX, 0);
    drawStone(g, ghost, p.x, p.y, SCALE, time, false);
  }

  drawPeopleOnSheet(g, view);
}

function drawPeopleOnSheet(g, view) {
  const { match, time } = view;
  const delivered = view.delivered;

  // The skip waits behind the house, broom down as a target while aiming.
  const skipTeam = match.turn;
  const skipPos = worldToScreen(SHEET.teeX + 1.15, -2.05);
  drawPerson(g, skipPos.x, skipPos.y, SCALE, skipTeam,
    { lean: -0.25, brush: { dx: -26, dy: 20 } }, time);

  if (match.phase === 'aim') {
    // Deliverer crouched in the hack, stone in hand.
    const p = worldToScreen(SHEET.hackX - 0.42, 0.1);
    drawPerson(g, p.x, p.y, SCALE, match.turn, { lean: 0.55, stride: 0.4 }, time);
    // Two sweepers wait either side of the near hog line.
    for (const side of [-1, 1]) {
      const sp = worldToScreen(SHEET.nearHogX - 0.4, side * 1.5);
      drawPerson(g, sp.x, sp.y, SCALE, match.turn,
        { lean: 0.15, brush: { dx: 16, dy: 18 } }, time);
    }
  }

  if (delivered && delivered.moving) {
    // Deliverer slides out behind the stone, then pulls up.
    if (delivered.x < 2.2) {
      const p = worldToScreen(delivered.x - 0.55, 0.12);
      drawPerson(g, p.x, p.y, SCALE, delivered.team,
        { lean: 0.8, stride: Math.sin(time * 6) * 0.5 }, time);
    }
    // Sweepers run with the stone once it is past the near hog line,
    // brushes working the ice just in front of it when called on.
    if (delivered.x > SHEET.nearHogX - 0.6) {
      const speed = Math.hypot(delivered.vx, delivered.vy);
      for (const side of [-1, 1]) {
        const ahead = 0.42;
        const wx = delivered.x + (speed > 0 ? (delivered.vx / speed) * ahead : ahead);
        const wy = delivered.y + side * 0.52;
        const p = worldToScreen(wx, wy);
        drawPerson(g, p.x, p.y, SCALE, delivered.team, {
          lean: 0.45,
          stride: Math.sin(time * 11 + side) * 0.8,
          scrubbing: view.sweeping,
          phase: side * 1.7,
          brush: { dx: 20, dy: side * -6 + 14 },
        }, time);
      }
    }
  }
}

// --------------------------------------------------------- scoreboard ----
function drawHammerIcon(g, x, y, colour) {
  g.save();
  g.translate(x, y);
  g.rotate(-0.6);
  g.fillStyle = colour;
  g.fillRect(-2, -2, 4, 17);          // handle
  g.fillRect(-8, -9, 16, 8);          // head
  g.restore();
}

export function drawTopBar(g, view) {
  const { match } = view;
  g.fillStyle = '#101c2e';
  g.fillRect(0, 0, STAGE_W, TOP_BAR_H);
  g.fillStyle = 'rgba(255,255,255,0.08)';
  g.fillRect(0, TOP_BAR_H - 2, STAGE_W, 2);

  // The scoreboard proper: a row per team, a column per end, total last.
  const endsShown = Math.max(match.endsTotal, match.scores[0].length);
  const labelW = 118;
  const cellW = endsShown > 8 ? 30 : 36;
  const totalW = 54;
  const x0 = 18;
  const y0 = 8;
  const rowH = 24;

  g.textBaseline = 'middle';
  for (let team = 0; team < 2; team++) {
    const y = y0 + team * (rowH + 4);
    const isTurn = match.turn === team && match.phase !== 'matchOver';
    g.fillStyle = isTurn ? 'rgba(255,214,64,0.14)' : 'rgba(255,255,255,0.04)';
    roundRect(g, x0, y, labelW + endsShown * cellW + totalW, rowH, 5);
    g.fill();
    // Team chip with handle colour and hammer marker.
    g.fillStyle = TEAMS[team].handle;
    g.beginPath();
    g.arc(x0 + 15, y + rowH / 2, 8, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#f2f6fb';
    g.font = `700 15px ${FONT}`;
    g.textAlign = 'left';
    g.fillText(match.demo ? (team === 0 ? 'CRIMSON' : 'GOLD') : TEAMS[team].short, x0 + 30, y + rowH / 2 + 1);
    if (match.hammer === team) drawHammerIcon(g, x0 + labelW - 14, y + rowH / 2, '#ffd640');
    // Per-end scores.
    g.textAlign = 'center';
    for (let e = 0; e < endsShown; e++) {
      const cx = x0 + labelW + e * cellW + cellW / 2;
      if (e === match.end - 1 && match.phase !== 'matchOver') {
        g.fillStyle = 'rgba(255,214,64,0.16)';
        g.fillRect(cx - cellW / 2 + 1, y + 2, cellW - 2, rowH - 4);
      }
      const played = e < match.scores[team].length;
      g.fillStyle = played ? '#f2f6fb' : 'rgba(255,255,255,0.28)';
      g.font = `600 15px ${FONT}`;
      g.fillText(played ? String(match.scores[team][e]) : '·', cx, y + rowH / 2 + 1);
    }
    // Total.
    const tx = x0 + labelW + endsShown * cellW + totalW / 2;
    g.fillStyle = 'rgba(255,255,255,0.10)';
    g.fillRect(tx - totalW / 2 + 2, y + 2, totalW - 4, rowH - 4);
    g.fillStyle = '#ffd640';
    g.font = `800 18px ${FONT}`;
    g.fillText(String(match.totals[team]), tx, y + rowH / 2 + 1);
  }

  // End, hammer and whose stone, in words big enough for the cover shot.
  const rightX = STAGE_W - 18;
  g.textAlign = 'right';
  g.fillStyle = '#f2f6fb';
  g.font = `800 24px ${FONT}`;
  const endLabel = match.phase === 'matchOver'
    ? 'MATCH OVER'
    : `END ${Math.min(match.end, endsShown)} OF ${match.endsTotal}${view.extraEnd ? ' · EXTRA' : ''}`;
  g.fillText(endLabel, rightX, 24);
  g.font = `600 15px ${FONT}`;
  g.fillStyle = '#ffd640';
  const hammerName = match.demo
    ? (match.hammer === 0 ? 'CRIMSON' : 'GOLD')
    : (match.hammer === 0 ? 'YOU' : 'RIVAL');
  g.fillText(`HAMMER: ${hammerName}`, rightX, 50);
  // Stones remaining, as little handles.
  for (let team = 0; team < 2; team++) {
    const left = 8 - match.thrown[team];
    for (let i = 0; i < 8; i++) {
      const x = rightX - 190 - i * 17;
      const y = 16 + team * 26;
      g.fillStyle = i < left ? TEAMS[team].handle : 'rgba(255,255,255,0.15)';
      g.beginPath();
      g.arc(x, y, 6, 0, Math.PI * 2);
      g.fill();
    }
  }
}

// ---------------------------------------------------------- bottom bar ----
export const CURL_BUTTONS = [
  { id: 'curlLeft', x: 18, y: BOTTOM_BAR_Y + 14, w: 150, h: 52, label: '⟲ In-turn', key: 'A' },
  { id: 'curlRight', x: 178, y: BOTTOM_BAR_Y + 14, w: 150, h: 52, label: 'Out-turn ⟳', key: 'D' },
];

const METER = { x: 360, y: BOTTOM_BAR_Y + 30, w: 560, h: 22 };
const METER_ZONES = [
  { to: 2.66, label: 'GUARD', colour: '#3d6ea5' },
  { to: 2.93, label: 'DRAW', colour: '#2e8b6e' },
  { to: 3.32, label: 'HACK', colour: '#7a9a3d' },
  { to: 4.38, label: 'TAKE-OUT', colour: '#c47b24' },
  { to: WEIGHTS.max, label: 'PEEL', colour: '#b03a3a' },
];

function speedToMeterX(speed) {
  const f = (speed - WEIGHTS.min) / (WEIGHTS.max - WEIGHTS.min);
  return METER.x + Math.max(0, Math.min(1, f)) * METER.w;
}

export function drawBottomBar(g, view) {
  const { match, aim } = view;
  g.fillStyle = '#101c2e';
  g.fillRect(0, BOTTOM_BAR_Y, STAGE_W, STAGE_H - BOTTOM_BAR_Y);
  g.fillStyle = 'rgba(255,255,255,0.08)';
  g.fillRect(0, BOTTOM_BAR_Y, STAGE_W, 2);

  // Curl selector.
  for (const btn of CURL_BUTTONS) {
    const selected = aim && ((btn.id === 'curlLeft' && aim.curl < 0) ||
      (btn.id === 'curlRight' && aim.curl > 0));
    g.fillStyle = selected ? '#2b5ea7' : 'rgba(255,255,255,0.07)';
    roundRect(g, btn.x, btn.y, btn.w, btn.h, 9);
    g.fill();
    if (selected) {
      g.strokeStyle = '#ffd640';
      g.lineWidth = 2;
      g.stroke();
    }
    g.fillStyle = '#f2f6fb';
    g.font = `700 17px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(btn.label, btn.x + btn.w / 2, btn.y + 20);
    g.font = `500 12px ${FONT}`;
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.fillText(`key ${btn.key}`, btn.x + btn.w / 2, btn.y + 40);
  }

  // Weight meter with the named weight zones.
  g.textAlign = 'left';
  g.fillStyle = 'rgba(255,255,255,0.65)';
  g.font = `700 12px ${FONT}`;
  g.fillText('WEIGHT', METER.x, METER.y - 12);
  let zoneFrom = WEIGHTS.min;
  for (const zone of METER_ZONES) {
    const x1 = speedToMeterX(zoneFrom);
    const x2 = speedToMeterX(zone.to);
    g.fillStyle = zone.colour;
    g.globalAlpha = 0.42;
    g.fillRect(x1, METER.y, x2 - x1, METER.h);
    g.globalAlpha = 1;
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.font = `700 11px ${FONT}`;
    g.textAlign = 'center';
    if (x2 - x1 > 44) g.fillText(zone.label, (x1 + x2) / 2, METER.y + METER.h + 12);
    zoneFrom = zone.to;
  }
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.lineWidth = 1.5;
  g.strokeRect(METER.x, METER.y, METER.w, METER.h);
  if (aim) {
    const fx = speedToMeterX(aim.speed);
    g.fillStyle = aim.charging ? '#ffd640' : 'rgba(255,214,64,0.75)';
    g.fillRect(METER.x, METER.y, fx - METER.x, METER.h);
    g.fillStyle = '#fff';
    g.fillRect(fx - 2, METER.y - 5, 4, METER.h + 10);
    g.textAlign = 'right';
    g.fillStyle = '#f2f6fb';
    g.font = `700 14px ${FONT}`;
    g.fillText(aim.stopLabel || '', METER.x + METER.w, METER.y - 12);
  }

  // Hint / status on the right.
  g.textAlign = 'right';
  g.fillStyle = '#f2f6fb';
  g.font = `700 17px ${FONT}`;
  g.fillText(view.statusLine || '', STAGE_W - 18, BOTTOM_BAR_Y + 26);
  g.font = `500 13px ${FONT}`;
  g.fillStyle = 'rgba(255,255,255,0.6)';
  g.fillText(view.hintLine || '', STAGE_W - 18, BOTTOM_BAR_Y + 52);
}

// --------------------------------------------------------- house inset ----
const INSET = { x: 976, y: 78, size: 288, half: 1.44 };

export function drawHouseInset(g, view) {
  const { match, time } = view;
  const scale = INSET.size / (INSET.half * 2);
  g.save();
  // Frame.
  g.fillStyle = 'rgba(13,24,40,0.92)';
  roundRect(g, INSET.x - 5, INSET.y - 5, INSET.size + 10, INSET.size + 10, 12);
  g.fill();
  g.strokeStyle = 'rgba(255,214,64,0.55)';
  g.lineWidth = 2;
  g.stroke();
  // Clip to the inset and draw the house at zoom.
  roundRect(g, INSET.x, INSET.y, INSET.size, INSET.size, 9);
  g.clip();
  const cx = INSET.x + INSET.size / 2;
  const cy = INSET.y + INSET.size / 2;
  const toPx = (x, y) => ({
    x: cx + (x - SHEET.teeX) * scale,
    y: cy + y * scale,
  });
  g.fillStyle = '#eef5fa';
  g.fillRect(INSET.x, INSET.y, INSET.size, INSET.size);
  const ring = (r, colour) => {
    g.fillStyle = colour;
    g.beginPath();
    g.arc(cx, cy, r * scale, 0, Math.PI * 2);
    g.fill();
  };
  ring(SHEET.houseR, '#2b5ea7');
  ring(SHEET.ring8R, '#f7fafc');
  ring(SHEET.ring4R, '#c22430');
  ring(SHEET.buttonR, '#f7fafc');
  // Tee and centre lines, back line.
  g.fillStyle = 'rgba(90,130,175,0.5)';
  g.fillRect(cx - 1.5, INSET.y, 3, INSET.size);
  g.fillRect(INSET.x, cy - 1.5, INSET.size, 3);
  const back = toPx(SHEET.backX, 0);
  g.fillStyle = 'rgba(43,94,167,0.8)';
  g.fillRect(back.x - 2, INSET.y, 4, INSET.size);

  const count = currentCount(match.stones);
  for (const s of match.stones) {
    if (!s.inPlay) continue;
    const p = toPx(s.x, s.y);
    if (p.x < INSET.x - 30 || p.x > INSET.x + INSET.size + 30 ||
        p.y < INSET.y - 30 || p.y > INSET.y + INSET.size + 30) continue;
    drawStone(g, s, p.x, p.y, scale, time, count.shot === s && !s.moving);
  }
  g.restore();
  // Label.
  g.fillStyle = 'rgba(13,24,40,0.85)';
  roundRect(g, INSET.x + 8, INSET.y + 8, 74, 24, 6);
  g.fill();
  g.fillStyle = '#ffd640';
  g.font = `800 14px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('HOUSE', INSET.x + 45, INSET.y + 21);
}

// ---------------------------------------------------------------- toast ----
export function drawToast(g, view) {
  if (!view.toast) return;
  const age = view.time - view.toast.at;
  if (age > 2.6) return;
  const alpha = age < 0.18 ? age / 0.18 : age > 2.1 ? 1 - (age - 2.1) / 0.5 : 1;
  const rise = Math.min(1, age / 0.3) * 8;
  g.save();
  g.globalAlpha = alpha;
  g.font = `800 30px ${FONT}`;
  const w = g.measureText(view.toast.text).width + 56;
  const x = (STAGE_W - w) / 2;
  const y = 104 - rise;
  g.fillStyle = 'rgba(13,24,40,0.88)';
  roundRect(g, x, y, w, 52, 14);
  g.fill();
  g.strokeStyle = 'rgba(255,214,64,0.7)';
  g.lineWidth = 2;
  g.stroke();
  g.fillStyle = '#fff7dd';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(view.toast.text, STAGE_W / 2, y + 27);
  g.restore();
}

// ----------------------------------------------------------------- menu ----
export const MENU_BUTTONS = [
  { id: 'play', x: 440, y: 352, w: 400, h: 58, label: 'Play vs the Rival' },
  { id: 'demo', x: 440, y: 422, w: 400, h: 48, label: 'Demo — AI vs AI' },
  { id: 'difficulty', x: 440, y: 482, w: 196, h: 44, label: 'Rival: Club' },
  { id: 'ends', x: 644, y: 482, w: 196, h: 44, label: 'Ends: 8' },
  { id: 'howto', x: 440, y: 538, w: 400, h: 44, label: 'How to play' },
];

function drawButton(g, btn, label, hover, primary) {
  g.fillStyle = primary ? (hover ? '#d42a38' : '#b01e2a') : (hover ? '#2b4a73' : 'rgba(23,42,68,0.92)');
  roundRect(g, btn.x, btn.y, btn.w, btn.h, 12);
  g.fill();
  g.strokeStyle = hover ? '#ffd640' : 'rgba(255,255,255,0.28)';
  g.lineWidth = hover ? 2.5 : 1.5;
  g.stroke();
  g.fillStyle = '#ffffff';
  g.font = `700 ${primary ? 23 : 18}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1);
}

export function drawMenu(g, view) {
  if (!iceCanvas) iceCanvas = buildIceTexture();
  g.drawImage(iceCanvas, 0, 0);
  // Decorative stones resting in the house behind the title.
  const deco = [
    { id: 501, team: 0, x: SHEET.teeX - 0.25, y: 0.3, angle: 0.7 },
    { id: 502, team: 1, x: SHEET.teeX + 0.45, y: -0.55, angle: -1.1 },
    { id: 503, team: 0, x: SHEET.teeX - 1.1, y: -0.9, angle: 2.0 },
    { id: 504, team: 1, x: 8.7, y: 0.15, angle: 0.2 },
  ];
  for (const s of deco) {
    const p = worldToScreen(s.x, s.y);
    drawStone(g, s, p.x, p.y, SCALE, view.time, false);
  }
  // Dim the sheet so the title carries.
  const grad = g.createLinearGradient(0, 0, 0, STAGE_H);
  grad.addColorStop(0, 'rgba(10,20,38,0.82)');
  grad.addColorStop(0.55, 'rgba(10,20,38,0.62)');
  grad.addColorStop(1, 'rgba(10,20,38,0.85)');
  g.fillStyle = grad;
  g.fillRect(0, 0, STAGE_W, STAGE_H);

  g.textAlign = 'center';
  g.fillStyle = '#ffd640';
  g.font = `700 17px ${FONT}`;
  g.fillText('T H E   C U R L I N G   C L U B   P R E S E N T S', STAGE_W / 2, 118);
  g.fillStyle = '#ffffff';
  g.font = `700 86px ${TITLE_FONT}`;
  g.fillText('Button & Brush', STAGE_W / 2, 196);
  g.font = `italic 400 21px ${TITLE_FONT}`;
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.fillText('Eight stones an end. Last rock wins the argument.', STAGE_W / 2, 240);
  // Two handles flanking the subtitle.
  for (const [x, team] of [[352, 0], [928, 1]]) {
    drawStone(g, { id: 600 + team, team, angle: team ? -0.7 : 0.7 }, x, 232, SCALE, view.time, false);
  }

  for (const btn of MENU_BUTTONS) {
    let label = btn.label;
    if (btn.id === 'difficulty') label = `Rival: ${view.menu.difficulty === 'pro' ? 'Pro' : 'Club'}`;
    if (btn.id === 'ends') label = `Ends: ${view.menu.ends}`;
    drawButton(g, btn, label, view.menu.hover === btn.id, btn.id === 'play');
  }
  g.font = `500 14px ${FONT}`;
  g.fillStyle = 'rgba(255,255,255,0.6)';
  g.fillText('Mouse to aim · hold to set weight · release to throw · hold to sweep · M mute', STAGE_W / 2, 628);
  if (view.showHowTo) drawHowTo(g);
}

function drawHowTo(g) {
  const x = 290;
  const y = 96;
  const w = 700;
  const h = 528;
  g.fillStyle = 'rgba(11,22,38,0.97)';
  roundRect(g, x, y, w, h, 16);
  g.fill();
  g.strokeStyle = 'rgba(255,214,64,0.6)';
  g.lineWidth = 2;
  g.stroke();
  g.textAlign = 'left';
  g.fillStyle = '#ffd640';
  g.font = `800 26px ${FONT}`;
  g.fillText('How to play', x + 36, y + 44);
  const lines = [
    ['Aim', 'Move the mouse. The dotted line is the shot you will actually play,'],
    ['', 'curl and all; the ring marks where the stone should stop.'],
    ['Weight', 'Hold the mouse button (or Space) and the meter fills through'],
    ['', 'GUARD, DRAW, HACK, TAKE-OUT and PEEL. Release to throw.'],
    ['Curl', 'A / D or the buttons pick in-turn or out-turn. The stone'],
    ['', 'breaks late, as it slows — play for the late curl.'],
    ['Sweep', 'While your stone slides, hold the mouse or Space. Sweeping'],
    ['', 'makes it run straighter and farther. Call it late, call it loud.'],
    ['Scoring', 'Only one team scores an end: a point for every stone closer'],
    ['', 'to the button than the rival’s best. The team that scores'],
    ['', 'loses the hammer (last stone); a blank end keeps it.'],
    ['Rules', 'Stones short of the far hog line come off. Guards in front'],
    ['', 'of the house are protected early in the end (free guard zone).'],
  ];
  let ly = y + 88;
  for (const [head, text] of lines) {
    if (head) {
      g.fillStyle = '#ffd640';
      g.font = `800 16px ${FONT}`;
      g.fillText(head, x + 36, ly);
    }
    g.fillStyle = '#e8f0f8';
    g.font = `400 16px ${FONT}`;
    g.fillText(text, x + 130, ly);
    ly += 27;
  }
  g.fillStyle = 'rgba(255,255,255,0.6)';
  g.font = `500 14px ${FONT}`;
  g.fillText('Click anywhere to close · R returns to the menu mid-match', x + 36, y + h - 28);
}

// -------------------------------------------------------------- overlays ----
export const OVERLAY_BUTTONS = [
  { id: 'again', x: 400, y: 500, w: 220, h: 52, label: 'Play again' },
  { id: 'menu', x: 660, y: 500, w: 220, h: 52, label: 'Menu' },
];

function drawPanel(g, x, y, w, h) {
  g.fillStyle = 'rgba(8,16,30,0.55)';
  g.fillRect(0, 0, STAGE_W, STAGE_H);
  g.fillStyle = 'rgba(13,26,45,0.97)';
  roundRect(g, x, y, w, h, 18);
  g.fill();
  g.strokeStyle = 'rgba(255,214,64,0.65)';
  g.lineWidth = 2.5;
  g.stroke();
}

export function drawEndSummary(g, view) {
  const { match } = view;
  const result = match.endResult || { team: -1, count: 0 };
  const x = 380;
  const y = 210;
  const w = 520;
  const h = 270;
  drawPanel(g, x, y, w, h);
  g.textAlign = 'center';
  g.fillStyle = '#ffd640';
  g.font = `800 18px ${FONT}`;
  g.fillText(`END ${match.scores[0].length} COMPLETE`, STAGE_W / 2, y + 46);
  g.fillStyle = '#ffffff';
  g.font = `700 44px ${TITLE_FONT}`;
  const headline = result.team === -1
    ? 'Blank end'
    : match.demo
      ? `${result.team === 0 ? 'Crimson' : 'Gold'} score${result.count > 1 ? '' : 's'} ${result.count}`
      : result.team === 0
        ? `You score ${result.count}`
        : `Rival scores ${result.count}`;
  g.fillText(headline, STAGE_W / 2, y + 104);
  g.font = `500 18px ${FONT}`;
  g.fillStyle = 'rgba(255,255,255,0.85)';
  const hammerText = match.demo
    ? `Hammer to ${match.hammer === 0 ? 'Crimson' : 'Gold'}`
    : match.hammer === 0 ? 'Hammer is yours' : 'Hammer to the Rival';
  g.fillText(
    `${match.demo ? 'Crimson' : 'You'} ${match.totals[0]} — ${match.totals[1]} ${match.demo ? 'Gold' : 'Rival'} · ${hammerText}`,
    STAGE_W / 2, y + 152,
  );
  g.font = `500 15px ${FONT}`;
  g.fillStyle = 'rgba(255,255,255,0.55)';
  g.fillText(match.demo ? 'Next end coming up…' : 'Click or press Enter for the next end', STAGE_W / 2, y + h - 36);
}

export function drawMatchOver(g, view) {
  const { match } = view;
  const x = 340;
  const y = 150;
  const w = 600;
  const h = 440;
  drawPanel(g, x, y, w, h);
  g.textAlign = 'center';
  g.fillStyle = '#ffd640';
  g.font = `800 18px ${FONT}`;
  g.fillText('FULL TIME AT THE CLUB', STAGE_W / 2, y + 48);
  g.fillStyle = '#ffffff';
  g.font = `700 52px ${TITLE_FONT}`;
  const headline = match.demo
    ? `${match.winner === 0 ? 'Crimson' : 'Gold'} take the match`
    : match.winner === 0 ? 'You win the match!' : 'The Rival takes it';
  g.fillText(headline, STAGE_W / 2, y + 112);
  g.font = `800 40px ${FONT}`;
  g.fillStyle = TEAMS[0].handleLight;
  g.fillText(String(match.totals[0]), STAGE_W / 2 - 70, y + 176);
  g.fillStyle = 'rgba(255,255,255,0.6)';
  g.font = `600 26px ${FONT}`;
  g.fillText('—', STAGE_W / 2, y + 176);
  g.fillStyle = TEAMS[1].handleLight;
  g.font = `800 40px ${FONT}`;
  g.fillText(String(match.totals[1]), STAGE_W / 2 + 70, y + 176);
  // Per-end lines.
  g.font = `600 16px ${FONT}`;
  const ends = match.scores[0].length;
  const cellW = Math.min(44, 440 / Math.max(ends, 1));
  const startX = STAGE_W / 2 - (ends * cellW) / 2;
  for (let team = 0; team < 2; team++) {
    const ly = y + 228 + team * 34;
    g.fillStyle = TEAMS[team].handleLight;
    g.textAlign = 'right';
    g.fillText(match.demo ? (team ? 'GOLD' : 'CRIMSON') : TEAMS[team].short, startX - 14, ly);
    g.textAlign = 'center';
    g.fillStyle = '#e8f0f8';
    for (let e = 0; e < ends; e++) {
      g.fillText(String(match.scores[team][e]), startX + e * cellW + cellW / 2, ly);
    }
  }
  for (const btn of OVERLAY_BUTTONS) {
    drawButton(g, btn, btn.label, view.menu.hover === btn.id, btn.id === 'again');
  }
}
