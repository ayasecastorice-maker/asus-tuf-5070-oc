import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {capPrint, grainFinish} from './frontFinish'

const tau = Math.PI * 2
export const fanCenters = [-1.042, .023, 1.086]
export const fanY = .02

export function turned(section: [number, number][], segments=120) {
  return new T.LatheGeometry(section.map(([r,z]) => new T.Vector2(r,z)),segments).rotateX(Math.PI/2)
}

// The increase in sweep near the tip follows the photographed blade edge.
// The cosine-spaced closed sections resolve the nose and thin trailing edge.
function blade(hand:number) {
  const xyz:number[]=[], uv:number[]=[], index:number[]=[]
  const rows=25, half=13, ring=half*2
  for(let row=0;row<=rows;row++) {
    const s=.5-.5*Math.cos(Math.PI*row/rows)
    const r=.145+.346*s
    const sweep=.68*s+.38*s*s+.15*s*s*s
    const rootFillet=Math.exp(-s/.05), tipFillet=Math.exp(-(1-s)/.032)
    const width=.40+.094*Math.sin(s*Math.PI*.9)+.026*s+.047*rootFillet+.019*tipFillet
    const pitch=.074-.035*s+.005*s*s
    const seating=1-.19*(1-T.MathUtils.smoothstep(s,.025,.14))
      -.25*(1-T.MathUtils.smoothstep(1-s,.018,.12))
    for(let j=0;j<ring;j++) {
      const c=.5-.5*Math.cos(Math.PI*j/half)
      const theta=hand*(sweep+width*c-.023*rootFillet-.009*tipFillet)
      const skin=j<=half?1:-1
      const nose=Math.sqrt(c)*(1-c)
      const thickness=(.020-.007*s+.023*rootFillet+.010*tipFillet)*nose*(1.38-.5*c)
      // Camber peaks ahead of mid-chord, then flattens towards the trailing lip.
      const camber=(.022+.004*s)*4*c*(1-c)*(1.42-.79*c)
      const z=.023+seating*(.006+.014*s+pitch*(1-c)+camber+skin*thickness-.023)
      xyz.push(r*Math.cos(theta),r*Math.sin(theta),z)
      uv.push(s,c)
      if(row===rows)continue
      const a=row*ring+j,b=row*ring+(j+1)%ring
      index.push(a,a+ring,b+ring,a,b+ring,b)
    }
  }
  for(const row of [0,rows]) {
    for(let j=0;j<half;j++) {
      const a=row*ring+j, b=a+1, c=row*ring+ring-j-1, d=row*ring+(ring-j)%ring
      const faces:number[]=[]
      if(b!==c)faces.push(a,b,c)
      if(a!==d)faces.push(a,c,d)
      index.push(...(row===rows?faces.reverse():faces))
    }
  }
  if(hand<0)for(let i=0;i<index.length;i+=3) [index[i],index[i+1]]=[index[i+1],index[i]]
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(index)
  geo.computeVertexNormals()
  return geo
}

// Revolved metal label with a shallow spun crown. Radial planar UVs keep
// the printed face circular while the changing normals carry the softbox.
function badgeFace() {
  const surface=turned([[.1427,.10270],[.141,.10296],[.134,.10330],[.111,.10391],
    [.071,.10458],[.032,.10487],[0,.1049]],128)
  const p=surface.getAttribute('position'), uv=surface.getAttribute('uv')
  for(let i=0;i<p.count;i++) uv.setXY(i,.5+p.getX(i)/.2854,.5+p.getY(i)/.2854)
  return surface
}

export function buildRotors() {
  const fans = new T.Group()
  fans.name='Axial-tech fan tray'
  const polymer=grainFinish('#222326',.055,.57,'Molded Axial-tech vanes')
  polymer.side=T.DoubleSide
  const rubber=new T.MeshStandardMaterial({name:'Graphite fan band',color:'#202226',metalness:.12,roughness:.45})
  const silver=new T.MeshStandardMaterial({name:'Turned alloy cap lip',color:'#c6c8c8',metalness:.89,roughness:.27})
  const caps=[capPrint(false),capPrint(true)]
  const disc=badgeFace()
  const vaneSets=[1,-1].map(hand=>{
    const vane=blade(hand)
    const blades=Array.from({length:11},(_,j)=>vane.clone().rotateZ(j*tau/11-.19*hand))
    const geometry=mergeGeometries(blades)!
    blades.forEach(g=>g.dispose())
    vane.dispose()
    return geometry
  })
  const tip=turned([[.483,.006],[.484,.003],[.489,.002],[.493,.003],[.4947,.007],
    [.495,.018],[.4945,.064],[.4938,.073],[.4925,.077],[.490,.0796],[.4865,.080],
    [.4845,.0788],[.483,.0765],[.4825,.071],[.4826,.016],[.483,.006]],136)
  const hub=turned([[.142,.003],[.151,.003],[.155,.005],[.157,.011],[.159,.026],
    [.160,.066],[.1597,.078],[.1586,.087],[.1559,.0935],[.152,.0973],
    [.148,.0985],[.143,.097],[.142,.003]])
  const collars=mergeGeometries([tip,hub])!
  tip.dispose()
  hub.dispose()
  const machinedRim=turned([[.140,.095],[.149,.095],[.151,.0965],[.1515,.0982],
    [.1508,.1002],[.1488,.1015],[.1469,.1017],[.1461,.1014],[.1455,.10145],
    [.1448,.1021],[.1435,.1026],[.1422,.1028],[.140,.1026]],128)
  const rotors=fanCenters.map((x,i)=>{
    const rotor=new T.Group()
    rotor.name=['Intake left','Reverse-pitch intake center','Intake right'][i]
    rotor.position.set(x,fanY,.202)
    const profile=i===1?1:0
    rotor.userData.spinSign=i===1?-1:1
    rotor.add(new T.Mesh(vaneSets[profile],polymer),new T.Mesh(collars,rubber),
      new T.Mesh(machinedRim,silver),new T.Mesh(disc,caps[profile]))
    fans.add(rotor)
    // Stationary motor supports hidden under the intake, exposed on disassembly.
    const mounts=new T.Group()
    mounts.position.set(x,fanY,.176)
    const spokes:T.BufferGeometry[]=[]
    for(let j=0;j<3;j++) {
      const a=j*tau/3+.32
      const spine=new T.CatmullRomCurve3([
        new T.Vector3(.12,0,0),new T.Vector3(.21,.032,-.009),
        new T.Vector3(.32,.081,-.014),new T.Vector3(.49,.11,.001),
      ])
      spokes.push(new T.TubeGeometry(spine,12,.010,6,false).rotateZ(a))
    }
    spokes.push(turned([[.001,-.006],[.138,-.006],[.150,0],[.150,.020],[.001,.020]],72))
    mounts.add(new T.Mesh(mergeGeometries(spokes)!,rubber))
    spokes.forEach(g=>g.dispose())
    fans.add(mounts)
    return rotor
  })
  return {fans,rotors}
}
