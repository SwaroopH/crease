import { clamp, type Action } from './simulation'

export function controls(
  canvas: HTMLCanvasElement,
  send: (input: Omit<Action, 'at'>, time: number) => void,
  next: () => void,
) {
  const keys = new Set<string>()
  const stick = document.querySelector<HTMLElement>('#feet')!
  const aim = document.querySelector<HTMLElement>('#aim')!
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
  canvas.onpointermove = (e) => {
    if (e.pointerType !== 'mouse' || paused() || footId !== undefined || batId !== undefined) return
    angle = clamp((e.clientX / innerWidth - 0.5) * 4, -1.55, 1.55)
    send({ aim: angle }, e.timeStamp)
  }
  canvas.onpointerdown = (e) => {
    if (e.button === 0 && e.pointerType === 'mouse') send({ swing: true }, e.timeStamp)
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
    const r = aim.getBoundingClientRect()
    angle = clamp((e.clientX - r.left - r.width / 2) / (r.width * 0.3), -1.55, 1.55)
    send({ aim: angle }, e.timeStamp)
  }
  aim.onpointerdown = (e) => {
    if (batId !== undefined || e.button !== 0) return
    batId = e.pointerId
    aim.setPointerCapture(batId)
    target(e)
  }
  aim.onpointermove = target
  aim.onpointerup = (e) => {
    if (e.pointerId !== batId) return
    batId = undefined
    send({ swing: true }, e.timeStamp)
  }
  aim.onlostpointercapture = aim.onpointercancel = (e) => {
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
