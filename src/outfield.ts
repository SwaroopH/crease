import { ballRadius } from './batting.ts'
import { DT, gravity, RUN_UP, type Practice } from './simulation.ts'

const boundary = 70

// An open field with no catches or interceptions. Inside the rope, distance
// bands estimate running opportunities rather than awarding a match score.
export function potentialRuns(carry: number, range: number) {
  if (carry >= boundary) return 6
  if (range >= boundary) return 4
  if (range >= 50) return 3
  if (range >= 30) return 2
  if (range >= 10) return 1
  return 0
}

// Reconstruct from contact, not the final net position: a square shot can
// reach the side net long before its first bounce. Distances are horizontal.
export function projectShot(p: Practice) {
  if (!p.impact) return { carry: 0, range: 0, runs: 0 }
  const { speed, launch } = p.impact
  const radians = (launch * Math.PI) / 180
  let horizontal = speed * Math.cos(radians)
  let vertical = speed * Math.sin(radians)
  let height = p.path.at(p.contactTime - RUN_UP).y - ballRadius
  let carry = 0
  while (height > 0 || vertical > 0) {
    // Quadratic air resistance, then interpolate the first turf crossing.
    const drag = 0.008 * Math.hypot(horizontal, vertical)
    horizontal -= drag * horizontal * DT
    vertical -= (gravity + drag * vertical) * DT
    const next = height + vertical * DT
    carry += horizontal * DT * (next < 0 ? height / (height - next) : 1)
    height = next
  }

  // Approximate the skips and roll on grass. A steep landing loses more
  // speed than a low drive; turf resistance slows the ball to a stop.
  let rollSpeed = Math.max(0, 0.83 * horizontal + 0.35 * vertical)
  let range = carry
  while (rollSpeed > 0) {
    range += rollSpeed * DT
    rollSpeed -= (2.9 + 0.012 * rollSpeed ** 2) * DT
  }
  return { carry, range, runs: potentialRuns(carry, range) }
}
