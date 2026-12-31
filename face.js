import * as THREE from 'three'
import {diffusionTexture,applySkinDiffusion} from './skin.js?v=cdb9ee3bd8a7'
import { createEyes } from './faceEyes.js?v=cdb9ee3bd8a7'
import { createEars } from './faceEars.js?v=cdb9ee3bd8a7'

const oval = [10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109]
const upper = [78,191,80,81,82,13,312,311,310,415,308]
const lower = [78,95,88,178,87,14,317,402,318,324,308]

function decode(buffer) {
  let offset=0
  const read=(type,count)=>{
    const data=new type(buffer,offset,count)
    offset+=data.byteLength
    return data
  }
  const [frames,points,triangles]=read(Uint32Array,3)
  const rotation=read(Float32Array,frames*4)
  const rest=read(Float32Array,points*3)
  const gain=read(Float32Array,points*3)
  const uv=Array.from(read(Float32Array,points*2))
  const faces=Array.from(read(Uint16Array,triangles*3))
  const motion=read(Int8Array,points*3*frames)
  return {frames,points,rotation,rest,gain,uv,faces,motion}
}

function skull(data) {
  // Sweep the tracked facial perimeter over the common groom ellipsoid.
  const {uv,faces,rest}=data
  const p=Array.from(rest)
  const anchors=[]
  let last=oval
  const rings=13
  for(let row=1;row<=rings;row++){
    const next=[]
    for(const index of oval) {
      const x=rest[3*index]/7.65, y=rest[3*index+1]/10.6, z=(rest[3*index+2]+7)/9.5
      const l=Math.hypot(x,y)
      const theta=Math.atan2(l,z)
      const a=THREE.MathUtils.lerp(theta,Math.PI,row/(rings+1))
      const weight=Math.exp(-row*.52)
      const r=1+(Math.hypot(l,z)-1)*weight
      const k=Math.sin(a)*r/l
      if(row<=4) anchors.push(p.length,index*3,weight)
      next.push(p.length/3)
      const jaw=THREE.MathUtils.smoothstep(-rest[3*index+1],7.2,11.64)
      const belowChin=jaw*([0,.64,.61,.41,.14][row]||0)
      const sy=y*k*10.6-belowChin,sz=Math.cos(a)*r*9.5-7
      const lobeSeat=Math.exp(-(((sy+5.20)/2.08)**2+((sz+8.25)/2.03)**2))
      p.push(x*k*7.65+Math.sign(x)*.49*lobeSeat,sy,sz)
      uv.push(.5+(uv[2*index]-.5)*1.09,.5+(uv[2*index+1]-.5)*1.09)
    }
    for(let j=0;j<last.length;j++){
      const n=(j+1)%last.length
      faces.push(last[j],last[n],next[j],last[n],next[n],next[j])
    }
    last=next
  }
  const back=p.length/3
  p.push(0,0,-16.5)
  uv.push(0,0)
  for(let j=0;j<last.length;j++)faces.push(last[j],last[(j+1)%last.length],back)
  const base=new Float32Array(p)
  const dynamic=base.slice()
  return {dynamic, update(){
    for(let i=0;i<anchors.length;i+=3){
      const dst=anchors[i],src=anchors[i+1],weight=anchors[i+2]
      for(let j=0;j<3;j++)dynamic[dst+j]=base[dst+j]+weight*(dynamic[src+j]-rest[src+j])
    }
  }}
}

function subdivision(faces,uv) {
  // One Loop refinement, with open boundary positions held for lids and mouth.
  const edges=new Map(),adj=Array.from({length:uv.length/2},()=>[])
  const next=[], tex=uv.slice()
  function split(a,b,c) {
    const key=Math.min(a,b)*65536+Math.max(a,b)
    const e=edges.get(key)
    if(e){ e[3]=c; return e[4] }
    const dest=tex.length/2
    tex.push((uv[2*a]+uv[2*b])/2,(uv[2*a+1]+uv[2*b+1])/2)
    edges.set(key,[a,b,c,-1,dest])
    adj[a].push(b)
    adj[b].push(a)
    return dest
  }
  for(let i=0;i<faces.length;i+=3){
    const a=faces[i],b=faces[i+1],c=faces[i+2]
    const d=split(a,b,c),e=split(b,c,a),f=split(c,a,b)
    next.push(a,d,f,d,b,e,f,e,c,d,e,f)
  }
  const border=new Set()
  const from=[],to=[],factor=[]
  function add(i,j,w){from.push(j*3);to.push(i*3);factor.push(w)}
  for(const [a,b,c,d,v] of edges.values()){
    if(d===-1){
      border.add(a); border.add(b)
      add(v,a,.5); add(v,b,.5)
    } else {
      add(v,a,.375);add(v,b,.375);add(v,c,.125);add(v,d,.125)
    }
  }
  for(let i=0;i<adj.length;i++){
    const smooth=border.has(i)||!adj[i].length?0:.30
    add(i,i,1-smooth)
    if(smooth)for(const j of adj[i])add(i,j,smooth/adj[i].length)
  }
  const src=Int32Array.from(from),dst=Int32Array.from(to),w=Float32Array.from(factor)
  const array=new Float32Array(tex.length/2*3)
  return {faces:next,uv:tex,array,apply(p) {
    array.fill(0)
    for(let i=0;i<src.length;i++){
      const a=src[i],b=dst[i],k=w[i]
      array[b]+=p[a]*k
      array[b+1]+=p[a+1]*k
      array[b+2]+=p[a+2]*k
    }
    return array
  }}
}

function mouth(head) {
  const geometry=new THREE.BufferGeometry()
  const cols=61,rows=17
  const position=new THREE.BufferAttribute(new Float32Array(rows*cols*3),3)
  const shade=new THREE.BufferAttribute(new Float32Array(rows*cols*3),3)
  const index=[]
  for(let y=0;y<rows-1;y++) for(let x=0;x<cols-1;x++) {
    const j=y*cols+x
    index.push(j,j+1,j+cols,j+1,j+cols+1,j+cols)
  }
  geometry.setIndex(index)
  geometry.setAttribute('position',position)
  geometry.setAttribute('color',shade)
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.81,side:THREE.DoubleSide})
  const mesh=new THREE.Mesh(geometry,material)
  mesh.name='Oral cavity'
  mesh.frustumCulled=false
  head.add(mesh)
  const top=new THREE.Vector3(),bottom=top.clone(),p=top.clone(),temp=top.clone()
  function sample(v,points,k,f,out){
    out.fromArray(v,points[k]*3).lerp(temp.fromArray(v,points[k+1]*3),f)
  }
  const ss=THREE.MathUtils.smoothstep
  return {mesh,update(v){
    const opening=ss(v[13*3+1]-v[14*3+1],.12,.89)
    for(let i=0;i<cols;i++){
      const u=i/(cols-1),k=Math.min(9,Math.floor(u*10))
      sample(v,upper,k,u*10-k,top)
      sample(v,lower,k,u*10-k,bottom)
      for(let j=0;j<rows;j++){
        const t=j/(rows-1),index=i+j*cols
        p.copy(bottom).lerp(top,t)
        const arch=1-Math.pow(Math.abs(2*u-1),2)
        const tooth=Math.abs(Math.sin((u-.5)*Math.PI*5.9))
        const enamel=ss(t,.70-.22*opening+.13*(1-tooth),.80-.22*opening+.13*(1-tooth))*ss(arch,.45,.85)*opening
        const glint=(.14+.145*tooth)*enamel*(1-ss(t,.76,1)*.64)
        p.z-=Math.sin(t*Math.PI)*arch*(.51-.24*enamel)
        position.setXYZ(index,p.x,p.y,p.z)
        const tongue=ss(.43-t,0,.26)*arch*opening*.65
        shade.setXYZ(index,.026+glint+.066*tongue,.003+.91*glint+.009*tongue,.006+.78*glint+.012*tongue)
      }
    }
    position.needsUpdate=shade.needsUpdate=true
    updateNormals(geometry)
  }}
}

function complexion(map,detail,tier) {
  map.colorSpace=THREE.SRGBColorSpace
  map.anisotropy=4
  const skin=new THREE.MeshPhysicalMaterial({
    map,roughnessMap:detail,roughness:.81,bumpMap:detail,bumpScale:.013,
    specularIntensity:.43,clearcoat:tier==='low'?0:.15,clearcoatRoughness:.31
  })
  const profile=diffusionTexture()
  const scatter=skin.userData.scatter={value:1}
  const contraction=skin.userData.contraction={value:0}
  skin.onBeforeCompile=shader=>{
    shader.uniforms.browLift=contraction
    shader.vertexShader="varying float frontSkin; varying vec3 headSpace;\n"+shader.vertexShader.replace('#include <begin_vertex>',`
       #include <begin_vertex>
       headSpace=position;
       frontSkin=smoothstep(-5.85,-2.30,position.z)*(1.-smoothstep(5.1,6.4,position.y));`)
    shader.fragmentShader='uniform float browLift; varying float frontSkin; varying vec3 headSpace;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 faceDetail=texture2D(roughnessMap,vRoughnessMapUv).rgb;
      diffuseColor.rgb*=1.+browLift*(faceDetail.b-.502)*1.29;
      // Folded cheek patch in the atlas margin, three strips with texture gutters.
      // The transition to the rear of the skull remains inferred.
      vec2 cheekPlane=vec2(-headSpace.z+.13*abs(headSpace.x)-2.52,1.09-headSpace.y);
      vec2 scaled=cheekPlane/vec2(5.12,6.24);
      vec2 folded=(1.-abs(mod(scaled,2.)-1.))*vec2(383.,447.);
      float col=floor(folded.x/128.);
      vec2 chart=vec2(8.5+folded.x-128.*col,32.5+folded.y+512.*col);
      vec2 grad=vec2(383.,-447.)/1536.;
      vec3 flank=textureGrad(map,vec2(chart.x,1536.-chart.y)/1536.,
         dFdx(scaled)*grad,dFdy(scaled)*grad).rgb;
      float sideConfidence=1.-smoothstep(9.6,13.,-headSpace.z);
      vec2 poreUv=fract(cheekPlane*vec2(.113,.101));
      float pores=texture2D(roughnessMap,poreUv*vec2(.079,.82)+.018).r;
      flank=mix(vec3(.455,.244,.186),flank,.78)*(1.+(pores-.5)*.64);
      vec3 sidePigment=mix(vec3(.452,.215,.151),flank,sideConfidence);
      diffuseColor.rgb=mix(sidePigment,diffuseColor.rgb,frontSkin);
      float neckAO=(1.-smoothstep(-10.,-6.,headSpace.y))*(1.-smoothstep(-6.6,-.6,headSpace.z));
      diffuseColor.rgb*=1.-.255*neckAO;`)
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(.59,roughnessFactor,frontSkin);`)
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>' ,`
      vec3 priorNormal=normal;
      #include <normal_fragment_maps>
      normal=normalize(mix(priorNormal,normal,frontSkin));`)
    applySkinDiffusion(shader,profile,scatter)
  }
  skin.customProgramCacheKey=()=> 'skinDiffusion02'
  return skin
}

export async function createFace({head,tier}) {
  const loader=new THREE.TextureLoader()
  const [data,map,detail]=await Promise.all([
    fetch('./assets/face-motion.bin?v=cdb9ee3bd8a7').then(r=>{if(!r.ok)throw Error('Face cache unavailable');return r.arrayBuffer()}).then(decode),
    loader.loadAsync('./assets/face-pigment.webp?v=cdb9ee3bd8a7'),loader.loadAsync('./assets/face-detail.webp?v=cdb9ee3bd8a7')
  ])
  const {rest,motion,gain,rotation,frames}=data
  const base=skull(data)
  const layers=[subdivision(data.faces,data.uv)]
  if(tier==='high')layers.push(subdivision(layers[0].faces,layers[0].uv))
  const final=layers.at(-1)
  const geometry=new THREE.BufferGeometry()
  geometry.setIndex(final.faces)
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(final.uv,2))
  const position=new THREE.BufferAttribute(final.array,3).setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute('position',position)
  const skin=complexion(map,detail,tier)
  const mesh=new THREE.Mesh(geometry,skin)
  mesh.name='Tracked face and inferred cranium'
  mesh.frustumCulled=false
  mesh.castShadow=mesh.receiveShadow=true
  head.add(mesh)
  const lips=mouth(head)
  const ears=createEars({head,tier,skin})
  const eyes=createEyes({head,tier,skin})
  const qa=new THREE.Quaternion(),qb=new THREE.Quaternion()
  const clay=new THREE.MeshStandardMaterial({color:0xb7a794,roughness:.71})
  const wire=new THREE.MeshBasicMaterial({color:0x98958b,wireframe:true})
  const meshes=[mesh,...ears.meshes,lips.mesh]
  const materials=meshes.map(m=>m.material)
  // Seed the placement from the neutral face for reproducible scrubbing.
  let neutral=base.dynamic
  for(const layer of layers) neutral=layer.apply(neutral)
  const fibers=facialFibers(head,geometry,tier)
  let last=-1
  return {mesh,meshes,update(state){
    skin.userData.scatter.value=state.scatter??1
    skin.roughness=state.roughness??.81
    const frame=THREE.MathUtils.clamp(state.time*30,0,frames-1)
    const first=Math.floor(frame),second=Math.min(first+1,frames-1),f=frame-first
    qa.fromArray(rotation,first*4)
    qb.fromArray(rotation,second*4)
    head.quaternion.slerpQuaternions(qa,qb,f)
    if (state.shakePose) head.quaternion.multiply(state.shakePose)
    head.updateMatrixWorld(true)
    const p=base.dynamic
    if(frame!==last){
      const start=first*rest.length,end=second*rest.length
      for(let i=0;i<rest.length;i++)p[i]=rest[i]+gain[i]*((1-f)*motion[i+start]+f*motion[i+end])
      const lift=(p[316]+p[1003]+p[322]+p[1009]+p[199]+p[889])/6
      skin.userData.contraction.value=THREE.MathUtils.smoothstep(lift,2.14,2.57)
      base.update()
      let source=p
      for(const layer of layers) source=layer.apply(source)
      position.needsUpdate=true
      updateNormals(geometry)
      fibers.update()
      lips.update(p)
      last=frame
    }
    fibers.fiber.visible=state.view==='beauty'
    eyes.update(p,state)
    for(let i=0;i<meshes.length;i++){
      meshes[i].material=state.view==='wire'?wire:state.view==='clay'||state.view==='guides'?clay:materials[i]
    }
  }}
}
// Barycentric follicle anchors on the final, subdivided surface. Every fiber follows
// the animated triangle and its interpolated normal, including brow lift and speech.
function facialFibers(head,geometry,tier) {
  const uv=geometry.attributes.uv.array, index=geometry.index.array
  const p=geometry.attributes.position.array
  let seed=721003
  const random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  const density=tier==='high'?68000:tier==='medium'?39000:19000
  const roots=[],colors=[]
  const ss=THREE.MathUtils.smoothstep
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2]
    if(p[3*a+2]<-4.5)continue
    const du=uv[2*b]-uv[2*a],dv=uv[2*b+1]-uv[2*a+1]
    const eu=uv[2*c]-uv[2*a],ev=uv[2*c+1]-uv[2*a+1]
    const count=Math.floor(.5*Math.abs(du*ev-eu*dv)*density+random())
    for(let j=0;j<count;j++){
      let x=random(),y=random()
      if(x+y>1){x=1-x;y=1-y}
      const u=uv[2*a]+du*x+eu*y,v=uv[2*a+1]+dv*x+ev*y
      const side=u>.445?1:-1
      const t=side>0?(u-.515)/.237:(.352-u)/.204
      const ridge=.721+.022*Math.sin(t*2.7)+(side>0?.006:0)
      const arch=ss(t,-.03,.19)*(1-ss(t,.64,1.01))
      const brow=arch*(1-ss(Math.abs(v-ridge),.003,.023))
      const d=Math.abs(u-.448)/(side>0?.184:.156)
      const elsewhere=ss(d,.93,1.33)
      const jaw=ss(.20-v,0,.046)+elsewhere*ss(.425-v,0,.17)
      const lip=ss(v,.30,.328)*(1-ss(v,.349,.396))*(1-ss(d,.63,1.18))
      const beard=(jaw*.30+lip*.70)*ss(v,.045,.10)
      if(random()>Math.max(brow,beard))continue
      const eyebrow=brow>0
      const width=(eyebrow?.014:.010)*(.65+.65*random())
      const length=(eyebrow?.22:.042)*(1+random())
      const angle=eyebrow?.74-t*1.04+(random()-.5)*.61:-1.24+(random()-.5)*1.08
      const pale=random()<(eyebrow?.076:.28)
      const shade=(pale?.37:.025)*(.45+.95*random())
      const height=eyebrow?.061:.028
      roots.push(3*a,3*b,3*c,x,y,Math.cos(angle)*length*side,Math.sin(angle)*length,height,width)
      for(let k=0;k<3;k++)colors.push(shade,shade*.75,shade*.55)
    }
  }
  const records=new Float32Array(roots)
  const geo=new THREE.BufferGeometry()
  const pos=new THREE.BufferAttribute(new Float32Array(colors.length),3).setUsage(THREE.DynamicDrawUsage)
  const normal=new THREE.BufferAttribute(new Float32Array(colors.length),3).setUsage(THREE.DynamicDrawUsage)
  geo.setAttribute('position',pos)
  geo.setAttribute('normal',normal)
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
  const fiber=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({
    side:THREE.DoubleSide,transparent:true,opacity:.36,vertexColors:true,
    roughness:.61,depthWrite:false,forceSinglePass:true
  }))
  fiber.name='Brow and stubble'
  fiber.frustumCulled=false
  head.add(fiber)
  const root=new THREE.Vector3(),n=root.clone(),dir=root.clone(),across=root.clone()
  function sample(array,a,b,c,x,y,v){
    const z=1-x-y
    v.set(array[a]*z+array[b]*x+array[c]*y,
          array[a+1]*z+array[b+1]*x+array[c+1]*y,
          array[a+2]*z+array[b+2]*x+array[c+2]*y)
  }
  return {fiber,update(){
    const normals=geometry.attributes.normal.array
    for(let i=0,j=0;i<records.length;i+=9,j+=3){
      const a=records[i],b=records[i+1],c=records[i+2],x=records[i+3],y=records[i+4]
      sample(p,a,b,c,x,y,root)
      sample(normals,a,b,c,x,y,n)
      n.normalize()
      dir.set(records[i+5],records[i+6],0)
      dir.addScaledVector(n,records[i+7]-dir.dot(n))
      across.crossVectors(n,dir).normalize().multiplyScalar(records[i+8])
      root.addScaledVector(n,.003)
      pos.setXYZ(j,root.x+across.x,root.y+across.y,root.z+across.z)
      pos.setXYZ(j+1,root.x-across.x,root.y-across.y,root.z-across.z)
      pos.setXYZ(j+2,root.x+dir.x,root.y+dir.y,root.z+dir.z)
      for(let k=j;k<j+3;k++)normal.setXYZ(k,n.x,n.y,n.z)
    }
    pos.needsUpdate=normal.needsUpdate=true
  }}
}


// Area-weighted smooth normals without temporary vector objects or repeated
// BufferAttribute method calls in the animation loop.
function updateNormals(geometry) {
  const p=geometry.attributes.position.array
  if(!geometry.attributes.normal)geometry.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(p.length),3).setUsage(THREE.DynamicDrawUsage))
  const n=geometry.attributes.normal.array
  const index=geometry.index.array
  n.fill(0)
  for(let i=0;i<index.length;i+=3){
    const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3
    const ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2]
    const vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2]
    const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx
    n[a]+=x;n[a+1]+=y;n[a+2]+=z
    n[b]+=x;n[b+1]+=y;n[b+2]+=z
    n[c]+=x;n[c+1]+=y;n[c+2]+=z
  }
  for(let i=0;i<n.length;i+=3){
    const x=n[i],y=n[i+1],z=n[i+2]
    const f=1/Math.sqrt(x*x+y*y+z*z+1e-25)
    n[i]=x*f;n[i+1]=y*f;n[i+2]=z*f
  }
  geometry.attributes.normal.needsUpdate=true
}

