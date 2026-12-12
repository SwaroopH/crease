import {
  Practice,
  defaultBall,
  defaultPower,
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
import { chargeAt, pointerAim } from '../src/input.ts'
import {
  armLength,
  ballRadius,
  battingPose,
  blade,
  finishDuration,
  legLength,
  swingDelay,
} from '../src/batting.ts'
import { sweepBlade } from '../src/impact.ts'
import { potentialRuns, projectShot } from '../src/outfield.ts'
import { Spell, profiles } from '../src/bowling.ts'
import { Review, coach, replay } from '../src/review.ts'

function check(value, label) {
  if (!value) throw new Error(label)
}

function play({
  step = 0,
  move = 0,
  aim = 0,
  power = defaultPower,
  loft = false,
  offset = 0,
  fps = 60,
  leave = false,
  assists = {},
  ...settings
} = {}) {
  const game = new Practice({ ...defaultBall, ...settings }, assists)
  game.start()
  game.input({ at: 0, step, move, aim, power })
  game.advance(0.5)
  if (!leave) game.input({ at: game.ideal + offset, swing: true, loft })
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
check(play({ lineCm: 8 }).quality === 'Edge', 'Thin contact')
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

// Sweep across both faces in one tick. The centre at either endpoint is well
// outside the blade, and the second case just clears the rounded edge.
const pose = play(cover)
const faceOn = battingPose(pose, pose.swing + BAT_DELAY)
function crossFace(x) {
  const at = (z) => faceOn.sweet.clone().addScaledVector(faceOn.across, x).addScaledVector(faceOn.face, z)
  return sweepBlade(at(0.085), at(-0.085), faceOn, faceOn)
}
const halfWidth = blade.width / 2
const centre = crossFace(0)
check(
  centre.hit && Math.abs(centre.fraction - (0.085 - ballRadius - blade.thickness / 2) / 0.17) < 1e-8,
  'Fast ball tunnelled or struck the wrong face',
)
check(crossFace(halfWidth + ballRadius - 0.0001).hit, 'Grazing edge missed')
check(!crossFace(halfWidth + ballRadius + 0.0001).hit, 'Air outside the edge counted as contact')
const edge = play({ lineCm: 8 })
const toe = play({ length: 'Full' })
const drive = play()
const soft = play({ power: 0 })
const hard = play({ power: 100 })
for (const shot of [{}, cover, pull, { length: 'Full', line: 'Leg', style: 'Spin', aim: 1.85, step: 1 }]) {
  const flat = play(shot)
  const lofted = play({ ...shot, loft: true })
  check(
    flat.impact.launch < 0 && lofted.impact.launch > 20 && lofted.ball.y > flat.ball.y + 1,
    `${flat.shot} did not separate grounded and lofted trajectories`,
  )
  check(
    flat.shot === lofted.shot &&
      flat.ideal === lofted.ideal &&
      direction(flat.angle) === direction(lofted.angle),
    'Loft changed stroke, timing cue or intended sector',
  )
  const review = new Review(lofted)
  review.advance(20)
  check(
    JSON.stringify(review.actual) === JSON.stringify(lofted) &&
      JSON.stringify(lofted) === JSON.stringify(play({ ...shot, loft: true, fps: 30 })) &&
      review.ghost?.loft,
    'Loft lost during playback, reference shot or frame rate change',
  )
}
const loftDrive = play({ loft: true })
check(drive.travelled > 19 && drive.travelled < 20, 'Distance must start at contact and stop at the far net')
check(loftDrive.travelled > drive.travelled, 'In-net distance ignored the arc of the ball')
check(miss.travelled === 0 && projectShot(miss).runs === 0, 'Miss counted as a shot')
check(pose.travelled < 8 && projectShot(pose).range > 20, 'Side net limited projected range')
check(projectShot(soft).runs === 1 && projectShot(hard).runs === 4, 'Grounded drive range ignored power')
const four = projectShot(loftDrive)
check(four.carry < 70 && four.range >= 70 && four.runs === 4, 'Ball bounced before crossing the rope')
const six = play({ loft: true, power: 100 })
check(projectShot(six).carry > 70 && projectShot(six).runs === 6, 'Full-power loft did not clear the rope')
const sixReplay = replay(six)
sixReplay.advance(5)
check(
  six.travelled === sixReplay.travelled && projectShot(six).range === projectShot(sixReplay).range,
  'Replay changed shot distances',
)
for (const [distance, runs] of [
  [9.99, 0],
  [10, 1],
  [30, 2],
  [50, 3],
  [69.99, 3],
  [70, 4],
]) {
  check(potentialRuns(0, distance) === runs, `Incorrect run estimate at ${distance} m`)
}
check(potentialRuns(69.99, 75) === 4 && potentialRuns(70, 75) === 6, 'Boundary used rounded carry')
check(
  play({ loft: true, offset: -0.02 }).impact.launch > loftDrive.impact.launch &&
    play({ loft: true, offset: 0.02 }).impact.launch < loftDrive.impact.launch,
  'Mistiming did not affect loft angle',
)
check(
  hard.impact.launch < 0 &&
    play({ loft: true, power: 0 }).impact.launch > 20 &&
    play({ loft: true, power: 100 }).ball.y > loftDrive.ball.y,
  'Power should control carry independently of loft selection',
)
check(
  play({ aim: Math.PI }).impact.launch > 20 &&
    play({ aim: Math.PI, step: 1, length: 'Full' }).impact.launch > 30,
  'Ramps and scoops lost their natural lift',
)
for (const [ms, power] of [
  [0, 10],
  [300, 50],
  [600, 80],
  [900, 100],
]) {
  const charge = chargeAt(ms)
  check(charge.power === power && charge.overcharge === 0, `Wrong charge at ${ms} ms`)
}
function chargedDrive(ms, fps) {
  const game = new Practice(defaultBall)
  game.start()
  game.input({ at: 0, aim: 1, power: 25 })
  game.input({ at: game.ideal, aim: 0, swing: true, ...chargeAt(ms) })
  for (let frame = 1; frame <= 5 * fps; frame++) game.advance(frame / fps)
  return game
}
const peak = chargedDrive(900, 30)
const over = chargedDrive(1200, 30)
const maxDrift = chargedDrive(2000, 30)
check(
  peak.impact.speed === hard.impact.speed && peak.timing === 0 && peak.aim === 0,
  'Release must set the final aim, timing and power',
)
check(
  over.power === 100 &&
    over.overcharge === 0.5 &&
    maxDrift.overcharge === 1 &&
    peak.angle < over.angle &&
    over.angle < maxDrift.angle &&
    peak.window > over.window &&
    coach(over).includes('Overcharged'),
  'Excess hold should cost accuracy gradually without adding power',
)
const overReplay = replay(over)
overReplay.advance(5)
check(
  JSON.stringify(over) === JSON.stringify(overReplay) &&
    JSON.stringify(over) === JSON.stringify(chargedDrive(1200, 60)),
  'Overcharge changed with frame rate or replay',
)
check(
  soft.impact.speed < drive.impact.speed &&
    drive.impact.speed < hard.impact.speed &&
    soft.ball.y < drive.ball.y &&
    drive.ball.y < hard.ball.y,
  'Power should change exit speed and carry',
)
check(
  soft.goodTiming > drive.goodTiming &&
    drive.goodTiming > hard.goodTiming &&
    hard.ideal === soft.ideal &&
    hard.quality === soft.quality &&
    soft.pose.sweet.y < hard.pose.sweet.y,
  'Power should trade timing tolerance for a bigger finish without moving the cue',
)
const adjusted = new Practice(defaultBall)
adjusted.start()
adjusted.input({ at: 0, power: 0 })
adjusted.input({ at: adjusted.ideal - 0.02, power: 100 })
adjusted.input({ at: adjusted.ideal, swing: true })
adjusted.input({ at: adjusted.ideal + 0.02, power: 0 })
adjusted.advance(5)
check(adjusted.power === 100 && adjusted.impact.speed === hard.impact.speed, 'Power not locked at swing')
const powerReview = new Review(adjusted)
powerReview.advance(20)
check(
  JSON.stringify(powerReview.actual) === JSON.stringify(adjusted) && powerReview.ghost?.power === 100,
  'Replay or ghost lost the committed power',
)
check(
  JSON.stringify(play({ power: 0, fps: 30 })) === JSON.stringify(soft) &&
    JSON.stringify(play({ ...pull, power: 100, fps: 30 })) === JSON.stringify(play({ ...pull, power: 100 })),
  'Power depended on frame rate',
)
check(
  edge.impact.speed < drive.impact.speed && Math.abs(edge.angle) > Math.abs(drive.angle),
  'Edge did not lose pace and deflect',
)
check(
  toe.impact.along < -0.7 && toe.impact.speed < drive.impact.speed && coach(toe).includes('toe'),
  'Low toe contact lacks power loss or coaching',
)
const outside = play({ lineCm: 11 })
check(
  !outside.hit && outside.offset.dx > 0 && coach(outside).includes('leg'),
  'Miss lost its closest approach',
)

const shuffle = new Practice(defaultBall)
shuffle.start()
shuffle.input({ at: 0, move: 1, step: 1 })
shuffle.input({ at: 0.5, move: -1, step: -1 })
for (let tick = 1; tick <= 240; tick++) {
  const previous = shuffle.stance.feet.map((foot) => foot.clone())
  shuffle.advance(tick / 240)
  check(
    shuffle.stance.feet.some((foot, i) => foot.y === 0.1 && foot.equals(previous[i])),
    'Both feet slid together',
  )
  const { sockets, feet } = shuffle.pose
  check(
    feet.every((foot, i) => foot.distanceTo(sockets[i]) <= legLength + 1e-6),
    'Planted leg overstretched',
  )
}
check(Math.abs(shuffle.x + 0.35) < 1e-6 && shuffle.step < -0.99, 'Footwork stalled on reversal')
const rushed = new Practice(defaultBall)
rushed.start()
const click = rushed.ideal
rushed.input({ at: click - 0.05, step: 1 })
rushed.input({ at: click, swing: true })
rushed.advance(click + 0.01)
const committed = rushed.step
rushed.advance(5)
check(
  committed > 0 && committed < 1 && rushed.step === committed && rushed.stance.feet.every((f) => f.y === 0.1),
  'Late stride snapped to target or froze above ground',
)
check(
  rushed.impact.speed < drive.impact.speed && coach(rushed).includes('plant'),
  'Rushed swing lost no control',
)
const repeated = replay(rushed)
repeated.advance(5)
check(JSON.stringify(repeated) === JSON.stringify(rushed), 'Moving stance replay diverged')

const guard = new Practice(defaultBall).pose
const [frontFoot, backFoot] = guard.feet
const [bottomHand, topHand] = guard.hands
const guardToe = guard.sweet.clone().addScaledVector(guard.axis, -blade.sweet)
const toeGap =
  guardToe.y - (blade.width * Math.abs(guard.across.y) + blade.thickness * Math.abs(guard.face.y)) / 2
check(
  frontFoot.z > 1.22 && backFoot.z < 1.22 && Math.abs(frontFoot.x - backFoot.x) < 0.06,
  'Feet should straddle the popping crease in a side-on guard',
)
check(
  guard.shoulders[1].z - guard.shoulders[0].z > 0.38 && topHand.y > bottomHand.y,
  'The leading shoulder and top hand should face the bowler',
)
check(
  toeGap >= 0 && toeGap < 0.003 && Math.abs(guardToe.x) < 0.03 && guardToe.z < backFoot.z,
  'Bat must rest on middle guard behind the back foot',
)

const tap = battingPose(drive, 0.51)
const settled = battingPose(drive, 0.85)
check(
  tap.sweet.y - blade.sweet * tap.axis.y > guardToe.y + 0.075 && settled.sweet.distanceTo(guard.sweet) < 1e-6,
  'Run-up tap should lift the blade and return to guard',
)
const earlyStride = battingPose(pose, RUN_UP - 0.25)
check(
  earlyStride.hands[1].distanceTo(earlyStride.shoulders[1]) < armLength - 0.025,
  'Early front-foot stride locked the top elbow before pickup',
)
const press = battingPose(drive, drive.ideal - 0.605)
check(
  press.hips.z > guard.hips.z + 0.03 &&
    press.hips.y < guard.hips.y &&
    press.feet.every((foot, i) => foot.equals(guard.feet[i])),
  'Forward press should flex the knees with the feet planted',
)
for (const shot of [drive, pose, play(pull)]) {
  const contact = battingPose(shot, shot.contactTime).gaze
  const held = battingPose(shot, shot.contactTime + 0.05).gaze
  check(
    contact.x > guard.gaze.x && contact.z === 0 && Math.hypot(held.x - contact.x, held.y - contact.y) < 0.06,
    'Head should stay down and level through contact',
  )
}

// A backlift turns the shoulders, but should not pull the upper body sideways.
for (const stance of [drive, pose, play(pull)]) {
  for (const time of [0, stance.ideal - 0.35, stance.ideal]) {
    const {
      hips,
      shoulders: [left, right],
    } = battingPose(stance, time)
    const chestX = (left.x + right.x) / 2
    check(Math.abs(chestX - hips.x) < 0.09, 'Batter leaning sideways in guard')
    check(Math.abs(left.y - right.y) < 0.035, 'Shoulders tilted during backlift')
  }
}

for (const attempt of [
  drive,
  soft,
  hard,
  loftDrive,
  play({ ...cover, loft: true }),
  play({ ...pull, loft: true }),
  pose,
  miss,
  play(pull),
  play({ step: -1, length: 'Short', line: 'Off', aim: -2 }),
  play({ step: 1, length: 'Full', aim: Math.PI }),
  play({ aim: Math.PI }),
  play({ step: 1, length: 'Full', style: 'Spin', line: 'Leg', aim: 1.85 }),
  play({ step: 1, length: 'Full', style: 'Spin', line: 'Off', aim: -1.85 }),
  play({ assists: { wide: true }, offset: 0.14 }),
]) {
  check(attempt.elapsedSwing >= swingDelay(attempt) + finishDuration, 'Result interrupted the follow-through')
  const loaded = battingPose(attempt, attempt.ideal)
  check(loaded.sweet.y > loaded.grip.y, 'Backlift should already be up at the swing cue')
  let previous = battingPose(attempt, attempt.swing - 0.6)
  for (let tick = -143; tick <= 120; tick++) {
    const current = battingPose(attempt, attempt.swing + tick / 240)
    const { shoulders, hands, sweet, grip, axis, face, across } = current
    check(
      grip.distanceTo(previous.grip) < 8 / 240 && sweet.distanceTo(previous.sweet) < 21 / 240,
      `${attempt.shot} jumped between ticks`,
    )
    check(face.dot(previous.face) > 0.985 && axis.dot(previous.axis) > 0.985, 'Blade flipped during swing')
    previous = current
    const toe = sweet.y - blade.sweet * axis.y
    const corner = toe - (blade.width * Math.abs(across.y) + blade.thickness * Math.abs(face.y)) / 2
    check(corner >= 0, `${attempt.shot} clipped the turf`)
    check(
      hands.every(
        (hand, i) =>
          hand.distanceTo(shoulders[i]) <= armLength + 1e-6 && Math.abs(hand.distanceTo(grip) - 0.058) < 1e-6,
      ),
      'Glove slipped or arm overstretched',
    )
    check(
      Math.abs(grip.distanceTo(sweet) - blade.grip) < 1e-6 &&
        across.clone().cross(axis).distanceTo(face) < 1e-6,
      'Blade basis diverged from grip',
    )
  }
}

const playback = new Review(pose)
let impactFrames = 0
while (playback.time < 5) {
  playback.advance(1 / 30)
  if (playback.contactFrame) {
    impactFrames++
    const p = playback.actual
    const at = battingPose(p, p.contactTime)
    const ball = p.path.at(p.contactTime - RUN_UP)
    check(
      sweepBlade(ball, ball, at, at).distance < ballRadius + 0.001,
      'Replay ball separated from bat at impact',
    )
  }
}
check(
  impactFrames === 1 && JSON.stringify(playback.actual) === JSON.stringify(pose),
  'Replay skipped impact or changed the original result',
)
for (const shot of [pose, outside, rushed]) {
  const review = new Review(shot, true)
  const instant = shot.hit ? shot.contactTime : shot.closestTime
  check(
    instant > 0 && review.frameTime === instant && review.contactFrame === shot.hit,
    'Wrong inspection frame',
  )
  check(Math.abs(review.actual.time - instant) < 1 / 240 + 1e-9, 'Inspection simulated past the event')
  review.advance(12)
  check(
    review.frameTime === undefined && JSON.stringify(review.actual) === JSON.stringify(shot),
    'Resuming inspection changed the shot',
  )
}
