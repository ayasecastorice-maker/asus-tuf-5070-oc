import assert from 'node:assert/strict'

// Browser WebP encoders export one VP8 or VP8L frame at a time. Container
// chunks let the browser play the actual rendered blades with alpha intact.
function chunk(name, data){
  const head=Buffer.alloc(8)
  head.write(name,0,'ascii');head.writeUInt32LE(data.length,4)
  return Buffer.concat([head,data,Buffer.alloc(data.length%2)])
}
function subchunks(still){
  assert.equal(still.toString('ascii',8,12),'WEBP')
  const payload=[]
  for(let i=12;i+8<=still.length;){
    const type=still.toString('ascii',i,i+4)
    const n=still.readUInt32LE(i+4),end=i+8+n+(n%2)
    if(['ALPH','VP8 ','VP8L'].includes(type))payload.push(still.subarray(i,end))
    i=end
  }
  assert(payload.length)
  return Buffer.concat(payload)
}
export function animatedWebP(frames,width,height,delay){
  const flags=Buffer.alloc(10)
  flags[0]=0x12 // Alpha and animation
  flags.writeUIntLE(width-1,4,3);flags.writeUIntLE(height-1,7,3)
  const sections=[Buffer.from('WEBP'),chunk('VP8X',flags),chunk('ANIM',Buffer.alloc(6))]
  for(const still of frames){
    const frame=Buffer.alloc(16)
    frame.writeUIntLE(width-1,6,3);frame.writeUIntLE(height-1,9,3);frame.writeUIntLE(delay,12,3)
    frame[15]=2 // Each full frame replaces the prior one, including its alpha.
    sections.push(chunk('ANMF',Buffer.concat([frame,subchunks(still)])))
  }
  return chunk('RIFF',Buffer.concat(sections))
}
