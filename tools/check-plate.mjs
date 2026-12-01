import assert from 'node:assert/strict'

/** Compare the actual browser-composited surface to its source WebP. Reading
 * the model canvas alone cannot detect a missing layer in the final frame. */
export async function checkPlate(page,mode,index) {
  const viewport=page.locator('.tuf-product-'+mode)
  const png=await viewport.screenshot({animations:'disabled'})
  const result=await page.evaluate(async({png,mode,index})=>{
    const decode=async url=>createImageBitmap(await (await fetch(url)).blob())
    const script=document.querySelector('script[type=module][src]').src
    const file=mode==='hero'&&index===0?'hero.webp':mode+'/'+String(index).padStart(2,'0')+'.webp'
    const [shot,plate]=await Promise.all([decode('data:image/png;base64,'+png),decode(new URL('../media/'+file,script))])
    // Compare on a small low-pass grid to tolerate device-pixel rounding and
    // browser differences in image resampling. Restrict it to opaque metal,
    // dropping the transparent background and the antialiased outside edges.
    const w=180,h=Math.round(w*shot.height/shot.width)
    const canvas=document.createElement('canvas')
    canvas.width=w;canvas.height=h
    const ctx=canvas.getContext('2d',{willReadFrequently:true})
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(shot,0,0,w,h)
    const actual=ctx.getImageData(0,0,w,h).data
    ctx.clearRect(0,0,w,h)
    const fit=Math.min(w/plate.width,h/plate.height),pw=plate.width*fit,ph=plate.height*fit
    ctx.drawImage(plate,(w-pw)/2,(h-ph)/2,pw,ph)
    const expected=ctx.getImageData(0,0,w,h).data
    let tested=0,matching=0,totalError=0
    for(let i=0;i<expected.length;i+=4){
      // Brighter details make a missing dark card on a dark wall unambiguous.
      if(expected[i+3]<253||Math.max(expected[i],expected[i+1],expected[i+2])<82)continue
      const error=(Math.abs(actual[i]-expected[i])+Math.abs(actual[i+1]-expected[i+1])+Math.abs(actual[i+2]-expected[i+2]))/3
      tested++;totalError+=error;if(error<=24)matching++
    }
    shot.close();plate.close()
    return {sampledPixels:tested,matchedFraction:+(matching/tested).toFixed(4),meanErrorRGB:+(totalError/tested).toFixed(3)}
  },{png:png.toString('base64'),mode,index})
  assert(result.sampledPixels>250&&result.matchedFraction>.75&&result.meanErrorRGB<16,
    'Composited '+mode+' frame '+index+' does not match its product plate: '+JSON.stringify(result))
  return result
}
