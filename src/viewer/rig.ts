import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { buildFront } from '../model/front'
import { buildInternals } from '../model/internals'
import type { Finish, FrameAnchor, InspectionAngle, Mode } from './types'

export interface ScenePose {
  mode: Mode
  progress: number
  angle: InspectionAngle
  preset: Finish
  infrared: boolean
  load: number
  azimuth?: number
}

function softboxes(gl: T.WebGLRenderer) {
  const room = new T.Scene()
  room.background = new T.Color(.20, .22, .25)
  const panel = new T.PlaneGeometry(1, 1)
  const lights: T.MeshBasicMaterial[] = []
  function light(x: number, y: number, z: number, w: number, h: number, roll: number, r: number, g: number, b: number) {
    const m = new T.MeshBasicMaterial({color:new T.Color(r,g,b), toneMapped:false})
    lights.push(m)
    const card = new T.Mesh(panel, m)
    card.position.set(x,y,z)
    card.lookAt(0,0,0)
    card.rotateZ(roll)
    card.scale.set(w,h,1)
    room.add(card)
  }
  light(-2, 5, 4, 7.5, 2.9, -.22, 4.9, 4.7, 4.3)
  light(-4, .3, 2, 1.3, 6.5, -.12, 6.4, 6.7, 7.4)
  light(4, 1.0, 1.3, 2.1, 5.7, .31, 5.6, 5.9, 6.3)
  light(.5, -3.6, 1.1, 5.9, .7, .08, 2.3, 2.5, 2.7)
  light(.5, 3.2, -4.4, 6.8, 2.2, -.24, 4.6, 4.7, 5.1)
  light(-1.9, -.3, -4.6, 1.5, 5.1, .2, 4.3, 3.9, 3.5)
  const pmrem = new T.PMREMGenerator(gl)
  const map = pmrem.fromScene(room, .018, .1, 20, {size:128})
  pmrem.dispose()
  panel.dispose()
  lights.forEach(m => m.dispose())
  return map
}

function thermalMaterial() {
  return new T.ShaderMaterial({
    uniforms:{uLoad:{value:.7}},
    vertexShader:`
      varying vec3 vP;
      varying vec3 vN;
      void main(){
        vec4 p=vec4(position,1.);
        vec3 n=normal;
        #ifdef USE_INSTANCING
        p=instanceMatrix*p;
        n=normalize(mat3(instanceMatrix)*n);
        #endif
        vP=(modelMatrix*p).xyz;
        vN=normalize(normalMatrix*n);
        gl_Position=projectionMatrix*modelViewMatrix*p;
      }`,
    fragmentShader:`
      uniform float uLoad;
      varying vec3 vP;
      varying vec3 vN;
      void main(){
        vec2 d=(vP.xy-vec2(-.557,-.008))*vec2(1.28,1.8);
        float core=exp(-2.5*dot(d,d));
        float bank=exp(-4.*pow(vP.x+.74,2.)-18.*pow(vP.y-.32,2.));
        float t=clamp(.10+(.28+.63*uLoad)*core+.20*uLoad*bank,0.,1.);
        vec3 c=mix(vec3(.025,.047,.17),vec3(.02,.41,.67),smoothstep(0.,.3,t));
        c=mix(c,vec3(.69,.11,.60),smoothstep(.25,.53,t));
        c=mix(c,vec3(1.,.32,.035),smoothstep(.48,.75,t));
        c=mix(c,vec3(1.,.94,.55),smoothstep(.72,.99,t));
        c*=.63+.37*max(0.,dot(normalize(vN),normalize(vec3(-.3,.6,1.))));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  })
}

function makeAirflow() {
  const count = 1104, pos = new Float32Array(count*3)
  let seed = 4753
  function random(){seed = (Math.imul(seed,1664525)+1013904223)>>>0; return seed / 4294967296}
  for(let i=0;i<count;i++){
    pos[3*i]=random(); pos[3*i+1]=random(); pos[3*i+2]=random()
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(pos,3))
  const material = new T.ShaderMaterial({
    transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    uniforms:{t:{value:0},load:{value:.7},ratio:{value:1}},
    vertexShader:`
      uniform float t,load,ratio;
      varying float fade;
      varying vec3 tint;
      void main(){
        float lane=floor(position.x*3.);
        float a=6.283185*fract(position.x*3.);
        float u=fract(position.z+t*(.12+.31*load));
        float r=.16+.28*position.y;
        vec3 p=vec3((lane-1.)*.99+cos(a)*r,sin(a)*r,.78-u*.78);
        float exhaust=smoothstep(.50,1.,u);
        if(lane>1.5){p.z-=exhaust*.75;}else{
          p.y+=(sin(a)>.0?1.:-1.)*exhaust*(.68+.16*position.y);
          p.z+=exhaust*.14;
        }
        fade=smoothstep(0.,.15,u)*(1.-smoothstep(.83,1.,u))*(.4+.6*load);
        tint=mix(vec3(.17,.69,.84),vec3(1.,.46,.10),exhaust);
        gl_PointSize=(1.25+.9*position.y)*ratio;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying float fade; varying vec3 tint;
      void main(){
        float a=1.-smoothstep(.05,.5,length(gl_PointCoord-.5));
        if(a<.02)discard;
        gl_FragColor=vec4(tint,a*fade*.8);
        #include <colorspace_fragment>
      }`,
  })
  const points = new T.Points(geometry,material)
  points.frustumCulled=false
  return points
}

const smooth = (a:number,b:number,x:number) => T.MathUtils.smoothstep(x,a,b)
const defaultPose:ScenePose={mode:'hero',progress:0,angle:'perspective',preset:'dark',infrared:false,load:65}

export function createRig(canvas:HTMLCanvasElement, keepBuffer=false) {
  const renderer = new T.WebGLRenderer({canvas,alpha:true,antialias:true,
    powerPreference:'high-performance',preserveDrawingBuffer:keepBuffer})
  renderer.setClearColor(0x000000,0)
  renderer.outputColorSpace=T.SRGBColorSpace
  renderer.toneMapping=T.ACESFilmicToneMapping
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-2,2,1,-1,.05,40)
  const env=softboxes(renderer)
  scene.environment=env.texture
  const key=new T.DirectionalLight(0xfff1da,2.2), rim=new T.DirectionalLight(0xc9e2ff,1.3)
  key.position.set(-3,4,5);rim.position.set(4,.8,-2)
  scene.add(key,rim,new T.HemisphereLight(0xdfebff,0x6a625d,1.08))
  const {shroud,fans,rotors}=buildFront()
  const {backplate,cooler,board,die}=buildInternals()
  const body=new T.Group()
  body.add(backplate,board,die,cooler,fans,shroud)
  const air=makeAirflow()
  scene.add(body,air)
  const groups=[shroud,fans,cooler,board,die,backplate]
  const origins=groups.map(g=>g.position.clone())
  const spins=rotors.map(r=>r.rotation.z)
  body.updateWorldMatrix(true,true)
  const bounds=groups.map(g=>new T.Box3().setFromObject(g,true))
  const wire=new T.MeshBasicMaterial({color:0xccd6c8,wireframe:true,transparent:true,opacity:.64})
  const infrared=thermalMaterial()
  const materials=new Map<T.Mesh,T.Material|T.Material[]>()
  body.traverse(o=>{if(o instanceof T.Mesh)materials.set(o,o.material)})
  let width=1,height=1,dpr=1,pose=defaultPose,controls:OrbitControls|undefined
  let lookKey='',appearance='',spin=0
  const center=new T.Vector3(), ndc=new T.Vector3()

  function layout() {
    const t=T.MathUtils.clamp(pose.progress,0,1)
    const close=1-smooth(.80,1,t)
    const shell=smooth(0,.22,t)*close, fan=smooth(.12,.40,t)*close
    const heat=smooth(.27,.56,t)*close, pcb=smooth(.46,.80,t)*close
    for(let i=0;i<groups.length;i++)groups[i].position.copy(origins[i])
    if(pose.mode==='explode'){
      shroud.position.add(new T.Vector3(0,.08*shell,1.58*shell))
      fans.position.add(new T.Vector3(0,.03*fan,.91*fan))
      cooler.position.z+=.18*heat
      board.position.add(new T.Vector3(-.06*pcb,-.03*pcb,-.62*pcb))
      die.position.add(new T.Vector3(.33*pcb,.08*pcb,-.31*pcb))
      backplate.position.add(new T.Vector3(0,-.12*shell,-1.21*shell))
    }
    body.updateMatrixWorld(true)
  }

  function setCamera() {
    const {mode,angle,progress,azimuth}=pose
    const nextKey=mode+'|'+angle+'|'+String(azimuth)
    if(mode==='studio'&&controls&&lookKey===nextKey) return
    lookKey=nextKey
    let direction=new T.Vector3(-.33,.40,1), roll=.045
    if(mode==='hero'){
      direction.x-=.34*progress;direction.y+=.2*progress;roll+=.04*progress
    }else if(mode==='explode'){
      const t=smooth(0,.38,progress)*(1-smooth(.8,1,progress))
      direction.set(-.45-.28*t,.40+1.31*t,1)
      roll=.06+.05*t
    }else if(mode==='thermal'){direction.set(-.48,.69,1);roll=.07}
    if(azimuth!==undefined){direction.set(Math.sin(azimuth),.32,Math.cos(azimuth));roll=0}
    if(angle!=='perspective'){
      const dir={front:[0,0,1],back:[0,0,-1],io:[-1,0,0],side:[0,1,0],tail:[1,0,0],pcie:[0,-1,0]}[angle]
      direction.fromArray(dir);roll=0
    }
    camera.up.set(0,1,0)
    if(angle==='back')camera.up.set(0,-1,0)
    if(angle==='side')camera.up.set(0,0,-1)
    if(angle==='pcie')camera.up.set(0,0,1)
    camera.position.copy(direction.normalize().multiplyScalar(8))
    camera.lookAt(0,0,0)
    if(roll)camera.rotateZ(-roll)
    camera.updateMatrixWorld()
    if(controls){controls.target.set(0,0,0);camera.zoom=1;controls.update();camera.updateMatrixWorld()}
  }

  function fit() {
    let xMin=Infinity,xMax=-Infinity,yMin=Infinity,yMax=-Infinity
    for(let i=0;i<bounds.length;i++){
      const b=bounds[i],delta=groups[i].position.clone().sub(origins[i])
      for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){
        ndc.set(x,y,z).add(delta).applyMatrix4(camera.matrixWorldInverse)
        xMin=Math.min(xMin,ndc.x);xMax=Math.max(xMax,ndc.x)
        yMin=Math.min(yMin,ndc.y);yMax=Math.max(yMax,ndc.y)
      }
    }
    const aspect=width/height, edge=pose.mode==='thermal'?1.20:pose.mode==='explode'?1.09:1.035
    const halfH=(controls?Math.max(-yMin,yMax,-xMin/aspect,xMax/aspect)
      :Math.max((yMax-yMin)*.5,(xMax-xMin)*.5/aspect))*edge
    const halfW=halfH*aspect
    // Keep the optical axis at the origin during orbit; the bracket and PCIe
    // fingers are included in the three-quarter and orthographic plate fits.
    center.set((xMin+xMax)/2,(yMin+yMax)/2,0)
    if(controls)center.set(0,0,0)
    camera.left=center.x-halfW;camera.right=center.x+halfW
    camera.top=center.y+halfH;camera.bottom=center.y-halfH
    camera.updateProjectionMatrix()
  }

  function style() {
    const n=pose.infrared&&pose.mode==='thermal'?'infrared':pose.preset
    if(n!==appearance){
      appearance=n
      for(const [mesh,original] of materials)mesh.material=n==='wire'?wire:n==='infrared'?infrared:original
      scene.environmentIntensity=n==='daylight'?1.23:1.05
      renderer.toneMappingExposure=n==='daylight'?1.28:1.09
      key.intensity=n==='daylight'?3.0:2.2
    }
    const load=T.MathUtils.clamp(pose.load/100,0,1)
    infrared.uniforms.uLoad.value=load
    air.material.uniforms.load.value=load
    air.material.uniforms.ratio.value=dpr
    air.visible=pose.mode==='thermal'&&load>0
  }

  function getAnchor():FrameAnchor {
    const layer=Math.min(4,Math.floor(T.MathUtils.clamp(pose.progress,0,1)*5))
    const points=[[1.21,.50,.30],[0,.06,.28],[1.02,.01,.157],[-.557,-.008,-.174],[.98,.09,.29]]
    const group=[shroud,fans,cooler,die,shroud][layer]
    ndc.fromArray(points[layer]).applyMatrix4(group.matrixWorld).project(camera)
    return {x:(ndc.x+1)/2,y:(1-ndc.y)/2,layer}
  }
  function setPose(next:ScenePose) {
    const prev=lookKey
    pose=next;layout();setCamera()
    if(!controls||prev!==lookKey)fit()
    style()
  }
  function resize(w:number,h:number,pixelRatio:number) {
    width=Math.max(1,w);height=Math.max(1,h);dpr=pixelRatio
    renderer.setPixelRatio(dpr);renderer.setSize(width,height,false)
    fit();style()
  }
  function render(dt=0){
    if(pose.mode==='thermal'&&pose.load>0){
      spin+=dt*(.4+6*pose.load/100)
      rotors.forEach((r,i)=>{r.rotation.z=spins[i]+(i===1?-spin:spin)})
      air.material.uniforms.t.value+=dt
    }
    renderer.render(scene,camera)
  }
  function rotorPhase(phase:number,airPhase:number){
    spin=phase
    rotors.forEach((r,i)=>{r.rotation.z=spins[i]+(i===1?-phase:phase)})
    air.material.uniforms.t.value=airPhase
  }
  function inspect(target:[number,number,number],factor:number,invert=false){
    if(invert){camera.rotateZ(Math.PI);camera.updateMatrixWorld()}
    ndc.fromArray(target).applyMatrix4(camera.matrixWorldInverse)
    const hw=(camera.right-camera.left)/(2*factor),hh=(camera.top-camera.bottom)/(2*factor)
    camera.left=ndc.x-hw;camera.right=ndc.x+hw;camera.top=ndc.y+hh;camera.bottom=ndc.y-hh
    camera.updateProjectionMatrix()
  }
  function orbit(onChange:()=>void){
    controls=new OrbitControls(camera,canvas)
    controls.enableDamping=false;controls.rotateSpeed=.59
    controls.zoomToCursor=true
    controls.minZoom=.67;controls.maxZoom=4.8
    controls.addEventListener('change',onChange)
    lookKey=''
    setCamera();fit()
    return controls
  }
  function dispose(){
    controls?.dispose()
    const geometries=new Set<T.BufferGeometry>(),mats=new Set<T.Material>(),textures=new Set<T.Texture>()
    for(const [mesh,original] of materials){
      geometries.add(mesh.geometry)
      for(const material of Array.isArray(original)?original:[original]){
        mats.add(material)
        for(const value of Object.values(material))if(value instanceof T.Texture)textures.add(value)
      }
    }
    geometries.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());textures.forEach(t=>t.dispose())
    air.geometry.dispose();air.material.dispose();wire.dispose();infrared.dispose();env.dispose();renderer.dispose()
    renderer.forceContextLoss()
  }
  setPose(defaultPose)
  return {setPose,resize,render,orbit,inspect,rotorPhase,getAnchor,dispose}
}
