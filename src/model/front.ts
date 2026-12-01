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

function rail(side:number, start:number, end:number) {
  const pos:number[]=[],uv:number[]=[], idx:number[]=[]
  const stations=new Set<number>([start,start+.0025,end-.0025,end])
  const include=(x:number)=>{if(x>start&&x<end)stations.add(x)}
  for(let i=0;i<=360;i++)include(left+(right-left)*i/360)
  for(const notch of [-.783,.802])for(const d of [-.055,-.031,.031,.055])include(notch+d)
  // Resolve both transitions from the straight pocket floor into a circular
  // intake. The tangent changes quickly at the very ends of the arches.
  const halfArch=Math.sqrt(.524**2-.260**2)
  for(const c of fanCenters)for(const d of [-halfArch,-.39,0,.39,halfArch])include(c+d)
  const xs=[...stations].sort((a,b)=>a-b)
  // Wide flat lands alternate with short sample intervals at the rolled edges.
  // Ending each radius with a tangential sample leaves a constant face normal
  // across the brushed land and a moving highlight along the cast shoulder.
  const levels=22
  for(const [i,x] of xs.entries()) {
    let lo=.260
    for(const center of fanCenters) {
      const rr=.524**2-(x-center)**2
      if(rr>0)lo=Math.max(lo,Math.sqrt(rr))
    }
    const hi=crown(side,x)
    // The rail rolls over the outer edge onto the side panel. Its inner
    // edge falls into the pockets between the three separate intake rings.
    const shoulder=hi-.057
    const band:Point[]=[
      [lo+.001,.238],[lo+.001,.260],[lo+.002,.266],
      [lo+.0045,.271],[lo+.010,.280],[lo+.014,.284],
      [lo+.019,.287],[lo+.025,.2882],[T.MathUtils.lerp(lo+.025,shoulder,.12),.2884],
      [T.MathUtils.lerp(lo+.025,shoulder,.87),.2895],[shoulder,.2897],[shoulder+.005,.2894],
      [shoulder+.009,.2881],[shoulder+.013,.2858],[hi-.014,.2684],
      [hi-.009,.2654],[hi-.005,.2617],[hi-.002,.257],
      [hi-.0005,.2515],[hi,.246],[hi,.227],[hi-.003,.224],
    ]
    const sideBreak = Math.max(0,.0025-Math.min(x-start,end-x))
    for(const [v,height] of band) {
      const z=height-sideBreak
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
  // Separate vertices keep the cast parting faces flat across the narrow gap.
  for(const row of [0,xs.length-1]){
    const cap=pos.length/3
    const contour:T.Vector2[]=[]
    for(let k=0;k<levels;k++){
      const v=row*levels+k
      pos.push(pos[3*v],pos[3*v+1],pos[3*v+2]);uv.push(uv[2*v],uv[2*v+1])
      contour.push(new T.Vector2(pos[3*v+1],pos[3*v+2]))
    }
    for(const [a,b,c] of T.ShapeUtils.triangulateShape(contour,[])){
      if(row===0)idx.push(cap+c,cap+b,cap+a)
      else idx.push(cap+a,cap+b,cap+c)
    }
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
  // Five individual amber diffusers follow the pitched face of the rail.
  // Both the socket and the lens have a side wall visible at grazing angles.
  const socket=profile([[-.009,-.013],[.009,-.013],[.009,.013],[-.009,.013]],.005)
  const lens=profile([[-.0068,-.011],[.0068,-.011],[.0068,.011],[-.0068,.011]],.004)
  for(let i=0;i<5;i++) {
    const x=1.301+i*.039
    const bezel=add(g,plate(socket,.0022,.00065),armor,x,fanY+.591,.2774)
    const glass=add(g,plate(lens,.0024,.0007),led,x,fanY+.592,.2792)
    for(const part of [bezel,glass]){part.rotation.x=-.48;part.rotateZ(.17)}
  }
}

function alloyButton(g:T.Group,x:number,y:number,chrome:Mat,inside:Mat,phase:number) {
  // The factory photos show turned button heads with a small recessed hex.
  // The undercut separates the polished skirt from its seat on the silver face.
  const seat:Point[]=[[.033,.287],[.040,.287],[.040,.2898],[.038,.291],[.033,.291]]
  add(g,turned(seat,64),inside,x,y)
  const head:Point[]=[[.0314,.2887],[.0354,.2887],[.0371,.2898],[.0377,.2924],
    [.0378,.2961],[.0371,.2988],[.0366,.2992],[.0365,.3001],[.0369,.3006],[.0365,.3015],
    [.0349,.3031],[.0325,.3040],[.021,.3048],[.010,.3051],[.0084,.3051]]
  add(g,turned(head,80),chrome,x,y)
  const rim=new T.Shape()
  rim.absarc(0,0,.00845,0,tau,false)
  const hex=new T.Path()
  for(let i=0;i<6;i++) {
    const a=phase+i*tau/6, hx=.0063*Math.cos(a), hy=.0063*Math.sin(a)
    if(i===0)hex.moveTo(hx,hy)
    else hex.lineTo(hx,hy)
  }
  hex.closePath()
  rim.holes.push(hex)
  add(g,plate(rim,.0042,.00025,16),chrome,x,y,.30065)
  add(g,new T.CircleGeometry(.008,24),inside,x,y,.3005)
}

// Draw an end casting in its physical Z/Y plane. Positive setback recesses
// the piece behind the outermost return. Reversing the local X coordinate
// keeps the front-face winding identical on the two opposing ends.
function endPart(g:T.Group,end:number,outline:Point[],holes:Point[][],mat:Mat,setback:number,thickness:number,bevel=.003) {
  const xy=(p:Point[])=>profile(p.map(([z,y])=>[-end*z,y]),.006)
  const body=xy(outline)
  for(const hole of holes)body.holes.push(xy(hole))
  const endX=end>0?right:left
  const panel=add(g,plate(body,thickness,bevel),mat,endX-end*(thickness+setback),fanY)
  panel.rotation.y=end*Math.PI/2
  return panel
}

function rectangle(z0:number,y0:number,z1:number,y1:number):Point[]{
  return [[z0,y0],[z1,y0],[z1,y1],[z0,y1]]
}

function louverBlades(g:T.Group,end:number,mat:Mat,z0:number,z1:number,y0:number,y1:number,slope:number,
  pitch:number,width:number,setback:number) {
  // Intersect parallel strips with the window. The top and bottom blades end
  // exactly at its lip. The open intervals expose the cooling stack behind it.
  const rect=rectangle(z0,y0,z1,y1)
  const intercept=([z,y]:Point)=>y-slope*(z-z0)
  const limits=rect.map(intercept)
  const low=Math.min(...limits),high=Math.max(...limits)
  function clip(loop:Point[],limit:number,keepAbove:boolean){
    const points:Point[]=[]
    for(let k=0;k<loop.length;k++){
      const a=loop[k],b=loop[(k+1)%loop.length]
      const da=intercept(a)-limit, db=intercept(b)-limit
      if(keepAbove?da>=0:da<=0) points.push(a)
      if(da*db<0)points.push([T.MathUtils.lerp(a[0],b[0],da/(da-db)),T.MathUtils.lerp(a[1],b[1],da/(da-db))])
    }
    return points
  }
  for(let c=Math.floor(low/pitch)*pitch;c<high;c+=pitch){
    const strip=clip(clip(rect,c,true),c+width,false)
    if(strip.length>=3&&Math.abs(T.ShapeUtils.area(strip.map(p=>new T.Vector2(...p))))>.00008)
      endPart(g,end,strip,[],mat,setback,.023,.0013)
  }
}

function endShields(g:T.Group,cast:Mat,dark:Mat,chrome:Mat) {
  // At the bracket end the casting crosses above the ports, then narrows
  // into the louvered upright alongside them. Keep the steel flange exposed.
  const io:Point[]=[[-.236,.548],[.210,.548],[.271,.522],[.283,.494],[.283,.288],[.271,.262],
    [.271,-.258],[.283,-.287],[.283,-.492],[.220,-.543],[.132,-.543],[.123,-.533],
    [.123,.274],[.114,.316],[.098,.326],[-.228,.326],[-.238,.339]]
  const ioWindow=rectangle(.141,-.217,.255,.206)
  endPart(g,-1,io,[ioWindow],cast,.005,.027,.005)
  louverBlades(g,-1,dark,.139,.257,-.219,.208,-1.12,.044,.020,.012)

  // The opposite end has two heavy corner cheeks. Between them, the narrow
  // marked bridge sits ahead of the recessed grille and rear mounting flange.
  const eyes=[-.437,.031,.447]
  const fixingHole=(y:number)=>Array.from({length:32},(_,i):Point=>[-.213+.015*Math.cos(tau*i/32),y+.015*Math.sin(tau*i/32)])
  for(const side of [-1,1]){
    const cheek:Point[]=[[-.233,.274],[-.226,.265],[.228,.265],[.270,.273],[.282,.291],
      [.282,.486],[.270,.509],[.214,.545],[-.188,.545],[-.233,.504]]
    endPart(g,1,cheek.map(([z,y])=>[z,side*y]),[fixingHole(side>0?eyes[2]:eyes[0])],cast,.009,.028,.004)
  }
  const bridge=rectangle(-.194,-.269,.247,.269)
  const grille=rectangle(-.148,-.257,.012,.257)
  endPart(g,1,bridge,[grille],cast,.032,.021,.003)
  louverBlades(g,1,cast,-.150,.014,-.26,.26,.96,.071,.029,.045)
  const flange:Point[]=[[-.244,-.502],[-.185,-.502],[-.171,-.435],[-.170,-.159],[-.157,-.120],
    [-.158,.107],[-.175,.16],[-.183,.48],[-.211,.514],[-.244,.512]]
  endPart(g,1,flange,eyes.map(fixingHole),cast,0,.012,.002)
  for(const y of eyes){
    const eye=add(g,turned([[.010,-.010],[.015,-.007],[.020,-.001],[.020,.001],[.015,.001],[.010,-.008]],40),chrome,right,fanY+y,-.213)
    eye.rotation.y=Math.PI/2
  }
  const text=add(g,new T.PlaneGeometry(.466,.057),lettering('TUF GAMING','#353639'),right-.027,fanY,.120)
  text.rotation.order='YXZ';text.rotation.y=Math.PI/2;text.rotation.z=Math.PI/2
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
    // Below the output bracket the return ends at the louver upright. A
    // full-depth lower return here would pass through the second HDMI shell.
    const rearZ=end<0&&side<0?.125:-.206
    add(g,plate(wedge,.257-rearZ,.002),cast,0,0,rearZ)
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
  const chrome=new T.MeshPhysicalMaterial({color:'#d7d7d3',metalness:.93,roughness:.31,anisotropy:.74,name:'Turned alloy fasteners'})
  const ink=new T.MeshStandardMaterial({color:'#dbddda',metalness:.22,roughness:.49,name:'Screen printed stripes'})
  const led=new T.MeshStandardMaterial({name:'Aura light guide',color:'#eed01e',emissive:'#ffad04',emissiveIntensity:.79,metalness:.10,roughness:.34})
  led.userData.aura=true
  const satin=railsFinish()
  // The carrier seats inside the end castings. Extending it to the chassis
  // envelope would occlude half the punched grille when viewed from the I/O.
  const outer=profile([[left+.032,.536],[left+.095,.604],[right-.095,.604],[right-.031,.536],
    [right-.031,-.536],[right-.095,-.604],[left+.095,-.604],[left+.032,-.536]],.008)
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
  for(let j=1;j<fanCenters.length;j++){
    const x=(fanCenters[j-1]+fanCenters[j])/2
    for(const side of [-1,1]){
      const y=side*.247
      outer.holes.push(profile(rectangle(x-.060,y-.0082,x+.060,y+.0082),.005))
    }
  }
  add(shroud,plate(outer,.038,.004),intake,0,fanY,.203)
  const breakLeft=left+.084,breakRight=right-.084,gap=.0021
  for(const side of [1,-1]){
    add(shroud,rail(side,left,breakLeft-gap),satin)
    add(shroud,rail(side,breakLeft+gap,breakRight-gap),satin)
    add(shroud,rail(side,breakRight+gap,right),satin)
  }
  const legend=arcLegend()
  for(const [i,x] of fanCenters.entries()){
    // A rolled inner lip turns down towards the rotating barrier ring.
    add(shroud,turned([[.505,.198],[.528,.198],[.529,.239],[.531,.260],
      [.529,.273],[.524,.282],[.519,.285],[.507,.285],[.502,.281],
      [.500,.277],[.499,.266],[.500,.244],[.504,.210],[.505,.198]],144),intake,x,fanY)
    const stamp=add(shroud,legendArc(.514),legend,x,fanY,.2857)
    stamp.rotation.z=[Math.PI/2,0,-Math.PI/2][i]
  }
  for(const x of [-1.46,1.478])for(const side of [-1,1])alloyButton(shroud,x,fanY+side*.477,chrome,dark,x+side)
  sideRails(shroud,cast,dark,ink,led)
  shoulderReturns(shroud,cast)
  endShields(shroud,cast,dark,chrome)
  batch(shroud)
  return {shroud,...buildRotors()}
}
