export const lines = { 'Outside off': -0.48, Off: -0.21, Middle: 0, Leg: 0.21, 'Outside leg': 0.48 }
export const lengths = { Full: 3.3, Good: 5.55, Short: 8.65 }
export type Delivery = { speed: number; line: keyof typeof lines; length: keyof typeof lengths }
export type Point = { x: number; y: number; z: number }
export type Action = { at: number; move?: number; step?: number; aim?: number; swing?: boolean }
export type Quality = 'Clean' | 'Middled' | 'Edge' | 'Missed' | 'Bowled' | 'Left'
export const defaultBall: Delivery = { speed: 90, line: 'Middle', length: 'Good' }
export const RUN_UP = 1.65
export const BAT_DELAY = 0.135
const DT = 1 / 240
const release = { x: -0.68, y: 2.16, z: 18.9 }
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
  const z = lengths[delivery.length],
    line = lines[delivery.line]
  const pace = delivery.speed / 3.6
  const bounce = (release.z - z) / pace
  const vy = (radius - release.y) / bounce + (gravity * bounce) / 2
  const restitution = 0.52 + (delivery.length === 'Short' ? Math.max(0, 100 - delivery.speed) * 0.0027 : 0)
  const rebound = (gravity * bounce - vy) * restitution
  const arrival = (depth: number) => bounce + (z - depth) / (pace * 0.81)
  const at = (time: number): Point => {
    const t = Math.max(0, time)
    const after = t - bounce
    const depth = after < 0 ? release.z - pace * t : z - pace * 0.81 * after
    const height =
      after < 0
        ? release.y + vy * t - (gravity * t * t) / 2
        : radius + rebound * after - (gravity * after * after) / 2
    return {
      x: line + ((release.x - line) * (depth - 1.3)) / (release.z - 1.3),
      y: Math.max(radius, height),
      z: depth,
    }
  }
  return { bounce, arrival, at }
}

export function direction(angle: number) {
  const a = Math.abs(angle)
  if (a < 0.24) return 'Straight'
  if (angle < 0) return a < 0.61 ? 'Mid-off' : a < 1.23 ? 'Cover' : 'Point'
  return a < 0.61 ? 'Mid-on' : a < 1.23 ? 'Midwicket' : 'Square leg'
}

export class Practice {
  delivery: Delivery
  path: ReturnType<typeof trajectory>
  phase: 'ready' | 'bowling' | 'follow' | 'result' = 'ready'
  time = 0
  x = 0
  step = 0
  aim = 0
  swing = Infinity
  ball = { ...release }
  velocity = { x: 0, y: 0, z: 0 }
  quality: Quality | null = null
  angle = 0
  timing = 0
  contactTime = 0
  private actions: Action[] = []
  private move = 0
  private stride = 0

  constructor(delivery: Delivery) {
    this.delivery = { ...delivery }
    this.path = trajectory(this.delivery)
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
  get elapsedSwing() {
    return this.time - this.swing
  }
  get hit() {
    return this.quality !== null && ['Middled', 'Clean', 'Edge'].includes(this.quality)
  }

  // The animated blade and collision checks share this moving sweet spot.
  get bat(): Point {
    const progress = clamp((this.elapsedSwing - BAT_DELAY) / 0.11, -1, 1)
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
    while (this.actions.length && this.actions[0].at <= this.time) {
      const action = this.actions.shift()!
      if (Number.isFinite(this.swing)) continue
      this.move = action.move ?? this.move
      this.stride = action.step ?? this.stride
      this.aim = action.aim ?? this.aim
      if (action.swing) this.swing = action.at
    }
    if (!Number.isFinite(this.swing)) {
      this.x += clamp(0.35 * this.move - this.x, -DT * 3, DT * 3)
      this.step += clamp(this.stride - this.step, -DT * 7, DT * 7)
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
      if (Math.abs(error) <= 0.12 && Math.abs(dx) < 0.19 && Math.abs(dy) < 0.335) {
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
    const miss = Math.max(Math.abs(dx) / 0.19, Math.abs(dy) / 0.335, Math.abs(error) / 0.12)
    this.quality = miss < 0.37 ? 'Middled' : miss < 0.77 ? 'Clean' : 'Edge'
    this.timing = Math.round(error * 1000)
    this.angle = clamp(this.aim - error * 3 + dx * 2.25, -1.86, 1.86)
    const speed = (30 + this.delivery.speed * 0.055) * (1 - 0.63 * miss)
    this.velocity = {
      x: Math.sin(this.angle) * speed,
      y: clamp(3 + dy * 8 - error * 20, 0.5, 7),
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
