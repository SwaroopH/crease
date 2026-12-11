import type { Delivery, Style } from './simulation.ts'

type Profile = {
  style: Style
  leftArm: boolean
  speed: number
  description: string
  // Line before movement, length, sideways deviation (cm), pace variation.
  balls: [Delivery['line'], Delivery['length'], number, number][]
}

export const profiles: Record<string, Profile> = {
  'Express pace': {
    style: 'Pace',
    leftArm: false,
    speed: 138,
    description: 'Right arm · Changes of pace and a surprise short ball.',
    balls: [
      ['Off', 'Good', 0, 0],
      ['Leg', 'Short', 0, 5],
      ['Middle', 'Full', 0, -13],
      ['Outside off', 'Full', 0, 1],
    ],
  },
  'Left-arm swing': {
    style: 'Swing',
    leftArm: true,
    speed: 110,
    description: 'Left arm · Watch for late movement in the air.',
    balls: [
      ['Off', 'Full', -20, 0],
      ['Middle', 'Good', 18, -4],
      ['Off', 'Good', -14, 4],
      ['Middle', 'Full', -25, -8],
    ],
  },
  'Seam bowler': {
    style: 'Seam',
    leftArm: false,
    speed: 123,
    description: 'Right arm · A change of direction at the bounce.',
    balls: [
      ['Middle', 'Good', -15, 0],
      ['Off', 'Good', 12, -4],
      ['Leg', 'Short', -14, 3],
      ['Off', 'Full', -9, -2],
    ],
  },
  'Leg-spinner': {
    style: 'Spin',
    leftArm: false,
    speed: 80,
    description: 'Right arm · Slower off the pitch, with an occasional wrong ’un.',
    balls: [
      ['Leg', 'Good', -34, 0],
      ['Middle', 'Full', -22, -5],
      ['Off', 'Good', 29, 4],
      ['Middle', 'Good', -38, 2],
    ],
  },
}

export class Spell {
  profile = ''
  count = 0
  private offset = 0
  next(profile: string): Delivery {
    const { balls, style, leftArm, speed } = profiles[profile]
    if (this.profile !== profile) {
      this.count = 0
      this.profile = profile
      this.offset = Math.floor(Math.random() * balls.length)
    }
    const [line, length, movement, change] = balls[(this.offset + this.count++) % balls.length]
    return {
      style,
      leftArm,
      line,
      length,
      movement,
      speed: speed + change + Math.floor(Math.random() * 7) - 3,
    }
  }
}
