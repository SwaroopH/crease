import {
  defaultBall,
  direction,
  lengths,
  lines,
  randomBall,
  type Delivery,
  type Practice,
} from './simulation'

const el = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E

export function hud(start: (repeat: boolean) => void) {
  const main = document.querySelector('main')!
  const speed = el<HTMLInputElement>('speed'),
    line = el<HTMLSelectElement>('line'),
    length = el<HTMLSelectElement>('length')
  for (const name of Object.keys(lines)) line.add(new Option(name))
  for (const name of Object.keys(lengths)) length.add(new Option(name))
  const settings = (): Delivery => ({
    speed: +speed.value,
    line: line.value as Delivery['line'],
    length: length.value as Delivery['length'],
  })
  const update = () => {
    el('value').textContent = speed.value
    speed.style.setProperty('--fill', `${(+speed.value - 60) / 0.9}%`)
  }
  function configure(d: Delivery) {
    speed.value = String(d.speed)
    line.value = d.line
    length.value = d.length
    update()
  }
  configure(defaultBall)
  speed.oninput = update
  line.onchange = length.onchange = () => {
    line.blur()
    length.blur()
  }
  el('shuffle').onclick = () => configure(randomBall())
  el('bowl').onclick = () => start(false)
  el('repeat').onclick = () => start(true)
  el('adjust').onclick = () => main.classList.toggle('editing')
  const dialog = document.querySelector('dialog')!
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
  let audio: AudioContext | undefined,
    muted = false
  el('sound').onclick = () => {
    muted = !muted
    const btn = el('sound')
    btn.classList.toggle('active', muted)
    btn.title = muted ? 'Unmute' : 'Mute'
    btn.setAttribute('aria-label', btn.title)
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
    lastCall = ''
  return {
    settings,
    configure,
    sound,
    dialog,
    marker: el<HTMLInputElement>('marker'),
    begin(d: Delivery) {
      if (window.AudioContext) {
        audio ??= new AudioContext()
        void audio.resume()
      }
      main.classList.remove('editing')
      el('pace').textContent = `${d.speed} km/h`
      phase = ''
    },
    show(p: Practice) {
      if (p.phase !== phase) {
        phase = p.phase
        main.dataset.phase = phase
        if (phase === 'result') {
          el('action').textContent = 'Next ball'
          const ms = Math.abs(p.timing)
          const timing = !Number.isFinite(ms)
            ? 'No swing'
            : ms === 0
              ? 'On time'
              : `${ms} ms ${p.timing < 0 ? 'early' : 'late'}`
          el('quality').textContent = p.quality
          el('feedback').textContent = `${timing}${p.hit ? ` · ${direction(p.angle)}` : ''}`
        }
      }
      if (p.aim !== lastAim) {
        lastAim = p.aim
        el('needle').setAttribute('transform', `rotate(${(p.aim * 180) / Math.PI} 60 60)`)
        el('direction').textContent = direction(p.aim)
      }
      const call = p.hit
        ? 'Contact'
        : p.elapsedSwing >= 0
          ? 'Swing'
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
