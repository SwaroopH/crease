import { Euler, Vector3 } from 'three'
import type { Practice } from './simulation.ts'

// Metres, from the toe towards the handle. The sweet spot sits below blade centre.
export const blade = { width: 0.127, length: 0.55, thickness: 0.053, sweet: 0.245, grip: 0.497 }
export const ballRadius = 0.036
export const BAT_DELAY = 0.135
export const lateralStep = 0.35
export const legLength = 0.87
export const armLength = 0.71
const hipOffset = 0.085
export const reach = 0.2
export const contactDepth = (step: number) => 1.35 + 0.42 * step
// Opening the face for a glance or glide keeps the hands out to the side.
export const rearReach = 1.55
export const lateralReach = (aim: number) =>
  reach * Math.max(-1, Math.min(1, Math.sin(aim) * (Math.cos(aim) < 0 ? rearReach : 1)))
const unit = (x: number) => Math.max(0, Math.min(1, x))
const ease = (x: number) => x * x * (3 - 2 * x)
const pulse = (phase: number) => Math.sin(Math.PI * unit(phase)) ** 2
const stride = 0.34
// Right-handed middle guard: ankles nearly in line down the pitch, toes
// pointing to the off side. The popping crease is at Z = 1.22 m.
const front = new Vector3(0.385, 0.1, 1.235)
const back = new Vector3(0.405, 0.1, 0.795)
const guard = (front.x + back.x) / 2
const stanceDepth = (front.z + back.z) / 2
const gripHeight = blade.sweet + blade.grip
const guardPitch = 0.285
const guardBank = 0.105
export const finishDuration = 0.295

export class Footwork {
  feet = [front.clone(), back.clone()]
  private moving = -1
  private travelled = 0

  get x() {
    return (this.feet[0].x + this.feet[1].x) / 2 - guard
  }
  get step() {
    return (this.feet[0].z - front.z + (this.feet[1].z - back.z)) / stride
  }
  get imbalance() {
    const spread = this.feet[1].x - this.feet[0].x - (back.x - front.x)
    return unit(Math.abs(spread) / lateralStep + (this.moving < 0 ? 0 : 0.45))
  }

  advance(dt: number, x: number, step: number) {
    const targets = [
      new Vector3(front.x + x, front.y, front.z + stride * Math.max(0, step)),
      new Vector3(back.x + x, back.y, back.z + stride * Math.min(0, step)),
    ]
    // Bound the spread on a reversal across the entire crease. A foot at its
    // limit must yield the next step to its partner.
    for (const [i, target] of targets.entries()) {
      const other = this.feet[1 - i]
      const side = i === 0 ? -1 : 1
      target.x = other.x + side * Math.max(0, Math.min(0.48, side * (target.x - other.x)))
    }
    if (this.moving < 0) {
      // Lead with the outside foot on a shuffle, keeping the other sole planted.
      const reversing = this.step * step < -0.0001
      const lead = reversing ? (this.step > 0 ? 0 : 1) : x > this.x ? 1 : 0
      this.moving = [lead, 1 - lead].find((i) => this.feet[i].distanceTo(targets[i]) > 0.0001) ?? -1
      if (this.moving < 0) return
      this.travelled = 0
    }
    const foot = this.feet[this.moving]
    const target = targets[this.moving]
    foot.y = 0.1
    const remaining = foot.distanceTo(target)
    const travel = Math.min(remaining, 3.8 * dt)
    if (travel === remaining) {
      foot.copy(target)
      this.moving = -1
    } else {
      foot.lerp(target, travel / remaining)
      this.travelled += travel
      foot.y += 0.075 * Math.sin((Math.PI * this.travelled) / (this.travelled + remaining - travel))
    }
  }

  // Commit where the player actually got to, then land the raised foot.
  land(dt: number) {
    if (this.moving < 0) return
    const foot = this.feet[this.moving]
    foot.y = Math.max(0.1, foot.y - 1.3 * dt)
    if (foot.y === 0.1) this.moving = -1
  }
}

// Two cubic arcs share a velocity at contact. The grip and wrists can lead
// the blade into the ball without stopping or changing direction on impact.
function swingArc(elapsed: number, delay: number, effort: number) {
  const before = elapsed < delay
  const duration = before ? delay : finishDuration
  const t = unit((before ? elapsed : elapsed - delay) / duration)
  const progress = ease(t)
  // Change bat speed through the ball without moving the cue or contact pose.
  const tangent = duration * t * (1 - t) * (before ? -t : 1 - t) * (1 + 0.33 * effort)
  const extension = 1 + 0.55 * Math.min(0, effort)
  return (start: number, impact: number, end: number, velocity: number) => {
    const from = before ? start : impact
    const to = before ? impact : impact + (end - impact) * extension
    return from + (to - from) * progress + velocity * tangent
  }
}

function shaft(pitch: number, bank: number) {
  return new Vector3(Math.sin(bank), Math.cos(bank) * Math.cos(pitch), Math.cos(bank) * Math.sin(pitch))
}

export function swingDelay(p: Practice) {
  const late = p.assists.wide && p.shot ? p.swing - p.ideal : 0
  return Math.max(0.055, Math.min(0.26, BAT_DELAY - late * 0.85))
}

// Pitch of the bat at contact and finish, and angular velocity through contact.
const swingPlanes = {
  drive: { contact: -0.235, finish: -2.75, rate: -18 },
  cross: { contact: 0.16, finish: -2.06, rate: -14 },
  sweep: { contact: -0.21, finish: -1.42, rate: -8 },
  scoop: { contact: -0.71, finish: -2.75, rate: -12 },
  ramp: { contact: -0.43, finish: -1.36, rate: -5 },
}

function swingPlane(shot: Practice['shot']) {
  if (shot === 'Ramp') return swingPlanes.ramp
  if (shot === 'Scoop') return swingPlanes.scoop
  if (shot === 'Sweep' || shot === 'Reverse sweep') return swingPlanes.sweep
  if (shot === 'Cut' || shot === 'Late cut' || shot === 'Pull') return swingPlanes.cross
  return swingPlanes.drive
}

export function battingPose(p: Practice, time = p.time) {
  const { x, step, aim, shot } = p
  const side = Math.sin(aim)
  const plane = swingPlane(shot)
  const sweep = plane === swingPlanes.sweep
  const ramp = plane === swingPlanes.ramp
  const scoop = plane === swingPlanes.scoop || ramp
  const cross = sweep || plane === swingPlanes.cross
  const loft = p.loft ? 1 : 0
  const elapsed = time - p.swing
  // A wide window lets the batter wait on an early swing or shorten the
  // backlift into a late block. It never increases the size of the blade.
  const delay = swingDelay(p)
  const block = unit((0.095 - delay) / 0.04)
  // Gather while the delivery approaches, not in the first frames after a
  // click. No aim-dependent motion until the player actually commits.
  const prep = Math.min(time, p.swing) - p.ideal
  // Tap once early in the run-up, then press onto the front foot and settle
  // into the pickup. Both motions finish before the timing window opens.
  const tap = pulse((Math.min(time, p.swing) - 0.25) / 0.52)
  const press = pulse((prep + 0.89) / 0.57)
  const load = ease(unit((prep + 0.56) / 0.42))
  const check = p.assists.wide ? ease(unit((prep - 0.02) / 0.12)) : 0
  const arc = swingArc(elapsed, delay, p.effort)
  const drive = ease(unit(elapsed / delay))
  const finish = ease(unit((elapsed - delay) / finishDuration)) * (1 + 0.4 * Math.min(0, p.effort))
  const turn = (cross ? side : 0.8) * (0.32 * drive + 0.66 * finish)
  const hinge = drive * (1 - finish)
  const crouch = (sweep ? 0.215 : scoop ? 0.155 : 0.075 * Math.max(0, step)) * drive * (1 - 0.6 * finish)
  const weight = step * (stride / 2 + 0.085 * drive)
  const hips = new Vector3(
    x + guard - 0.025 + 0.01 * hinge,
    0.84 + 0.04 * load - 0.04 * Math.abs(step) - crouch + 0.025 * finish - 0.022 * press,
    stanceDepth + weight - 0.055 * drive + 0.04 * press,
  )
  // Orient the pelvis along the line of the feet, then open it with the shot.
  const open = 0.12 + 0.42 * drive + 0.28 * finish
  const hipAxis = new Vector3(Math.sin(open), 0, Math.cos(open))
  const sockets = [1, -1].map((side) =>
    hipAxis
      .clone()
      .multiplyScalar(side * hipOffset)
      .add(hips),
  )
  // Lower the pelvis during a wide shuffle rather than stretching a planted leg.
  for (const [i, foot] of p.stance.feet.entries()) {
    const dx = sockets[i].x - foot.x
    const dz = sockets[i].z - foot.z
    hips.y = Math.min(hips.y, foot.y + Math.sqrt(Math.max(0, legLength ** 2 - dx ** 2 - dz ** 2)))
  }
  for (const socket of sockets) socket.y = hips.y
  // Turn around the spine last so opening the shoulders doesn't tip the
  // batter sideways. Hinge towards the ball only during the downswing.
  const rotation = new Euler(
    0.09 + 0.29 * hinge + crouch * 0.65 + 0.04 * press,
    -1.3 - 0.06 * load + 0.38 * drive + turn,
    0.177 + 0.06 * hinge,
    'ZXY',
  )

  // Rotate about the gloves, unwrapping the pitch through horizontal instead
  // of interpolating two opposing shaft vectors. Roll travels with the blade.
  const contactBank = ramp ? -0.16 : -side * (sweep ? 0.51 : cross ? 0.77 : 0.24)
  const forward = Math.max(0, step) * (1 - load)
  const pitch = arc(
    guardPitch + 0.14 * tap + 0.24 * forward + load * (2.2 - guardPitch) - check * 2.02,
    plane.contact,
    plane.finish - 0.22 * loft,
    plane.rate,
  )
  const bank = arc(
    guardBank + (0.54 - guardBank) * load - check * 0.36,
    contactBank,
    ramp ? -0.16 : cross ? -1.17 * side : -0.49 - side * 0.36,
    -side * (cross ? 1.6 : 0.8),
  )
  const roll = arc(-0.24 * load, side * (cross ? 0.42 : 0.39), side * 0.72, side * 2)
  const axis = shaft(pitch, bank)
  const across = shaft(pitch, bank + Math.PI / 2)
  const face = across
    .clone()
    .cross(axis)
    .multiplyScalar(Math.cos(roll))
    .addScaledVector(across, Math.sin(roll))
  across.crossVectors(axis, face)

  const contactHeight = 0.535 - 0.27 * step + (shot === 'Pull' ? 0.075 : 0)
  const contact = new Vector3(
    lateralReach(aim),
    contactHeight,
    p.depth - ballRadius - blade.thickness / 2 - block * 0.48,
  ).addScaledVector(shaft(plane.contact, contactBank), blade.grip)
  // Rest the toe just behind the back shoe. Lift it from there into the
  // pickup, rather than suspending the blade in front of the knees.
  // Carry the hands with the hips on an early stride. Leaving them over the
  // rear shoe would pull the leading arm straight across the chest.
  const guardZ = back.z - 0.105 + gripHeight * Math.sin(guardPitch) + (step * stride) / 2
  const guardX = gripHeight * Math.sin(guardBank)
  const grip = new Vector3(
    x +
      arc(
        guardX - (guardX + 0.03) * load + 0.03 * check,
        contact.x,
        ramp ? 0 : cross ? 0.18 + 0.45 * side : 0.32 + 0.23 * side,
        side * (cross ? 1.5 : 0.5),
      ),
    arc(
      0.69 + 0.075 * forward + 0.39 * load - (0.08 + 0.22 * step) * check,
      contact.y,
      (sweep ? 0.97 : cross ? 1.32 : 1.49) + 0.18 * loft,
      (cross ? 0.25 : 0.5) + 0.65 * loft,
    ),
    arc(
      guardZ + 0.045 * tap + (1.17 + 0.19 * step - guardZ) * load - 0.37 * check,
      contact.z,
      1.44 + step * 0.24,
      cross ? 2 : 2.8,
    ),
  )
  const shoulders = [-1, 1].map((s) => new Vector3(0.21 * s, 0.49, 0).applyEuler(rotation).add(hips))
  // The leading (left) shoulder is at +Z; its glove goes above the right.
  const hands = [-1, 1].map((s) => axis.clone().multiplyScalar(s * 0.058))
  // The toe and both corners must clear the turf, even with an open face.
  const clearance =
    gripHeight * axis.y + (Math.abs(across.y) * blade.width) / 2 + (Math.abs(face.y) * blade.thickness) / 2
  grip.y = Math.max(grip.y, clearance + 0.001 + 0.004 * load) + 0.09 * tap * (1 - drive)
  // Ease into full extension. A hard arm-length clamp snaps the elbow
  // straight in the last few millimetres, especially on a reverse sweep.
  const softness = 0.01 + 0.03 * load
  const softLimit = armLength - softness
  for (const [i, shoulder] of shoulders.entries()) {
    const limit = shoulder.clone().sub(hands[i])
    const distance = grip.distanceTo(limit)
    if (distance > softLimit) {
      const extension = softness * (1 - Math.exp(-(distance - softLimit) / softness))
      grip.lerp(limit, 1 - (softLimit + extension) / distance)
    }
  }
  for (const hand of hands) hand.add(grip)
  const sweet = grip.clone().addScaledVector(axis, -blade.grip)
  // Follow the incoming line, hold the chin down through contact, then look
  // up. Don't chase a ball past the helmet or swivel around on a late cut.
  const flight = p.flight + (time - p.time)
  const arrival = p.path.arrival(p.depth)
  const focus = p.path.at(Math.min(flight, arrival))
  const distance = Math.hypot(1.2, focus.z - hips.z)
  const watch = 1 - ease(unit((flight - arrival - 0.06) / 0.28))
  const gaze = new Euler(
    0.04 + 0.63 * watch * Math.atan2(hips.y + 0.69 - focus.y, distance),
    watch * Math.atan2(focus.x - hips.x, distance) * 0.6,
    0,
    'YXZ',
  )
  return {
    hips,
    sockets,
    rotation,
    gaze,
    shoulders,
    hands,
    feet: p.stance.feet,
    sweet,
    grip,
    axis,
    across,
    face,
    drive,
    finish,
    step,
  }
}

export type BatPose = ReturnType<typeof battingPose>
