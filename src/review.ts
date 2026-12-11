import { clamp, Practice, RUN_UP, wrapAngle, type Action } from './simulation.ts'
import { contactDepth, lateralStep, reach, rearReach } from './batting.ts'

export function coach(p: Practice) {
  if (!Number.isFinite(p.swing))
    return p.quality === 'Bowled'
      ? 'That ball was on the stumps. Try a straight swing.'
      : 'You left it safely. Repeat to try a shot.'
  if (!p.offset || Math.abs(p.timing) >= 1000 * p.goodTiming)
    return p.timing < 0
      ? 'Too early. Wait a little longer before swinging.'
      : 'Too late. Start your swing a little sooner.'
  if (p.imbalance > 0.3) return 'Still moving at the swing. Start your step earlier and plant your feet.'
  if (p.quality === 'Middled') return 'Good contact. Repeat and try to hit the same spot.'
  const across = p.impact?.across ?? p.offset.dx
  const height = p.impact?.along ?? p.offset.dy
  if (p.impact && height < -0.7 && p.quality !== 'Edge')
    return 'Off the toe. Step forward to get the middle of the bat lower.'
  if (Math.abs(height) > Math.abs(across))
    return height > 0
      ? 'The ball rose above the bat. Play farther back.'
      : 'The bat passed too high. Step forward for a lower contact.'
  const side = across < 0 ? 'off' : 'leg'
  return Math.abs(p.x) >= lateralStep - 0.001 || p.assists.lateral
    ? `Angle the bat more toward the ${side} side.`
    : `Move your feet toward the ${side} side to line up with the ball.`
}

export function replay(p: Practice, actions: Action[] = p.history) {
  const copy = new Practice(p.delivery, p.assists)
  copy.start()
  for (const action of actions) copy.input(action)
  return copy
}

// Test reachable stances on the actual delivery, preferring the intended direction.
export function reference(p: Practice) {
  let best: Practice | undefined
  let score = Infinity
  for (const step of [-1, 0, 1]) {
    const depth = contactDepth(step)
    const x = p.path.at(p.path.arrival(depth)).x
    for (const move of [-1, 0, 1]) {
      const lateral = clamp((x - move * lateralStep) / reach, -1, 1)
      const aligned = Math.asin(lateral)
      const behind = wrapAngle(Math.PI - Math.asin(lateral / rearReach))
      for (const aim of [p.aim, aligned, behind]) {
        const trial = replay(p, [{ at: 0, step, move, aim }])
        trial.advance(0.5)
        trial.input({ at: trial.ideal, swing: true })
        trial.advance(4)
        const cost = trial.contactError + 0.09 * Math.abs(wrapAngle(aim - p.aim))
        // A near-perfect shot can have slightly less height error than an on-time one.
        const improvesTiming = trial.quality === p.quality && Math.abs(trial.timing) < Math.abs(p.timing)
        if (trial.hit && cost < score && (trial.contactError <= p.contactError || improvesTiming)) {
          score = cost
          best = trial
        }
      }
    }
  }
  return best ? replay(best) : undefined
}

export class Review {
  actual: Practice
  ghost?: Practice
  time = RUN_UP - 0.28
  contactFrame = false
  constructor(result: Practice) {
    this.actual = replay(result)
    this.ghost = reference(result)
    this.advance(0)
  }
  advance(seconds: number) {
    const wasHit = this.actual.hit
    this.time += seconds * 0.25
    this.actual.advance(this.time)
    this.ghost?.advance(this.time)
    this.contactFrame = !wasHit && this.actual.hit
  }
}
