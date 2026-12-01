// node tools/bench-lite.mjs [dist] [runs] [output.json]
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import fs from 'node:fs/promises'
import {existsSync} from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import {gzipSync} from 'node:zlib'
import {checkPlate} from './check-plate.mjs'

const require=createRequire(import.meta.url)
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright')
const dist=path.resolve(process.argv[2]||'dist'),runs=Number(process.argv[3]||3),output=process.argv[4]
assert(Number.isInteger(runs)&&runs>0)
const viewport={width:1360,height:890},distance=983,duration=1500
const flags=['--no-proxy-server','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
const anchors=JSON.parse(await fs.readFile(new URL('../src/viewer/anchors.json',import.meta.url),'utf8'))
assert.equal(anchors.length,51)
const index=await fs.readFile(path.join(dist,'index.html'))
const base=String(index).match(/src="([^"]*?)(?:assets\/[^"]+\.js)"/)?.[1]||'/'
const mount='/'+base.replace(/^\.?\/?|\/$/g,'')
const rootPath=mount==='/'?'/':mount+'/'
const types={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2'}
const cache=new Map()
const server=http.createServer(async(req,res)=>{
  const route=new URL(req.url,'http://localhost').pathname
  if(!route.startsWith(rootPath)){res.writeHead(404).end();return}
  const rel=decodeURIComponent(route.slice(rootPath.length))||'index.html'
  const dest=path.resolve(dist,rel)
  if(path.relative(dist,dest).startsWith('..')||!existsSync(dest)){res.writeHead(404).end();return}
  try{
    const ext=path.extname(rel), gzip=['.html','.js','.json','.svg','.css'].includes(ext)
    if(!cache.has(rel)){
      const data=await fs.readFile(dest)
      cache.set(rel,gzip?gzipSync(data):data)
    }
    res.writeHead(200,{'Content-Type':types[ext]||'application/octet-stream','Cache-Control':'public, max-age=3600',
      ...(gzip?{'Content-Encoding':'gzip'}:{}),'Content-Length':cache.get(rel).length})
    res.end(cache.get(rel))
  }catch{res.writeHead(500).end()}
})
function stats(ms){
  const ordered=[...ms].sort((a,b)=>a-b)
  const elapsed=ms.reduce((sum,n)=>sum+n,0)
  return {intervals:ms.length,elapsedMs:+elapsed.toFixed(1),fps:+(1000*ms.length/elapsed).toFixed(2),
    p95Ms:+ordered[Math.ceil(ms.length*.95)-1].toFixed(1),over25ms:ms.filter(n=>n>25).length}
}
async function position(page,y,delay=550){
  await page.evaluate(y=>scrollTo({top:y,behavior:'instant'}),y)
  await page.waitForTimeout(delay)
  assert(Math.abs(await page.evaluate(()=>scrollY)-y)<2)
}
async function measure(page,y){
  const out=await page.evaluate(({y,distance,duration})=>new Promise(resolve=>{
    const intervals=[]
    let start,previous
    function step(t){
      if(start===undefined)start=t
      if(previous!==undefined)intervals.push(Number((t-previous).toFixed(2)))
      previous=t
      const p=Math.min(1,(t-start)/duration)
      scrollTo({top:y+Math.round(distance*p),behavior:'instant'})
      if(p===1)resolve({intervals,end:scrollY})
      else requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }),{y,distance,duration})
  assert(Math.abs(out.end-y-distance)<2)
  return out.intervals
}
async function validate(page,range){
  const phases=[]
  for(let k=0;k<5;k++){
    const p=(k+.5)/5
    await position(page,Math.round(range.start+p*range.travel),450)
    await page.waitForFunction(k=>document.querySelectorAll('.exp-steps button')[k]?.getAttribute('aria-pressed')==='true',k)
    const state=await page.locator('.tuf-product-explode').evaluate(el=>{
      const rect=el.getBoundingClientRect(),pin=el.querySelector('circle'),image=el.querySelector('img')
      const film=el.querySelector('canvas[data-presented]')
      const i=Number(film?.dataset.presented??image?.src.match(/\/(\d+)\.webp/)?.[1])
      if(!pin||!Number.isFinite(i)||!(film?.width||(image?.complete&&image.naturalWidth)))return null
      const point=new DOMPoint(pin.cx.baseVal.value,pin.cy.baseVal.value).matrixTransform(pin.getScreenCTM())
      return {i,x:point.x-rect.x,y:point.y-rect.y,w:rect.width,h:rect.height,
        label:el.querySelector('svg text').textContent,path:el.querySelector('polyline').getAttribute('points')}
    })
    assert(state,'Missing baked image or projected marker')
    const a=anchors[state.i],w=Math.min(state.w,state.h*1.8),h=w/1.8
    const err=Math.hypot(state.x-((state.w-w)/2+a.x*w),state.y-((state.h-h)/2+a.y*h))
    assert.equal(a.layer,k)
    assert(err<1&&state.path&&state.label)
    const pixels=await checkPlate(page,'explode',state.i)
    phases.push({stage:k+1,frame:state.i,label:state.label,anchorErrorPx:+err.toFixed(3),pixels})
  }
  await position(page,Math.round(range.start),550)
  const sweep=await page.evaluate(({start,travel})=>new Promise(resolve=>{
    const frames=new Set(),labels=new Set()
    const stage=document.querySelector('.tuf-product-explode')
    let first
    function tick(t){
      first??=t
      const p=Math.min(1,(t-first)/2600)
      scrollTo({top:Math.round(start+travel*.98*p),behavior:'instant'})
      const image=stage.querySelector('img'),film=stage.querySelector('canvas[data-presented]'),label=stage.querySelector('svg text')?.textContent
      const frame=film?.dataset.presented??(image?.complete&&image.naturalWidth?image.currentSrc:undefined)
      if(frame!==undefined&&label){frames.add(frame);labels.add(label)}
      if(p<1)requestAnimationFrame(tick)
      else resolve({distinctPresentedFrames:frames.size,labels:[...labels]})
    }
    requestAnimationFrame(tick)
  }),range)
  assert(sweep.distinctPresentedFrames>=15&&sweep.labels.length===5,'Continuous scroll did not present all five labelled stages')
  return {phases,sweep}
}
let browser
try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r))
  browser=await chromium.launch({channel:'chrome',args:flags})
  const trials=[],pool={}
  let renderer,phases
  for(let i=0;i<runs;i++){
    const context=await browser.newContext({viewport,deviceScaleFactor:1,locale:'zh-CN',reducedMotion:'no-preference'})
    const page=await context.newPage(),errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
    await page.goto('http://127.0.0.1:'+server.address().port+rootPath,{waitUntil:'networkidle'})
    await page.locator('.tuf-product-hero img').waitFor()
    await page.waitForTimeout(1100)
    const range=await page.evaluate(()=>{
      const el=document.getElementById('explode'),header=document.querySelector('header').getBoundingClientRect().height
      const gl=document.createElement('canvas').getContext('webgl2')
      const info=gl.getExtension('WEBGL_debug_renderer_info')
      const renderer=gl.getParameter(info?.UNMASKED_RENDERER_WEBGL??gl.RENDERER)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
      return {start:el.getBoundingClientRect().top+scrollY-header,travel:el.offsetHeight-innerHeight+header,renderer}
    })
    renderer=range.renderer;assert(/swiftshader/i.test(renderer))
    const samples={}
    for(const [mode,y] of Object.entries({hero:0,explode:Math.round(range.start+.38*range.travel)})){
      for(const visit of ['first','repeat']){
        await position(page,y)
        const el=page.locator('.tuf-product-'+mode)
        assert.equal(await el.getAttribute('data-renderer'),'baked')
        const key=mode+'.'+visit
        const intervals=await measure(page,y)
        samples[key]={...stats(intervals),frameIntervalsMs:intervals}
        ;(pool[key]??=[]).push(...intervals)
      }
    }
    if(i===runs-1)phases=await validate(page,range)
    assert.deepEqual(errors,[])
    trials.push(samples)
    console.log('Trial',i+1,Object.fromEntries(Object.entries(samples).map(([k,s])=>[k,[s.fps,s.p95Ms]])))
    await context.close()
  }
  const pooled=Object.fromEntries(Object.entries(pool).map(([k,v])=>[k,stats(v)]))
  const result={protocol:{dateUTC:new Date().toISOString(),renderer,browser:browser.version(),viewport,dpr:1,flags,runs,distance,duration,
    method:'Local production build over HTTP, gzip for text, automatic software fallback. Each trial uses a fresh browser context. Frame timestamps from one in-page requestAnimationFrame scroll loop. No screenshots or image readback during timing. Repeats reset the start position and settle for 550 ms. P95 is nearest rank. Explode starts at 38% of its sticky travel.',
    indexSHA256:createHash('sha256').update(index).digest('hex')},pooled,phases,trials}
  console.log('Pooled',JSON.stringify(pooled))
  if(output){await fs.mkdir(path.dirname(path.resolve(output)),{recursive:true});await fs.writeFile(output,JSON.stringify(result,null,2)+'\n')}
}finally{await browser?.close();server.close()}
