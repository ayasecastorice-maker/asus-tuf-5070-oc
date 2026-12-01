import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { add, canvasMap, circle, cylinder, extrude, finish, polygon, rounded, type Point } from './metalwork'
import { screwHead } from './backplate'
import { fillet, inset, sheet } from './sheetProfile'

export function buildIO() {
  const g=new T.Group()
  g.name='Display outputs'
  const scale=.00213
  const u=(n:number)=>(n-16)*scale-.292
  const v=(n:number)=>(316-n)*scale
  const outline=(pts:Point[])=>polygon(pts.map(([x,y])=>[u(x),v(y)]))
  const print=canvasMap(640,1550,c=>{
    c.scale(2,2);c.fillStyle='#a6a59f';c.fillRect(0,0,320,775)
    let seed=731
    for(let line=0;line<2500;line++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      const x=seed%320,y=(seed>>>9)%775
      c.fillStyle=seed%2?'rgba(255,255,255,.026)':'rgba(0,0,0,.027)'
      c.fillRect(x,y,7+seed%45,.23)
    }
    c.fillStyle='#ecece3';c.font='bold 12px Arial'
    c.fillText('Stainless Steel 304',47,680)
    c.font='bold 11px Arial';c.fillText('HDMI',25,611);c.fillText('HDMI',160,595)
    // The bracket silkscreen uses the interlocking DisplayPort symbol.
    c.lineWidth=1.7;c.strokeStyle='#ecece3';c.lineJoin='round'
    for(const y of [303,405,508]){
      c.beginPath();c.moveTo(37,y);c.lineTo(37,y-9);c.lineTo(43,y-9)
      c.bezierCurveTo(50,y-9,51,y-1,45,y-1);c.lineTo(43,y-1);c.stroke()
      c.beginPath();c.moveTo(40,y);c.lineTo(40,y-6);c.lineTo(43,y-6)
      c.bezierCurveTo(46,y-6,46,y-3,43,y-3);c.lineTo(42,y-3);c.stroke()
    }
  })
  const steel=finish(0xcbcdd1,.39,.80,print)
  const silver=finish(0xb2b0a8,.30,.86), dark=finish(0x141617,.70,.09)
  const tongue=finish(0x282a2a,.45,.13), contact=finish(0x9c855c,.31,.83)
  const spring=finish(0x777a78,.38,.85)
  const inside=finish(0x5c5d5a,.42,.82), fastener=finish(0x858178,.40,.84)
  const faceUV=(x:number,y:number):Point=>[((x+.292)/scale+16)/320,1-(316-y/scale)/775]
  const flange=outline([[17,159],[190,159],[190,169],[204,186],[204,647],[194,650],[194,659],[203,663],
    [203,694],[197,700],[183,714],[182,741],[177,747],[143,747],[135,740],[135,715],[121,701],[110,698],
    [103,702],[84,717],[83,741],[78,746],[44,746],[37,742],[36,712],[18,697],[15,691],[15,654],
    [22,649],[22,642],[15,637],[15,185]])
  for(const [x1,x2,y1,y2] of [[108,183,211,237],[109,153,246,271],[108,183,280,306],[108,182,314,338],
    [108,183,347,372],[108,181,379,404],[109,183,414,438],[109,154,448,473],[109,182,483,507],[109,183,607,632]]){
    const slot:Point[]=[[u(x1),v(y2)],[u(x2),v(y2)],[u(x2),v(y1)],[u(x1),v(y1)]]
    const rings=[[0,.010],[.00065,.0098],[.0014,.0091],[.0025,.0071],[.0031,.0044],[.0031,-.0008]].map(([d,z])=>({
      points:fillet(inset(slot,d),.009-d*.35),z
    }))
    flange.holes.push(polygon(rings[0].points))
    add(g,sheet(rings,1,false,faceUV),steel)
  }
  const ports=[{x:44,y:249,dp:true},{x:44,y:351,dp:true},{x:44,y:453,dp:true},
    {x:44,y:559,dp:false},{x:146,y:559,dp:false}]
  // With the bracket facing the viewer the four primary connectors run
  // down the backplate edge. The second HDMI sits in the adjacent slot.
  function mouth(dp:boolean,factor:number){
    const xy:Point[]=dp?[[16,-40],[-6,-40],[-16,-29],[-16,36],[-13,40],[16,40]]
      :[[-10,-36],[11,-36],[15,-31],[15,30],[11,36],[-8,36],[-15,27],[-15,-27]]
    return xy.map(([x,y]):Point=>[x*factor*scale,-y*factor*scale])
  }
  // Receptacle contacts are stamped from flat stock. The bowed tip rises off
  // the insulating tongue and returns under the rolled nose.
  const finger=new T.Shape()
  finger.moveTo(0,-.043);finger.lineTo(.0011,-.043);finger.lineTo(.0011,-.026)
  finger.bezierCurveTo(.0011,-.021,.0027,-.018,.0027,-.016)
  finger.quadraticCurveTo(.0027,-.0146,.0019,-.0138)
  finger.lineTo(.0012,-.0145);finger.quadraticCurveTo(.0019,-.0154,.0016,-.017)
  finger.bezierCurveTo(.0014,-.019,0,-.023,0,-.027);finger.closePath()
  const contactGeo=extrude(finger,.0035,0).rotateX(Math.PI/2)
  const latch=new T.Shape()
  latch.moveTo(0,-.036);latch.lineTo(.001,-.036);latch.lineTo(.001,-.028)
  latch.bezierCurveTo(.001,-.024,.0035,-.019,.0035,-.016)
  latch.lineTo(.0022,-.014);latch.lineTo(.0011,-.015)
  latch.quadraticCurveTo(.0033,-.016,.002,-.020);latch.lineTo(0,-.027);latch.closePath()
  const latchGeo=extrude(latch,.008,0).rotateX(Math.PI/2)
  ports.forEach(p=>{
    const x=u(p.x),y=v(p.y)
    const footprint=mouth(p.dp,1)
    const rim=fillet(inset(footprint,-.0017),.0030).map(([a,b]):Point=>[x+a,y+b])
    flange.holes.push(polygon(rim))
    // Lead-in and inner wall on a constant-width, formed sheet shell.
    const lip=[[0,.0075],[.0004,.0091],[.0013,.0104],[.0023,.0105],
      [.0033,.0095],[.0042,.0068],[.0042,-.043]].map(([d,z])=>({
      points:fillet(inset(footprint,d),.0027),z
    }))
    add(g,sheet(lip.slice(0,-1),1,false),silver,x,y)
    add(g,sheet(lip.slice(-2),1,false),inside,x,y)
    const shell=polygon(fillet(footprint,.0027))
    shell.holes.push(polygon(fillet(inset(footprint,.0012),.0024)))
    add(g,extrude(shell,.050,0),spring,x,y,-.044)
    add(g,extrude(polygon(fillet(footprint,.0027)),.005,0),dark,x,y,-.049)
    const shift=p.dp?.001:.003,span=p.dp?.130:.116
    add(g,new RoundedBoxGeometry(.010,span,.037,2,.0018),tongue,x+shift,y,-.0285)
    for(let row=0;row<2;row++){
      const count=p.dp||row===0?10:9
      const sign=row===0?1:-1
      for(let i=0;i<count;i++){
        const cy=y+(i-(count-1)/2)*(p.dp?.0114:.0105)
        const pin=add(g,contactGeo,contact,x+shift+sign*.0048,cy+sign*.00175,0)
        if(sign<0)pin.rotation.z=Math.PI
      }
    }
    const rightWall=Math.max(...footprint.map(([dx])=>dx))-.0042
    for(const cy of [-.042,.042]){
      add(g,latchGeo,spring,x+rightWall,y+cy-.004,0).rotation.z=Math.PI
    }
  })
  const screws=[[82,247],[175,256],[82,349],[82,451],[175,462],[82,559],[181,559]]
  screws.forEach(([x,y])=>flange.holes.push(circle(u(x),v(y),.018)))
  const geom=extrude(flange,.009,.001)
  const pp=geom.attributes.position,uv=geom.attributes.uv
  for(let i=0;i<pp.count;i++)uv.setXY(i,((pp.getX(i)+.292)/scale+16)/320,1-(316-pp.getY(i)/scale)/775)
  add(g,geom,steel)
  const screw=screwHead(.0228).rotateY(Math.PI)
  screws.forEach(([x,y],i)=>{
    const ring=new T.Shape()
    ring.absarc(0,0,.027,0,Math.PI*2,false);ring.holes.push(circle(0,0,.0219))
    const washer=new T.ExtrudeGeometry(ring,{depth:.0023,bevelEnabled:true,bevelSize:.0006,bevelThickness:.0006,bevelSegments:3,curveSegments:20})
    add(g,washer,fastener,u(x),v(y),.010)
    add(g,cylinder(.022,.022,.002,32),dark,u(x),v(y),.0077)
    add(g,screw,fastener,u(x),v(y),.0132).rotation.z=.5+i*.35
  })
  // Sheet-metal mounting flange at the chassis side of the bracket.
  const ear=polygon([[-.3,.018],[.075,.018],[.085,.027],[.085,.092],[.073,.104],[-.296,.104],[-.306,.094],[-.306,.03]])
  ear.holes.push(rounded(-.24,.043,.069,.035,.016))
  ear.holes.push(rounded(-.059,.043,.069,.035,.016))
  const bend=add(g,extrude(ear,.007,.001),silver,0,v(160)+.009,0)
  bend.rotation.x=Math.PI/2
  const elbow=new T.Shape()
  elbow.moveTo(-.0008,-.009);elbow.lineTo(-.0008,-.004)
  elbow.quadraticCurveTo(-.0008,.009,.012,.009);elbow.lineTo(.018,.009)
  elbow.lineTo(.018,.002);elbow.lineTo(.012,.002)
  elbow.quadraticCurveTo(.007,.002,.007,-.004);elbow.lineTo(.007,-.009);elbow.closePath()
  const basis=new T.Matrix4().makeBasis(new T.Vector3(0,0,1),new T.Vector3(0,1,0),new T.Vector3(-1,0,0))
  add(g,extrude(elbow,.371,0).applyMatrix4(basis),silver,.078,v(160),0)
  g.rotation.y=-Math.PI/2
  g.position.x=-1.619
  return g
}
