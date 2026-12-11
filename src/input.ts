import { cameraAngle, type Action } from './simulation.ts'

export function pointerAim(dx: number, dy: number, handedness: number, previous: number) {
  if (Math.hypot(dx, dy) < 6) return previous
  return cameraAngle(Math.atan2(dx, -dy), handedness)
}

export function controls(
  canvas: HTMLCanvasElement,
  send: (input: Omit<Action, 'at'>, time: number) => void,
  next: () => void,
  lane: { aimOrigin: { x: number; y: number }; handedness: number },
) {
  const keys = new Set<string>()
  const stick = document.querySelector<HTMLElement>('#feet')!
  const dial = document.querySelector<SVGSVGElement>('#field')!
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
    if (e.type === 'keydown' && (paused() || e.target instanceof HTMLSelectElement)) return
    if (e.code === 'Space') {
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
  const point = (e: PointerEvent, swing: boolean) => {
    if (e.pointerType !== 'mouse' || paused() || footId !== undefined || batId !== undefined) return
    const { x, y } = lane.aimOrigin
    angle = pointerAim(e.clientX - x, e.clientY - y, lane.handedness, angle)
    send({ aim: angle, swing }, e.timeStamp)
  }
  canvas.onpointermove = (e) => point(e, false)
  canvas.onpointerdown = (e) => {
    if (e.button === 0) point(e, true)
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
    if (footId !== undefined || e.button !== 0) return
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
    if (batId !== undefined || e.button !== 0) return
    batId = e.pointerId
    dial.setPointerCapture(batId)
    target(e)
  }
  dial.onpointermove = target
  dial.onpointerup = (e) => {
    if (e.pointerId !== batId) return
    target(e)
    batId = undefined
    send({ swing: true }, e.timeStamp)
  }
  dial.onlostpointercapture = dial.onpointercancel = (e) => {
    if (e.pointerId === batId) batId = undefined
  }
  window.addEventListener('blur', () => {
    footId = batId = undefined
    keys.clear()
    footwork(0, 0, performance.now())
  })
  return {
    held: () => ({ move, step, aim: angle }),
    reset() {
      footId = batId = undefined
      if (!keys.size) footwork(0, 0, performance.now())
    },
  }
}
