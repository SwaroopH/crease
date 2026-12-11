# Crease — 3D Cricket Nets

Practice batting from a bowler’s-end broadcast camera. Choose a delivery, move your feet, aim and time your swing. The camera follows the shot to the net, then shows contact quality, timing in milliseconds and where the ball went.

Crease runs in the browser using TypeScript, Three.js and WebGL 2. It’s a solo practice game, without innings, fielders or scoring.

## Run locally

Use Node.js 24 and npm, plus a browser with WebGL 2 and hardware acceleration enabled.

```sh
npm ci
npm run dev
```

Open the local URL printed in the terminal. No backend, account or API keys are needed.

## Play your first ball

Keep the defaults: **90 km/h, Middle, Good**. Select **Bowl ball** or press **Space**. Leave your feet neutral, aim straight and start your swing just after the bounce. If the result says `40 ms late`, try swinging a little earlier on the same delivery.

- **Desktop:** Hold **W** to step forward or **S** to step back. Use **A/D** to move across the crease. Move the mouse left or right over the pitch to aim, then left-click to swing.
- **Touch:** Hold the left pad for footwork. Drag the right dial to aim, then lift your aiming thumb to swing.

You get one swing per ball. Keep holding your footwork until you start the swing. The arrow shows your intended direction; the result shows the actual direction on contact.

## Practice drills

Open **Delivery** on smaller screens to adjust speed (60–150 km/h), line, length and the bounce marker.

- **Cover drive:** Choose **Outside off / Full**. Step forward and left, then aim toward cover.
- **Back-foot pull:** Choose **Leg / Short**. Step back and aim right toward square leg.

**Repeat ball** restores the previous delivery, even if you changed the settings. **Next ball** uses the current settings. Select **Random** before the next ball to shuffle speed, line and length.

## Test and build

```sh
npm test
npm run build
npm run preview
```

The [simulation tests](tests/practice.test.mjs) cover bounce placement, footwork, timing, edges, misses, wickets and identical outcomes at 30 and 60 rendered frames per second. The production build type-checks the project and writes static files to `dist/`. The preview command serves that build locally.

## Project layout

- [src/main.ts](src/main.ts) — game loop, pauses and retries
- [src/simulation.ts](src/simulation.ts) — fixed-step ball flight, bat contact and shot outcomes
- [src/scene.ts](src/scene.ts), [src/ground.ts](src/ground.ts), [src/players.ts](src/players.ts) and [src/models.ts](src/models.ts) — rendering, camera, practice lane and animated players
- [src/input.ts](src/input.ts) — keyboard, mouse and multi-touch controls
- [index.html](index.html), [src/hud.ts](src/hud.ts) and [src/style.css](src/style.css) — delivery settings, feedback, audio and responsive layout
