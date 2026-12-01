import {createRig,type ScenePose} from '../src/viewer/rig'
import {frameCounts} from '../src/viewer/types'

const canvas=document.createElement('canvas')
document.body.append(canvas)
const rig=createRig(canvas,true),output=document.createElement('canvas')
const ctx=output.getContext('2d')!
const probe=document.createElement('canvas')
probe.width=48;probe.height=28
const pixels=probe.getContext('2d',{willReadFrequently:true})!
const base:ScenePose={mode:'hero',angle:'perspective',progress:0,preset:'dark',infrared:false,load:65}
function capture(pose:Partial<ScenePose>,w:number,h:number,detail?:{target:[number,number,number],zoom:number,invert?:boolean},phase=[0,0]){
  rig.setPose({...base,...pose})
  rig.resize(w,h,1.25)
  if(detail)rig.inspect(detail.target,detail.zoom,detail.invert)
  rig.rotorPhase(phase[0],phase[1])
  rig.render(0)
  output.width=w;output.height=h
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(canvas,0,0,w,h)
  pixels.clearRect(0,0,probe.width,probe.height)
  pixels.drawImage(output,0,0,probe.width,probe.height)
  const rgba=pixels.getImageData(0,0,probe.width,probe.height).data
  let coverage=0
  for(let alpha=3;alpha<rgba.length;alpha+=4)if(rgba[alpha]>128)coverage++
  if(coverage<32)throw new Error('Product is outside the rendered frame: '+JSON.stringify(pose))
  return {data:output.toDataURL('image/webp',.93),anchor:rig.getAnchor()}
}
Object.assign(window,{captureTUF:capture,tufFrameCounts:frameCounts})
