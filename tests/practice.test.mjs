import {
  Practice,
  defaultBall,
  lengths,
  lines,
  trajectory,
  RUN_UP,
  BAT_DELAY,
  playTime,
  direction,
  cameraAngle,
  wrapAngle,
} from '../src/simulation.ts'
import { pointerAim } from '../src/input.ts'
import { Spell, profiles } from '../src/bowling.ts'
import { Review, coach, replay } from '../src/review.ts'

function check(value, label) {
  if (!value) throw new Error(label)
}

function play({
  step = 0,
  move = 0,
  aim = 0,
  offset = 0,
  fps = 60,
  leave = false,
  assists = {},
  ...settings
} = {}) {
  const game = new Practice({ ...defaultBall, ...settings }, assists)
  game.start()
  game.input({ at: 0, step, move, aim })
  game.advance(0.5)
  if (!leave) game.input({ at: game.ideal + offset, swing: true })
  for (let frame = 1; frame <= 5 * fps; frame++) game.advance(frame / fps)
  check(game.phase === 'result', 'Unfinished delivery')
  return game
}

for (const speed of [60, 90, 150])
  for (const length in lengths)
    for (const line in lines) {
      const path = trajectory({ speed, length, line })
      const bounce = path.at(path.bounce)
      check(Math.abs(bounce.z - lengths[length]) < 1e-6, 'Incorrect bounce depth')
      check(Math.abs(bounce.y - 0.036) < 1e-6, 'Incorrect bounce height')
      check(Math.abs(path.at(path.arrival(1.3)).x - lines[line]) < 1e-6, 'Incorrect line')
    }

const cover = { length: 'Full', line: 'Outside off', move: -1, step: 1, aim: -0.78 }
const pull = { length: 'Short', line: 'Leg', step: -1, aim: 1.4, speed: 140 }
for (const shot of [cover, pull, {}, { speed: 150 }]) {
  const a = play({ ...shot, fps: 30 })
  const b = play({ ...shot, fps: 60 })
  check(a.hit && a.timing === 0, 'Timed shot missed')
  check(JSON.stringify(a) === JSON.stringify(b), 'Frame-dependent outcome')
  check(Math.abs(a.ball.x) === 4.5 || a.ball.z === 21, 'Shot did not reach net')
}
check(!play({ ...cover, step: -1 }).hit, 'Back foot reached a full ball')
check(!play({ ...pull, step: 1 }).hit, 'Front foot reached a bouncer')
check(play().quality === 'Middled', 'Straight drive')
check(play({ offset: -0.04 }).timing === -40, 'Early swing')
check(play({ offset: 0.04 }).timing === 40, 'Late swing')
check(play({ aim: 0.85 }).quality === 'Edge', 'Thin contact')
check(play({ leave: true }).quality === 'Bowled', 'Middle stump')
check(play({ line: 'Outside off' }).quality === 'Missed', 'Wide miss')
check(play({ line: 'Outside leg', leave: true }).quality === 'Left', 'Leave')

for (const style of ['Swing', 'Seam', 'Spin']) {
  const baseline = trajectory({ ...defaultBall, style, movement: 0 })
  const path = trajectory({ ...defaultBall, style, movement: -20 })
  const before = path.at(path.bounce * 0.8).x - baseline.at(path.bounce * 0.8).x
  check(style === 'Swing' ? before < -0.01 : before === 0, `${style} moved incorrectly before bounce`)
  check(Math.abs(path.at(path.arrival(1.3)).x + 0.2) < 1e-6, `${style} missed requested movement`)
  check(
    Math.abs(path.at(path.bounce - 0.00001).x - path.at(path.bounce + 0.00001).x) < 0.001,
    'Bounce discontinuity',
  )
}
const fine = trajectory({ ...defaultBall, leftArm: true, lineCm: 12, lengthCm: 488 })
check(
  fine.release.x > 0 &&
    fine.at(fine.bounce).z === 4.88 &&
    Math.abs(fine.at(fine.arrival(1.3)).x - 0.12) < 1e-6,
  'Custom delivery',
)
const cue = new Practice(defaultBall)
check(
  cue.assists.ring && Object.values(cue.assists).filter(Boolean).length === 1,
  'Unexpected automatic assist',
)
cue.start()
const neutral = cue.ideal
cue.input({ at: RUN_UP, step: 1 })
cue.advance(RUN_UP + 0.3)
check(cue.ideal < neutral, 'Stance change did not advance cue')
check(
  Math.abs(cue.time + cue.cueRemaining + BAT_DELAY - RUN_UP - cue.path.arrival(cue.depth)) < 1e-6,
  'Ring closes at wrong time',
)
check(playTime(RUN_UP + 1, true) === RUN_UP + 0.65, 'Slow delivery clock')
check(
  play({ ...cover, step: 0, move: 0, assists: { stride: true, lateral: true } }).hit,
  'Assisted cover drive',
)
check(
  !play({ offset: 0.14 }).hit && play({ offset: 0.14, assists: { wide: true } }).hit,
  'Wide timing window',
)

const spell = new Spell()
for (const profile of Object.keys(profiles)) {
  const delivery = spell.next(profile)
  const a = play({ ...delivery, aim: 0.3, fps: 30, assists: { lateral: true, stride: true } })
  const b = play({ ...delivery, aim: 0.3, fps: 60, assists: { lateral: true, stride: true } })
  check(JSON.stringify(a) === JSON.stringify(b), 'Spell depends on frame rate')
  const repeated = new Practice(a.delivery)
  check(
    JSON.stringify(repeated.path.at(0.3)) === JSON.stringify(a.path.at(0.3)) && !repeated.history.length,
    'Repeat has changed path or stale inputs',
  )
  const saved = JSON.stringify(a)
  const review = new Review(a)
  review.advance(20)
  check(
    JSON.stringify(review.actual) === saved && JSON.stringify(a) === saved,
    'Replay changed a result or did not match',
  )
  check(spell.count === 1, 'Review or repeat consumed a delivery')
  check(JSON.stringify(spell.next(profile)) !== JSON.stringify(delivery), 'Spell did not vary')
}
const miss = play({ ...cover, step: -1 })
const review = new Review(miss)
review.advance(15)
check(review.ghost?.hit && review.ghost.step > 0, 'Reference did not improve reach')
const closePull = new Review(play({ ...pull, speed: 90, offset: -0.003 }))
closePull.advance(15)
check(
  closePull.ghost?.hit && closePull.ghost.timing === 0,
  'Near-perfect pull should have an on-time reference',
)
check(coach(miss).includes('forward'), 'Incorrect footwork feedback')
const delayed = new Practice(defaultBall)
delayed.start()
delayed.advance(1.8)
delayed.input({ at: 1.7, move: 1 })
delayed.advance(4)
const copy = replay(delayed)
copy.advance(1.78)
check(copy.x === 0, 'Delayed input was replayed too early')

for (const side of [-1, 1]) {
  // Screen coordinates grow downwards. In TV view the bowler is below the batter.
  check(Math.abs(pointerAim(0, side * 80, side, 0)) < 1e-8, 'Wrong forward direction')
  check(direction(pointerAim(0, -side * 80, side, 0)) === 'Behind keeper', 'Rear aim blocked')
  check(
    direction(pointerAim(80, 0, side, 0)) === (side === 1 ? 'Square leg' : 'Point'),
    'Sideways aim reversed',
  )
  check(pointerAim(0, 0, side, 2.6) === 2.6, 'Dial center lost the previous bearing')
  for (let degree = 0; degree < 360; degree++) {
    const screen = (degree * Math.PI) / 180
    const aim = pointerAim(100 * Math.sin(screen), -100 * Math.cos(screen), side, 0)
    check(Math.abs(wrapAngle(cameraAngle(aim, side) - screen)) < 1e-8, 'Dial and pointer disagree')
  }
}

for (const [line, length, step, aim, style, shot, sector] of [
  ['Off', 'Short', -1, -2, 'Pace', 'Late cut', 'Backward point'],
  ['Leg', 'Good', 0, 2.37, 'Pace', 'Leg glance', 'Fine leg'],
  ['Off', 'Good', 0, -2.5, 'Pace', 'Glide', 'Third man'],
  ['Leg', 'Full', 1, 1.85, 'Spin', 'Sweep', 'Backward square'],
  ['Off', 'Full', 1, -1.85, 'Spin', 'Reverse sweep', 'Backward point'],
  ['Middle', 'Full', 1, Math.PI, 'Pace', 'Scoop', 'Behind keeper'],
  ['Middle', 'Good', 0, -Math.PI, 'Pace', 'Ramp', 'Behind keeper'],
]) {
  const settings = { line, length, step, aim, style }
  const p = play({ ...settings, fps: 30 })
  check(p.hit && p.shot === shot && direction(p.angle) === sector, `Incorrect ${shot} selection or direction`)
  check(
    p.velocity.z < 0 && (Math.abs(p.ball.x) === 4.5 || p.ball.z === -4),
    `${shot} missed rear half of nets`,
  )
  check(JSON.stringify(p) === JSON.stringify(play(settings)), `${shot} changed with frame rate`)
  const playback = replay(p)
  playback.advance(5)
  check(JSON.stringify(playback) === JSON.stringify(p), `${shot} replay diverged`)
}
const wrapped = play({ aim: Math.PI - 0.01, offset: -0.04 })
check(wrapped.angle < 0 && wrapped.angle > -Math.PI && wrapped.ball.z === -4, 'Shot stuck at angle limit')
