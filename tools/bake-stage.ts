import {createRig,type ScenePose} from '../src/viewer/rig'
import {frameCounts} from '../src/viewer/types'

const canvas=document.createElement('canvas')
document.body.append(canvas)
const rig=createRig(canvas,true),output=document.createElement('canvas')
const ctx=output.getContext('2d')!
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
  return {data:output.toDataURL('image/webp',.93),anchor:rig.getAnchor()}
}
Object.assign(window,{captureTUF:capture,tufFrameCounts:frameCounts})
