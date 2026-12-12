import * as T from 'three'
import { ground } from './ground'
import { batter, bowler } from './players'
import { oval, part } from './models'
import { cameraAngle, clamp, RUN_UP, type Practice } from './simulation'
import { ballRadius, battingPose } from './batting'
import type { Review } from './review'

export type View = 'high' | 'shoulder' | 'tv' | 'side'

export class Lane {
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(25, 1, 0.05, 140)
  renderer: T.WebGLRenderer
  ground = ground(this.scene)
  view: View = 'high'
  get handedness() {
    return this.view === 'tv' ? 1 : -1
  }
  bowl = bowler(this.scene)
  bat = batter(this.scene)
  ghostRoot = new T.Group()
  poseGhost = batter(this.ghostRoot, true)
  ball = oval(
    this.scene,
    new T.MeshStandardMaterial({ color: '#e80c21', emissive: '#790b12', roughness: 0.46, depthTest: false }),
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
  private cue = document.getElementById('cue')!
  private projected = new T.Vector3()
  readonly aimOrigin = { x: 0, y: 0 }
  private bearing = document.getElementById('bearing')!
  base = new T.Vector3()
  target = new T.Vector3()
  constructor(canvas: HTMLCanvasElement) {
    // Keep the ball readable even when it crosses the batter's silhouette.
    this.ball.renderOrder = 8
    this.ball.castShadow = this.shadow.castShadow = false
    const seam = part(this.ball, new T.TorusGeometry(1, 0.028, 5, 32), '#ffcfb9', 0, 0, 0)
    seam.rotation.y = 1.34
    seam.renderOrder = 9
    seam.castShadow = false
    this.scene.add(this.marker, this.ghostRoot)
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
    this.setView(this.view)
  }

  setView(view: View) {
    this.view = view
    this.ground.orient(view === 'tv')
    const narrow = this.camera.aspect < 0.8
    if (view === 'side') {
      // Keep the stumps and the end of the swing in frame on narrow screens.
      const minFov = this.renderer.domElement.clientHeight < 500 ? 56 : 49
      this.camera.fov = Math.max(minFov, (360 / Math.PI) * Math.atan(1.45 / (3.45 * this.camera.aspect)))
      this.base.set(-3.45, 1.44, 1.1)
      this.target.set(0, 0.93, 1.1)
    } else if (view === 'tv') {
      this.camera.fov = narrow ? 29 : 25
      this.base.set(0, 2.78, narrow ? 32.6 : 31.85)
      this.target.set(0, 0, narrow ? 8.6 : 7.5)
    } else if (view === 'shoulder') {
      this.camera.fov = narrow ? 52 : 43
      this.base.set(narrow ? -0.72 : -1.18, 2.18, -3.55)
      this.target.set(0.42, 0.48, 4.25)
    } else {
      this.camera.fov = narrow ? 40 : 34
      this.base.set(0, 4.1, -8.6)
      this.target.set(0, 0, 7.6)
    }
    this.camera.updateProjectionMatrix()
  }

  draw(p: Practice, showMarker: boolean, now: number, replay?: Review, compare = false) {
    const { camera, base, target } = this
    const ghost = compare ? replay?.ghost : undefined
    const time = replay?.frameTime ?? p.time
    const animationTime = p.phase === 'ready' ? now : time
    this.bowl(p, animationTime, camera.aspect)
    const pose = battingPose(p, time)
    this.bat(pose)
    this.ghostRoot.visible = !!ghost
    if (ghost) this.poseGhost(battingPose(ghost, time))
    const spot = p.path.at(p.path.bounce)
    this.marker.position.set(spot.x, 0.012, spot.z)
    this.marker.visible = showMarker && p.flight < p.path.bounce
    this.ground.bails.visible = p.quality !== 'Bowled'
    const { x, y, z } = replay?.frameTime !== undefined ? p.path.at(time - RUN_UP) : p.ball
    this.ball.visible = this.shadow.visible = p.flight >= 0
    this.ball.position.set(x, y, z)
    this.ball.rotation.set(p.flight * 12, 0.21, Math.PI / 3)
    this.shadow.position.set(x, 0.016, z)
    camera.position.copy(base)
    camera.lookAt(target)
    // Track the ball in live play, but keep the full follow-through in frame
    // when reviewing the batter's technique.
    if (p.hit && !replay) {
      const tv = this.view === 'tv'
      const f = clamp((time - p.contactTime) / (tv ? 0.21 : p.velocity.z < 0 ? 0.085 : 0.13), 0, 1)
      const blend = f * f * (3 - 2 * f)
      // Rise and pull back to keep the net and horizon in view. Leave
      // room for the result panel above the ball on portrait phones.
      const rise = Math.max(0, y - 2.5)
      const aerial = clamp(rise / 6, 0, 1)
      const chase = blend * (1 - 0.8 * aerial)
      if (tv) camera.position.z -= Math.min(14, 21 - z) * chase
      else {
        // Retreat with shots behind the wicket so they cannot overtake the shoulder camera.
        camera.position.z += clamp(z - 4, 0, 14) * chase + Math.min(0, z - 1.35) * blend
        camera.position.x += x * 0.52 * blend
      }
      camera.position.y += ((tv ? 0.9 : 1.6) + 0.84 * rise) * blend
      const framing = camera.position.distanceTo(this.ball.position) * Math.tan((camera.fov * Math.PI) / 360)
      const offset = (camera.aspect < 0.8 ? 0.1 : 0.38) * framing * aerial
      camera.lookAt(x * blend, (y - offset) * blend, target.z + (z - target.z) * blend)
    }
    const size = camera.position.distanceTo(this.ball.position) * Math.tan((camera.fov * Math.PI) / 360)
    const enlargement = clamp(Math.abs(z - p.depth) / 2, 0, 1)
    this.ball.scale.setScalar(ballRadius + enlargement * (Math.max(0.053, size * 0.015) - ballRadius))
    this.renderer.render(this.scene, this.camera)
    this.bearing.hidden =
      this.view === 'side' || !(p.phase === 'ready' || (p.phase === 'bowling' && !Number.isFinite(p.swing)))
    if (!this.bearing.hidden) {
      const origin = this.projected.copy(pose.hips).project(camera)
      this.aimOrigin.x = ((origin.x + 1) * innerWidth) / 2
      this.aimOrigin.y = ((1 - origin.y) * innerHeight) / 2
      this.bearing.style.left = `${this.aimOrigin.x}px`
      this.bearing.style.top = `${this.aimOrigin.y}px`
      this.bearing.style.setProperty('--angle', `${cameraAngle(p.aim, this.handedness)}rad`)
    }
    const remaining = p.cueRemaining
    this.cue.hidden = !(
      this.view !== 'side' &&
      p.assists.ring &&
      p.phase === 'bowling' &&
      p.flight >= 0 &&
      remaining >= -0.1 &&
      !Number.isFinite(p.swing)
    )
    if (!this.cue.hidden) {
      const pos = this.projected.copy(this.ball.position).project(camera)
      const radius = Math.max(9, (innerHeight * this.ball.scale.x) / (2 * size) + 4)
      this.cue.style.left = `${(pos.x + 1) * 50}%`
      this.cue.style.top = `${(1 - pos.y) * 50}%`
      this.cue.style.width = `${2 * radius}px`
      this.cue.style.setProperty('--gap', `${-clamp(remaining / 0.58, 0, 1) * 42}px`)
      this.cue.classList.toggle('now', remaining <= 0.025)
    }
  }
}
