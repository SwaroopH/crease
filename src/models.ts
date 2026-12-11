import * as T from 'three'

const cube = new T.BoxGeometry()
const sphere = new T.SphereGeometry(1, 16, 12)
const cylinder = new T.CylinderGeometry(1, 1, 1, 12)
const finishes = new Map<string, T.MeshStandardMaterial>()
type Paint = string | T.Material

function finish(color: string) {
  if (!finishes.has(color)) finishes.set(color, new T.MeshStandardMaterial({ color, roughness: 0.86 }))
  return finishes.get(color)!
}

export function part(
  parent: T.Object3D,
  geometry: T.BufferGeometry,
  color: Paint,
  x: number,
  y: number,
  z: number,
  width = 1,
  height = 1,
  depth = 1,
) {
  const mesh = new T.Mesh(geometry, typeof color === 'string' ? finish(color) : color)
  mesh.position.set(x, y, z)
  mesh.scale.set(width, height, depth)
  mesh.castShadow = mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

export function box(
  parent: T.Object3D,
  color: Paint,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  return part(parent, cube, color, x, y, z, w, h, d)
}

export function oval(
  parent: T.Object3D,
  color: Paint,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  return part(parent, sphere, color, x, y, z, w, h, d)
}

export function pole(
  parent: T.Object3D,
  color: Paint,
  x: number,
  y: number,
  z: number,
  radius: number,
  h: number,
) {
  return part(parent, cylinder, color, x, y, z, radius, h, radius)
}

export function texture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d')!)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 4
  return map
}

// Group repeated scenery by geometry, without a draw call per leaf or fence post.
export function batch(group: T.Group, parent: T.Object3D, shadows: boolean) {
  const batches = new Map<T.BufferGeometry, T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>[]>()
  group.updateMatrixWorld()
  group.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return
    if (!batches.has(obj.geometry)) batches.set(obj.geometry, [])
    batches.get(obj.geometry)!.push(obj)
  })
  for (const [geometry, objects] of batches) {
    const mesh = new T.InstancedMesh(geometry, finish('#ffffff'), objects.length)
    objects.forEach((obj, index) => {
      mesh.setMatrixAt(index, obj.matrixWorld)
      mesh.setColorAt(index, obj.material.color)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.instanceColor!.needsUpdate = true
    mesh.castShadow = mesh.receiveShadow = shadows
    parent.add(mesh)
  }
}
