import {useEffect, useRef, useState} from 'react'
import type {CSSProperties, PointerEvent as ReactPointerEvent} from 'react'
import {asset,digits,filmAspect,frameCounts,layerLabels} from './types'
import type {FrameAnchor, ProductViewProps} from './types'
import type {createRig, ScenePose} from './rig'
import anchors from './anchors.json'
import {Film} from './Film'

let device: 'native'|'software'|'none'|undefined
function graphics(){
  if(device)return device
  try{
    const gl=document.createElement('canvas').getContext('webgl2',{powerPreference:'high-performance'})
    if(!gl)return device='none'
    const debug=gl.getExtension('WEBGL_debug_renderer_info')
    const name=String(gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL??gl.RENDERER))
    device=/swiftshader|llvmpipe|software rasterizer|microsoft basic render/i.test(name)?'software':'native'
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }catch{device='none'}
  return device
}

const stills = new Map<string,Promise<HTMLImageElement>>()
function decode(url:string) {
  const cached=stills.get(url)
  if(cached){stills.delete(url);stills.set(url,cached);return cached}
  const image=new Image()
  image.src=url
  const loading=image.decode().then(()=>image)
  stills.set(url,loading)
  loading.catch(()=>{stills.delete(url)})
  // Two adjacent frames are normally sufficient during scrolling. A bounded
  // decoded-image cache avoids pinning the entire RGBA library in RAM.
  if(stills.size>12)stills.delete(stills.keys().next().value!)
  return loading
}
const full:CSSProperties={position:'absolute',inset:0,width:'100%',height:'100%'}

export function ProductView({mode,progress=0,angle='perspective',preset='dark',quality='auto',load=65,
  infrared=false,onReady}:ProductViewProps){
  const holder=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null)
  const [near,setNear]=useState(mode==='hero'),[active,setActive]=useState(mode==='hero')
  const [gpu,setGpu]=useState<ReturnType<typeof graphics>>(),[failed,setFailed]=useState(false)
  const [studioSettled,setStudioSettled]=useState(false)
  const [reduced,setReduced]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [live,setLive]=useState(false),[size,setSize]=useState({w:1,h:1})
  const [frame,setFrame]=useState<{url:string,anchor?:FrameAnchor}>({url:asset('hero.webp')})
  const [filmFailed,setFilmFailed]=useState(false),[shown,setShown]=useState<number|null>(null)
  const [azimuth,setAzimuth]=useState<number|null>(null),[zoom,setZoom]=useState(1)
  const [projected,setProjected]=useState<FrameAnchor>()
  const rig=useRef<ReturnType<typeof createRig>|null>(null)
  const needsFrame=useRef<()=>void>(()=>{}), notified=useRef(false), ready=useRef(onReady)
  ready.current=onReady
  const viewProgress=reduced&&mode==='hero'?0:progress
  const pose:ScenePose={mode,progress:viewProgress,angle,preset,load,infrared}
  const current=useRef(pose);current.current=pose
  const isActive=useRef(active);isActive.current=active
  const dims=useRef(size);dims.current=size
  const pointers=useRef(new Map<number,{x:number,y:number}>()),lastSpan=useRef(0)
  const dragAngle=useRef(0)
  const step=Math.max(0,Math.min(1,viewProgress))
  const index=Math.round(step*((mode==='explode'?frameCounts.explode:frameCounts.hero)-1))
  const thermalLevel=Math.max(0,Math.min(8,Math.round(load*8/100)))
  const animatePlate=active&&!reduced&&load>0
  const thermalName=infrared?'ir-'+(load>0?Math.max(1,thermalLevel):0):(load>0?'thermal':'thermal-idle')
  const fallback=mode==='hero'||mode==='explode'
    ? mode==='hero'&&index===0?'hero.webp':mode+'/'+digits(index)+'.webp'
    :mode==='thermal'
      ? thermalName+(animatePlate?'-motion':'')+'.webp'
      :azimuth!==null?'orbit/'+preset+'-'+digits(azimuth)+'.webp'
        :angle==='perspective'?(preset==='dark'?'hero.webp':'views/'+preset+'-perspective.webp')
          :(preset==='dark'?angle+'.webp':'views/'+preset+'-'+angle+'.webp')
  const hardware=gpu==='native'
  const mountGL=near&&gpu&&gpu!=='none'&&!failed&&((mode==='studio'&&(hardware||studioSettled))||quality==='real'||(quality!=='lite'&&hardware))
  const filmMode=mode==='hero'||mode==='explode'?mode:null
  const film=!!filmMode&&!mountGL&&near&&size.w>1&&size.h>1&&!!gpu&&!filmFailed&&typeof createImageBitmap==='function'
  function report(){
    if(!notified.current){notified.current=true;ready.current?.()}
  }
  useEffect(()=>{
    const el=holder.current!
    const r=new ResizeObserver(([entry])=>{const {width:w,height:h}=entry.contentRect;setSize({w,h})})
    const proximity=new IntersectionObserver(([entry])=>setNear(entry.isIntersecting),{rootMargin:'150px'})
    const visible=new IntersectionObserver(([entry])=>setActive(entry.isIntersecting))
    r.observe(el);proximity.observe(el);visible.observe(el)
    return ()=>{r.disconnect();proximity.disconnect();visible.disconnect()}
  },[])
  useEffect(()=>{if(near&&gpu===undefined)setGpu(graphics())},[near,gpu])
  useEffect(()=>{
    if(gpu&&mode==='hero')document.documentElement.dataset.lite=String(quality==='lite'||(quality==='auto'&&gpu!=='native'))
  },[gpu,quality,mode])
  useEffect(()=>{if(!film)setShown(null)},[film])
  useEffect(()=>{
    const query=matchMedia('(prefers-reduced-motion: reduce)')
    const change=()=>setReduced(query.matches)
    query.addEventListener('change',change)
    return ()=>query.removeEventListener('change',change)
  },[])
  useEffect(()=>{
    if(!near){setStudioSettled(false);return}
    if(mode!=='studio'||gpu!=='software'||!active||studioSettled)return
    let timer:number
    const arm=()=>{clearTimeout(timer);timer=window.setTimeout(()=>setStudioSettled(true),700)}
    arm()
    window.addEventListener('scroll',arm,{passive:true})
    return ()=>{clearTimeout(timer);window.removeEventListener('scroll',arm)}
  },[near,active,gpu,mode,studioSettled])
  useEffect(()=>{
    setAzimuth(null);dragAngle.current=angle==='back'?Math.PI:angle==='io'?-Math.PI/2:angle==='tail'?Math.PI/2:angle==='perspective'?-.38:0
    setZoom(1)
  },[angle])
  useEffect(()=>{
    if(!near||live||film)return
    let valid=true
    const url=asset(fallback)
    decode(url).then(()=>{
      if(valid){setFrame({url,anchor:mode==='explode'?(anchors as FrameAnchor[])[index]:undefined});report()}
    }).catch(()=>{})
    return ()=>{valid=false}
  },[fallback,near,live,mode,index,film])
  useEffect(()=>{
    if(!mountGL||!canvas.current)return
    const el=canvas.current
    let cancelled=false,id=0,previous=0
    const motion=matchMedia('(prefers-reduced-motion: reduce)')
    function draw(time:number){
      id=0
      const scene=rig.current
      if(!scene||cancelled)return
      const moving=current.current.mode==='thermal'&&current.current.load>0&&isActive.current&&!motion.matches
      const dt=previous?Math.min((time-previous)/1000,.08):0
      previous=time
      try{
        scene.render(moving?dt:0)
        if(current.current.mode==='explode')setProjected(scene.getAnchor())
        setLive(true);report()
        if(moving)id=requestAnimationFrame(draw)
      }catch{setFailed(true)}
    }
    function invalidate(){if(!cancelled&&!id)id=requestAnimationFrame(draw)}
    function lost(event:Event){event.preventDefault();if(!cancelled)setFailed(true)}
    el.addEventListener('webglcontextlost',lost)
    needsFrame.current=invalidate
    import('./rig').then(({createRig:make})=>{
      if(cancelled)return
      const scene=make(el)
      rig.current=scene
      scene.setPose(current.current)
      scene.resize(dims.current.w,dims.current.h,Math.min(devicePixelRatio,hardware?1.75:1))
      if(mode==='studio')scene.orbit(invalidate)
      invalidate()
    }).catch(()=>{if(!cancelled)setFailed(true)})
    motion.addEventListener('change',invalidate)
    return ()=>{
      cancelled=true;cancelAnimationFrame(id);needsFrame.current=()=>{}
      el.removeEventListener('webglcontextlost',lost);motion.removeEventListener('change',invalidate)
      rig.current?.dispose();rig.current=null;setLive(false)
    }
  },[mountGL,mode,hardware])
  useEffect(()=>{
    if(rig.current){rig.current.setPose(current.current);needsFrame.current()}
  },[mode,viewProgress,preset,angle,load,infrared])
  useEffect(()=>{
    if(rig.current){rig.current.resize(size.w,size.h,Math.min(devicePixelRatio,hardware?1.75:1));needsFrame.current()}
  },[size,hardware])
  useEffect(()=>{if(active)needsFrame.current()},[active])

  const staticOrbit=mode==='studio'&&!mountGL
  function wheelZoom(amount:number){setZoom(z=>Math.max(.67,Math.min(2.8,z*amount)))}
  useEffect(()=>{
    const node=holder.current!
    if(!staticOrbit)return
    const wheel=(e:WheelEvent)=>{e.preventDefault();wheelZoom(Math.exp(-e.deltaY*.0012))}
    node.addEventListener('wheel',wheel,{passive:false})
    return ()=>node.removeEventListener('wheel',wheel)
  },[staticOrbit])
  function pinchSpan(){
    const [a,b]=Array.from(pointers.current.values())
    return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0
  }
  function down(e:ReactPointerEvent<HTMLDivElement>){
    if(!staticOrbit)return
    e.currentTarget.setPointerCapture(e.pointerId);pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY})
    lastSpan.current=pinchSpan()
  }
  function move(e:ReactPointerEvent<HTMLDivElement>){
    const old=pointers.current.get(e.pointerId)
    if(!staticOrbit||!old)return
    pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY})
    const span=pinchSpan()
    if(span&&lastSpan.current){wheelZoom(span/lastSpan.current);lastSpan.current=span;return}
    dragAngle.current-=(e.clientX-old.x)*.012
    const q=Math.round(dragAngle.current/(2*Math.PI)*frameCounts.turntable)
    setAzimuth(((q%frameCounts.turntable)+frameCounts.turntable)%frameCounts.turntable)
  }
  function end(e:ReactPointerEvent<HTMLDivElement>){pointers.current.delete(e.pointerId);lastSpan.current=pinchSpan()}
  const anchor=live?projected:film?(shown!==null&&mode==='explode'?(anchors as FrameAnchor[])[shown]:undefined):frame.anchor
  const filmWidth=Math.min(size.w,size.h*filmAspect),filmHeight=filmWidth/filmAspect
  const ax=anchor?(live?anchor.x*size.w:(size.w-filmWidth)/2+anchor.x*filmWidth):0
  const ay=anchor?(live?anchor.y*size.h:(size.h-filmHeight)/2+anchor.y*filmHeight):0
  const sign=ax<size.w*.57?1:-1
  const endX=Math.max(60,Math.min(size.w-60,ax+sign*Math.min(size.w*.22,130)))
  const endY=Math.max(20,Math.min(size.h-14,ay-Math.min(size.h*.13,48)))
  return <div ref={holder} className={'tuf-product-view tuf-product-'+mode} data-renderer={live?'webgl':'baked'} data-frame={index}
    onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
    style={{position:'relative',width:'100%',height:'100%',overflow:'hidden',touchAction:mode==='studio'?'none':undefined}}>
    {!live&&(!film||shown===null||(mode==='hero'&&shown===0))&&<img src={film?asset('hero.webp'):frame.url} alt="华硕 TUF Gaming RTX 5070 OC 三轴流风扇显卡" draggable={false}
      fetchPriority={mode==='hero'?'high':'auto'} style={{...full,objectFit:'contain',pointerEvents:'none',transform:staticOrbit?'scale('+zoom+')':undefined}}/>}
    {film&&filmMode&&<Film mode={filmMode} index={index} width={size.w} height={size.h}
      presented={i=>{setShown(i);report()}} failed={()=>setFilmFailed(true)}/>}
    {mountGL&&<canvas ref={canvas} aria-label="交互式三维显卡模型" style={{...full,display:'block',opacity:live?1:0}}/>}
    {mode==='explode'&&anchor&&<svg aria-hidden="true" width="310" height="92" style={{position:'absolute',left:0,top:0,
      transform:'translate3d('+(ax-155)+'px,'+(ay-66)+'px,0)',pointerEvents:'none',overflow:'visible'}}>
      <polyline points={'155,66 '+(155+sign*19)+','+(66+endY-ay)+' '+(155+endX-ax)+','+(66+endY-ay)} fill="none" stroke="#e4ad55" strokeWidth="1.2"/>
      <circle cx="155" cy="66" r="3.1" stroke="#251c10" strokeWidth="1" fill="#ffcd75"/>
      <text x={155+endX-ax} y={60+endY-ay} textAnchor={sign>0?'end':'start'} fill="#ffe5b6" fontFamily="monospace" fontSize="11"
        stroke="rgba(10,12,12,.8)" strokeWidth="2.5" paintOrder="stroke">{layerLabels[anchor.layer]}</text>
    </svg>}
  </div>
}
