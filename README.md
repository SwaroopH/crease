# Crease — 3D Cricket Nets

Read the ball from behind the batter, move your feet and time your swing. Face a varied bowling spell or fine-tune a single delivery, then review your technique in slow motion.

Crease runs in the browser using TypeScript, Three.js and WebGL 2. It’s a solo practice game, without innings, fielders or scoring.

## Run locally

Use Node.js 24 and npm, plus a browser with WebGL 2 and hardware acceleration enabled.

```sh
npm ci
npm run dev
```

Open the local URL printed in the terminal. No backend, account or API keys are needed.

## Play your first ball

Keep the defaults: **90 km/h, Middle, Good**. Select **Bowl ball** or press **Space**. Leave your feet neutral, aim straight and swing when the green ring closes around the ball. The ring marks when to start swinging, not when the bat meets the ball. Its timing changes with your stance.

- **Mouse or touch:** Drag the left pad to plant a stance. Release to keep it, drag again to adjust, or tap the center to reset. Drag the right dial to aim and release it to swing. With two thumbs, you can still change your footwork while aiming.
- **Keyboard and mouse:** Hold **W/S** for front/back foot and **A/D** to move across the crease. Move the mouse over the pitch to aim, then left-click to swing.
- **Camera:** High (default) and Shoulder look toward the bowler. TV looks toward the batter. Left and right always follow the screen, so cover is on the right in the batter views and on the left in TV.

You get one swing per ball. Only the timing ring is enabled by default. **Assists** lets you independently switch on a bounce marker, automatic lateral positioning, automatic front/back foot selection, a wider timing window and 65% delivery speed. Changes apply to the next attempt.

## Practice drills

Open **Delivery** on smaller screens. **Custom** lets you pick the bowling arm, speed (60–150 km/h), line, length and movement. Swing curves in flight; seam and spin deviate after the bounce. Fine-tune the line and bounce distance in centimeters. Negative line or movement values point toward off, positive toward leg.

- **Cover drive:** In High view choose **Off / Full / Swing**, with 20 cm toward off. Step forward and right, then aim toward cover.
- **Back-foot pull:** Choose **Leg / Short / Pace**. Step back and aim left toward square leg.
- **Read a spell:** Choose **Bowler spells** and face express pace, left-arm swing, a seam bowler or a leg-spinner.

**Repeat ball** bowls the same delivery with fresh batting input, even if you changed the editor. **Next ball** uses the current custom settings or advances the bowler's spell.

## Review a shot

The arrow shows your intended direction. The report shows actual direction on contact, contact quality, early/late timing and one coaching tip. Choose **Replay** to watch the last attempt at quarter speed. Pause near contact or toggle **Ghost** to compare your stance and bat with a simulated reference shot when one is available. **Back** returns to the same result without consuming a ball.

## Test and build

```sh
npm test
npm run build
npm run preview
```

The [simulation tests](tests/practice.test.mjs) cover ball movement, footwork, assists, timing, edges, misses, wickets, spell progression, replay fidelity and identical outcomes at 30 and 60 rendered frames per second. The production build type-checks the project and writes static files to `dist/`. The preview command serves that build locally.

## Project layout

- [src/main.ts](src/main.ts) — game loop, pauses and retries
- [src/simulation.ts](src/simulation.ts) — fixed-step ball flight, bat contact and shot outcomes
- [src/bowling.ts](src/bowling.ts) and [src/editor.ts](src/editor.ts) — bowler profiles, spells and custom deliveries
- [src/review.ts](src/review.ts) — coaching, deterministic playback and reference swings
- [src/scene.ts](src/scene.ts), [src/ground.ts](src/ground.ts), [src/players.ts](src/players.ts) and [src/models.ts](src/models.ts) — rendering, camera, practice lane and animated players
- [src/input.ts](src/input.ts) — keyboard, mouse and multi-touch controls
- [index.html](index.html), [src/hud.ts](src/hud.ts) and [src/style.css](src/style.css) — delivery settings, feedback, audio and responsive layout
