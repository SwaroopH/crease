import { cameraAngle, clamp, defaultPower, type Action } from './simulation.ts'
import { settings } from './settings.ts'

export function pointerAim(dx: number, dy: number, handedness: number, previous: number) {
  if (Math.hypot(dx, dy) < 6) return previous
  return cameraAngle(Math.atan2(dx, -dy), handedness)
}

// Real milliseconds, even with slow deliveries. The curve gives 50% at
// 300 ms and 80% at 600 ms, with finer control approaching the peak.
export function chargeAt(ms: number) {
  const t = clamp(ms / 900, 0, 1)
  return {
    power: Math.round(10 + 135 * t - 45 * t * t),
    overcharge: clamp((ms - 900) / 600, 0, 1),
  }
}

export function controls(
  canvas: HTMLCanvasElement,
  send: (input: Omit<Action, 'at'>, time: number) => void,
  next: () => void,
  lane: { aimOrigin: { x: number; y: number }; handedness: number },
  canSwing: () => boolean,
) {
  const keys = new Set<string>()
  const stick = document.querySelector<HTMLElement>('#feet')!
  const dial = document.querySelector<SVGSVGElement>('#field')!
  const loft = document.querySelector<HTMLButtonElement>('#loft')!
  let loftOn = settings.flag('loft')
  loft.setAttribute('aria-pressed', String(loftOn))
  loft.onclick = () => {
    loftOn = !loftOn
    loft.setAttribute('aria-pressed', String(loftOn))
    settings.save({ loft: loftOn })
  }
  // Sample Shift on the actual swing event, not when charging or aiming starts.
  const swingAction = (e: PointerEvent) => ({ swing: true, loft: loftOn || e.shiftKey })
  const power = document.querySelector<HTMLInputElement>('#power')!
  const powerValue = document.querySelector<HTMLOutputElement>('#power-value')!
  const chargeMode = document.querySelector<HTMLInputElement>('#charge-mode')!
  const meter = document.querySelector<HTMLElement>('#charge')!
  let hold: { id: number; start: number } | undefined
  chargeMode.checked = settings.flag('chargeMode', true)
  function showMode() {
    const label = chargeMode.checked ? 'Dial power' : 'Power'
    document.querySelector('#power-label')!.textContent = label
    document.querySelector('#swing-hint')!.textContent = chargeMode.checked
      ? 'Hold & release'
      : 'Click to swing'
    document.querySelector('#power-hint')!.textContent = label
  }
  showMode()
  chargeMode.onchange = () => {
    cancelCharge()
    settings.save({ chargeMode: chargeMode.checked })
    showMode()
  }
  function cancelCharge() {
    if (!hold) return
    const { id } = hold
    hold = undefined
    meter.hidden = true
    if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id)
  }
  function updateCharge(now: number) {
    if (!hold) return
    if (!canSwing()) return cancelCharge()
    const { power, overcharge } = chargeAt(now - hold.start)
    meter.hidden = false
    meter.style.setProperty('--fill', `${power}%`)
    meter.style.setProperty(
      '--charge-color',
      overcharge ? '#ff6256' : power >= 75 ? '#ffda54' : 'var(--lime)',
    )
    meter.textContent = overcharge ? 'Overcharged' : `${power}%`
  }
  power.value = String(settings.integer('power', 0, 100, defaultPower))
  function showPower() {
    const percent = `${power.value}%`
    power.style.setProperty('--fill', percent)
    power.setAttribute('aria-valuetext', percent)
    powerValue.value = percent
  }
  showPower()
  function changePower(time: number) {
    showPower()
    settings.save({ power: +power.value })
    send({ power: +power.value }, time)
  }
  power.oninput = (e) => changePower(e.timeStamp)
  const paused = () => !!document.querySelector('dialog[open]')
  let footId: number | undefined, batId: number | undefined
  let move = 0,
    step = 0,
    angle = 0
  function footwork(x: number, y: number, time: number) {
    move = x
    step = y
    stick.style.setProperty('--x', `${x * 26}%`)
    stick.style.setProperty('--y', `${-y * 26}%`)
    send({ move, step }, time)
  }
  function keyboard(e: KeyboardEvent) {
    if (e.key === 'Shift') {
      loft.classList.toggle('held', e.shiftKey)
      return
    }
    if (e.type === 'keydown' && (paused() || e.target instanceof HTMLSelectElement)) return
    if (e.type === 'keydown' && (e.code === 'KeyQ' || e.code === 'KeyE')) {
      if (
        power.disabled ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        (e.target instanceof HTMLInputElement && e.target.type === 'number')
      )
        return
      e.preventDefault()
      power.value = String(+power.value + (e.code === 'KeyE' ? +power.step : -power.step))
      changePower(e.timeStamp)
      return
    }
    if (e.code === 'Space') {
      if (paused()) return
      e.preventDefault()
      if (e.type === 'keydown' && !e.repeat) next()
      return
    }
    if (!['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) return
    if (e.type === 'keydown') keys.add(e.code)
    else keys.delete(e.code)
    footwork(+keys.has('KeyD') - +keys.has('KeyA'), +keys.has('KeyW') - +keys.has('KeyS'), e.timeStamp)
  }
  window.addEventListener('keydown', keyboard)
  window.addEventListener('keyup', keyboard)
  const point = (e: PointerEvent, swing = false, charge?: ReturnType<typeof chargeAt>) => {
    if (e.pointerType !== 'mouse' || paused() || footId !== undefined || batId !== undefined) return
    const { x, y } = lane.aimOrigin
    angle = pointerAim(e.clientX - x, e.clientY - y, lane.handedness, angle)
    send(swing ? { aim: angle, ...swingAction(e), ...charge } : { aim: angle }, e.timeStamp)
  }
  canvas.onpointermove = (e) => point(e)
  canvas.onpointerdown = (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || !canSwing()) return
    if (footId !== undefined || batId !== undefined || hold) return
    if (!chargeMode.checked) return point(e, true)
    canvas.setPointerCapture(e.pointerId)
    hold = { id: e.pointerId, start: e.timeStamp }
    point(e)
    updateCharge(e.timeStamp)
  }
  canvas.onpointerup = (e) => {
    if (hold?.id !== e.pointerId) return
    const charge = chargeAt(e.timeStamp - hold.start)
    cancelCharge()
    if (e.button === 0 && canSwing()) point(e, true, charge)
  }
  canvas.onlostpointercapture = canvas.onpointercancel = (e) => {
    if (hold?.id === e.pointerId) cancelCharge()
  }
  const feet = (e: PointerEvent) => {
    if (footId !== e.pointerId) return
    const r = stick.getBoundingClientRect()
    const axis = (n: number) => (Math.abs(n) < 0.13 ? 0 : Math.sign(n))
    footwork(
      axis((e.clientX - r.left) / r.width - 0.5),
      axis(0.5 - (e.clientY - r.top) / r.height),
      e.timeStamp,
    )
  }
  let previousMove = 0,
    previousStep = 0
  stick.onpointerdown = (e) => {
    if (hold || footId !== undefined || e.button !== 0) return
    previousMove = move
    previousStep = step
    footId = e.pointerId
    stick.setPointerCapture(footId)
    feet(e)
  }
  stick.onpointermove = feet
  stick.onpointerup = (e) => {
    if (e.pointerId !== footId) return
    feet(e)
    footId = undefined
  }
  stick.onlostpointercapture = stick.onpointercancel = (e) => {
    if (e.pointerId !== footId) return
    footId = undefined
    footwork(previousMove, previousStep, e.timeStamp)
  }
  const target = (e: PointerEvent) => {
    if (e.pointerId !== batId) return
    const r = dial.getBoundingClientRect()
    angle = pointerAim(
      e.clientX - r.left - r.width / 2,
      e.clientY - r.top - r.height / 2,
      lane.handedness,
      angle,
    )
    send({ aim: angle }, e.timeStamp)
  }
  dial.onpointerdown = (e) => {
    if (hold || batId !== undefined || e.button !== 0) return
    batId = e.pointerId
    dial.setPointerCapture(batId)
    target(e)
  }
  dial.onpointermove = target
  dial.onpointerup = (e) => {
    if (e.pointerId !== batId) return
    target(e)
    batId = undefined
    send(swingAction(e), e.timeStamp)
  }
  dial.onlostpointercapture = dial.onpointercancel = (e) => {
    if (e.pointerId === batId) batId = undefined
  }
  document.addEventListener('visibilitychange', cancelCharge)
  window.addEventListener('blur', () => {
    cancelCharge()
    loft.classList.remove('held')
    footId = batId = undefined
    keys.clear()
    footwork(0, 0, performance.now())
  })
  return {
    updateCharge,
    held: () => ({ move, step, aim: angle, power: +power.value }),
    reset() {
      cancelCharge()
      footId = batId = undefined
      if (!keys.size) footwork(0, 0, performance.now())
    },
  }
}
