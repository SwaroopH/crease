import { deliveryEditor } from './editor'
import { lateralStep } from './batting'
import { projectShot } from './outfield'
import { coach, type Review } from './review'
import { playerNameLimit, settings } from './settings'
import { walkthrough } from './tour'
import {
  cameraAngle,
  defaultAssists,
  type Assists,
  direction,
  type Delivery,
  type Practice,
} from './simulation'

const el = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E

function playerDialog() {
  const dialog = el<HTMLDialogElement>('welcome')
  const input = el<HTMLInputElement>('player-name')
  const player = el('player')
  const skip = el('player-skip')
  input.maxLength = playerNameLimit

  function showName() {
    const label = settings.playerName() || 'Guest'
    el('player-label').textContent = label
    player.title = `Edit player: ${label}`
    player.setAttribute('aria-label', player.title)
  }
  function open(intro: boolean) {
    dialog.classList.toggle('intro', intro)
    input.value = settings.playerName() ?? ''
    el('name-hint').textContent = intro ? 'Saved only in this browser.' : 'Leave blank to play as a guest.'
    el('player-submit').textContent = intro ? 'Enter the nets' : 'Save name'
    skip.textContent = intro ? 'Play as guest' : 'Cancel'
    skip.onclick = () => {
      if (intro) settings.save({ playerName: '' })
      dialog.close()
    }
    dialog.showModal()
  }
  el('player-form').onsubmit = () => {
    settings.save({ playerName: input.value.trim() })
    showName()
  }
  player.onclick = () => open(false)
  showName()
  if (settings.playerName() === undefined) open(true)
  return dialog
}

function showDistance(p: Practice) {
  el('shot-distance').hidden = !p.hit
  if (!p.hit) return
  const { carry, range, runs } = projectShot(p)
  // Round estimates down so a ball just short of the rope never reads 70 m.
  const estimate = (metres: number) => `${Math.floor(metres * 10) / 10} m`
  el('travelled').textContent = `${p.travelled.toFixed(1)} m`
  el('carry').textContent = estimate(carry)
  el('range').textContent = estimate(range)
  el('runs').textContent = String(runs)
}

export function hud(
  start: (repeat: boolean) => void,
  review: (action: 'play' | 'inspect' | 'close') => void,
) {
  const main = document.querySelector('main')!
  const welcome = playerDialog()
  const editor = deliveryEditor()
  const power = el<HTMLInputElement>('power')
  const loft = el<HTMLButtonElement>('loft')
  el('bowl').onclick = () => start(false)
  el('repeat').onclick = () => start(true)
  el('adjust').onclick = () => main.classList.toggle('editing')
  let frozen = false,
    compare = settings.flag('compare', true)
  el('compare').setAttribute('aria-pressed', String(compare))
  el('replay').onclick = () => {
    main.classList.remove('editing')
    frozen = false
    review('play')
  }
  el('back').onclick = () => review('close')
  el('inspect').onclick = () => {
    frozen = true
    review('inspect')
  }
  el('pause').onclick = () => {
    if (el('pause').textContent === 'Restart') {
      frozen = false
      review('play')
    } else frozen = !frozen
  }
  el('compare').onclick = () => {
    compare = !compare
    settings.save({ compare })
    el('compare').setAttribute('aria-pressed', String(compare))
  }
  const dialog = document.querySelector<HTMLDialogElement>('dialog[aria-labelledby=guide]')!
  const tour = walkthrough(welcome, dialog)
  const options = el<HTMLDialogElement>('options')
  const assists = { ...defaultAssists }
  for (const key of Object.keys(assists) as (keyof Assists)[]) {
    const toggle = el<HTMLInputElement>(key)
    toggle.checked = assists[key] = settings.flag(key, assists[key])
    toggle.onchange = () => {
      assists[key] = toggle.checked
      settings.save({ [key]: toggle.checked })
    }
  }
  el('assists').onclick = () => options.showModal()
  el('help').onclick = () => dialog.showModal()
  el('close').onclick = el('done').onclick = () => dialog.close()
  const expand = el('expand')
  expand.hidden = !document.fullscreenEnabled
  expand.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      expand.hidden = true
    }
  }
  document.onfullscreenchange = () => {
    expand.classList.toggle('active', !!document.fullscreenElement)
    expand.title = document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen'
    expand.setAttribute('aria-label', expand.title)
  }
  let audio: AudioContext | undefined
  let muted = settings.flag('muted')
  function showMute() {
    const btn = el('sound')
    btn.classList.toggle('active', muted)
    btn.title = muted ? 'Unmute' : 'Mute'
    btn.setAttribute('aria-label', btn.title)
  }
  showMute()
  el('sound').onclick = () => {
    muted = !muted
    showMute()
    settings.save({ muted })
  }
  const sound = (freq: number) => {
    if (muted || !audio) return
    const o = audio.createOscillator(),
      gain = audio.createGain(),
      t = audio.currentTime
    o.type = 'triangle'
    o.frequency.setValueAtTime(freq, t)
    o.frequency.exponentialRampToValueAtTime(freq * 0.38, t + 0.08)
    gain.gain.setValueAtTime(0.43, t)
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12)
    o.connect(gain).connect(audio.destination)
    o.start(t)
    o.stop(t + 0.13)
  }
  let phase = '',
    lastAim = Infinity,
    lastSide = 0,
    lastCall = ''
  return {
    editor,
    sound,
    assists,
    get comparing() {
      return compare
    },
    get frozen() {
      return frozen
    },
    get paused() {
      return dialog.open || options.open || welcome.open || tour.open
    },
    begin(d: Delivery) {
      if (window.AudioContext) {
        audio ??= new AudioContext()
        void audio.resume()
      }
      main.classList.remove('editing')
      el('pace').textContent = `${d.speed} km/h`
      phase = ''
    },
    show(p: Practice, handedness: number, playback?: Review) {
      const current = tour.open ? 'tour' : playback ? 'review' : p.phase
      if (current === 'follow' && p.hit) el('pace').textContent = `${p.travelled.toFixed(1)} m`
      const locked = !!playback || (p.phase !== 'result' && Number.isFinite(p.swing))
      if (power.disabled !== locked) power.disabled = loft.disabled = locked
      if (playback) {
        el('compare').hidden = !playback.ghost
        const text = p.phase === 'result' ? 'Restart' : frozen ? 'Resume' : 'Pause'
        if (el('pause').textContent !== text) el('pause').textContent = text
      }
      if (current !== phase) {
        phase = current
        main.dataset.phase = phase
        if (phase === 'tour') el('action').textContent = 'Bowl ball'
        if (phase === 'result') {
          el('action').textContent = 'Next ball'
          el('inspect').hidden = !p.closestTime
          el('inspect').textContent = p.hit ? 'Contact' : 'Closest'
          const ms = Math.abs(p.timing)
          const timing = !Number.isFinite(ms)
            ? 'No swing'
            : ms === 0
              ? 'On time'
              : `${ms} ms ${p.timing < 0 ? 'early' : 'late'}`
          el('quality').textContent = p.quality
          el('stroke').textContent = p.hit ? p.shot : ''
          el('feedback').textContent = `${timing} · ${p.hit ? direction(p.angle) : '0 runs'}`
          showDistance(p)
          const stats = el('shot-stats')
          stats.hidden = !Number.isFinite(p.swing)
          const exit = p.impact
            ? ` · Exit speed ${Math.round(p.impact.speed * 3.6)} km/h · Launch ${Math.round(p.impact.launch)}°`
            : ''
          stats.textContent = `${p.loft ? 'Lofted · ' : ''}Power ${p.power}%${p.overcharge ? ' · Overcharged' : ''}${exit}`
          el('tip').textContent = coach(p)
          el('tick').hidden = !Number.isFinite(ms)
          el('tick').style.left = `${Math.min(99, Math.max(1, 50 + p.timing / 5))}%`
          el('track').style.setProperty('--zone', `${p.goodTiming * 200}%`)
        }
      }
      if (p.aim !== lastAim || lastSide !== handedness) {
        lastSide = handedness
        lastAim = p.aim
        el('needle').setAttribute(
          'transform',
          `rotate(${(cameraAngle(p.aim, handedness) * 180) / Math.PI} 60 60)`,
        )
        el('direction').textContent = direction(p.aim)
      }
      if (p.phase === 'bowling') {
        const stick = el('feet')
        stick.style.setProperty('--x', `${(p.x / lateralStep) * handedness * 26}%`)
        stick.style.setProperty('--y', `${-p.step * 26}%`)
      }
      const call = p.hit
        ? 'Contact'
        : p.elapsedSwing >= 0
          ? p.loft
            ? 'Lofted swing'
            : 'Swing'
          : p.flight < 0
            ? 'Run-up'
            : p.flight < p.path.bounce
              ? 'Released'
              : 'Bounce'
      if (call !== lastCall) {
        el('call').textContent = lastCall = call
      }
    },
  }
}
