import * as T from 'three'
import { add, block, canvasMap, circle, cylinder, extrude, finish, polygon, rounded, type Point } from './metalwork'
import { screwHead } from './backplate'

export function buildIO() {
  const g=new T.Group()
  g.name='Display outputs'
  const scale=.00213
  const u=(n:number)=>(n-16)*scale-.292
  const v=(n:number)=>(316-n)*scale
  const outline=(pts:Point[])=>polygon(pts.map(([x,y])=>[u(x),v(y)]))
  const print=canvasMap(640,1550,c=>{
    c.scale(2,2);c.fillStyle='#949793';c.fillRect(0,0,320,775)
    c.fillStyle='#ecece3';c.font='bold 12px Arial'
    c.fillText('Stainless Steel 304',47,680)
    c.font='bold 10px Arial';c.fillText('HDMI',25,611);c.fillText('HDMI',160,595)
    for(const y of [303,405,508])c.fillText('DP',34,y)
  })
  const steel=finish(0xcbcdd1,.39,.80,print)
  const silver=finish(0xa5a6a2,.33,.85), dark=finish(0x1c1b1d,.53,.13)
  const tongue=finish(0x373a3c,.48,.17), contact=finish(0xb6a787,.34,.85)
  const flange=outline([[17,159],[190,159],[190,169],[204,186],[204,647],[194,650],[194,659],[203,663],
    [203,694],[197,700],[183,714],[182,741],[177,747],[143,747],[135,740],[135,715],[121,701],[110,698],
    [103,702],[84,717],[83,741],[78,746],[44,746],[37,742],[36,712],[18,697],[15,691],[15,654],
    [22,649],[22,642],[15,637],[15,185]])
  for(const [x1,x2,y1,y2] of [[108,183,211,237],[109,153,246,271],[108,183,280,306],[108,182,314,338],
    [108,183,347,372],[108,181,379,404],[109,183,414,438],[109,154,448,473],[109,182,483,507],[109,183,607,632]]){
    flange.holes.push(rounded(u(x1),v(y2),(x2-x1)*scale,(y2-y1)*scale,.007))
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
  ports.forEach(p=>{
    const x=u(p.x),y=v(p.y)
    const rim=mouth(p.dp,1.035).map(([a,b]):Point=>[x+a,y+b])
    flange.holes.push(polygon(rim))
    const shell=polygon(mouth(p.dp,1))
    shell.holes.push(polygon(mouth(p.dp,.865)))
    add(g,extrude(shell,.048,.001),silver,x,y,-.038)
    add(g,extrude(polygon(mouth(p.dp,.99)),.005,0),dark,x,y,-.05)
    block(g,tongue,x+.005,y,-.011,.010,p.dp?.132:.117,.056)
    for(let row=0;row<2;row++)for(let i=0;i<(p.dp?10:row?9:10);i++){
      const cy=y+(i-4.5)*.0105+(row && !p.dp?.004:0)
      block(g,contact,x+(row?.0108:-.0008),cy,-.004,.0014,.0027,.028)
    }
  })
  const screws=[[82,247],[175,256],[82,349],[82,451],[175,462],[82,559],[181,559]]
  screws.forEach(([x,y])=>flange.holes.push(circle(u(x),v(y),.018)))
  const geom=extrude(flange,.009,.001)
  const pp=geom.attributes.position,uv=geom.attributes.uv
  for(let i=0;i<pp.count;i++)uv.setXY(i,((pp.getX(i)+.292)/scale+16)/320,1-(316-pp.getY(i)/scale)/775)
  add(g,geom,steel)
  const screw=screwHead(.0215).rotateY(Math.PI)
  screws.forEach(([x,y],i)=>{
    add(g,cylinder(.025,.025,.004),silver,u(x),v(y),.009)
    add(g,screw,silver,u(x),v(y),.016).rotation.z=.5+i*.35
  })
  // Sheet-metal mounting flange at the chassis side of the bracket.
  const ear=polygon([[-.3,0],[.075,0],[.085,.009],[.085,.092],[.073,.104],[-.296,.104],[-.306,.094],[-.306,.012]])
  ear.holes.push(rounded(-.24,.043,.069,.035,.016))
  ear.holes.push(rounded(-.059,.043,.069,.035,.016))
  const bend=add(g,extrude(ear,.007,.001),silver,0,v(160),.004)
  bend.rotation.x=Math.PI/2
  g.rotation.y=-Math.PI/2
  g.position.x=-1.619
  return g
}
