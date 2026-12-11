import * as T from 'three'
import { box, oval, part, pole, texture } from './models'
import { BAT_DELAY, RUN_UP, clamp, type Practice } from './simulation'

const kit = '#102957',
  teal = '#0d9299',
  stripe = '#ccfe40',
  blue = '#1464e3'
const skin = '#9d5031',
  charcoal = '#191821',
  white = '#fffafa'
const up = new T.Vector3(0, 1, 0)
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z)

function segment(obj: T.Object3D, a: T.Vector3, b: T.Vector3) {
  obj.position.copy(a).lerp(b, 0.5)
  obj.scale.y = a.distanceTo(b)
  obj.quaternion.setFromUnitVectors(up, v(0, 0, 0).subVectors(a, b).normalize())
}

function limb(parent: T.Group, color: string, top: number, base: number) {
  return part(parent, new T.CylinderGeometry(top, base, 1, 12), color, 0, 0, 0)
}

function leg(root: T.Group, batter: boolean, s: number) {
  const thigh = limb(root, batter ? blue : kit, 0.104, 0.078)
  const shin = limb(root, batter ? blue : kit, 0.08, 0.061)
  const knee = oval(root, batter ? blue : kit, 0, 0, 0, 0.079, 0.082, 0.08)
  const shoe = new T.Group()
  root.add(shoe)
  oval(shoe, white, 0, 0.075, -0.038, 0.078, 0.074, 0.142)
  oval(shoe, '#ccd5df', 0, 0.036, -0.038, 0.081, 0.032, 0.153)
  box(shoe, batter ? blue : teal, 0, 0.075, 0.087, 0.088, 0.055, 0.025)
  for (const x of [-0.064, 0.064]) box(shoe, kit, x, 0.07, -0.04, 0.018, 0.022, 0.105).rotation.x = -0.27
  shoe.rotation.y = batter ? Math.PI - s * 0.44 : -s * 0.26
  if (batter) {
    box(shin, white, 0, 0.08, 0.073, 0.162, 1.17, 0.086)
    for (let i = -2; i <= 2; i++) pole(shin, '#f7faf3', i * 0.031, 0.07, 0.122, 0.015, 1.1)
    box(shin, kit, 0, 0.33, 0.137, 0.085, 0.072, 0.014)
  } else {
    box(thigh, teal, 0.085 * s, 0.12, 0, 0.012, 0.7, 0.041).rotation.z = 0.05 * s
    box(shin, teal, 0.069 * s, 0.03, 0, 0.013, 0.94, 0.03).rotation.z = -0.035 * s
  }
  return (hip: T.Vector3, joint: T.Vector3, foot: T.Vector3) => {
    segment(thigh, hip, joint)
    segment(shin, joint, foot)
    knee.position.copy(joint)
    shoe.position.copy(foot)
    shoe.position.y -= 0.1
  }
}

function arm(root: T.Group, batter: boolean) {
  const upper = limb(root, skin, 0.059, 0.053)
  const sleeve = limb(root, batter ? blue : kit, 0.089, 0.076)
  pole(sleeve, batter ? white : teal, 0, -0.35, 0, 0.081, 0.195)
  pole(sleeve, stripe, 0, -0.47, 0, 0.078, 0.055)
  const elbow = oval(root, skin, 0, 0, 0, 0.053, 0.054, 0.054)
  const fore = limb(root, skin, 0.054, 0.036)
  pole(fore, white, 0, -0.359, 0, 0.047, 0.185)
  const hand = oval(root, batter ? white : skin, 0, 0, 0, 0.053, 0.075, 0.055)
  if (batter) box(hand, blue, 0, 0, 0.85, 1.45, 0.58, 0.26)
  return (shoulder: T.Vector3, joint: T.Vector3, fist: T.Vector3) => {
    segment(upper, shoulder, joint)
    segment(sleeve, shoulder, shoulder.clone().lerp(joint, 0.7))
    elbow.position.copy(joint)
    segment(fore, joint, fist)
    hand.position.copy(fist)
  }
}

function torso(parent: T.Group, batter: boolean) {
  const body = new T.Group()
  parent.add(body)
  const color = batter ? blue : kit
  const shirt = limb(body, color, 0.225, 0.177)
  shirt.position.y = 0.253
  shirt.scale.set(1, 0.53, 0.64)
  oval(body, color, 0, 0.495, 0, 0.249, 0.083, 0.139)
  oval(body, color, 0, 0.039, 0, 0.187, 0.124, 0.126)
  for (const s of [-1, 1]) {
    oval(body, color, s * 0.205, 0.49, 0, 0.096, 0.094, 0.098)
    oval(body, batter ? '#36c9fc' : teal, s * 0.193, 0.248, 0, 0.024, 0.266, 0.091).rotation.z = -s * 0.09
  }
  pole(body, skin, 0, 0.59, 0, 0.075, 0.16)
  pole(body, batter ? '#073c90' : teal, 0, 0.558, 0, 0.104, 0.054)
  const head = new T.Group()
  head.position.set(0, 0.724, 0)
  body.add(head)
  oval(head, skin, 0, 0, 0, 0.112, 0.146, 0.124)
  for (const s of [-1, 1]) oval(head, skin, 0.108 * s, -0.008, 0, 0.024, 0.037, 0.024)
  if (batter) {
    const number = texture(256, 256, (c) => {
      c.fillStyle = '#fff'
      c.font = '900 158px sans-serif'
      c.textAlign = 'center'
      c.fillText('07', 128, 185)
      c.fillStyle = '#c2fc43'
      c.fillRect(78, 28, 100, 8)
    })
    part(
      body,
      new T.PlaneGeometry(0.32, 0.32),
      new T.MeshBasicMaterial({ map: number, alphaTest: 0.5 }),
      0,
      0.31,
      -0.15,
    ).rotation.y = Math.PI
    oval(head, kit, 0, 0.06, 0, 0.145, 0.131, 0.157)
    oval(head, kit, 0, 0.04, 0.114, 0.146, 0.023, 0.117)
    box(head, stripe, 0, 0.09, 0.149, 0.04, 0.037, 0.007)
    for (const s of [-1, 1]) {
      oval(head, kit, 0.117 * s, -0.023, 0, 0.03, 0.068, 0.073)
      box(head, charcoal, 0.105 * s, -0.079, 0.118, 0.011, 0.125, 0.012)
    }
    for (const y of [-0.044, -0.086, -0.128]) box(head, '#343642', 0, y, 0.128, 0.236, 0.011, 0.012)
  } else {
    oval(head, charcoal, 0, 0.053, 0.026, 0.126, 0.135, 0.126)
    oval(head, charcoal, 0, 0.102, -0.021, 0.133, 0.094, 0.136)
    for (let i = 0; i < 12; i++) {
      const a = i * 0.52
      oval(
        head,
        '#201b21',
        Math.cos(a) * 0.089,
        0.113 + Math.sin(a) * 0.015,
        Math.sin(a) * 0.091,
        0.055,
        0.065,
        0.055,
      )
    }
    const print = texture(384, 512, (c) => {
      c.textAlign = 'center'
      c.fillStyle = '#c9ff42'
      c.font = 'italic 900 58px sans-serif'
      c.fillText('P A C E', 192, 82)
      c.fillStyle = 'white'
      c.font = '900 300px sans-serif'
      c.fillText('18', 192, 365)
      c.fillStyle = '#38c3af'
      c.fillRect(120, 410, 144, 9)
    })
    part(
      body,
      new T.PlaneGeometry(0.292, 0.362),
      new T.MeshBasicMaterial({ map: print, alphaTest: 0.35 }),
      0,
      0.313,
      0.148,
    )
    for (const s of [-1, 1]) {
      box(body, teal, s * 0.155, 0.527, 0.088, 0.2, 0.044, 0.082).rotation.z = -s * 0.2
      box(body, stripe, s * 0.167, 0.494, 0.118, 0.135, 0.011, 0.02).rotation.z = -s * 0.2
    }
  }
  return body
}

export function bowler(scene: T.Scene) {
  const root = new T.Group()
  scene.add(root)
  const body = torso(root, false)
  const legs = [leg(root, false, -1), leg(root, false, 1)]
  const arms = [arm(root, false), arm(root, false)]
  const held = oval(root, '#df1727', 0, 0, 0, 0.051, 0.051, 0.051)
  part(held, new T.TorusGeometry(1, 0.053, 5, 24), white, 0, 0, 0).rotation.y = 1.31
  return (p: Practice, idle: number, aspect: number) => {
    const spin = p.delivery.style === 'Spin'
    const seam = p.delivery.style === 'Seam'
    const side = p.delivery.leftArm ? -1 : 1
    const release = p.path.release
    const run = clamp(p.time / RUN_UP, 0, 1)
    const follow = clamp(p.flight / 0.48, 0, 1)
    const windup = spin ? 0.38 : seam ? 0.31 : 0.28
    const drive = clamp((run - 1 + windup) / windup, 0, 1)
    const stride = Math.sin(run * Math.PI * (spin ? 2 : 4)) * Math.min(run * 6, 1)
    const start = aspect < 0.8 ? -0.76 : -clamp((aspect - 1) * 1.38 + 0.7, 0.72, 1.39)
    root.position.set(
      side * start * (1 - run) + (release.x - side * 0.325) * run - side * follow * 0.48,
      0,
      release.z + (spin ? 0.94 : 1.74) * (1 - run) - (spin ? 0.61 : 1.46) * follow,
    )
    const h = 0.955 + Math.abs(stride) * 0.034 + Math.sin(idle * 2.2) * 0.006
    body.position.set(0, h, 0)
    body.rotation.x = -0.08 - 0.14 * run - 0.31 * follow
    body.rotation.y =
      side * (0.11 * (1 - run) + stride * 0.27 + (spin ? 0.48 : 0.12) * Math.sin(drive * Math.PI))
    for (const [i, s] of [-1, 1].entries()) {
      const walk = stride * s
      const ankle = v(s * 0.17, 0.1 + Math.max(0, walk) * 0.19, 0.136 * s + walk * 0.33 - follow * s * 0.1)
      legs[i](v(0.095 * s, h, 0), v(0.15 * s, 0.51 + Math.max(0, walk) * 0.2, walk * 0.14 - 0.07), ankle)
      const shoulder = v(0.224 * s, h + 0.49, -0.05 - 0.21 * follow)
      const angle = s === side ? drive * Math.PI + follow * 2.6 : drive * 1.3 - follow * 1.65
      const lift = angle + walk * 0.8
      const elbow = shoulder.clone().add(v(s * 0.075, -0.31 * Math.cos(lift), 0.31 * Math.sin(lift) + 0.075))
      const hand = elbow.clone().add(v(s * 0.026, -0.326 * Math.cos(lift), 0.326 * Math.sin(lift) - 0.09))
      if (s === side) {
        const gather = clamp(1 - Math.abs(p.flight) / 0.12, 0, 1)
        const wrist = spin ? 0.2 : seam ? 0.025 : p.delivery.style === 'Swing' ? 0.11 : 0
        hand.x += s * wrist * Math.sin(drive * Math.PI)
        hand.lerp(v(release.x, release.y, release.z).sub(root.position), gather)
      }
      arms[i](shoulder, elbow, hand)
      if (s === side) held.position.copy(hand).addScaledVector(v(0.028 * side, -0.03, 0.047), 1 - drive)
    }
    held.visible = p.flight < 0
  }
}

export function batter(scene: T.Object3D, ghost = false) {
  const root = new T.Group()
  scene.add(root)
  const body = torso(root, true)
  const legs = [leg(root, true, -1), leg(root, true, 1)]
  const arms = [arm(root, true), arm(root, true)]
  const bat = new T.Group()
  root.add(bat)
  box(bat, '#ffda8d', 0, 0.269, 0, 0.127, 0.55, 0.053)
  pole(bat, '#ffdc9a', 0, 0.581, 0, 0.029, 0.155)
  pole(bat, '#ff4625', 0, 0.742, 0, 0.025, 0.26)
  box(bat, '#e94620', 0, 0.39, 0.03, 0.093, 0.18, 0.012)
  box(bat, white, 0, 0.405, 0.04, 0.068, 0.035, 0.005)
  if (ghost) {
    const material = new T.MeshBasicMaterial({
      color: '#62fff5',
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      depthTest: false,
    })
    const highlight = material.clone()
    highlight.opacity = 0.62
    root.traverse((obj) => {
      if (!(obj instanceof T.Mesh)) return
      obj.castShadow = false
      obj.material = obj.parent === bat ? highlight : material
      obj.renderOrder = 2
    })
  }
  return (p: Practice, idle: number) => {
    const { x, step } = p
    const swing = clamp(p.elapsedSwing / BAT_DELAY, 0, 1)
    const follow = clamp((p.elapsedSwing - BAT_DELAY) / 0.23, 0, 1)
    const sweeping = p.shot === 'Sweep' || p.shot === 'Reverse sweep'
    const scoop = p.shot === 'Scoop' || p.shot === 'Ramp'
    const crossBat = sweeping || p.shot === 'Pull' || p.shot === 'Cut' || p.shot === 'Late cut'
    const crouch = swing * (sweeping ? 0.22 : scoop ? 0.14 : 0)
    const height = 0.873 - 0.068 * step + 0.008 * Math.sin(3 * idle) - crouch
    body.position.set(x + 0.169, height, 0.968 + 0.26 * step)
    body.rotation.set(0.22 + crouch, -0.34 + follow * (crossBat ? Math.sin(p.aim) * 1.1 : 0.88), 0.14)
    for (const [i, s] of [-1, 1].entries()) {
      const z = 0.96 - s * 0.178 + (s < 0 ? Math.max(0, step) : Math.min(0, step)) * 0.4
      legs[i](
        v(x + 0.17 + s * 0.082, height, body.position.z),
        v(x + 0.16 + s * 0.155, 0.5 - (s > 0 ? crouch : 0), z + 0.087 + crouch),
        v(x + 0.17 + s * 0.17, 0.1, z),
      )
    }
    const ready = v(x - 0.15, 0.32, 0.88 + step * 0.29)
    const batPoint = p.bat
    const middle = ready.lerp(v(batPoint.x, batPoint.y, batPoint.z), Math.min(1, swing * 2.7))
    const finish = v(
      x + 0.17 + Math.sin(p.aim) * 0.85,
      sweeping ? 0.93 : scoop ? 2.08 : 1.88,
      1.36 + Math.min(0, Math.cos(p.aim)) * 0.6,
    )
    middle.lerp(finish, Math.max(0, follow * 1.5 - 0.5))
    const contactAxis = scoop
      ? v(-0.22, -0.54, 0.92)
      : v(Math.sin(p.aim) * (crossBat ? 1.15 : 0.8), crossBat ? -0.56 : -1, 0.32)
    const axis = v(0.25, -1, 0.08)
      .lerp(contactAxis, swing)
      .lerp(v(crossBat ? Math.sin(p.aim) : 0.85, 0.89, Math.cos(p.aim) * 0.55), follow)
      .normalize()
    bat.position.copy(middle).addScaledVector(axis, 0.245)
    bat.quaternion.setFromUnitVectors(up, axis.clone().negate())
    for (const [i, s] of [-1, 1].entries()) {
      const hand = middle.clone().addScaledVector(axis, -0.48 + s * 0.058)
      const joint = v(x + 0.05 + s * 0.249, 1.07 + 0.29 * follow - crouch, 1.28 + 0.21 * step + 0.29 * swing)
      arms[i](v(x + 0.1 + s * 0.21, height + 0.49, body.position.z + 0.095), joint, hand)
    }
  }
}
