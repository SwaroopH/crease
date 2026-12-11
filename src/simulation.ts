export const lines = { 'Outside off': -0.48, Off: -0.21, Middle: 0, Leg: 0.21, 'Outside leg': 0.48 }
export const lengths = { Full: 3.3, Good: 5.55, Short: 8.65 }
export type Style = 'Pace' | 'Swing' | 'Seam' | 'Spin'
export type Delivery = {
  speed: number
  line: keyof typeof lines
  length: keyof typeof lengths
  style?: Style
  movement?: number
  lineCm?: number
  lengthCm?: number
  leftArm?: boolean
}
export type Point = { x: number; y: number; z: number }
export type Action = {
  at: number
  move?: number
  step?: number
  aim?: number
  swing?: boolean
  appliedAt?: number
}
export const defaultAssists = {
  ring: true,
  marker: false,
  lateral: false,
  stride: false,
  wide: false,
  slow: false,
}
export type Assists = typeof defaultAssists
export type Quality = 'Clean' | 'Middled' | 'Edge' | 'Missed' | 'Bowled' | 'Left'
export const defaultBall: Delivery = { speed: 90, line: 'Middle', length: 'Good' }
export const RUN_UP = 1.65
export const BAT_DELAY = 0.135
export function playTime(seconds: number, slow: boolean) {
  return slow && seconds > RUN_UP ? RUN_UP + (seconds - RUN_UP) * 0.65 : seconds
}
const DT = 1 / 240
const radius = 0.036
const gravity = 9.81
export const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n))

export function randomBall(): Delivery {
  const pick = <T extends string>(obj: Record<T, number>) => {
    const names = Object.keys(obj) as T[]
    return names[Math.floor(Math.random() * names.length)]
  }
  return { speed: 60 + 5 * Math.floor(Math.random() * 19), line: pick(lines), length: pick(lengths) }
}

// World units are metres, with the striker's middle stump at the origin.
export function trajectory(delivery: Delivery) {
  const spin = delivery.style === 'Spin'
  const release = { x: (delivery.leftArm ? 1 : -1) * (spin ? 0.82 : 0.68), y: spin ? 2 : 2.16, z: 18.9 }
  const z = delivery.lengthCm !== undefined ? delivery.lengthCm / 100 : lengths[delivery.length],
    line = delivery.lineCm !== undefined ? delivery.lineCm / 100 : lines[delivery.line]
  // Movement is signed deviation in metres from the selected line at the popping crease.
  const drift = (delivery.movement ?? 0) / 100
  const flightDistance = release.z - z
  const toCrease = z - 1.3
  const curve = delivery.style === 'Swing' ? drift / (1 + (2 * toCrease) / flightDistance) : 0
  const turn = delivery.style === 'Spin' || delivery.style === 'Seam' ? drift / toCrease : 0
  const pace = delivery.speed / 3.6
  const bounce = flightDistance / pace
  const vy = (radius - release.y) / bounce + (gravity * bounce) / 2
  const restitution =
    (spin ? 0.56 : 0.52) + clamp((z - 6.5) / 2, 0, 1) * Math.max(0, 100 - delivery.speed) * 0.0027
  const rebound = (gravity * bounce - vy) * restitution
  const exitPace = pace * (spin ? 0.75 : 0.81)
  const arrival = (depth: number) => bounce + (z - depth) / exitPace
  const at = (time: number): Point => {
    const t = Math.max(0, time)
    const after = t - bounce
    const depth = after < 0 ? release.z - pace * t : z - exitPace * after
    // Swing curves in flight then keeps its tangent. Seam and spin start at the bounce.
    const deviation =
      after < 0 ? curve * (t / bounce) ** 2 : curve + (z - depth) * (turn + (2 * curve) / flightDistance)
    const height =
      after < 0
        ? release.y + vy * t - (gravity * t * t) / 2
        : radius + rebound * after - (gravity * after * after) / 2
    return {
      x: line + ((release.x - line) * (depth - 1.3)) / (release.z - 1.3) + deviation,
      y: Math.max(radius, height),
      z: depth,
    }
  }
  const height = at(arrival(1.35)).y
  const step = height < 0.4 ? 1 : height > 0.66 ? -1 : 0
  return { bounce, arrival, at, step, release }
}

export const wrapAngle = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))

// World angles start at the bowler (+Z). Screen angles start at twelve o'clock.
// This reflection is its own inverse, so the dial and the pointer use the same transform.
export function cameraAngle(angle: number, handedness: number) {
  return wrapAngle((handedness === 1 ? Math.PI : 0) - angle)
}

export function direction(angle: number) {
  const a = Math.abs(angle)
  if (a < 0.24) return 'Straight'
  if (a > 2.94) return 'Behind keeper'
  if (a > 2.32) return angle < 0 ? 'Third man' : 'Fine leg'
  if (a > 1.74) return angle < 0 ? 'Backward point' : 'Backward square'
  if (angle < 0) return a < 0.61 ? 'Mid-off' : a < 1.23 ? 'Cover' : 'Point'
  return a < 0.61 ? 'Mid-on' : a < 1.23 ? 'Midwicket' : 'Square leg'
}

// The same field position can be reached with different strokes. Choose at the
// start of the swing, using the ball's predicted height at the planted stance.
function stroke(aim: number, step: number, ball: Point, style?: Style) {
  const angle = Math.abs(aim)
  if (angle < 1.15) return angle < 0.24 ? 'Straight drive' : aim < 0 ? 'Cover drive' : 'On drive'
  if (angle > 2.7 && step > 0.5 && ball.y < 0.51 && Math.abs(ball.x) < 0.36) return 'Scoop'
  if (angle > 2.94) return 'Ramp'
  if (style === 'Spin' && step > 0.5 && ball.y < 0.56 && angle < 2.48)
    return aim < 0 ? 'Reverse sweep' : 'Sweep'
  if (aim < 0) {
    if (angle > 2.42) return 'Glide'
    if (step < -0.5 && ball.y > 0.48) return angle > 1.74 ? 'Late cut' : 'Cut'
    return 'Square drive'
  }
  if (step < -0.5 && ball.y > 0.58 && angle < 2.34) return 'Pull'
  return angle > 1.74 ? 'Leg glance' : 'Flick'
}

type Stroke = ReturnType<typeof stroke>
const strokes: Record<Stroke, { power: number; lift: number }> = {
  'Straight drive': { power: 1, lift: 3 },
  'Cover drive': { power: 1, lift: 3 },
  'On drive': { power: 1, lift: 3 },
  'Square drive': { power: 0.88, lift: 2 },
  Scoop: { power: 0.5, lift: 9 },
  Ramp: { power: 0.56, lift: 7 },
  Sweep: { power: 0.82, lift: 2 },
  'Reverse sweep': { power: 0.74, lift: 2 },
  Glide: { power: 0.52, lift: 1.6 },
  'Late cut': { power: 0.67, lift: 2 },
  Cut: { power: 0.92, lift: 2.5 },
  Pull: { power: 1.03, lift: 4.8 },
  'Leg glance': { power: 0.58, lift: 1.9 },
  Flick: { power: 0.8, lift: 3 },
}

export class Practice {
  assists: Assists
  delivery: Delivery
  path: ReturnType<typeof trajectory>
  phase: 'ready' | 'bowling' | 'follow' | 'result' = 'ready'
  time = 0
  x = 0
  step = 0
  aim = 0
  swing = Infinity
  shot: Stroke | null = null
  ball: Point
  velocity = { x: 0, y: 0, z: 0 }
  quality: Quality | null = null
  angle = 0
  timing = 0
  contactTime = 0
  readonly history: Action[] = []
  offset: { dx: number; dy: number } | null = null
  contactError = Infinity
  private actions: Action[] = []
  private move = 0
  private stride = 0

  constructor(delivery: Delivery, assists: Partial<Assists> = {}) {
    this.assists = { ...defaultAssists, ...assists }
    this.delivery = { ...delivery }
    this.path = trajectory(this.delivery)
    this.ball = { ...this.path.release }
  }

  get flight() {
    return this.time - RUN_UP
  }
  get depth() {
    return 1.35 + 0.42 * this.step
  }
  get ideal() {
    return RUN_UP + this.path.arrival(this.depth) - BAT_DELAY
  }
  get cueRemaining() {
    return this.ideal - this.time
  }
  get window() {
    return this.assists.wide ? 0.18 : 0.12
  }
  get elapsedSwing() {
    return this.time - this.swing
  }
  get hit() {
    return this.quality !== null && ['Middled', 'Clean', 'Edge'].includes(this.quality)
  }

  // The animated blade and collision checks share this moving sweet spot.
  get bat(): Point {
    const progress = clamp((this.elapsedSwing - BAT_DELAY) / (this.window - 0.01), -1, 1)
    const lateral = Math.sin(this.aim)
    return {
      x: this.x + 0.22 * lateral + progress * 0.39 * lateral,
      y: 0.53 - this.step * 0.27 + progress * progress * 0.48,
      z: this.depth + progress * 0.53,
    }
  }

  start() {
    this.phase = 'bowling'
  }

  input(action: Action) {
    if (this.phase === 'bowling') this.actions.push(action)
  }

  advance(to: number) {
    while (this.time + DT <= to + 1e-9 && (this.phase === 'bowling' || this.phase === 'follow')) {
      const previous = this.bat
      this.time += DT
      if (this.phase === 'follow') this.follow()
      else this.bowl(previous)
    }
  }

  private bowl(oldBat: Point) {
    const oldBall = this.ball
    while (this.actions.length && (this.actions[0].appliedAt ?? this.actions[0].at) <= this.time) {
      const action = this.actions.shift()!
      if (Number.isFinite(this.swing)) continue
      // Retain both the gesture timestamp and the tick that actually received it.
      this.history.push({ ...action, appliedAt: this.time })
      this.move = action.move ?? this.move
      this.stride = action.step ?? this.stride
      this.aim = action.aim ?? this.aim
      if (action.swing) {
        this.swing = action.at
        this.shot = stroke(
          this.aim,
          this.step,
          this.path.at(this.path.arrival(this.depth)),
          this.delivery.style,
        )
      }
    }
    if (!Number.isFinite(this.swing)) {
      const stride = this.assists.stride ? this.path.step : this.stride
      this.step += clamp(stride - this.step, -DT * 7, DT * 7)
      const target = this.assists.lateral
        ? clamp(this.path.at(this.path.arrival(this.depth)).x - 0.22 * Math.sin(this.aim), -0.5, 0.5)
        : 0.35 * this.move
      this.x += clamp(target - this.x, -DT * 3, DT * 3)
    }
    this.ball = this.path.at(this.flight)
    const bat = this.bat
    const before = oldBall.z - oldBat.z,
      after = this.ball.z - bat.z
    if (before >= 0 && after <= 0 && Number.isFinite(this.swing)) {
      const fraction = before / (before - after)
      const dx = (oldBall.x - oldBat.x) * (1 - fraction) + (this.ball.x - bat.x) * fraction
      const dy = (oldBall.y - oldBat.y) * (1 - fraction) + (this.ball.y - bat.y) * fraction
      const error = this.swing - this.ideal
      this.offset = { dx, dy }
      this.contactError = Math.max(Math.abs(dx) / 0.19, Math.abs(dy) / 0.335, Math.abs(error) / this.window)
      if (Math.abs(error) <= this.window && Math.abs(dx) < 0.19 && Math.abs(dy) < 0.335) {
        this.strike(dx, dy, error)
        return
      }
    }
    if (this.ball.z <= 0) {
      const wicket = this.path.at(this.path.arrival(0))
      this.quality =
        Math.abs(wicket.x) < 0.155 && wicket.y < 0.77
          ? 'Bowled'
          : Number.isFinite(this.swing)
            ? 'Missed'
            : 'Left'
      this.timing = Math.round(1000 * (this.swing - this.ideal))
      this.phase = 'result'
    }
  }

  private strike(dx: number, dy: number, error: number) {
    const miss = this.contactError
    this.quality = miss < 0.37 ? 'Middled' : miss < 0.77 ? 'Clean' : 'Edge'
    this.timing = Math.round(error * 1000)
    this.angle = wrapAngle(this.aim - error * 3 + dx * 2.25)
    const { power, lift } = strokes[this.shot!]
    const speed = (30 + this.delivery.speed * 0.055) * (1 - 0.63 * miss) * power
    this.velocity = {
      x: Math.sin(this.angle) * speed,
      y: clamp(lift + dy * 8 - error * 20, 0.5, 10),
      z: Math.cos(this.angle) * speed,
    }
    this.contactTime = this.time
    this.phase = 'follow'
  }

  private follow() {
    const v = this.velocity,
      p = this.ball
    v.y -= gravity * DT
    p.x += v.x * DT
    p.z += v.z * DT
    p.y += v.y * DT
    if (p.y < radius) {
      p.y = radius
      v.y = Math.abs(v.y) * 0.46
    }
    if (Math.abs(p.x) >= 4.5 || p.z >= 21 || p.z <= -4) {
      p.x = clamp(p.x, -4.5, 4.5)
      p.z = clamp(p.z, -4, 21)
      this.phase = 'result'
    }
  }
}
