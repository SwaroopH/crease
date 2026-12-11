import { Vector3 } from 'three'
import { blade, ballRadius, type BatPose } from './batting.ts'
import type { Point } from './simulation.ts'

const low = new Vector3(-blade.width / 2, -blade.sweet, -blade.thickness / 2)
const high = new Vector3(blade.width / 2, blade.length - blade.sweet, blade.thickness / 2)

function local(ball: Point, pose: BatPose) {
  const d = new Vector3(ball.x, ball.y, ball.z).sub(pose.sweet)
  return new Vector3(d.dot(pose.across), d.dot(pose.axis), d.dot(pose.face))
}

// Sweep in the moving blade's frame. Between successive box planes the squared
// distance is quadratic, including at rounded edges and corners of the sweep.
export function sweepBlade(start: Point, end: Point, before: BatPose, after: BatPose) {
  const origin = local(start, before)
  const delta = local(end, after).sub(origin)
  const cuts = [0, 1]
  const axes = ['x', 'y', 'z'] as const
  for (const key of axes) {
    if (!delta[key]) continue
    for (const bound of [low, high]) {
      const t = (bound[key] - origin[key]) / delta[key]
      if (t > 0 && t < 1) cuts.push(t)
    }
  }
  cuts.sort((a, b) => a - b)
  let distanceSq = Infinity
  let fraction = 0
  let hit = false
  const radiusSq = ballRadius ** 2
  for (let i = 1; i < cuts.length; i++) {
    const a = cuts[i - 1],
      b = cuts[i]
    if (a === b) continue
    const middle = origin.clone().addScaledVector(delta, (a + b) / 2)
    let speedSq = 0,
      projection = 0,
      initial = 0
    for (const key of axes) {
      if (middle[key] >= low[key] && middle[key] <= high[key]) continue
      const bound = middle[key] < low[key] ? low[key] : high[key]
      const d = origin[key] + delta[key] * a - bound
      initial += d * d
      projection += d * delta[key]
      speedSq += delta[key] ** 2
    }
    const t = speedSq ? Math.max(0, Math.min(b - a, -projection / speedSq)) : 0
    const closest = initial + t * (2 * projection + t * speedSq)
    if (closest <= radiusSq) {
      const discriminant = projection ** 2 - speedSq * (initial - radiusSq)
      fraction = initial <= radiusSq ? a : a + (-projection - Math.sqrt(Math.max(0, discriminant))) / speedSq
      hit = true
      distanceSq = radiusSq
      break
    }
    if (closest < distanceSq) {
      distanceSq = closest
      fraction = a + t
    }
  }
  const relative = origin.addScaledVector(delta, fraction)
  const surface = relative.clone().clamp(low, high)
  const gap = relative.sub(surface)
  const offset = after.across
    .clone()
    .multiplyScalar(gap.x)
    .addScaledVector(after.axis, gap.y)
    .addScaledVector(after.face, gap.z)
  return { hit, fraction, surface, offset, distance: Math.sqrt(distanceSq) }
}

export function surfacePoint(pose: BatPose, local: Vector3) {
  return pose.sweet
    .clone()
    .addScaledVector(pose.across, local.x)
    .addScaledVector(pose.axis, local.y)
    .addScaledVector(pose.face, local.z)
}
