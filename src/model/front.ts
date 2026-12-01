import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {arcLegend, grainFinish, legendArc, lettering, railsFinish, tufBadge} from './frontFinish'
import {buildRotors, fanCenters, fanY, turned} from './axialRotor'

type Point = [number,number]
type Mat = T.Material
const tau=2*Math.PI
const left=-1.617, right=1.637

function profile(points: Point[], radius=.011) {
  const path=new T.Shape()
  for(let j=0;j<points.length;j++) {
    const p=new T.Vector2(...points[j])
    const previous=new T.Vector2(...points[(j+points.length-1)%points.length]).sub(p)
    const next=new T.Vector2(...points[(j+1)%points.length]).sub(p)
    const r=Math.min(radius,previous.length()*.24,next.length()*.24)
    const a=previous.normalize().multiplyScalar(r).add(p)
    const b=next.normalize().multiplyScalar(r).add(p)
    if(!j)path.moveTo(a.x,a.y)
    else path.lineTo(a.x,a.y)
    path.quadraticCurveTo(p.x,p.y,b.x,b.y)
  }
  path.closePath()
  return path
}

function plate(shape: T.Shape, depth: number, bevel=.005, curveSegments=7) {
  return new T.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelSegments:3,curveSegments})
}

function add(group:T.Group, geom:T.BufferGeometry, material:Mat, x=0,y=0,z=0) {
  const mesh=new T.Mesh(geom,material)
  mesh.position.set(x,y,z)
  group.add(mesh)
  return mesh
}

function crown(side:number,x:number) {
  const edgeDistance=Math.min(x-left,right-x)
  const corners=Math.max(0,.082-edgeDistance)*.84
  const notch=(u:number)=> Math.max(0,Math.min(.020, (.054-Math.abs(x-u))*.88))
  return .614-corners-notch(-.783)-notch(.802) + (side>0?0:.001)
}

function rail(side:number) {
  const pos:number[]=[],uv:number[]=[], idx:number[]=[]
  const stations=new Set<number>()
  for(let i=0;i<=440;i++)stations.add(left+(right-left)*i/440)
  for(const notch of [-.783,.802])for(const d of [-.055,-.031,.031,.055])stations.add(notch+d)
  for(const c of fanCenters)for(const d of [-.46,0,.46])stations.add(c+d)
  const xs=[...stations].sort((a,b)=>a-b)
  const levels=11
  for(const [i,x] of xs.entries()) {
    let lo=.260
    for(const center of fanCenters) {
      const rr=.524**2-(x-center)**2
      if(rr>0)lo=Math.max(lo,Math.sqrt(rr))
    }
    const hi=crown(side,x)
    // The rail rolls over the outer edge onto the side panel. Its inner
    // edge falls into the pockets between the three separate intake rings.
    const band:Point[]=[
      [lo,.243],[lo,.266],[lo+.005,.273],[lo+.016,.284],[lo+.023,.287],
      [hi-.059,.291],[hi-.044,.290],[hi-.013,.272],
      [hi-.003,.263],[hi,.256],[hi,.225],
    ]
    for(const [v,z] of band) {
      const y=fanY+side*v
      pos.push(x,y,z)
      uv.push((x-left)/(right-left),(y-fanY+.614)/1.228)
    }
    if(!i)continue
    for(let k=0;k<levels;k++){
      const a=(i-1)*levels+k,b=i*levels+k
      const c=i*levels+(k+1)%levels,d=(i-1)*levels+(k+1)%levels
      if(side>0)idx.push(a,b,c,a,c,d)
      else idx.push(a,c,b,a,d,c)
    }
  }
  for(const row of [0,xs.length-1])for(let k=1;k<levels-1;k++) {
    const a=row*levels,b=a+k,c=b+1
    if((row===0)===(side>0))idx.push(a,c,b)
    else idx.push(a,b,c)
  }
  const mesh=new T.BufferGeometry()
  mesh.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  mesh.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  mesh.setIndex(idx)
  mesh.computeVertexNormals()
  return mesh
}

// Extrude top-view polygons with their second coordinate measured in card Z.
function roofShape(points:Point[]) {return profile(points.map(([x,z])=>[x,-z]),.012)}
function roof(g:T.Group, points:Point[], holes:Point[][], material:Mat, side:number) {
  const shape=roofShape(points)
  for(const h of holes)shape.holes.push(roofShape(h))
  const geo=plate(shape,.028,.009).rotateX(-Math.PI/2)
  return add(g,geo,material,0,fanY+side*(side>0?.576:.606),0)
}
function signPlane(g:T.Group,m:Mat,w:number,h:number,x:number,y:number,z:number,side:number) {
  const mesh=add(g,new T.PlaneGeometry(w,h),m,x,y,z)
  mesh.rotation.x=-side*Math.PI/2
  return mesh
}

function sideRails(g:T.Group,cast:Mat,armor:Mat,ink:Mat,led:Mat) {
  const leftWing:Point[]=[[left+.080,.259],[-.857,.259],[-.857,.190],[-.782,.190],[-.782,.047],[-1.006,-.230],[-1.526,-.230],[left+.082,-.131]]
  const leftWindow:Point[]=[[-1.519,.035],[-1.009,.035],[-1.008,-.019],[-1.126,-.145],[-1.478,-.145]]
  const rightWing:Point[]=[[.888,.256],[1.551,.256],[right-.078,.181],[right-.078,-.149],[1.541,-.236],[1.075,-.236],[.866,.004]]
  const rightWindow:Point[]=[[1.008,.028],[1.525,.028],[1.516,-.120],[1.465,-.153],[1.126,-.153],[1.008,-.041]]
  const mid:Point[]=[[-.780,.260],[.796,.260],[.796,.199],[.845,.198],[.79,.077],[.735,.058],[-.689,.058],[-.749,.089],[-.779,.161]]
  for(const side of [1,-1]) {
    roof(g,leftWing,[leftWindow],cast,side)
    roof(g,rightWing,[rightWindow],cast,side)
    roof(g,mid,[],cast,side)
    roof(g,[[-.243,.073],[-.178,.073],[-.178,-.236],[-.24,-.236]],[],armor,side)
  }
  const top=fanY+.6146
  signPlane(g,lettering('GEFORCE RTX'),.943,.103,-.13,top,.160,1)
  signPlane(g,lettering('TUF GAMING'),.49,.09,1.229,fanY-.6165,.133,-1)
  const arrow=(x:number,y:number,z:number,side:number)=>{
    const shape=roofShape([[x,z+.025],[x+.043,z+.025],[x+.09,z-.025],[x+.047,z-.025]])
    add(g,new T.ShapeGeometry(shape).rotateX(-Math.PI/2*side),ink,0,y,side===1?0:2*z)
  }
  for(let j=0;j<4;j++)arrow(-1.52+.076*j,top,.157,1)
  for(let j=0;j<5;j++)arrow(.41+.064*j,top,.157,1)
  for(const path of tufBadge) {
    const badge=roofShape(path.map(([x,y])=>[1.267+(x-50)*.00226,.149+(y-50)*.00226]))
    add(g,new T.ShapeGeometry(badge).rotateX(-Math.PI/2),led,0,top+.0007)
  }
  for(const x of [1.030,1.496]) for(const z of [.106,.206]) {
    const mark=add(g,new T.BoxGeometry(.039,.004,.010),led,x,top+.001,z)
    mark.rotation.y=x<1.2?-.60:.60
  }
  for(let i=0;i<5;i++) {
    const light=new T.Shape()
    light.absellipse(0,0,.0075,.012,0,tau,false,-.27)
    add(g,new T.ShapeGeometry(light,14),led,1.28+i*.037,fanY+.581,.2848)
  }
}

function torx(g:T.Group,x:number,y:number,chrome:Mat,inside:Mat) {
  const piece=new T.Shape()
  piece.absarc(0,0,.016,0,tau,false)
  const hole=new T.Path()
  for(let j=0;j<48;j++){
    const a=tau*j/48,r=.009+.0027*Math.cos(6*a)
    if(!j)hole.moveTo(r,0)
    else hole.lineTo(r*Math.cos(a),r*Math.sin(a))
  }
  hole.closePath()
  piece.holes.push(hole)
  add(g,turned([[.031,.285],[.040,.285],[.041,.289],[.040,.295],[.038,.299],
    [.034,.302],[.028,.304],[.022,.3053],[.016,.3058],[.014,.3058]],72),chrome,x,y)
  add(g,plate(piece,.003,.0005,20),chrome,x,y,.3022)
  add(g,new T.CircleGeometry(.015,36),inside,x,y,.296)
}

function endShield(g:T.Group,cast:Mat,dark:Mat) {
  // Local cap coordinates are -Z and Y. The diagonal slots are punched
  // through the shield, opening straight on to the tail of the fin stack.
  const cap=profile([[-.245,-.506],[-.20,-.546],[.207,-.546],[.25,-.506],[.25,.506],[.207,.546],[-.20,.546],[-.245,.506]],.012)
  for(let k=0;k<7;k++) {
    const y=-.255+k*.078
    cap.holes.push(profile([[-.18,y-.023],[.072,y+.072],[.072,y+.095],[-.18,y+.001]],.004))
  }
  const lip=add(g,plate(cap,.022,.007),cast,right-.024,fanY,0)
  lip.rotation.y=Math.PI/2
  const writing=add(g,new T.PlaneGeometry(.48,.055),lettering('TUF GAMING','#b5b6b7'),right+.005,fanY,-.123)
  writing.rotation.order='YXZ'
  writing.rotation.y=Math.PI/2
  writing.rotation.z=Math.PI/2
  for(const y of [-.41,.41]) {
    const eye=add(g,turned([[.011,-.005],[.024,-.005],[.024,0],[.017,.004],[.011,.001]],32),dark,right+.004,y,-.16)
    eye.rotation.y=Math.PI/2
  }
}

function shoulderReturns(g:T.Group,cast:Mat) {
  // At each end the roof turns down at 40 degrees and seats against the
  // side cap. The fold also closes the overhang seen above the I/O bracket.
  for(const end of [-1,1]) for(const side of [-1,1]) {
    const outer=end<0?left:right
    const section:Point[]=[
      [.098,.612],[.083,.612],[.077,.609],[.004,.550],[0,.544],
      [0,.498],[.018,.498],[.018,.538],[.084,.593],[.098,.593],
    ]
    const wedge=profile(section.map(([dx,h])=>[outer-end*dx,fanY+side*h]),.002)
    add(g,plate(wedge,.463,.002),cast,0,0,-.206)
  }
}

function batch(group:T.Group) {
  const buckets=new Map<Mat,T.BufferGeometry[]>()
  for(const obj of group.children.slice()) {
    if(!(obj instanceof T.Mesh) || Array.isArray(obj.material))continue
    obj.updateMatrix()
    const geo=obj.geometry as T.BufferGeometry
    geo.applyMatrix4(obj.matrix)
    if(!geo.index) {
      const n=geo.getAttribute('position').count
      const data=n>65535?new Uint32Array(n):new Uint16Array(n)
      for(let j=0;j<n;j++)data[j]=j
      geo.setIndex(new T.BufferAttribute(data,1))
    }
    const list=buckets.get(obj.material)??[]
    list.push(geo)
    buckets.set(obj.material,list)
    group.remove(obj)
  }
  for(const [mat,geos] of buckets) {
    const merged=mergeGeometries(geos)!
    group.add(new T.Mesh(merged,mat))
    geos.forEach(geo=>geo.dispose())
  }
}

export function buildFront() {
  const shroud=new T.Group()
  shroud.name='Die-cast TUF intake and ventilated side rails'
  const cast=grainFinish('#515357',.66,.43,'Bead-blasted diecast alloy')
  const intake=grainFinish('#45474b',.54,.50,'Cast bellmouth')
  const dark=new T.MeshStandardMaterial({color:'#232428',metalness:.42,roughness:.48,name:'Recesses'})
  const chrome=new T.MeshStandardMaterial({color:'#cacbca',metalness:.88,roughness:.28,name:'Recessed fastener'})
  const ink=new T.MeshStandardMaterial({color:'#dbddda',metalness:.22,roughness:.49,name:'Screen printed stripes'})
  const led=new T.MeshStandardMaterial({name:'Aura light guide',color:'#ffdc53',emissive:'#ffb918',emissiveIntensity:1.25,metalness:.13,roughness:.32})
  led.userData.aura=true
  const satin=railsFinish()
  const outer=profile([[left,.542],[left+.084,.614],[right-.084,.614],[right,.542],
    [right,-.550],[right-.084,-.614],[left+.084,-.614],[left,-.550]],.008)
  for(const x of fanCenters){
    const circle=new T.Path()
    for(let j=0;j<128;j++){
      const a=-j*tau/128, u=x+.505*Math.cos(a), v=.505*Math.sin(a)
      if(!j)circle.moveTo(u,v)
      else circle.lineTo(u,v)
    }
    circle.closePath()
    outer.holes.push(circle)
  }
  add(shroud,plate(outer,.038,.004),intake,0,fanY,.203)
  for(const s of [1,-1])add(shroud,rail(s),satin)
  const legend=arcLegend()
  for(const [i,x] of fanCenters.entries()){
    // A rolled inner lip turns down towards the rotating barrier ring.
    add(shroud,turned([[.505,.198],[.528,.198],[.529,.239],[.531,.260],
      [.529,.273],[.524,.282],[.519,.285],[.507,.285],[.502,.281],
      [.500,.277],[.499,.266],[.500,.244],[.504,.210],[.505,.198]],144),intake,x,fanY)
    const stamp=add(shroud,legendArc(.514),legend,x,fanY,.2857)
    stamp.rotation.z=[Math.PI/2,0,-Math.PI/2][i]
  }
  for(const x of [-1.46,1.478])for(const side of [-1,1])torx(shroud,x,fanY+side*.477,chrome,dark)
  sideRails(shroud,cast,dark,ink,led)
  shoulderReturns(shroud,cast)
  endShield(shroud,cast,dark)
  batch(shroud)
  return {shroud,...buildRotors()}
}
