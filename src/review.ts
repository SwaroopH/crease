import { clamp, Practice, RUN_UP, wrapAngle, type Action } from './simulation.ts'

export function coach(p: Practice) {
  if (!Number.isFinite(p.swing))
    return p.quality === 'Bowled'
      ? 'That ball was on the stumps. Try a straight swing.'
      : 'You left it safely. Repeat to try a shot.'
  const timing = Math.abs(p.timing) / (1000 * p.window)
  const across = Math.abs(p.offset?.dx ?? 0) / 0.19
  const height = Math.abs(p.offset?.dy ?? 0) / 0.335
  if (p.quality === 'Middled') return 'Good contact. Repeat and try to hit the same spot.'
  if (!p.offset || timing >= Math.max(across, height))
    return p.timing < 0
      ? 'Too early. Wait a little longer before swinging.'
      : 'Too late. Start your swing a little sooner.'
  if (height > across)
    return p.offset.dy > 0
      ? 'The ball rose above the bat. Play farther back.'
      : 'The bat passed too high. Step forward for a lower contact.'
  const side = p.offset.dx < 0 ? 'off' : 'leg'
  return Math.abs(p.x) > 0.32 || p.assists.lateral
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
    const depth = 1.35 + 0.42 * step
    const x = p.path.at(p.path.arrival(depth)).x
    for (const move of [-1, 0, 1]) {
      const aligned = Math.asin(clamp((x - move * 0.35) / 0.22, -0.999, 0.999))
      // Mirrored front and rear shots can have the same sideways reach.
      for (const aim of [p.aim, aligned, wrapAngle(Math.PI - aligned)]) {
        const trial = replay(p, [{ at: 0, step, move, aim }])
        trial.advance(0.5)
        trial.input({ at: trial.ideal, swing: true })
        trial.advance(4)
        const cost = trial.contactError + 0.09 * Math.abs(wrapAngle(aim - p.aim))
        // A near-perfect shot can have slightly less height error than an on-time one.
        const improvesTiming = trial.quality === p.quality && Math.abs(trial.timing) <= Math.abs(p.timing)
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
  constructor(result: Practice) {
    this.actual = replay(result)
    this.ghost = reference(result)
    this.advance(0)
  }
  advance(seconds: number) {
    this.time += seconds * 0.25
    this.actual.advance(this.time)
    this.ghost?.advance(this.time)
  }
}
