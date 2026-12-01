import * as T from 'three'
import { add, block, canvasMap, circle, cylinder, extrude, finish, polygon, rounded, type Point, type Finish } from './metalwork'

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
    c.save();c.translate(131,282);c.scale(1,1.42)
    c.font='1000 75px Arial Black, Arial';c.fillText('TUF',0,0,139);c.restore()
    c.font='1000 39px Arial Black, Arial';c.fillText('GAMING',135,322,132)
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

/** A pressed rectangular channel has an inclined wall and a recessed floor. */
function channel(g:T.Group, plate:T.Shape, m:Finish, x0:number, x1:number, y:number) {
  const outer:Point[]=[[x0,y],[x1,y],[x1,y+20],[x0,y+20]]
  const inner:Point[]=[[x0+4,y+4],[x1-5,y+4],[x1-5,y+15],[x0+4,y+15]]
  plate.holes.push(profile(outer))
  const xyz:number[]=[],uv:number[]=[]
  const vertex=(p:Point,z:number,underside=false)=>{
    xyz.push(px(p[0]),py(p[1]),z)
    uv.push(underside?.92:p[0]/textureW,underside?.92:1-p[1]/textureH)
  }
  for(let i=0;i<4;i++){
    const j=(i+1)%4
    vertex(outer[i],plateZ-.001);vertex(inner[j],plateZ+.013);vertex(outer[j],plateZ-.001)
    vertex(outer[i],plateZ-.001);vertex(inner[i],plateZ+.013);vertex(inner[j],plateZ+.013)
  }
  for(const i of [0,2,1,0,3,2])vertex(inner[i],plateZ+.013)
  // The same stamping projects into the back of the plate. It remains a
  // continuous sheet when turning over the disassembled component.
  for(let i=0;i<4;i++){
    const j=(i+1)%4
    vertex(outer[i],plateZ+.015,true);vertex(outer[j],plateZ+.015,true);vertex(inner[j],plateZ+.028,true)
    vertex(outer[i],plateZ+.015,true);vertex(inner[j],plateZ+.028,true);vertex(inner[i],plateZ+.028,true)
  }
  for(const i of [0,1,2,0,2,3])vertex(inner[i],plateZ+.028,true)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.computeVertexNormals(); add(g,geo,m)
}

export function screwHead(radius:number) {
  // Cut the cruciform socket through the cap; the bottom disk remains recessed.
  const face=new T.Shape();face.absarc(0,0,radius,0,Math.PI*2,false)
  const a=radius*.51,b=radius*.16
  face.holes.push(polygon([[-b,-a],[b,-a],[b,-b],[a,-b],[a,b],[b,b],[b,a],[-b,a],[-b,b],[-a,b],[-a,-b],[-b,-b]]))
  return extrude(face,.0035,.00065)
}

export function buildBackplate() {
  const g=new T.Group();g.name='Backplate'
  const ink=finish(0x909290,.52,.75,printing())
  const aluminum=finish(0x6d7070,.44,.80)
  const hardware=finish(0x383936,.46,.70)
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
  holes.forEach(h=>plate.holes.push(profile(h)))
  plate.holes.push(rounded(px(300),py(202),72*pitch,94*pitch,.024))
  for(const y of [100,142,183,225,265,307,349,387]){
    if(y>=178 && y<300){
      channel(g,plate,ink,106,294,y)
      if(y===265){channel(g,plate,ink,377,518,y);channel(g,plate,ink,536,636,y)}
      else channel(g,plate,ink,377,636,y)
    } else channel(g,plate,ink,106,y===387?518:636,y)
  }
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
  const clamp=profile([[273,151],[284,150],[292,159],[303,180],[369,180],[379,157],[386,150],[397,150],
    [405,159],[404,170],[394,193],[391,204],[391,300],[395,314],[404,331],[405,340],[398,349],[386,350],
    [379,343],[368,320],[304,320],[294,343],[288,350],[277,350],[267,342],[266,331],[276,310],
    [279,299],[279,201],[276,189],[266,167],[266,158]])
  clamp.holes.push(rounded(px(303),py(205),65*pitch,88*pitch,.043))
  const corners=[[279,162],[393,162],[279,338],[393,338]]
  corners.forEach(([x,y])=>clamp.holes.push(circle(px(x),py(y),.022)))
  add(g,extrude(clamp,.019,.003),spring,0,0,plateZ-.024)
  const collar=rounded(px(296),py(198),80*pitch,102*pitch,.061)
  collar.holes.push(rounded(px(302),py(204),68*pitch,90*pitch,.046))
  add(g,extrude(collar,.009,.0017),spring,0,0,plateZ-.034)
  for(const [a,b,c,d] of [[284,168,306,202],[389,168,366,202],[284,333,306,299],[389,333,366,299]]){
    const path=new T.CatmullRomCurve3([new T.Vector3(px(a),py(b),plateZ-.024),new T.Vector3(px((a+c)/2),py((b+d)/2),plateZ-.027),
      new T.Vector3(px(c),py(d),plateZ-.028)])
    add(g,new T.TubeGeometry(path,10,.006,8,false),spring)
  }
  for(const [x,y] of corners){
    add(g,cylinder(.033,.033,.005),hardware,px(x),py(y),plateZ-.023)
    add(g,cap,aluminum,px(x),py(y),plateZ-.029)
  }
  // Small return flange follows the long upper edge rather than a second solid plate.
  block(g,aluminum,-.79,.606,-.277,1.55,.022,.050)
  return g
}
