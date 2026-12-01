import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export type Point = [number, number]
export type Finish = T.MeshStandardMaterial

export function finish(color: number | string, roughness: number, metalness: number, map?: T.Texture) {
  return new T.MeshStandardMaterial({ color, roughness, metalness, map: map ?? null })
}

export function add(parent: T.Group, geo: T.BufferGeometry, mat: Finish, x = 0, y = 0, z = 0) {
  const obj = new T.Mesh(geo, mat)
  obj.position.set(x, y, z)
  parent.add(obj)
  return obj
}

export function block(g: T.Group, m: Finish, x: number, y: number, z: number, w: number, h: number, d: number) {
  return add(g, new T.BoxGeometry(w, h, d), m, x, y, z)
}

export function polygon(points: Point[]) {
  const s = new T.Shape()
  points.forEach(([x,y], i) => i ? s.lineTo(x,y) : s.moveTo(x,y))
  s.closePath()
  return s
}

export function rounded(x: number, y: number, w: number, h: number, r: number) {
  const s = new T.Shape()
  s.moveTo(x+r,y); s.lineTo(x+w-r,y); s.quadraticCurveTo(x+w,y,x+w,y+r)
  s.lineTo(x+w,y+h-r); s.quadraticCurveTo(x+w,y+h,x+w-r,y+h)
  s.lineTo(x+r,y+h); s.quadraticCurveTo(x,y+h,x,y+h-r)
  s.lineTo(x,y+r); s.quadraticCurveTo(x,y,x+r,y)
  return s
}

export function circle(x: number, y: number, radius: number) {
  const s = new T.Path()
  s.absarc(x,y,radius,0,Math.PI*2,true)
  return s
}

export function extrude(s: T.Shape, depth: number, bevel = .002) {
  return new T.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel,
    bevelSize: bevel, bevelSegments: bevel > 0 ? 2 : 0, curveSegments: 6, steps: 1 })
}

export function cylinder(r0:number, r1:number, depth:number, segments=20) {
  return new T.CylinderGeometry(r0,r1,depth,segments).rotateX(Math.PI/2)
}

export function canvasMap(w: number, h: number, paint:(c: CanvasRenderingContext2D)=>void) {
  const canvas = document.createElement('canvas')
  canvas.width=w; canvas.height=h
  const ctx=canvas.getContext('2d')!
  paint(ctx)
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}

/** Each of these assemblies moves as a unit. Keep only one mesh per finish. */
export function mergeAssembly(group: T.Group) {
  group.updateWorldMatrix(true,true)
  const batches=new Map<Finish,T.BufferGeometry[]>()
  const inverse=group.matrixWorld.clone().invert()
  group.traverse(o=>{
    if (!(o instanceof T.Mesh)) return
    const geometry=o.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld))
    if (!geometry.index) {
      const n=geometry.attributes.position.count
      const indices=n>65535 ? new Uint32Array(n) : new Uint16Array(n)
      for(let i=0;i<n;i++) indices[i]=i
      geometry.setIndex(new T.BufferAttribute(indices,1))
    }
    geometry.clearGroups()
    if(!geometry.attributes.uv) geometry.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(geometry.attributes.position.count*2),2))
    const list=batches.get(o.material) ?? []
    list.push(geometry)
    batches.set(o.material,list)
  })
  group.clear()
  for (const [mat,geometries] of batches) {
    const geom=mergeGeometries(geometries)
    if (!geom) throw new Error('Incompatible geometry for '+group.name)
    group.add(new T.Mesh(geom,mat))
    geometries.forEach(g=>g.dispose())
  }
  return group
}
