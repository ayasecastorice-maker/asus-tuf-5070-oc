import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {capPrint, grainFinish} from './frontFinish'

const tau = Math.PI * 2
export const fanCenters = [-1.042, .023, 1.086]
export const fanY = .02

export function turned(section: [number, number][], segments=120) {
  return new T.LatheGeometry(section.map(([r,z]) => new T.Vector2(r,z)),segments).rotateX(Math.PI/2)
}

// The projected sweep was measured at eight radii in the ASUS front plate.
// A cosine-spaced, closed section captures both the blunt leading edge and
// the trailing runout. Root and tip profiles seat below the molded collars.
function blade(hand:number) {
  const xyz:number[]=[], uv:number[]=[], index:number[]=[]
  const rows=22, half=12, ring=half*2
  for(let row=0;row<=rows;row++) {
    const s=row/rows
    const r=.145+.347*s
    const sweep=.98*(.71*s+.29*s*s)
    const width=.470+.018*Math.sin(s*Math.PI)-.032*s
    for(let j=0;j<ring;j++) {
      const c=.5-.5*Math.cos(Math.PI*j/half)
      const theta=hand*(sweep+width*c)
      const thick=(.016-.006*s)*Math.sqrt(c)*(1-c)*(1.4-.4*c)
      const rise=(.019+.007*s)*4*c*(1-c)
      const z=.012+.012*s + (.073-.021*s)*(1-c) + rise + (j<=half ? thick : -thick)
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

export function buildRotors() {
  const fans = new T.Group()
  fans.name='Axial-tech fan tray'
  const polymer=grainFinish('#242528',.09,.53,'Molded Axial-tech vanes')
  polymer.side=T.DoubleSide
  const rubber=new T.MeshStandardMaterial({name:'Graphite fan band',color:'#202226',metalness:.12,roughness:.45})
  const silver=new T.MeshStandardMaterial({name:'Turned alloy cap lip',color:'#a6a9a9',metalness:.90,roughness:.25})
  const caps=[capPrint(false),capPrint(true)]
  const rotors=fanCenters.map((x,i)=>{
    const rotor=new T.Group()
    rotor.name=['Intake left','Reverse-pitch intake center','Intake right'][i]
    rotor.position.set(x,fanY,.202)
    const hand=i===1?-1:1
    rotor.userData.spinSign=hand
    const vane=blade(hand)
    const blades=Array.from({length:11},(_,j)=>vane.clone().rotateZ(j*tau/11+.16))
    rotor.add(new T.Mesh(mergeGeometries(blades)!,polymer))
    blades.forEach(g=>g.dispose())
    vane.dispose()
    const tip=turned([[.483,.004],[.494,.004],[.495,.007],[.495,.074],[.493,.080],[.486,.081],[.483,.078],[.483,.004]])
    const hub=turned([[.142,.002],[.153,.002],[.157,.012],[.160,.073],[.158,.091],[.154,.097],[.149,.099],[.145,.096],[.142,.002]])
    rotor.add(new T.Mesh(mergeGeometries([tip,hub])!,rubber))
    tip.dispose();hub.dispose()
    rotor.add(new T.Mesh(turned([[.140,.093],[.149,.093],[.150,.097],[.147,.102],[.141,.103],[.138,.101]],112),silver))
    const medallion=new T.Mesh(new T.CircleGeometry(.142,112),caps[i===1?1:0])
    medallion.position.z=.102
    rotor.add(medallion)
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
