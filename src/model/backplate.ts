import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { add, block, canvasMap, circle, cylinder, extrude, finish, polygon, rounded, type Point, type Finish } from './metalwork'
import { fillet, inset, sheet, type SheetRing } from './sheetProfile'

// Rear orthographic plate. The ASUS image is turned about the long axis to
// retain the bracket on the left; increasing image Y therefore means +Y.
const pitch=.00359
const px=(n:number)=>(n-490)*pitch
const py=(n:number)=>(n-251)*pitch
const point=(x:number,y:number):Point=>[px(x),py(y)]
const profile=(points:Point[])=>polygon(points.map(([x,y])=>point(x,y)))
const plateZ=-.303
const textureW=1024, textureH=512

function printing() {
  return canvasMap(textureW*2, textureH*2, c=>{
    c.scale(2,2)
    c.fillStyle='#a5a5a1';c.fillRect(0,0,textureW,textureH)
    let seed=84129
    for (let i=0;i<100000;i++) {
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      const x=(seed&65535)/64, y=(seed>>>16)/128
      c.fillStyle=(seed&2)?'rgba(255,255,255,.067)':'rgba(0,0,0,.087)'
      c.fillRect(x,y,.38,.36)
    }
    c.fillStyle='#f4f4ee'
    c.save();c.translate(95,361);c.rotate(-Math.PI/2)
    c.font='bold 39px Arial';c.scale(.96,1);c.fillText('GEFORCE RTX',0,0,282);c.restore()
    c.fillStyle='#404140'
    // The large stencil uses a flat-bottomed U with clipped lower corners.
    for(const contour of [
      [[132,205],[169,205],[169,218],[158,218],[158,281],[143,281],[143,218],[132,218]],
      [[180,205],[196,205],[196,269],[206,269],[206,205],[222,205],[222,269],[211,281],[191,281],[180,269]],
      [[234,205],[267,205],[267,218],[249,218],[249,235],[264,235],[264,248],[249,248],[249,281],[234,281]]
    ]) {
      c.beginPath();contour.forEach(([x,y],i)=> i ? c.lineTo(x,y) : c.moveTo(x,y));c.closePath();c.fill()
    }
    c.save();c.translate(135,322);c.scale(.90,1.18)
    c.font='900 36px Arial Black, Arial';c.fillText('GAMING',0,0,147);c.restore()
    for(let i=0;i<5;i++){
      const x=137+i*14
      c.beginPath();c.moveTo(x,344);c.lineTo(x+10,344);c.lineTo(x+22,332);c.lineTo(x+13,332);c.fill()
    }
    c.fillStyle='#ecece6';c.font='bold 6px sans-serif'
    c.fillText('• P MODE',539,381); c.fillText('   Q MODE •',539,389)
  })
}

function printedUV(geo:T.BufferGeometry) {
  const p=geo.getAttribute('position'), uv=geo.getAttribute('uv'),normal=geo.getAttribute('normal')
  for(let i=0;i<p.count;i++){
    if(normal.getZ(i)<-.28)uv.setXY(i,(p.getX(i)/pitch+490)/textureW,1-(p.getY(i)/pitch+251)/textureH)
    else uv.setXY(i,.91+(p.getX(i)%1)*.01,.92+(p.getY(i)%1)*.01)
  }
  return geo
}

const plateUV=(x:number,y:number):Point=>[(x/pitch+490)/textureW,1-(y/pitch+251)/textureH]
const physical=(points:Point[])=>points.map(([x,y])=>point(x,y))

// The shoulder and the die radius enter the flat sheet tangentially. The same
// press shape appears on the inside face when the backplate moves off the PCB.
function pressing(g:T.Group,plate:T.Shape,m:Finish,x0:number,y0:number,x1:number,y1:number,depth:number) {
  const bounds:Point[]=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]
  const slope=[[0,0],[.45,.015],[.92,.08],[1.58,.26],[2.64,.65],[3.42,.87],[4.13,.975],[4.70,1],[5.06,1]]
  const die=slope.map(([setback,drop])=>({
    points:physical(fillet(inset(bounds,setback),Math.max(.8,2.35-setback*.28))),
    z:plateZ-.00092+depth*drop
  }))
  plate.holes.push(polygon(die[0].points))
  add(g,sheet(die,-1,true,plateUV),m)
  add(g,sheet(die.map(s=>({...s,z:s.z+.01682})),1,true,()=>[.92,.92]),m)
}

function aperture(g:T.Group,plate:T.Shape,m:Finish,outline:Point[],small:boolean) {
  const r=small?.75:2.15, width=small?.66:1.4
  const sections=[
    [0,-.00092],[.27,-.00065],[.55,.00017],[.83,.0021],[1,.0044],[1,.0123],[.95,.0143],[.66,.0157],[0,.01592]
  ]
  const rings=sections.map(([t,z]):SheetRing=>({
    points:physical(fillet(inset(outline,t*width),r)),z:plateZ+z
  }))
  plate.holes.push(polygon(rings[0].points))
  add(g,sheet(rings,-1,false,plateUV),m)
}

function powderCoat(material:Finish) {
  // A fine, isotropic powder finish on the sheet survives close inspection.
  const side=96, pixels=new Uint8Array(side*side*4)
  let random=712453
  for(let i=0;i<pixels.length;i+=4) {
    random=(Math.imul(random,1664525)+1013904223)>>>0
    const sample=random>>>24
    pixels.set([sample,181+Math.round(sample*.19),sample,255],i)
  }
  const grain=new T.DataTexture(pixels,side,side)
  grain.wrapS=grain.wrapT=T.RepeatWrapping
  grain.repeat.set(24,12);grain.anisotropy=4
  grain.generateMipmaps=true;grain.magFilter=T.LinearFilter;grain.minFilter=T.LinearMipmapLinearFilter
  grain.needsUpdate=true
  material.bumpMap=grain;material.bumpScale=.00015
  material.roughnessMap=grain
}

export function screwHead(radius:number) {
  // Rolled crown around the head, with a recessed cruciform through its face.
  // The dark seat of each screw remains visible at the bottom of the socket.
  const face=new T.Shape();face.absarc(0,0,radius*.69,0,Math.PI*2,false)
  const a=radius*.535,b=radius*.154,t=b*.79
  const drive=fillet([[-t,-a],[t,-a],[b,-b],[a,-t],[a,t],[b,b],[t,a],[-t,a],[-b,b],[-a,t],[-a,-t],[-b,-b]],radius*.048,2)
  face.holes.push(polygon(drive))
  const crown=[[1,.0027],[.997,.0013],[.966,0],[.85,-.0013],[.69,-.00175]].map(([r,z])=>({
    points:Array.from({length:36},(_,i):Point=>{
      const a=i*Math.PI/18
      return [radius*r*Math.cos(a),radius*r*Math.sin(a)]
    }),z
  }))
  // Use a common contour resolution where the driven face meets the crown.
  const flat=new T.ShapeGeometry(face,18).rotateX(Math.PI).translate(0,0,-.00175)
  const pocket=[[1,-.00175],[.93,-.00145],[.60,.0009],[.42,.0031]].map(([s,z])=>({
    points:drive.map(([x,y]):Point=>[x*s,y*s]),z
  }))
  return mergeGeometries([sheet(crown,-1,false).toNonIndexed(),flat.toNonIndexed(),sheet(pocket,-1,false).toNonIndexed()])
}

export function buildBackplate() {
  const g=new T.Group();g.name='Backplate'
  const ink=finish(0x909290,.65,.75,printing())
  powderCoat(ink)
  const aluminum=finish(0x6d7070,.44,.80)
  const hardware=finish(0x383936,.46,.70)
  const springScrew=finish(0x5b5649,.43,.77)
  const cavity=finish(0x151817,.65,.17)
  const spring=finish(0x333536,.43,.78)
  const plate=profile([[40,56],[76,56],[81,77],[935,77],[943,86],[943,401],[922,423],[677,423],
    [675,399],[669,392],[539,392],[526,399],[525,423],[56,423],[41,409]])
  // Four large flow-through apertures and six small TUF-mark apertures in the centre web.
  const holes:Point[][]=[
    [[704,135],[870,135],[873,138],[870,146],[824,192],[751,192],[705,146],[702,141]],
    [[675,167],[678,163],[683,164],[732,214],[732,282],[682,332],[676,333],[675,326]],
    [[841,214],[891,163],[899,163],[901,168],[901,327],[896,333],[891,332],[841,282]],
    [[750,304],[823,304],[872,352],[872,360],[703,360],[703,353]],
    [[746,215],[765,225],[765,243],[747,234]],[[747,239],[765,248],[765,263],[753,254],[746,247]],
    [[769,230],[785,239],[785,279],[769,271]],[[789,239],[806,230],[806,271],[789,279]],
    [[811,225],[829,215],[829,233],[811,243]],[[811,249],[829,239],[829,247],[817,260],[811,264]],
  ]
  holes.forEach((h,i)=>aperture(g,plate,ink,h,i>=4))
  plate.holes.push(rounded(px(300),py(202),72*pitch,94*pitch,.024))
  function channel(x0:number,x1:number,y:number) {
    pressing(g,plate,ink,x0,y,x1,y+20,.0152)
  }
  for(const y of [101.5,142,183,225,265,307,349,387]){
    if(y>=178 && y<300){
      channel(106,294,y)
      if(y===265){channel(377,518,y);channel(536,636,y)}
      else channel(377,636,y)
    } else channel(106,y===387?518:636,y)
  }
  pressing(g,plate,ink,907.5,124,925.5,361,-.0098)
  const screws=[[145,96],[459,96],[924,94],[658,177],[658,323],[928,392],[59,412],[425,412]]
  for(const [x,y] of screws) plate.holes.push(circle(px(x),py(y),.018))
  add(g,printedUV(extrude(plate,.015,.0009)),ink,0,0,plateZ)
  const cap=screwHead(.0175)
  screws.forEach(([x,y],i)=>{
    add(g,cylinder(.023,.019,.005),cavity,px(x),py(y),plateZ+.0005)
    add(g,cap,hardware,px(x),py(y),plateZ-.003).rotation.z=i*.54
  })
  // The black spring brace spans the actual board opening. The four arms
  // are part of one stamping; the center is open to expose backside MLCCs.
  const clamp=profile(fillet([[273,151],[284,150],[292,159],[303,180],[369,180],[379,157],[386,150],[397,150],
    [405,159],[404,170],[394,193],[391,204],[391,300],[395,314],[404,331],[405,340],[398,349],[386,350],
    [379,343],[368,320],[304,320],[294,343],[288,350],[277,350],[267,342],[266,331],[276,310],
    [279,299],[279,201],[276,189],[266,167],[266,158]],3.8))
  // The central octagonal stamping rises smoothly out of the four mounting
  // arms. The smaller inner roll surrounds the open window above the MLCCs.
  const outside:Point[]=[[281,205],[303,182.5],[368,182.5],[389,204],[389,296],[368,318],[303,318],[281,296]]
  const inside:Point[]=[[302,211],[309,203.8],[361,203.8],[369,211],[369,288],[362,295.8],[309,295.8],[302,289]]
  const section=(t:number,z:number):SheetRing=>({
    points:physical(fillet(outside.map(([x,y],i)=>[x+(inside[i][0]-x)*t,y+(inside[i][1]-y)*t]),3.8)),z
  })
  const form=[[0,-.027],[.055,-.0271],[.13,-.028],[.25,-.0317],[.34,-.0349],[.43,-.0359],
    [.74,-.0359],[.84,-.0357],[.94,-.0341],[1,-.0316]].map(([t,z])=>section(t,plateZ+z))
  clamp.holes.push(polygon(form[0].points))
  const corners=[[279,162],[393,162],[279,338],[393,338]]
  corners.forEach(([x,y])=>clamp.holes.push(circle(px(x),py(y),.022)))
  add(g,extrude(clamp,.019,.003),spring,0,0,plateZ-.024)
  const bottom=form.map(s=>({...s,z:s.z+.025}))
  add(g,sheet([...form,bottom[bottom.length-1]],-1,false),spring)
  add(g,sheet(bottom,1,false),spring)
  for(const [i,[x,y]] of corners.entries()){
    add(g,cylinder(.033,.033,.006,36),cavity,px(x),py(y),plateZ-.024)
    add(g,cylinder(.025,.029,.0024,36),hardware,px(x),py(y),plateZ-.0276)
    add(g,cap,springScrew,px(x),py(y),plateZ-.0301).rotation.z=.4+i*.7
  }
  // Small return flange follows the long upper edge rather than a second solid plate.
  block(g,aluminum,-.79,.606,-.277,1.55,.022,.050)
  return g
}
