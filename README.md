# Crease — 3D Cricket Nets

Read the ball from behind the batter, move your feet and time your swing. Face a varied bowling spell or fine-tune a single delivery, then review your technique in slow motion.

Crease runs in the browser using TypeScript, Three.js and WebGL 2. It’s a solo practice game that estimates runs for each shot, without fielders or an innings total.

## Run locally

Use Node.js 24 and npm, plus a browser with WebGL 2 and hardware acceleration enabled.

```sh
npm ci
npm run dev
```

Open the local URL printed in the terminal. No backend, account or API keys are needed.

## Play your first ball

On your first visit, enter a player name or choose **Play as guest**. Crease remembers your choice in this browser’s local storage and skips the welcome screen next time. Select your name or **Guest** in the header to change it. Save a blank name to return to guest mode.

The **controls walkthrough** highlights the controls and shows when to swing. Use **Next** and **Back** or the arrow keys. **Skip tour** or **Esc** exits. Once you finish or skip, the tour won’t open automatically again. To revisit it, choose **? → Walk me through the controls**. The game pauses during the tour.

Keep the defaults: **90 km/h, Middle, Good**. Select **Bowl ball** or press **Space**. Leave your feet neutral, aim straight and swing when the green ring closes around the ball. The ring marks when to start swinging, not when the bat meets the ball. Its timing changes with your stance.

- **Keyboard and mouse:** Hold **W/S** for front/back foot and **A/D** to move across the crease. Hold the left mouse button on the pitch to charge. Keep aiming through 360° around the batter’s white dot, then **release** as the timing ring around the ball closes.
- **Charge meter:** Tap for a soft shot, or hold for **0.3 s** (50%), **0.6 s** (80%) or **0.9 s** (100%). The meter around the batter changes from green to yellow, then red if you hold past full power. Overcharging narrows the timing window and pulls the shot toward leg. The hold uses real time even with slow deliveries.
- **Mouse or touch pads:** Drag the left pad to plant a stance. Release to keep it, drag again to adjust, or tap the center to reset. Drag in any direction from the center of the right dial and release to swing. With two thumbs, you can still change your footwork while aiming.
- **Fixed power:** The right dial always uses the slider or **Q/E** (5% steps). Turn off **Assists → Hold mouse to charge** to use that same power when clicking the pitch. In this mode the swing starts on press. **65%** is the standard shot. Ease off for a shorter follow-through and more forgiving timing. Hit harder for extra pace.
- **Loft:** Hold **Shift** when you release the mouse or dial (when you click in fixed mode) to lift one shot. Tap **Loft** above the power slider to keep it on until you tap again. Ordinary drives, pulls and cuts stay low even at full power. Scoops and ramps naturally lift the ball.
- **Camera:** In High and Shoulder, aim up for straight, right for point, left for square leg and down for shots behind the keeper. TV turns the field 180°, so straight is down and behind the keeper is up.

You get one swing per ball. Only the timing ring is enabled by default. **Assists** lets you independently switch on a bounce marker, automatic lateral positioning, automatic front/back foot selection, a wider timing window and 65% delivery speed. Changes apply to the next attempt.

Crease saves the mouse control mode, fixed power, Loft toggle, delivery settings, spell progress, assists, sound, live and replay cameras, and the ghost toggle in this browser’s local storage. Refreshing returns you to the ready screen. If storage is blocked, your settings last only for the current session.

Start your step before the ring closes. The batter taps the bat during the run-up, shifts weight forward and lifts the bat as the delivery approaches. Swinging mid-step commits you to the reach you have at that instant. The raised foot lands, but you lose power and control. The wider timing assist adjusts the backlift without making the bat wider.

## Practice drills

Open **Delivery** on smaller screens. **Custom** lets you pick the bowling arm, speed (60–150 km/h), line, length and movement. Swing curves in flight; seam and spin deviate after the bounce. Fine-tune the line and bounce distance in centimeters. Negative line or movement values point toward off, positive toward leg.

- **Cover drive:** In High view choose **Off / Full / Swing**, with 20 cm toward off. Step forward and right, then aim toward cover.
- **Lofted drive:** Choose **Middle / Full / Pace**, step forward and aim straight. Play once normally, then repeat at the same power with **Shift** held at release. Compare launch angles. Early swings tend to send the ball higher; late swings flatten the shot.
- **Back-foot pull:** Choose **Leg / Short / Pace**. Step back and aim left toward square leg.
- **Late cut:** Choose **Off / Short / Pace**. Step back and aim down and right toward backward point.
- **Sweep or reverse sweep:** Choose **Full / Spin** with zero deviation. Step forward and aim just behind square, left for a leg-side sweep on **Leg** or right for a reverse sweep on **Off**.
- **Scoop:** Choose **Middle / Full / Pace**, step forward and aim straight down behind the keeper.
- **Find the edge:** At **90 km/h / Middle / Good**, keep your feet neutral and aim straight. Compare an on-time drive at 0 cm with one at +8 cm using **Fine-tune line & length**. The second should catch the edge and deflect. At +11 cm it should miss the bat.
- **Avoid the toe:** Try **Middle / Full** with neutral feet, then repeat with an early front-foot step. Compare how low the ball meets the blade and how quickly it comes off.
- **Read a spell:** Choose **Bowler spells** and face express pace, left-arm swing, a seam bowler or a leg-spinner.
- **Compare power:** Play straight at 30%, 65% and 100% using **Repeat ball**. Compare the exit speeds in the shot reports and watch the follow-through in replay. A clean drive can beat a harder shot off the edge.

**Repeat ball** bowls the same delivery with fresh batting input, even if you changed the editor. **Next ball** uses the current custom settings or advances the bowler's spell.

## Review a shot

The arrow shows your intended direction. The game chooses a stroke based on that direction, your stance and the delivery. The report shows the stroke and actual direction on contact, power, exit speed, launch angle, contact quality, early/late timing and one coaching tip. A negative angle means the ball left the bat toward the ground.

After contact, the speed display switches to metres travelled. The report separates that measurement from the open-field estimates:

- **In nets** follows the ball’s actual path from the bat to the net, including its arc and bounces.
- **Est. carry** is the horizontal distance to the first bounce on an open field. **Est. range** includes the roll. Both use the ball’s exit speed, launch angle and contact height, with air and grass resistance.
- **Potential runs** assumes a 70 m boundary in every direction. Reaching the rope on the full gives six; reaching it after a bounce gives four. Shorter shots earn an estimated one, two or three runs at 10, 30 and 50 m respectively. Anything shorter or missed counts as zero.

Choose **Replay** to watch at quarter speed. The default **Side-on** camera shows your footwork and bat path through the finish. Select **Contact** to freeze the first touch of the ball or **Closest** to inspect a missed swing. You can switch cameras while paused and toggle **Ghost** to compare against a simulated reference shot when available. **Back** restores your live camera and the same result without consuming a ball.

The green timing band shows the swing-start range for a middled shot. Timing alone doesn't guarantee one: the ball has to meet the moving blade near its sweet spot. Edges deflect and toe hits lose pace. A miss is measured at the ball's closest approach to the bat, so the tip can distinguish timing from footwork or alignment.

## Test and build

```sh
npm test
npm run build
npm run preview
```

The [simulation tests](tests/practice.test.mjs) cover ball movement, footwork, assists, timing, edges, misses, wickets, spell progression, replay fidelity and identical outcomes at 30 and 60 rendered frames per second. The production build type-checks the project and writes static files to `dist/`. The preview command serves that build locally.

## Project layout

- [src/main.ts](src/main.ts) — game loop, pauses and retries
- [src/settings.ts](src/settings.ts) — local preference storage and validation
- [src/simulation.ts](src/simulation.ts) — fixed-step ball flight, swing timing and shot outcomes
- [src/outfield.ts](src/outfield.ts) — projected carry, range and potential runs
- [src/batting.ts](src/batting.ts) and [src/impact.ts](src/impact.ts) — shared stance and bat pose, swept ball–blade contact
- [src/bowling.ts](src/bowling.ts) and [src/editor.ts](src/editor.ts) — bowler profiles, spells and custom deliveries
- [src/review.ts](src/review.ts) — coaching, deterministic playback and reference swings
- [src/scene.ts](src/scene.ts), [src/ground.ts](src/ground.ts), [src/players.ts](src/players.ts) and [src/models.ts](src/models.ts) — rendering, camera, practice lane and animated players
- [src/input.ts](src/input.ts) — keyboard, mouse and multi-touch controls
- [src/tour.ts](src/tour.ts) — guided controls walkthrough and spotlight positioning
- [index.html](index.html), [src/hud.ts](src/hud.ts) and [src/style.css](src/style.css) — delivery settings, feedback, audio and responsive layout
