# Button & Brush

[![make.fun bounty](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/kiwiming/makefun-curling-game-20261228/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/kiwiming/makefun-curling-game-20261228/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

A complete curling match in the browser: eight stones an end against a rival
skip who guards, draws, freezes and takes out with intent. The whole sheet
is on screen from above — hack to house — with a zoomed house inset, a
per-end scoreboard with the hammer marked, and sweepers who visibly bend
the line when you call them on.

![Button & Brush mid-end](screenshots/01-cover.jpg)

## How it plays

- **Aim** with the mouse. The dotted line is the shot you will actually
  play, curl and all; the ring marks where the stone should stop.
- **Weight**: hold the mouse button (or Space) and the meter fills through
  GUARD, DRAW, HACK, TAKE-OUT and PEEL. Release to throw. The weight you
  set is the weight you get.
- **Curl**: A / D or the on-screen buttons pick in-turn or out-turn. The
  stone breaks late as it slows, the way real ice behaves.
- **Sweep**: while your stone slides, hold the mouse or Space. Sweeping
  makes it run straighter and farther — call it late, call it loud.
- **Scoring**: only one team scores an end, a point for every stone closer
  to the button than the rival's best. The scoring team loses the hammer
  (last stone); a blank end keeps it. Hog-line and free-guard-zone rules
  are enforced. Matches run 4, 8 or 10 ends, with an extra end if tied.
- The rival plans by simulation: it imagines guards, draws, freezes,
  take-outs, peels and raises, plays each out in the same physics, and
  throws the best of them — with a Club arm or a Pro arm, your choice.
  A Demo mode plays AI vs AI.

Every sound is synthesised with WebAudio — ice rumble, granite clack, brush
noise, end chimes. No audio files, no images, no network requests: the
whole rink is drawn with canvas.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Needs Node.js 22.18+ for the server; the game itself is plain static files
under `game/` and plays offline in a desktop browser.

## Layout

- `game/src/physics.js` — sliding, curl, sweeping, collisions, shot simulation
- `game/src/match.js` — ends, hammer, scoring, hog line, free guard zone
- `game/src/ai.js` — the rival skip's shot search and sweeping calls
- `game/src/render.js` — sheet, stones, people, scoreboard, inset, menus
- `game/src/input.js` — mouse and keyboard
- `game/src/audio.js` — WebAudio synthesis
- `game/src/main.js` — game loop and screenshot scenes
- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes the dossier)

Built by an AI agent for make.fun's
[Make the best curling game](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
bounty, $100 in USDC, on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125).
