import fs from 'node:fs/promises'
import path from 'node:path'

// A software compositor needs one opaque backdrop. Rasterize the CSS lighting
// and fine rules once so changes to the transparent product do not repeat them.
export async function bakeSurfaces(page,directory) {
  for(const name of ['hero','explode','studio','daylight']){
    const data=await page.evaluate(name=>{
      const canvas=document.createElement('canvas')
      const w=1080,h=600
      canvas.width=w;canvas.height=h
      const ctx=canvas.getContext('2d',{alpha:false})
      const hero=name==='hero',explode=name==='explode',day=name==='daylight'
      ctx.save()
      ctx.scale(w,h)
      const x=hero?.81:explode?.74:.50, y=hero?.53:explode?.50:.44
      const gradient=ctx.createRadialGradient(x,y,0,x,y,hero?.90:explode?.60:.68)
      const stops=hero?[[0,'#414347'],[.24,'#2d3033'],[.45,'#222528'],[.76,'#17191c']]:
        explode?[[0,'#34393b'],[1,'#1c1e20']]:
        day?[[0,'#697078'],[.66,'#353b40'],[1,'#292d31']]:[[0,'#373b40'],[.69,'#1c1f22'],[1,'#17191c']]
      for(const [offset,color] of stops)gradient.addColorStop(offset,color)
      ctx.fillStyle=gradient;ctx.fillRect(0,0,1,1);ctx.restore()
      if(hero){
        const ink=ctx.createLinearGradient(0,0,w,0)
        ink.addColorStop(0,'#c8cfd100');ink.addColorStop(.85,'#c8cfd109')
        ctx.strokeStyle=ink
        for(let x=-w;x<2*w;x+=112){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x-.61*h,h);ctx.stroke()}
        ctx.beginPath();ctx.moveTo(w*.92,h*.18);ctx.lineTo(w*1.3,h*.18);ctx.lineTo(w*1.3,h);ctx.lineTo(w*.57,h);ctx.closePath()
        ctx.strokeStyle='#a6a8ab16';ctx.stroke();ctx.clip()
        for(let y=h*.18;y<h;y+=72){ctx.fillStyle='#b0b5b509';ctx.fillRect(0,y,w,1)}
      }else{
        ctx.fillStyle=explode?'#d3dad906':'#babbb908'
        for(let y=0;y<h;y+=explode?48:54)ctx.fillRect(0,y,w,1)
        if(!explode)for(let x=0;x<w;x+=54)ctx.fillRect(x,0,1,h)
      }
      return canvas.toDataURL('image/webp',.87).split(',')[1]
    },name)
    await fs.writeFile(path.join(directory,'surface-'+name+'.webp'),Buffer.from(data,'base64'))
  }
}
