// Rebuild the shipping media, or pass --stills to review poses without baking the navigation films.
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import {fileURLToPath} from 'node:url'
import {createRequire} from 'node:module'
import {createHash} from 'node:crypto'
import {createServer} from 'vite'
import {animatedWebP} from './bake-animation.mjs'
import {bakeSurfaces} from './bake-surfaces.mjs'

const require=createRequire(import.meta.url)
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright')
const root=fileURLToPath(new URL('../',import.meta.url))
const stills=process.argv.includes('--stills')
const work=await fs.mkdtemp(path.join(os.tmpdir(),'tuf5070-render-'))
const pageRoute='/__tuf_bake.html'
let server,browser
try{
  server=await createServer({root,cacheDir:path.join(root,'node_modules/.cache/tuf-baker'),logLevel:'warn',
    server:{host:'127.0.0.1',port:0,hmr:false,open:false},plugins:[{
      name:'tuf-model-capture',
      configureServer(vite){
        vite.middlewares.use(async(req,res,next)=>{
          if(req.url?.split('?')[0]!==pageRoute)return next()
          try{
            const html=await vite.transformIndexHtml(pageRoute,'<!doctype html><meta charset=utf-8><link rel="icon" href="data:,"><style>*{margin:0}</style><script type=module src="/tools/bake-stage.ts"></script>')
            res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html)
          }catch(e){next(e)}
        })
      }
    }]})
  await server.listen()
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-proxy-server','--enable-unsafe-swiftshader']})
  const page=await browser.newPage({viewport:{width:1100,height:700}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,800))}})
  await page.goto('http://127.0.0.1:'+server.httpServer.address().port+pageRoute)
  await page.waitForFunction(()=>!!window.captureTUF,undefined,{timeout:120000})
  const counts=await page.evaluate(()=>window.tufFrameCounts)
  await bakeSurfaces(page,work)
  const digits=i=>String(i).padStart(2,'0')
  async function encoded(pose,w,h,detail,phase){
    const {data,anchor}=await page.evaluate(([p,w,h,d,a])=>window.captureTUF(p,w,h,d,a),[pose,w,h,detail,phase])
    assert(data.startsWith('data:image/webp;base64,'))
    const bytes=Buffer.from(data.split(',')[1],'base64')
    assert(bytes.length>900,'Empty product frame')
    return {bytes,anchor}
  }
  async function cap(name,pose,w=1260,h=700,detail){
    const {bytes,anchor}=await encoded(pose,w,h,detail)
    const target=path.join(work,name+'.webp')
    await fs.mkdir(path.dirname(target),{recursive:true});await fs.writeFile(target,bytes)
    return {anchor,hash:createHash('sha256').update(bytes).digest('hex')}
  }
  await cap('hero',{mode:'hero'},1530,850)
  for(const a of ['front','back','io','side','tail','pcie'])await cap(a,{mode:'studio',angle:a})
  await cap('exploded',{mode:'explode',progress:.69})
  await cap('thermal',{mode:'thermal'})
  await cap('thermal-idle',{mode:'thermal',load:0})
  for(let i=0;i<=8;i++)await cap('ir-'+i,{mode:'thermal',infrared:true,load:i*12.5},900,500)
  await cap('fan-detail',{mode:'studio',azimuth:-.37,preset:'daylight'},1260,700,{target:[-.62,.12,.29],zoom:2.65})
  await cap('back-detail',{mode:'studio',azimuth:Math.PI-.42,preset:'daylight'},1260,700,{target:[.94,.02,-.29],zoom:2.4,invert:true})
  await cap('io-detail',{mode:'studio',azimuth:-1.70,preset:'daylight'},1260,700,{target:[-1.62,-.435,-.129],zoom:3.6})
  await cap('core-detail',{mode:'studio',angle:'back',preset:'daylight'},1260,700,{target:[-.557,-.008,-.267],zoom:3.7})
  await cap('bios-detail',{mode:'studio',azimuth:Math.PI+.09,preset:'daylight'},1100,620,{target:[.294,.600,-.198],zoom:4.8})
  console.log('Product plates and detail views rendered.')
  const anchors=[]
  if(!stills){
    for(const mode of ['hero','explode']){
      const hashes=new Set()
      for(let i=0;i<counts[mode];i++){
        const result=await cap(mode+'/'+digits(i),{mode,progress:i/(counts[mode]-1)},900,500)
        hashes.add(result.hash)
        if(mode==='explode'){
          assert(result.anchor.x>0&&result.anchor.x<1&&result.anchor.y>0&&result.anchor.y<1)
          anchors.push(result.anchor)
        }
      }
      assert(hashes.size>=counts[mode]-2,mode+': '+hashes.size+' distinct poses for '+counts[mode]+' frames')
      console.log(mode,counts[mode]+' frames rendered.')
    }
    assert.equal(new Set(anchors.map(a=>a.layer)).size,5)
    for(const preset of ['dark','daylight','wire']){
      for(let i=0;i<counts.turntable;i++)
        await cap('orbit/'+preset+'-'+digits(i),{mode:'studio',preset,azimuth:2*Math.PI*i/counts.turntable},900,500)
      if(preset!=='dark')for(const angle of ['perspective','front','side','back','io','tail','pcie'])
        await cap('views/'+preset+'-'+angle,{mode:'studio',preset,angle},990,550)
    }
    console.log('Interactive fallback turntables rendered.')
    // The unlit thermal palette is rotationally periodic over one blade pitch.
    // In the metal view the printed medallion needs a complete revolution.
    for(let level=0;level<=8;level++){
      const infrared=level>0,load=infrared?level*12.5:65
      const frameCount=infrared?12:40
      const frames=[]
      for(let i=0;i<frameCount;i++){
        const q=i/frameCount,turn=q*2*Math.PI/(infrared?11:1)
        const phase=[turn,q/(.12+.31*load/100)]
        const {bytes}=await encoded({mode:'thermal',infrared,load},720,400,undefined,phase)
        frames.push(bytes)
      }
      const filename=infrared?'ir-'+level+'-motion':'thermal-motion'
      await fs.writeFile(path.join(work,filename+'.webp'),animatedWebP(frames,720,400,infrared?58:46))
    }
    console.log('Thermal motion and stopped-fan plates rendered.')
  }
  assert.deepEqual(errors,[])
  await fs.mkdir(path.join(root,'public/media'),{recursive:true})
  await fs.cp(work,path.join(root,'public/media'),{recursive:true})
  if(!stills)await fs.writeFile(path.join(root,'src/viewer/anchors.json'),
    JSON.stringify(anchors.map(a=>({...a,x:+a.x.toFixed(6),y:+a.y.toFixed(6)})),null,2)+'\n')
  console.log('Rendering complete.')
}finally{
  await browser?.close();await server?.close()
  assert.equal(path.dirname(work),path.resolve(os.tmpdir()))
  assert(path.basename(work).startsWith('tuf5070-render-'))
  await fs.rm(work,{recursive:true,force:true})
}
