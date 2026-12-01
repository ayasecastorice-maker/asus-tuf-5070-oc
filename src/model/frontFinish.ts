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

export function capPrint(asus: boolean) {
  const map = paintedMap(512, 512, c => {
    c.fillStyle = '#292b2d'
    c.fillRect(0, 0, 512, 512)
    c.translate(256, 256)
    for (const [r, width, color] of [[239, 6, '#dedfdf'], [224, 6, '#e5e6e7'], [216, 2, '#8d9499']] as const) {
      c.strokeStyle = color
      c.lineWidth = width
      for (let q = 0; q < 4; q++) {
        c.beginPath()
        c.arc(0, 0, r, q * Math.PI / 2 + .035, (q + 1) * Math.PI / 2 - .035)
        c.stroke()
      }
    }
    c.fillStyle = '#e4e4e1'
    if (asus) {
      c.transform(1, 0, -.22, 1, 0, 0)
      textFit(c, 'ASUS', 0, 5, 361, 112, 900)
      c.fillStyle = '#292b2d'
      outline(c,[[-183,-26],[184,-30],[184,-19],[-183,-14]])
    } else {
      c.scale(3.55, 3.55)
      c.translate(-50, -50)
      tufBadge.forEach(points => outline(c,points))
    }
  })
  return new T.MeshStandardMaterial({map, roughness: .36, metalness: .48, name: asus ? 'ASUS hub medallion' : 'TUF hub medallion'})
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
