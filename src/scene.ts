import * as T from 'three'
import { ground } from './ground'
import { batter, bowler } from './players'
import { oval, part } from './models'
import { clamp, type Practice } from './simulation'

export class Lane {
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(25, 1, 0.05, 140)
  renderer: T.WebGLRenderer
  bails = ground(this.scene)
  bowl = bowler(this.scene)
  bat = batter(this.scene)
  ball = oval(
    this.scene,
    new T.MeshStandardMaterial({ color: '#e80c21', emissive: '#790b12', roughness: 0.46 }),
    0,
    0,
    0,
    0.07,
    0.07,
    0.07,
  )
  shadow = oval(
    this.scene,
    new T.MeshBasicMaterial({ color: '#382313', opacity: 0.55, transparent: true }),
    0,
    0,
    0,
    0.09,
    0.003,
    0.085,
  )
  marker = new T.Group()
  base = new T.Vector3()
  target = new T.Vector3()
  constructor(canvas: HTMLCanvasElement) {
    this.ball.castShadow = this.shadow.castShadow = false
    const seam = part(this.ball, new T.TorusGeometry(1, 0.028, 5, 32), '#ffcfb9', 0, 0, 0)
    seam.rotation.y = 1.34
    seam.castShadow = false
    this.scene.add(this.marker)
    for (const [inner, outer, opacity] of [
      [0, 0.29, 0.26],
      [0.28, 0.33, 1],
      [0.35, 0.38, 0.86],
    ]) {
      const color = outer === 0.38 ? '#ffffff' : '#c2ff23'
      part(
        this.marker,
        new T.RingGeometry(inner, outer, 48),
        new T.MeshBasicMaterial({
          color,
          transparent: true,
          opacity,
          depthWrite: false,
        }),
        0,
        0,
        0,
      ).rotation.x = -Math.PI / 2
    }
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true })
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = T.PCFShadowMap
    this.resize()
    window.addEventListener('resize', () => this.resize())
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.renderer.domElement
    const scale = Math.min(devicePixelRatio, Math.sqrt(2200000 / (w * h)))
    this.renderer.setSize(w * scale, h * scale, false)
    this.camera.aspect = w / h
    const narrow = w / h < 0.8
    this.camera.fov = narrow ? 29 : 25
    this.base.set(0, 2.78, narrow ? 32.6 : 31.85)
    this.target.set(0, 0, narrow ? 8.6 : 7.5)
    this.camera.updateProjectionMatrix()
  }

  draw(p: Practice, showMarker: boolean, now: number) {
    const { camera, base, target } = this
    this.bowl(p, now, camera.aspect)
    this.bat(p, now)
    const spot = p.path.at(p.path.bounce)
    this.marker.position.set(spot.x, 0.012, spot.z)
    this.marker.visible = showMarker && p.flight < p.path.bounce
    this.bails.visible = p.quality !== 'Bowled'
    const { x, y, z } = p.ball
    this.ball.visible = this.shadow.visible = p.flight >= 0
    this.ball.position.set(x, y, z)
    this.ball.rotation.set(p.flight * 12, 0.21, Math.PI / 3)
    this.shadow.position.set(x, 0.016, z)
    this.ball.scale.setScalar(Math.max(0.058, (base.z - z) * 0.0033))
    camera.position.copy(base)
    camera.lookAt(target)
    if (p.hit) {
      const f = clamp((p.time - p.contactTime) / 0.24, 0, 1)
      const blend = f * f * (3 - 2 * f)
      camera.position.z -= Math.min(14, 21 - z) * blend
      camera.position.y += 0.9 * blend
      camera.lookAt(x * blend, y * blend, target.z + (z - target.z) * blend)
    }
    this.renderer.render(this.scene, this.camera)
  }
}
