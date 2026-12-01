import {useEffect, useLayoutEffect, useRef} from 'react'
import {asset, digits, filmAspect, frameCounts} from './types'

interface FilmProps {
  mode:'hero'|'explode'
  index:number
  width:number
  height:number
  presented:(index:number)=>void
  failed:()=>void
}

/** Draw only the fitted artwork. Software GL drivers otherwise upload a new
 * full-sized transparent texture to the compositor for every img replacement. */
export function Film({mode,index,width,height,presented,failed}:FilmProps) {
  const canvas=useRef<HTMLCanvasElement>(null)
  const select=useRef<(index:number)=>void>(()=>{})
  const notify=useRef(presented),failure=useRef(failed)
  notify.current=presented;failure.current=failed
  const imageWidth=Math.min(width,height*filmAspect), imageHeight=imageWidth/filmAspect
  const last=useRef(index);last.current=index
  useLayoutEffect(()=>{
    const node=canvas.current!
    // Use the normal software-composited backing store. Low-latency front
    // buffers can be absent from Chrome's composited frame on SwiftShader.
    const ctx=node.getContext('2d',{willReadFrequently:true})
    if(!ctx){failure.current();return}
    const decoded=new Map<number,ImageBitmap>(),pending=new Map<number,AbortController>()
    const dpr=Math.min(devicePixelRatio,1.5)
    node.width=Math.max(1,Math.round(imageWidth*dpr));node.height=Math.max(1,Math.round(imageHeight*dpr))
    ctx.globalCompositeOperation='copy'
    let disposed=false, wanted=-1, shown=-1
    function paint() {
      const image=decoded.get(wanted)
      if(!ctx||disposed||!image||shown===wanted)return
      ctx.drawImage(image,0,0,node.width,node.height)
      shown=wanted;node.dataset.presented=String(shown)
      node.style.visibility=mode==='hero'&&shown===0?'hidden':'visible'
      notify.current(shown)
    }
    async function load(i:number) {
      if(i<0||i>=frameCounts[mode]||pending.has(i)||decoded.has(i))return
      const controller=new AbortController()
      pending.set(i,controller)
      try {
        const filename=mode==='hero'&&i===0?'hero.webp':mode+'/'+digits(i)+'.webp'
        const response=await fetch(asset(filename),{signal:controller.signal})
        if(!response.ok)throw new Error('Frame unavailable')
        const bitmap=await createImageBitmap(await response.blob())
        if(disposed||controller.signal.aborted||Math.abs(i-wanted)>3){bitmap.close();return}
        decoded.set(i,bitmap)
        if(i===wanted)paint()
      }catch{if(!disposed&&!controller.signal.aborted&&i===wanted)failure.current()}
      finally{if(pending.get(i)===controller)pending.delete(i)}
    }
    function update(i:number) {
      wanted=i
      for(const [k,controller] of pending)if(Math.abs(k-i)>3){controller.abort();pending.delete(k)}
      for(const [k,bitmap] of decoded)if(Math.abs(k-i)>3){bitmap.close();decoded.delete(k)}
      if(mode==='hero'&&i===0){
        // The opening still is already on screen at its full native resolution.
        // Prime the first animated pose without decoding the large plate twice.
        node.style.visibility='hidden'
        delete node.dataset.presented;shown=0;notify.current(0)
      }else{
        paint();void load(i)
      }
      void load(i+1)
      if(mode!=='hero'||i>1)void load(i-1)
    }
    select.current=update
    update(last.current)
    return ()=>{
      disposed=true;select.current=()=>{}
      for(const controller of pending.values())controller.abort()
      for(const bitmap of decoded.values())bitmap.close()
    }
  },[mode,imageWidth,imageHeight])
  useEffect(()=>{select.current(index)},[index])
  return <canvas ref={canvas} aria-label="显卡离线渲染序列"
    style={{position:'absolute',left:(width-imageWidth)/2,top:(height-imageHeight)/2,
      width:imageWidth,height:imageHeight,display:'block',pointerEvents:'none'}}/>
}
