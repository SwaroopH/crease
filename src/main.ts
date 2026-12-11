import WebGL from 'three/addons/capabilities/WebGL.js'
import { Lane } from './scene'
import { hud } from './hud'
import { controls } from './input'
import { Practice, defaultBall } from './simulation'
import './style.css'

function run() {
  const canvas = document.querySelector('canvas')!
  const lane = new Lane(canvas)
  let game = new Practice(defaultBall)
  let origin = 0
  let pausedAt: number | undefined
  const ui = hud(start)
  function syncPause() {
    if (document.hidden || ui.dialog.open) {
      pausedAt ??= performance.now()
    } else if (pausedAt !== undefined) {
      origin += performance.now() - pausedAt
      pausedAt = undefined
    }
  }
  document.addEventListener('visibilitychange', syncPause)
  ui.dialog.addEventListener('close', syncPause)
  const held = controls(
    canvas,
    (action, time) => {
      if (game.phase === 'ready' && action.aim !== undefined) game.aim = action.aim
      if (!ui.dialog.open) game.input({ ...action, at: (time - origin) / 1000 })
    },
    () => start(false),
  )

  function start(repeat: boolean) {
    if (game.phase !== 'result' && game.phase !== 'ready') return
    const delivery = repeat ? game.delivery : ui.settings()
    if (repeat) ui.configure(delivery)
    ui.begin(delivery)
    game = new Practice(delivery)
    game.start()
    game.input({ ...held(), at: 0 })
    origin = performance.now()
  }

  function frame(now: number) {
    syncPause()
    if (game.phase === 'ready') {
      const d = ui.settings()
      if (
        d.speed !== game.delivery.speed ||
        d.line !== game.delivery.line ||
        d.length !== game.delivery.length
      ) {
        game = new Practice(d)
        game.aim = held().aim
      }
    }
    const flight = game.flight,
      quality = game.quality
    if (pausedAt === undefined) game.advance((now - origin) / 1000)
    if (flight < game.path.bounce && game.flight >= game.path.bounce) ui.sound(175)
    if (!quality && game.hit) ui.sound(550)
    if (!quality && game.quality === 'Bowled') ui.sound(940)
    ui.show(game)
    lane.draw(game, ui.marker.checked, now / 1000)
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}

if (WebGL.isWebGL2Available()) run()
else
  document.body.textContent =
    'Crease needs WebGL 2. Enable hardware acceleration or try a browser with WebGL 2 support.'
