import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { buildBackplate } from './backplate'
import { buildIO } from './io'
import { add, block, canvasMap, circle, cylinder, extrude, finish, mergeAssembly, polygon, rounded, type Point } from './metalwork'

const chipX=-.557
const chipY=-.008
const viaPositions:Point[]=[[-1.46,-.56],[-1.12,-.55],[-.10,-.55],[.60,-.51],[-1.45,.55],[-.13,.54],[.60,.51]]
const mountPositions:Point[]=[[-.758,-.319],[-.347,-.319],[-.758,.313],[-.347,.313]]

// Light reaching a sheet decreases rapidly inside a channel whose opening
// is only ~1.4 mm wide. The leading edges and folded lip catch the softboxes,
// while the overlapping side walls must stay dark even at a grazing view.
function channelFinish(material:T.MeshStandardMaterial, cooler:T.Group, pipe=false) {
  const open={value:0}
  material.onBeforeRender=()=>{open.value=Math.min(1,Math.abs(cooler.position.z)/.14)}
  material.customProgramCacheKey=()=>pipe?'tuf-buried-tube-v1':'tuf-folded-fin-v1'
  material.onBeforeCompile=shader=>{
    shader.uniforms.uCoolerOpen=open
    shader.vertexShader='varying vec3 vSink;\n'+shader.vertexShader
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vSink=position;')
    shader.fragmentShader='varying vec3 vSink; uniform float uCoolerOpen;\n'+shader.fragmentShader
    const attenuation=pipe?`
      float access=smoothstep(1.49,1.59,abs(vSink.x));
      float window=smoothstep(.58,.74,vSink.x)*(1.-smoothstep(-.205,-.135,vSink.z));
      outgoingLight*=mix(.105+.35*access+.48*window,.63+.30*access,uCoolerOpen);
    `:`
      float rear=vSink.x<.53?-.142:-.263;
      float entrance=min(.156-vSink.z,vSink.z-rear);
      entrance=min(entrance,.568-abs(vSink.y));
      float rim=exp(-max(0.,entrance)/.009);
      float side=min(min(abs(vSink.x+1.526),abs(vSink.x-.52)),min(abs(vSink.x-.55),abs(vSink.x-1.542)));
      side=min(side,min(abs(vSink.x+.69),abs(vSink.x+.654)));
      float openSide=exp(-side/.012);
      float light=.026+.105*uCoolerOpen+.83*rim+.19*openSide;
      outgoingLight*=light*mix(.28,.87,uCoolerOpen);
    `
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',attenuation+'\n#include <opaque_fragment>')
  }
  return material
}

function heatsink() {
  const cooler=new T.Group();cooler.name='Heatsink'
  const sheet=channelFinish(finish(0x747574,.43,.88),cooler)
  const edge=channelFinish(finish(0x787976,.41,.84),cooler)
  const nickel=finish(0x99968e,.35,.90)
  const tubes=channelFinish(finish(0x8b8880,.34,.91),cooler,true)
  const pads=finish(0x656b68,.79,.12)
  const dark=finish(0x393b3a,.48,.70)
  const basis=new T.Matrix4().makeBasis(new T.Vector3(0,1,0),new T.Vector3(0,0,1),new T.Vector3(1,0,0))
  // Folded tongues interlock adjacent sheets. Each root curves away from its
  // fin before the hem seats at the next fin, leaving the air channel open.
  const tongue=new T.Shape()
  tongue.moveTo(0,.014)
  tongue.bezierCurveTo(0,.006,.0015,.003,.006,.001)
  tongue.lineTo(.012,-.001)
  tongue.quadraticCurveTo(.015,-.002,.0155,-.004)
  tongue.lineTo(.0174,-.003)
  tongue.quadraticCurveTo(.0175,.0005,.013,.0016)
  tongue.lineTo(.007,.0034)
  tongue.bezierCurveTo(.0038,.0047,.0023,.007,.0023,.014)
  tongue.closePath()
  const foldedTab=new T.ExtrudeGeometry(tongue,{depth:.019,bevelEnabled:false,curveSegments:4})
    .rotateX(Math.PI/2)
  // The rear of the first two banks clears the PCB. The open tail bank
  // extends nearly to the backplate; the spaces between its sheets carry flow.
  for(const [first,last,rear,halfH] of [[-1.526,-.69,-.141,.568],[-.654,.52,-.143,.580],[.55,1.542,-.263,.576]]){
    const leading:Point[]=[]
    for(let j=0;j<=20;j++) {
      const y=-.418+j*.040
      const roll=Math.cos(y*19)*.004
      leading.push([y,.149+roll])
    }
    const shape=polygon([[-halfH+.03,rear],[-halfH+.003,rear+.021],[-halfH+.003,-.025],[-halfH,-.021],[-halfH,.136],
      [-halfH+.021,.157],[-.427,.157],...leading,[.403,.157],[halfH-.025,.157],
      [halfH,.131],[halfH,-.096],[halfH-.033,-.118],[halfH-.033,rear+.017],[halfH-.050,rear]])
    const geom=extrude(shape,.0035,0).applyMatrix4(basis)
    const p=geom.getAttribute('position')
    for(let i=0;i<p.count;i++){
      // Rolled front lip and a small forming draft at the exit. This leaves
      // the channel open but hides the far rotor through the angled tail fins.
      const z=p.getZ(i), lip=Math.max(0,Math.min(1,(z-.135)/.019))
      p.setX(i,p.getX(i)+.039*(z-.135)+.0065*lip*lip)
    }
    geom.computeVertexNormals()
    const n=Math.round((last-first)/.0172)+1, step=(last-first)/(n-1)
    for(let i=0;i<n;i++)add(cooler,geom,sheet,first+i*step)
    if(rear < -.20){
      for(let i=0;i<n-1;i++){
        const x=first+i*step
        add(cooler,foldedTab,nickel,x,.023,rear+.006)
        add(cooler,foldedTab,nickel,x,-.006,rear+.010)
      }
    }
    // Small folded tabs lock the fin pitch at the fan-facing edge.
    for(const y of [-.412,.371]){
      block(cooler,edge,(first+last)/2,y,.149,last-first+.004,.011,.008)
    }
  }
  const pipe=(points:number[][],r:number,mat=tubes)=>{
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(p[0],p[1],p[2])),false,'centripetal')
    add(cooler,new T.TubeGeometry(path,64,r,14,false),mat)
  }
  for(const [j,y] of [-.318,-.158,-.002,.165,.319].entries()){
    const start=.019*(j-2)
    pipe([[-1.56,y*.86,-.041],[-1.32,y*.87,-.058],[-.95,y*.74,-.097],[-.65,y*.59,-.11],
      [-.39,y*.64,-.103],[-.05,y*.86,-.076],[.46,y,-.083+start],[.71,y*1.07,-.156],
      [.89,y*1.13,-.203+start*.22],[1.34,y*1.18,-.208+start*.22],[1.57,y*1.18,-.197+start*.22]],.031)
    const crown=add(cooler,cylinder(.024,.030,.014),tubes,1.575,y*1.18,-.197+start*.22)
    crown.rotation.y=Math.PI/2
  }
  add(cooler,extrude(rounded(-1.03,-.405,1.10,.784,.048),.046,.008),nickel,0,0,-.163)
  block(cooler,nickel,chipX,chipY,-.163,.266,.229,.015)
  block(cooler,pads,chipX,chipY,-.172,.177,.154,.003)
  for(const x of [-1.191,.245]){
    add(cooler,extrude(rounded(x-.104,-.49,.208,.966,.02),.031,.004),dark,0,0,-.157)
    block(cooler,pads,x,-.007,-.164,.135,.887,.018)
  }
  return cooler
}

function pcbArtwork() {
  return canvasMap(1400,780,c=>{
    c.fillStyle='#393c3b';c.fillRect(0,0,1400,780)
    c.lineWidth=1.05
    for(let group=0;group<4;group++)for(let i=0;i<24;i++){
      const x=75+group*326+i*3.4,y=44+i*4
      c.strokeStyle=i%4===0?'#595947':'#474d42'
      c.beginPath();c.moveTo(x,y)
      c.lineTo(x,188+group*19+i*4);c.lineTo(x+67,255+group*19+i*4);c.lineTo(x+67,352+i*5)
      c.stroke()
      c.beginPath();c.moveTo(x+38,745-y/2);c.lineTo(x+38,608-i*3)
      c.lineTo(x+82,564-i*3);c.lineTo(x+82,470-i*3);c.stroke()
    }
    for(let bank=0;bank<8;bank++)for(let i=0;i<11;i++){
      const x=47+bank*169+(i%3)*5,y=31+i*8
      c.fillStyle='#767474';c.fillRect(x,y,2.3,2.3)
      c.fillRect(x+41,754-y,2.3,2.3)
    }
  })
}

function electronics() {
  const board=new T.Group();board.name='PCB'
  const die=new T.Group();die.name='Graphics package'
  const mask=finish(0x777c75,.6,.35,pcbArtwork()), laminate=finish(0x403e30,.66,.26)
  const solder=finish(0xa9afac,.29,.86), gold=finish(0xb99745,.34,.84)
  const black=finish(0x242829,.6,.16), caseMetal=finish(0x5d6060,.39,.77)
  const ceramic=finish(0x9e8a67,.51,.38), ceramicDark=finish(0x51534b,.58,.35)
  const film=finish(0x365649,.62,.22), substrate=finish(0x283b35,.45,.30)
  const slug=finish(0x3c4b5d,.155,.82)
  const pcbFace=polygon([[-1.57,-.59],[-1.50,-.636],[-1.21,-.636],[-1.19,-.665],[-.33,-.665],
    [-.313,-.626],[.55,-.626],[.633,-.559],[.633,-.437],[.57,-.40],[.57,.418],[.632,.455],
    [.632,.544],[.557,.592],[.495,.592],[.451,.544],[.27,.544],[.23,.592],[-1.50,.592],[-1.57,.53]])
  for(const [x,y] of [...mountPositions,...viaPositions])pcbFace.holes.push(circle(x,y,.017))
  const geo=extrude(pcbFace,.016,.001)
  const positions=geo.attributes.position,uv=geo.attributes.uv
  for(let i=0;i<positions.count;i++)uv.setXY(i,(positions.getX(i)+1.57)/2.21,(positions.getY(i)+.665)/1.27)
  add(board,geo,mask,0,0,-.247)
  for(const [x,y] of [...mountPositions,...viaPositions]){
    const washer=new T.Shape();washer.absarc(x,y,.027,0,Math.PI*2,false);washer.holes.push(circle(x,y,.0178))
    const g=extrude(washer,.001,0)
    add(board,g,solder,0,0,-.249);add(board,g,solder,0,0,-.231)
  }
  // Card-edge pads are plated individually on both faces of the keyed substrate.
  const cardEdge=polygon([[-1.174,-.619],[-.24,-.619],[-.24,-.678],[-.272,-.716],[-.329,-.716],[-.338,-.69],
    [-.341,-.739],[-1.039,-.739],[-1.039,-.664],[-1.06,-.664],[-1.06,-.739],[-1.174,-.739]])
  add(board,extrude(cardEdge,.016,.0007),laminate,0,0,-.247)
  const pad=extrude(rounded(-.0034,-.031,.0068,.062,.0012),.0007,0)
  for(const [first,count] of [[-1.168,11],[-1.035,71]]){
    const pitch=count===11?.0101:.00977
    for(let i=0;i<count;i++){
      const x=first+i*pitch
      add(board,pad,gold,x,-.705,-.2482);add(board,pad,gold,x,-.705,-.2302)
    }
  }
  // Six packages around the die represent the 192-bit memory array.
  const memoryPositions:Point[]=[[-.824,.168],[-.824,-.029],[-.787,-.273],[-.548,-.28],[-.331,-.277],[-.274,-.047]]
  const dram=extrude(rounded(-.078,-.056,.156,.112,.007),.017,.003)
  memoryPositions.forEach(([x,y],i)=>{
    const carrier=block(board,substrate,x,y,-.229,.167,.121,.007)
    const chip=add(board,dram,black,x,y,-.226)
    chip.rotation.z=i<2||i===5?Math.PI/2:0
    carrier.rotation.z=chip.rotation.z
    block(board,ceramicDark,x,y,-.205,i<2||i===5?.062:.09,.002,.001)
  })
  const inductor=extrude(rounded(-.045,-.049,.09,.098,.008),.044,.004)
  for(const [x,count] of [[-1.176,8],[.228,5]]){
    for(let i=0;i<count;i++){
      const y=(i-(count-1)/2)*.121
      add(board,inductor,caseMetal,x,y,-.221)
      block(board,black,x+.124,y,-.216,.058,.072,.021)
      for(const dy of [-.032,.032])block(board,solder,x+.123,y+dy,-.223,.064,.008,.008)
      add(board,cylinder(.033,.032,.059,24),black,x-.16,y,-.191)
      add(board,cylinder(.027,.028,.004,24),caseMetal,x-.16,y,-.16)
    }
  }
  function mlcc(x:number,y:number,z:number,w:number,h:number,light:boolean) {
    block(board,light?ceramic:ceramicDark,x,y,z,w,h,.006)
    const terminal=w*.19
    for(const s of [-1,1])block(board,solder,x+s*(w-terminal)/2,y,z,terminal,h+.0008,.0068)
  }
  // Viewed through the backplate spring frame: three larger banks, with
  // smaller passives around them. Locations are reconstructed from the rear photo.
  const chipBody=new RoundedBoxGeometry(1,1,1,1,.16)
  const capEnd=new RoundedBoxGeometry(1,1,1,1,.11)
  function rearCap(x:number,y:number,length:number,width:number,vertical:boolean){
    const px=chipX+x,py=chipY+y
    const depth=width*.45, z=-.248-depth/2
    const body=add(board,chipBody,ceramic,px,py,z)
    body.scale.set(length*.70,width,depth)
    body.rotation.z=vertical?Math.PI/2:0
    for(const sign of [-1,1]){
      const offset=sign*length*.405
      const cap=add(board,capEnd,solder,px+(vertical?0:offset),py+(vertical?offset:0),z)
      cap.scale.set(length*.19,width*1.025,depth*1.08)
      cap.rotation.z=body.rotation.z
    }
  }
  for(const centerY of [-.082,0,.082]){
    for(let row=0;row<2;row++)for(let col=0;col<5;col++)
      rearCap(.012+col*.018,centerY+(row-.5)*.026,.023,.013,true)
    for(let row=0;row<3;row++)for(let col=0;col<4;col++)
      rearCap(-.074+col*.018,centerY+(row-1)*.018,.014,.009,row!==1)
    for(let col=0;col<7;col++)rearCap(-.033+col*.016,centerY+.032,.013,.007,false)
  }
  for(let row=0;row<12;row++){
    const y=(row-5.5)*.020
    rearCap(-.097,y,.014,.008,row%3!==0)
    rearCap(.108,y,.014,.009,row%3===0)
  }
  for(let side=0;side<2;side++)for(let i=0;i<50;i++){
    const zone=Math.floor(i/10),idx=i%10
    const x=-1.449+zone*.389+(idx%2)*.026
    const y=(side?1:-1)*(.489-(idx>>1)*.025)
    mlcc(x,y,-.225,.022,.014,(zone+idx)%3===0)
  }
  // GPU, its substrate and perimeter decouplers can be separated from the PCB.
  add(die,extrude(rounded(chipX-.172,chipY-.172,.344,.344,.006),.012,.001),substrate,0,0,-.226)
  add(die,extrude(rounded(chipX-.166,chipY-.166,.332,.332,.004),.005,.001),film,0,0,-.213)
  add(die,extrude(rounded(chipX-.088,chipY-.073,.176,.146,.0012),.032,.001),slug,0,0,-.207)
  for(const s of [-1,1])for(let i=0;i<10;i++){
    block(die,ceramicDark,chipX+(i-4.5)*.023,chipY+s*.129,-.203,.015,.009,.006)
    block(die,solder,chipX+(i-4.5)*.023-.005,chipY+s*.129,-.203,.004,.010,.0068)
  }
  // Recessed keyed 12V-2x6 receptacle faces the long edge of the card.
  const socket=new T.Group();socket.position.set(.435,.608,-.196);socket.rotation.x=-Math.PI/2
  const face=rounded(-.102,-.046,.204,.092,.006)
  const cavities:Point[]=[]
  for(let row=0;row<2;row++)for(let i=0;i<6;i++){
    const x=(i-2.5)*.030,y=(row-.5)*.031
    const w=.0127,h=.012,corner=(i+row)%2?.005:.0012
    face.holes.push(polygon([[x-w+corner,y-h],[x+w-corner,y-h],[x+w,y-h+corner],[x+w,y+h],[x-w,y+h],[x-w,y-h+corner]]))
    cavities.push([x,y])
  }
  add(socket,extrude(face,.045,.0007),black,0,0,-.044)
  block(socket,black,0,0,-.047,.201,.09,.009)
  for(const [x,y] of cavities)block(socket,solder,x,y,-.026,.005,.006,.026)
  const sense=rounded(-.039,.044,.078,.021,.002)
  for(let i=0;i<4;i++)sense.holes.push(rounded(-.032+i*.017,.049,.013,.011,.001))
  add(socket,extrude(sense,.029,.0006),black,0,0,-.03)
  for(let i=0;i<4;i++)block(socket,solder,-.025+i*.017,.054,-.014,.004,.004,.012)
  block(socket,black,0,-.052,-.02,.060,.016,.024)
  board.add(socket)
  // Side-actuated dual-BIOS slide switch. Its contacts solder to the rear
  // PCB face, so the steel cover and serrated thumb are visible in the
  // backplate's top-edge access notch.
  const switchX=.197,switchY=.582
  block(board,black,switchX,switchY,-.257,.089,.036,.020)
  const cover=rounded(-.044,-.017,.088,.034,.0026)
  cover.holes.push(rounded(-.029,-.005,.058,.016,.002))
  add(board,extrude(cover,.0035,.0006),solder,switchX,switchY,-.271)
  for(const s of [-1,1]){
    block(board,solder,switchX+s*.044,switchY,-.258,.003,.030,.018)
    block(board,solder,switchX+s*.047,switchY,-.247,.010,.023,.003)
  }
  for(let i=0;i<3;i++)block(board,solder,switchX+(i-1)*.023,switchY-.021,-.249,.008,.015,.004)
  block(board,black,switchX-.016,switchY+.015,-.270,.023,.028,.011)
  for(let i=0;i<4;i++)block(board,ceramicDark,switchX-.024+i*.005,switchY+.022,-.276,.0017,.014,.0023)
  board.add(buildIO())
  return {board,die}
}

export function buildInternals() {
  const {board,die}=electronics()
  return {
    backplate:mergeAssembly(buildBackplate()),cooler:mergeAssembly(heatsink()),
    board:mergeAssembly(board),die:mergeAssembly(die),
  }
}
