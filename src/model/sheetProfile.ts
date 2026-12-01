import * as T from 'three'
import type { Point } from './metalwork'

// Trim both straight edges at each bend and join them with a tangent fillet.
// Every corner emits the same number of samples so adjacent sections share indices.
export function fillet(points: Point[], radius: number, steps = 4): Point[] {
  const result: Point[] = []
  points.forEach(([x,y], i) => {
    const previous = points[(i+points.length-1)%points.length]
    const next = points[(i+1)%points.length]
    const a = Math.hypot(previous[0]-x,previous[1]-y), b = Math.hypot(next[0]-x,next[1]-y)
    const trim = Math.min(radius,a*.42,b*.42)
    const ax = (previous[0]-x)*trim/a, ay = (previous[1]-y)*trim/a
    const bx = (next[0]-x)*trim/b, by = (next[1]-y)*trim/b
    for (let j=0;j<=steps;j++) {
      const t=j/steps
      result.push([x+ax*(1-t)**2+bx*t*t,y+ay*(1-t)**2+by*t*t])
    }
  })
  return result
}

// Offset support lines rather than shrinking toward the center. The drawn lip
// keeps the same width around a long edge and the small corners of a connector.
export function inset(points: Point[], distance: number): Point[] {
  const clockwise = T.ShapeUtils.isClockWise(points.map(([x,y])=>new T.Vector2(x,y)))
  const direction = clockwise ? -1 : 1
  return points.map(([x,y],i)=>{
    const [ax,ay]=points[(i+points.length-1)%points.length]
    const [bx,by]=points[(i+1)%points.length]
    const a=Math.hypot(x-ax,y-ay), b=Math.hypot(bx-x,by-y)
    const nx=(ay-y)/a, ny=(x-ax)/a, mx=(y-by)/b, my=(bx-x)/b
    const factor=distance*direction/Math.max(.14,1+nx*mx+ny*my)
    return [x+factor*(nx+mx),y+factor*(ny+my)]
  })
}

export interface SheetRing { points: Point[]; z: number }

/** Form a continuous sheet between a series of equal-topology closed profiles.
 * Negative-facing rims are viewed from behind the card. An optional closing
 * polygon forms the bottom of a blind pressing while apertures stay open. */
export function sheet(
  rings: SheetRing[], front: -1 | 1, close: boolean,
  uvAt:(x:number,y:number)=>Point = (x,y)=>[x,y]
) {
  const vertices:number[]=[], uv:number[]=[], triangles:number[]=[]
  const count=rings[0].points.length
  const clockwise=T.ShapeUtils.isClockWise(rings[0].points.map(([x,y])=>new T.Vector2(x,y)))
  const reversed=(front===-1)!==clockwise
  function triangle(a:number,b:number,c:number) {
    triangles.push(a,reversed?c:b,reversed?b:c)
  }
  for(let row=0;row<rings.length;row++) {
    const {points,z}=rings[row]
    for(let i=0;i<count;i++) {
      const [x,y]=points[i]
      vertices.push(x,y,z);uv.push(...uvAt(x,y))
      if(row===0)continue
      const a=(row-1)*count+i,b=(row-1)*count+(i+1)%count
      triangle(a,b,b+count);triangle(a,b+count,a+count)
    }
  }
  if(close) {
    const end=rings[rings.length-1],base=vertices.length/3
    const cx=end.points.reduce((sum,p)=>sum+p[0],0)/count
    const cy=end.points.reduce((sum,p)=>sum+p[1],0)/count
    vertices.push(cx,cy,end.z);uv.push(...uvAt(cx,cy))
    for(let i=0;i<count;i++) triangle(base,base-count+i,base-count+(i+1)%count)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(triangles);geo.computeVertexNormals()
  return geo
}
