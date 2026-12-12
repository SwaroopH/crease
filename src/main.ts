import WebGL from 'three/addons/capabilities/WebGL.js'
import { Lane, type View } from './scene'
import { hud } from './hud'
import { controls } from './input'
import { Review } from './review'
import { settings } from './settings'
import { Practice, playTime, type Action } from './simulation'
import './style.css'

function run() {
  const canvas = document.querySelector('canvas')!
  const lane = new Lane(canvas)
  let origin = 0
  let pausedAt: number | undefined
  let playback: Review | undefined
  let lastFrame = 0
  const camera = document.querySelector<HTMLSelectElement>('#camera')!
  const side = document.querySelector<HTMLOptionElement>('#side')!
  let liveView = settings.choice('camera', ['high', 'shoulder', 'tv'], 'high')
  let replayView = settings.choice('replayCamera', ['high', 'shoulder', 'tv', 'side'], 'side')
  camera.value = liveView
  lane.setView(liveView)
  function setPlayback(next?: Review) {
    if (!!next !== !!playback) {
      side.hidden = side.disabled = !next
      const view = next ? replayView : liveView
      camera.value = view
      lane.setView(view)
    }
    playback = next
  }
  const ui = hud(start, (action) => {
    setPlayback(action === 'close' ? undefined : new Review(game, action === 'inspect'))
  })
  let preview = ui.editor.preview
  let game = new Practice(preview)
  camera.onchange = () => {
    const view = camera.value as View
    if (playback) {
      replayView = view
      settings.save({ replayCamera: view })
    } else if (view !== 'side') {
      liveView = view
      settings.save({ camera: view })
    }
    lane.setView(view)
    camera.blur()
  }
  function toPitch(action: Omit<Action, 'at'>, at: number): Action {
    const { move } = action
    return {
      ...action,
      at,
      move: move === undefined ? undefined : move * lane.handedness,
    }
  }
  function syncPause() {
    if (document.hidden || ui.paused) {
      pausedAt ??= performance.now()
    } else if (pausedAt !== undefined) {
      origin += performance.now() - pausedAt
      pausedAt = undefined
    }
  }
  document.addEventListener('visibilitychange', syncPause)
  document.querySelectorAll('dialog').forEach((d) => d.addEventListener('close', syncPause))
  const clock = (time: number) => playTime((time - origin) / 1000, game.assists.slow)
  const input = controls(
    canvas,
    (action, time) => {
      if (!ui.paused) game.input(toPitch(action, clock(time)))
    },
    () => start(false),
    lane,
    () => game.phase === 'bowling' && !Number.isFinite(game.swing) && !document.hidden && !ui.paused,
  )

  function start(repeat: boolean) {
    if (game.phase !== 'result' && game.phase !== 'ready') return
    setPlayback()
    const delivery = repeat ? game.delivery : ui.editor.next()
    ui.begin(delivery)
    input.reset()
    game = new Practice(delivery, ui.assists)
    game.start()
    game.input(toPitch(input.held(), 0))
    origin = performance.now()
  }

  function frame(now: number) {
    syncPause()
    const elapsed = Math.min(0.1, (now - lastFrame) / 1000)
    lastFrame = now
    requestAnimationFrame(frame)
    if (playback) {
      if (pausedAt === undefined && !ui.frozen) playback.advance(elapsed)
      ui.show(playback.actual, lane.handedness, playback)
      lane.draw(playback.actual, game.assists.marker, now / 1000, playback, ui.comparing)
      return
    }
    if (game.phase === 'ready') {
      if (preview !== ui.editor.preview) {
        preview = ui.editor.preview
        game = new Practice(preview)
      }
      game.aim = input.held().aim
    }
    const flight = game.flight,
      quality = game.quality
    if (pausedAt === undefined) game.advance(clock(now))
    input.updateCharge(now)
    if (flight < game.path.bounce && game.flight >= game.path.bounce) ui.sound(175)
    if (!quality && game.hit) ui.sound(550)
    if (!quality && game.quality === 'Bowled') ui.sound(940)
    ui.show(game, lane.handedness)
    lane.draw(
      game,
      game.phase === 'ready' ? ui.assists.marker && !ui.editor.inSpell : game.assists.marker,
      now / 1000,
    )
  }
  requestAnimationFrame(frame)
}

if (WebGL.isWebGL2Available()) run()
else
  document.body.textContent =
    'Crease needs WebGL 2. Enable hardware acceleration or try a browser with WebGL 2 support.'
