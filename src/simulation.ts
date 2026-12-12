import { Vector3 } from 'three'
import {
  BAT_DELAY,
  Footwork,
  ballRadius,
  battingPose,
  blade,
  contactDepth,
  finishDuration,
  lateralReach,
  lateralStep,
  swingDelay,
} from './batting.ts'
import { surfacePoint, sweepBlade } from './impact.ts'

export { BAT_DELAY }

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
  power?: number
  overcharge?: number
  loft?: boolean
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
export const defaultPower = 65
export const RUN_UP = 1.65
export function playTime(seconds: number, slow: boolean) {
  return slow && seconds > RUN_UP ? RUN_UP + (seconds - RUN_UP) * 0.65 : seconds
}
export const DT = 1 / 240
const middledLimit = 0.37
const radius = ballRadius
export const gravity = 9.81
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
  const height = at(arrival(contactDepth(0))).y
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
// Loft angles in degrees for centred contact. Flatter square shots travel
// faster across the pitch; scoops and ramps naturally clear the keeper.
const strokes: Record<Stroke, { power: number; loft: number }> = {
  'Straight drive': { power: 1, loft: 32 },
  'Cover drive': { power: 1, loft: 30 },
  'On drive': { power: 1, loft: 32 },
  'Square drive': { power: 0.88, loft: 24 },
  Scoop: { power: 0.5, loft: 52 },
  Ramp: { power: 0.56, loft: 46 },
  Sweep: { power: 0.82, loft: 29 },
  'Reverse sweep': { power: 0.74, loft: 27 },
  Glide: { power: 0.52, loft: 26 },
  'Late cut': { power: 0.67, loft: 22 },
  Cut: { power: 0.92, loft: 22 },
  Pull: { power: 1.03, loft: 28 },
  'Leg glance': { power: 0.58, loft: 26 },
  Flick: { power: 0.8, loft: 31 },
}

export class Practice {
  assists: Assists
  delivery: Delivery
  path: ReturnType<typeof trajectory>
  phase: 'ready' | 'bowling' | 'follow' | 'result' = 'ready'
  time = 0
  readonly stance = new Footwork()
  imbalance = 0
  aim = 0
  power = defaultPower
  overcharge = 0
  loft = false
  swing = Infinity
  shot: Stroke | null = null
  ball: Point
  velocity = { x: 0, y: 0, z: 0 }
  quality: Quality | null = null
  angle = 0
  timing = 0
  contactTime = 0
  travelled = 0
  closestTime = 0
  readonly history: Action[] = []
  offset: { dx: number; dy: number } | null = null
  impact: { across: number; along: number; speed: number; launch: number } | null = null
  private closest = Infinity
  private stopped = false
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
  get x() {
    return this.stance.x
  }
  get step() {
    return this.stance.step
  }
  get depth() {
    return contactDepth(this.step)
  }
  get ideal() {
    return RUN_UP + this.path.arrival(this.depth) - BAT_DELAY
  }
  get cueRemaining() {
    return this.ideal - this.time
  }
  // Signed effort relative to the stock swing: -1 is soft hands, +1 is full power.
  get effort() {
    const delta = this.power - defaultPower
    return delta / (delta < 0 ? defaultPower : 100 - defaultPower)
  }
  get window() {
    return (this.assists.wide ? 0.18 : 0.12) * (1 - 0.25 * this.effort) * (1 - 0.3 * this.overcharge)
  }
  get goodTiming() {
    return this.window * middledLimit
  }
  get elapsedSwing() {
    return this.time - this.swing
  }
  get hit() {
    return this.quality !== null && ['Middled', 'Clean', 'Edge'].includes(this.quality)
  }

  get pose() {
    return battingPose(this)
  }

  start() {
    this.phase = 'bowling'
  }

  input(action: Action) {
    if (this.phase === 'bowling') this.actions.push(action)
  }

  advance(to: number) {
    while (this.time + DT <= to + 1e-9 && (this.phase === 'bowling' || this.phase === 'follow')) {
      this.time += DT
      if (Number.isFinite(this.swing)) this.stance.land(DT)
      if (this.stopped) {
        if (this.elapsedSwing >= swingDelay(this) + finishDuration) this.phase = 'result'
      } else if (this.phase === 'follow') this.follow()
      else this.bowl()
    }
  }

  private bowl() {
    const oldBall = this.ball
    while (this.actions.length && (this.actions[0].appliedAt ?? this.actions[0].at) <= this.time) {
      const action = this.actions.shift()!
      if (Number.isFinite(this.swing)) continue
      // Retain both the gesture timestamp and the tick that actually received it.
      this.history.push({ ...action, appliedAt: this.time })
      this.move = action.move ?? this.move
      this.stride = action.step ?? this.stride
      this.aim = action.aim ?? this.aim
      if (action.power !== undefined && Number.isFinite(action.power))
        this.power = clamp(action.power, 0, 100)
      if (action.swing) {
        this.swing = action.at
        this.loft = action.loft ?? false
        this.overcharge = clamp(action.overcharge ?? 0, 0, 1)
        this.imbalance = this.stance.imbalance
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
      const target = this.assists.lateral
        ? clamp(this.path.at(this.path.arrival(contactDepth(stride))).x - lateralReach(this.aim), -0.5, 0.5)
        : lateralStep * this.move
      this.stance.advance(DT, target, stride)
    }
    this.ball = this.path.at(this.flight)
    if (this.shot && this.ball.z < this.depth + 1.5 && this.contact(oldBall)) return
    if (this.ball.z <= 0) {
      const wicket = this.path.at(this.path.arrival(0))
      this.quality =
        Math.abs(wicket.x) < 0.155 && wicket.y < 0.77
          ? 'Bowled'
          : Number.isFinite(this.swing)
            ? 'Missed'
            : 'Left'
      this.timing = Math.round(1000 * (this.swing - this.ideal))
      this.stopBall()
    }
  }

  private contact(oldBall: Point) {
    const before = battingPose(this, this.time - DT)
    const after = this.pose
    const test = sweepBlade(oldBall, this.ball, before, after)
    const error = this.swing - this.ideal
    if (test.distance < this.closest) {
      this.closest = test.distance
      this.closestTime = this.time - (1 - test.fraction) * DT
      this.offset = { dx: test.offset.x, dy: test.offset.y }
    }
    if (!test.hit || Math.abs(error) > this.window) return false

    const { surface, fraction } = test
    const batVelocity = surfacePoint(after, surface).sub(surfacePoint(before, surface)).divideScalar(DT)
    const face = before.face.lerp(after.face, fraction).normalize()
    const incoming = new Vector3().subVectors(this.ball, oldBall).divideScalar(DT)
    this.contactTime = this.time - (1 - fraction) * DT
    this.ball = this.path.at(this.contactTime - RUN_UP)
    const across = surface.x / (blade.width / 2)
    const along = surface.y / (surface.y < 0 ? blade.sweet : blade.length - blade.sweet)
    const miss = Math.max(
      Math.abs(across),
      Math.abs(along),
      Math.abs(error) / this.window,
      this.imbalance * 0.6,
    )
    this.contactError = miss
    this.quality = Math.abs(across) > 0.84 ? 'Edge' : miss < middledLimit ? 'Middled' : 'Clean'
    this.timing = Math.round(error * 1000)

    // Stroke intent supplies the bearing; an open face and glancing contact
    // redirect it. Keep a centred hit predictable even for a rearward stroke.
    const faceTurn = Math.atan2(face.x, face.z)
    const edge = across ** 3
    // Holding past peak power pulls the shot towards leg. Keep the drift
    // deterministic so an identical release plays back identically.
    const drift = 0.26 * this.overcharge
    this.angle = wrapAngle(this.aim + 0.16 * faceTurn - error * 3 + 0.52 * edge + 0.04 * incoming.x + drift)
    const { power: strokePower, loft } = strokes[this.shot!]
    const closing = Math.max(0, -incoming.dot(face))
    const batSpeed = clamp(batVelocity.dot(face), 0, 19)
    const transfer = (1 - 0.55 * miss ** 2) * (1 - 0.25 * this.imbalance)
    // Even a dead bat redirects incoming pace. Extra effort adds carry, but
    // only well-timed contact transfers the full benefit of a big swing.
    const effort = this.effort
    const boost = Math.max(0, effort) * (1 - miss ** 2)
    const soft = Math.max(0, -effort)
    const speed =
      (11 + 0.46 * closing + 1.06 * batSpeed) * strokePower * transfer * (1 + 0.19 * boost - 0.52 * soft)
    // Redirect the same exit speed rather than giving a lofted ball extra
    // energy. Early swings open the face, late ones flatten the launch.
    const natural = this.shot === 'Scoop' || this.shot === 'Ramp'
    const target = this.loft ? loft : natural ? loft - 15 : -6
    const launch = clamp(target + 6 * along - 16 * (error / this.window) + 3 * face.y, -25, 70)
    const elevation = (launch * Math.PI) / 180
    const horizontal = speed * Math.cos(elevation)
    this.velocity = {
      x: Math.sin(this.angle) * horizontal,
      y: Math.sin(elevation) * speed,
      z: Math.cos(this.angle) * horizontal,
    }
    this.impact = { across, along, speed, launch }
    this.phase = 'follow'
    this.follow(this.time - this.contactTime)
    return true
  }

  private follow(dt = DT) {
    const v = this.velocity,
      p = this.ball
    const { x, y, z } = p
    v.y -= gravity * dt
    p.x += v.x * dt
    p.z += v.z * dt
    p.y += v.y * dt
    if (p.y < radius) {
      p.y = radius
      v.y = Math.abs(v.y) * 0.46
    }
    const atNet = Math.abs(p.x) >= 4.5 || p.z >= 21 || p.z <= -4
    if (atNet) {
      p.x = clamp(p.x, -4.5, 4.5)
      p.z = clamp(p.z, -4, 21)
    }
    // Count the ball's path after impact, including the arc and bounces.
    this.travelled += Math.hypot(p.x - x, p.y - y, p.z - z)
    if (atNet) this.stopBall()
  }

  // A miss or a nearby side net can end the ball well before the hands finish.
  private stopBall() {
    this.stopped = true
    this.phase = this.shot && this.elapsedSwing < swingDelay(this) + finishDuration ? 'follow' : 'result'
  }
}
