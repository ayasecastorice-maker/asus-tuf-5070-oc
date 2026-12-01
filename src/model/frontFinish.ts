import * as T from 'three'

type Context = CanvasRenderingContext2D

function paintedMap(width: number, height: number, paint: (c: Context) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const c = canvas.getContext('2d')!
  paint(c)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

function outline(c: Context, points: number[][]) {
  c.beginPath()
  points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y))
  c.closePath()
  c.fill()
}

// Five separate facets of the geometric TUF insignia, in a 100-unit badge.
export const tufBadge = [
  [[4,18],[24,31],[24,65],[4,52]], [[28,33],[47,45],[47,83],[28,71]],
  [[51,45],[70,33],[70,71],[51,83]], [[74,31],[95,17],[95,31],[74,45]],
  [[74,49],[95,35],[95,51],[74,65]],
]

function textFit(c: Context, text: string, x: number, y: number, width: number, size: number, heavy = 800) {
  c.save()
  c.font = `${heavy} ${size}px Arial, sans-serif`
  c.textBaseline = 'middle'
  c.textAlign = 'center'
  const natural = c.measureText(text).width
  c.translate(x, y)
  c.scale(width / Math.max(1, natural), 1)
  c.fillText(text, 0, 0)
  c.restore()
}

export function lettering(words: string, ink = '#e6e7e7') {
  const texture = paintedMap(1024, 128, c => {
    c.fillStyle = ink
    textFit(c, words, 512, 68, 1008, 116)
  })
  return new T.MeshStandardMaterial({
    name: words, map: texture, transparent: true, depthWrite: false, roughness: .49, metalness: .27,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
  })
}

// Artwork in a 360 × 88-unit stencil. The narrow break across the four
// letterforms and the paired quarter-ring marks are visible on the real hubs.
function spindleWordmark(c: Context) {
  c.save()
  c.translate(-180,-44)
  outline(c,[[0,78],[42,17],[60,21],[21,78]])
  outline(c,[[38,16],[48,4],[86,4],[92,10],[98,4],[174,4],[174,24],[89,21],[82,18]])
  outline(c,[[64,24],[83,25],[83,59],[148,59],[150,54],[146,51],[100,46],[91,39],[90,26],
    [112,27],[112,30],[155,35],[165,40],[173,51],[173,63],[163,76],[150,79],[63,79]])
  outline(c,[[174,4],[193,4],[193,25],[174,24]])
  outline(c,[[173,28],[193,29],[193,55],[197,60],[230,60],[235,55],[235,31],[254,32],
    [254,62],[250,71],[238,79],[192,79],[181,75],[173,66]])
  outline(c,[[235,5],[254,5],[254,13],[265,5],[353,5],[353,29],[235,27]])
  outline(c,[[255,32],[278,33],[280,36],[336,41],[347,47],[353,58],[351,68],[343,76],
    [334,79],[255,79],[255,60],[330,60],[331,55],[328,53],[272,48],[260,43]])
  c.restore()
}

export function capPrint(asus: boolean) {
  const size = 512
  const stencil = document.createElement('canvas')
  stencil.width = stencil.height = size
  const c = stencil.getContext('2d')!
  c.translate(size/2,size/2)
  c.fillStyle = c.strokeStyle = '#fff'
  for(let quarter=0;quarter<4;quarter++) {
    c.save()
    c.rotate(quarter*Math.PI/2)
    for(const [radius,width] of [[241,8],[224,4.5]]) {
      c.lineWidth=width
      c.beginPath()
      c.arc(0,0,radius,.044,Math.PI/2-.044)
      c.stroke()
    }
    c.fillRect(220,-3,25,6)
    c.rotate(Math.PI/4)
    c.fillRect(206,-2.6,18,5.2)
    c.restore()
  }
  if(asus) spindleWordmark(c)
  else {
    c.save()
    c.scale(3.54,3.75)
    c.translate(-50,-50)
    tufBadge.forEach(points=>outline(c,points))
    c.restore()
  }
  const mask=c.getImageData(0,0,size,size).data
  const packed=new Uint8Array(size*size*4)
  const color=paintedMap(size,size,ctx=>{
    const ink=ctx.createImageData(size,size)
    let seed=407
    for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
      const n=(y*size+x)*4, print=mask[n+3]/255
      const r=Math.hypot(x+.5-size/2,y+.5-size/2)
      const groove=Math.sin(r*2.05+.24*Math.sin(r*.24))
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      const grain=(seed>>>24)/255-.5
      const foil=210+5*groove+3*grain
      ink.data[n]=38+grain*3+(foil-38)*print
      ink.data[n+1]=39+grain*3+(foil-38)*print
      ink.data[n+2]=41+grain*3+(foil-38)*print
      ink.data[n+3]=255
      packed[n]=86+print*39+groove*(1+print*6)+grain*2
      packed[n+1]=145-65*print+groove*(2+print*12)+grain*7
      packed[n+2]=58+139*print
      packed[n+3]=255
    }
    ctx.putImageData(ink,0,0)
  })
  const finish=new T.DataTexture(packed,size,size)
  finish.flipY=true
  finish.generateMipmaps=true
  finish.minFilter=T.LinearMipmapLinearFilter
  finish.magFilter=T.LinearFilter
  finish.anisotropy=4
  finish.needsUpdate=true
  return new T.MeshStandardMaterial({
    name:asus?'ASUS spindle foil':'TUF spindle foil',map:color,
    metalness:1,metalnessMap:finish,roughness:1,roughnessMap:finish,bumpMap:finish,bumpScale:.00042,
  })
}

// The brushed intake rails have pale silver inserts at both ends. The same
// orthographic UVs cover the front land and the slope that turns onto the edge.
export function railsFinish() {
  const w = 2048, h = 800
  const map = paintedMap(w, h, c => {
    c.fillStyle = '#66676b'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#d4d6d7'
    for (const side of [0, 1]) {
      c.save()
      if (side) { c.translate(w, 0); c.scale(-1,1) }
      outline(c, [[51,0],[275,0],[258,400],[276,800],[53,800]])
      c.fillStyle = '#52545a'; outline(c,[[0,0],[55,0],[48,400],[55,800],[0,800]])
      c.restore()
      c.fillStyle = '#d4d6d7'
    }
    let seed = 73
    for (let y=0; y<h; y++) {
      for(let stroke=0;stroke<12;stroke++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        const a = (seed & 255)/255 * .032
        c.fillStyle = (seed & 256) ? 'rgba(240,241,241,'+a+')' : 'rgba(17,19,22,'+a+')'
        c.fillRect((seed>>>10)%w, y, 18+(seed>>>16)%169, 1)
      }
    }
    c.fillStyle = '#e3e5e4'
    textFit(c,'TUF GAMING',1372,85,236,41)
    textFit(c,'GET TUF · GAME TOUGH',706,676,180,17)
    for(let j=0;j<6;j++) outline(c,[[616+j*32,713],[631+j*32,713],[656+j*32,689],[640+j*32,689]])
  })
  return new T.MeshStandardMaterial({map, metalness: .73, roughness: .36, name:'Linear satin rails / silver corner inlays'})
}

export function grainFinish(color: string, metalness: number, roughness: number, name: string) {
  const side = 128
  const noise = new Float32Array(side*side)
  const data = new Uint8Array(side*side*4)
  let seed = 61371
  for (let i=0; i<noise.length; i++) {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0
    noise[i] = seed / 0xffffffff
  }
  for (let y=0; y<side; y++) for (let x=0; x<side; x++) {
    const n = y*side+x, right = y*side+(x+1)%side, below = ((y+1)%side)*side+x
    data[4*n] = 128 + 36*(noise[n]-noise[right])
    data[4*n+1] = 128 + 36*(noise[n]-noise[below]); data[4*n+2]=252; data[4*n+3]=255
  }
  const t = new T.DataTexture(data,side,side)
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.repeat.set(5,5)
  t.generateMipmaps=true
  t.minFilter=T.LinearMipmapLinearFilter
  t.magFilter=T.LinearFilter
  t.needsUpdate=true
  return new T.MeshStandardMaterial({color,metalness,roughness,normalMap:t,normalScale:new T.Vector2(.20,.20),name})
}

export function arcLegend() {
  const map = paintedMap(1024, 160, c => {
    c.fillStyle = '#242528'
    textFit(c,'GET TUF. GAME TOUGH',512,84,1000,134,900)
  })
  return new T.MeshStandardMaterial({map,transparent:true,depthWrite:false,roughness:.65,metalness:.18})
}

export function legendArc(radius: number, arc = .65) {
  const positions:number[]=[], uvs:number[]=[], index:number[]=[]
  for(let j=0;j<=38;j++) {
    const u = j/38, a = Math.PI/2 + arc*(.5-u)
    for(const v of [0,1]) {
      const r=radius+(v-.5)*.019
      positions.push(r*Math.cos(a),r*Math.sin(a),0)
      uvs.push(u,v)
    }
    if(j) { const i=j*2; index.push(i-2,i,i+1,i-2,i+1,i-1) }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2))
  geometry.setIndex(index);geometry.computeVertexNormals()
  return geometry
}
