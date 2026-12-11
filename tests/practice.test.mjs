import { Practice, defaultBall, lengths, lines, trajectory } from '../src/simulation.ts'

function check(value, label) {
  if (!value) throw new Error(label)
}

function play({ step = 0, move = 0, aim = 0, offset = 0, fps = 60, leave = false, ...settings } = {}) {
  const game = new Practice({ ...defaultBall, ...settings })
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
