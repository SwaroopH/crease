import * as T from 'three'
import { batch, box, part, pole, texture } from './models'

let seed = 31
function rand() {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}

function surface(grass: boolean) {
  const map = texture(768, 1536, (ctx) => {
    ctx.fillStyle = grass ? '#5c9e38' : '#d8af70'
    ctx.fillRect(0, 0, 768, 1536)
    if (grass) {
      ctx.fillStyle = '#104b204f'
      ctx.fillRect(0, 0, 768, 768)
    }
    for (let i = 0; i < 120000; i++) {
      const x = rand() * 768,
        y = rand() * 1536
      const size = i < 1200 ? rand() * 48 : rand() * 3
      ctx.fillStyle = rand() < 0.5 ? '#38200a' : '#fff1b4'
      ctx.globalAlpha = size > 3 ? 0.035 : rand() * 0.24
      ctx.fillRect(x, y, size, size * (grass ? 1.6 : 0.65))
    }
    if (!grass) {
      for (let i = 0; i < 900; i++) {
        ctx.globalAlpha = rand() * 0.16
        ctx.fillStyle = '#77522e'
        ctx.beginPath()
        ctx.ellipse(rand() * 768, rand() * 1536, rand() * 7, rand() * 14, rand(), 0, Math.PI * 2)
        ctx.fill()
      }
    }
  })
  map.repeat.set(grass ? 15 : 1, grass ? 10 : 3)
  return new T.MeshStandardMaterial({ map, roughness: 1 })
}

const green = '#103c30'
const white = '#fff8de'
const frame = '#164439'
const plane = new T.PlaneGeometry()

function lane(scene: T.Scene) {
  part(scene, plane, surface(true), 0, -0.018, 0, 100, 100).rotation.x = -Math.PI / 2
  part(scene, plane, surface(false), 0, 0, 10.06, 3.12, 23.2).rotation.x = -Math.PI / 2
  const props = new T.Group()
  const bails = new T.Group()
  scene.add(bails)
  for (const z of [0, 20.12]) {
    const sign = z ? -1 : 1
    box(props, white, 0, 0.005, z, 2.64, 0.009, 0.048)
    box(props, white, 0, 0.005, z + sign * 1.22, 3.8, 0.009, 0.055)
    for (const x of [-1.32, 1.32]) box(props, white, x, 0.005, z - sign * 0.13, 0.045, 0.009, 2.75)
    for (const x of [-0.1, 0, 0.1]) {
      pole(props, '#eeb66c', x, 0.358, z, 0.019, 0.716)
      for (const y of [0.12, 0.58, 0.64]) pole(props, green, x, y, z, 0.02, 0.042)
      pole(props, '#fff2c0', x, 0.694, z, 0.02, 0.017)
    }
    for (const x of [-0.05, 0.05])
      pole(z ? props : bails, '#ffdfa0', x, 0.725, z, 0.014, 0.099).rotation.z = Math.PI / 2
  }

  const netMap = texture(128, 128, (ctx) => {
    ctx.fillStyle = '#09291d'
    ctx.fillRect(0, 0, 5, 128)
    ctx.fillRect(0, 0, 128, 5)
  })
  netMap.repeat.set(194, 39)
  const mesh = new T.MeshBasicMaterial({
    map: netMap,
    side: T.DoubleSide,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  })
  const signMap = texture(1024, 128, (ctx) => {
    ctx.fillStyle = '#0c372c'
    ctx.fillRect(0, 0, 1024, 128)
    ctx.font = 'italic 900 76px sans-serif'
    ctx.textAlign = 'center'
    for (const x of [256, 768]) {
      ctx.fillStyle = '#f6fff1'
      ctx.fillText('CREASE', x + 35, 92)
      ctx.fillStyle = '#c1ff38'
      ctx.fillText('///', x - 167, 92)
    }
  })
  signMap.repeat.x = 4
  const board = new T.MeshBasicMaterial({ map: signMap, side: T.DoubleSide })
  for (const s of [-1, 1]) {
    const x = s * 4.5
    for (let z = -4; z <= 21; z += 5) {
      pole(props, frame, x, 2.52, z, 0.049, 5.04)
      pole(props, green, x, 0.72, z, 0.095, 1.45)
      pole(props, '#c2ef56', x, 1.42, z, 0.097, 0.042)
    }
    for (const y of [0.06, 2.55, 4.99]) box(props, frame, x, y, 8.5, 0.024, 0.024, 25)
    const side = part(scene, plane, mesh, x, 2.5, 8.5, 25, 5)
    side.rotation.y = (-s * Math.PI) / 2
    side.castShadow = false
    part(scene, plane, board, x - s * 0.01, 0.39, 8.5, 25, 0.78).rotation.y = (-s * Math.PI) / 2
  }
  const backMap = netMap.clone()
  backMap.repeat.x = 70
  const back = mesh.clone()
  back.map = backMap
  back.opacity = 0.4
  const screen = new T.Group()
  const backstop = new T.Group()
  box(backstop, frame, 0, 5, -4, 9, 0.038, 0.038)
  box(screen, '#f2efdb', 0, 1.36, -4.15, 4.6, 2.72, 0.1)
  for (let i = -11; i <= 11; i++) box(screen, white, i * 0.2, 1.36, -4.07, 0.18, 2.71, 0.06)
  const ends = new T.Group()
  batch(screen, ends, false)
  part(backstop, plane, back, 0, 2.5, -4, 9, 5).castShadow = false
  scene.add(ends, backstop)
  batch(props, scene, true)
  return { bails, ends, backstop }
}

function clubhouse(group: T.Group) {
  const building = new T.Group()
  group.add(building)
  building.position.set(-13, 0, -10)
  building.scale.set(1, 0.78, 1)
  building.rotation.y = 0.31
  box(building, '#f3dfb6', 0, 2.24, 0, 14, 4.48, 6)
  for (const y of [1.2, 3.54]) {
    box(building, '#21393d', 0, y, 3, 13.7, 1.76, 0.1)
    for (let i = -8; i <= 8; i++) box(building, white, i * 0.85, y, 3.06, 0.08, 1.8, 0.08)
    box(building, white, 0, y + 0.99, 0.7, 15, 0.18, 8)
    for (let i = -6; i <= 6; i++) box(building, white, i * 1.18, y, 4.55, 0.12, 2.26, 0.12)
    for (let i = -35; i <= 35; i++) box(building, white, i * 0.2, y - 0.64, 4.57, 0.052, 0.76, 0.055)
    box(building, green, 0, y - 0.25, 4.57, 14.7, 0.071, 0.12)
  }
  for (const s of [-1, 1]) {
    box(building, green, 0, 5.28, 0.7 + s * 2.22, 15.6, 0.22, 4.78).rotation.x = s * 0.32
  }
  box(building, white, 0, 6, 0.7, 1.9, 2, 1.9)
  box(building, green, 0, 6.43, 1.66, 1.45, 0.57, 0.08)
  part(building, new T.ConeGeometry(1.85, 1.35, 4), green, 0, 7.59, 0.7).rotation.y = Math.PI / 4
  pole(building, white, 0, 8.86, 0.7, 0.036, 1.7)
  box(building, '#ff6743', 0.59, 9.33, 0.7, 1.2, 0.67, 0.03)
}

function background(scene: T.Scene) {
  scene.background = texture(1024, 512, (ctx) => {
    const sky = ctx.createLinearGradient(0, 0, 0, 155)
    sky.addColorStop(0, '#52bcff')
    sky.addColorStop(1, '#eff9ff')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, 1024, 512)
    ctx.fillStyle = '#ffffffbe'
    for (const [x, y, w] of [
      [232, 39, 83],
      [646, 63, 59],
      [870, 23, 124],
      [487, 16, 28],
    ]) {
      ctx.beginPath()
      ctx.ellipse(x, y, w, 4, 0, 0, Math.PI * 2)
      for (let i = 0; i < 5; i++)
        ctx.ellipse(
          x + w * (i - 2) * 0.31,
          y - 3,
          w * 0.24,
          w * (0.14 - 0.026 * Math.abs(i - 2)),
          0,
          0,
          Math.PI * 2,
        )
      ctx.fill()
    }
  })
  scene.fog = new T.FogExp2('#d5edec', 0.007)
  const scenery = new T.Group()
  const leaf = new T.DodecahedronGeometry(1, 0)
  const colors = ['#1b5937', '#256537', '#39803b', '#649338', '#92af46']
  for (let i = 0; i < 95; i++) {
    const x = rand() * 92 - 46,
      z = -16 - rand() * 30
    const height = 1.9 + rand() * 3.1
    pole(scenery, '#524736', x, height * 0.37, z, 0.22, height * 0.74)
    for (let j = 0; j < 14; j++) {
      const a = rand() * 6.28,
        r = rand() * height * 0.44
      const y = height - r * 0.65 + rand() * 0.72
      const c = Math.floor(Math.min(4, rand() * 3 + (y / height - 0.64) * 4))
      part(scenery, leaf, colors[c], x + Math.sin(a) * r, y, z + Math.cos(a) * r, 1.3, 1.23, 1.2).rotation.y =
        a
    }
  }
  for (let i = 0; i < 18; i++) {
    const x = rand() * 125 - 62
    part(scenery, leaf, '#669c91', x, -4, -62, 17, 9 + rand() * 4, 19).rotation.z = rand() * 0.8
  }
  clubhouse(scenery)
  for (const s of [-1, 1]) {
    const x = s * 10.15
    pole(scenery, '#8b9ba2', x, 3.5, -22, 0.1, 7)
    box(scenery, '#40525b', x, 6.94, -22, 2.5, 1.24, 0.23)
    for (let i = -3; i <= 3; i++)
      for (let j = -1; j <= 1; j++) {
        box(scenery, '#fffbe8', x + i * 0.34, 6.94 + j * 0.38, -21.85, 0.29, 0.32, 0.12)
      }
  }
  for (let x = -30; x <= 30; x += 0.38) box(scenery, white, x, 0.54, -6, 0.25, 1.08, 0.08)
  for (const y of [0.21, 0.81]) box(scenery, white, 0, y, -6, 60, 0.08, 0.13)
  const backdrop = new T.Group()
  batch(scenery, backdrop, false)
  scene.add(backdrop)
  return backdrop
}

export function ground(scene: T.Scene) {
  const backdrop = background(scene)
  scene.add(new T.HemisphereLight(0xe3f3ff, 0xffe7ce, 1.35))
  const sun = new T.DirectionalLight(0xfff4dd, 2.74)
  sun.position.set(12, 11, 15)
  sun.target.position.set(0, 0, 10)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -14, right: 14, bottom: -12, top: 12, near: 0.1, far: 45 })
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = 0.016
  sun.shadow.bias = -0.00016
  scene.add(sun, sun.target)
  const { bails, ends, backstop } = lane(scene)
  return {
    bails,
    orient(tv: boolean) {
      backstop.position.z = tv ? 0 : 25
      for (const end of [ends, backdrop]) {
        end.rotation.y = tv ? 0 : Math.PI
        end.position.z = tv ? 0 : 20.12
      }
    },
  }
}
