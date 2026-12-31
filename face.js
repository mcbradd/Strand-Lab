import * as THREE from 'three'
import { createEyes } from './faceEyes.js?v=7de981635814'
import { createEars } from './faceEars.js?v=7de981635814'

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
      p.push(x*k*7.65,y*k*10.6,Math.cos(a)*r*9.5-7)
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
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.48,side:THREE.DoubleSide})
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
        const glint=(.24+.16*tooth)*enamel*(1-ss(t,.76,1)*.64)
        p.z-=Math.sin(t*Math.PI)*arch*(.51-.24*enamel)
        position.setXYZ(index,p.x,p.y,p.z)
        const tongue=ss(.43-t,0,.26)*arch*opening
        shade.setXYZ(index,.026+glint+.066*tongue,.003+.91*glint+.009*tongue,.006+.78*glint+.012*tongue)
      }
    }
    position.needsUpdate=shade.needsUpdate=true
    geometry.computeVertexNormals()
  }}
}

function complexion(map,detail,tier) {
  map.colorSpace=THREE.SRGBColorSpace
  map.anisotropy=4
  const skin=new THREE.MeshPhysicalMaterial({
    map,roughnessMap:detail,roughness:.81,bumpMap:detail,bumpScale:.013,
    specularIntensity:.43,clearcoat:tier==='low'?0:.15,clearcoatRoughness:.31
  })
  // Spectral diffuse wrap approximates softer red transmission at grazing incidence.
  const contraction=skin.userData.contraction={value:0}
  skin.onBeforeCompile=shader=>{
    shader.uniforms.browLift=contraction
    shader.vertexShader="varying float frontSkin;\n"+shader.vertexShader.replace('#include <begin_vertex>',`
       #include <begin_vertex>
       frontSkin=smoothstep(-15.,-13.,position.z);`)
    shader.fragmentShader='uniform float browLift; varying float frontSkin;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 faceDetail=texture2D(roughnessMap,vRoughnessMapUv).rgb;
      diffuseColor.rgb*=1.+browLift*(faceDetail.b-.502)*.86;
      diffuseColor.rgb=mix(vec3(.509,.231,.15),diffuseColor.rgb,frontSkin);`)
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      vec3 priorNormal=normal;
      #include <normal_fragment_maps>
      normal=normalize(mix(priorNormal,normal,frontSkin));`)
    const code=THREE.ShaderChunk.lights_physical_pars_fragment.replace(
      'reflectedLight.directDiffuse += irradiance * diffuseBRDF',
      `vec3 skinWidth = vec3(.31, .115, .063);
       vec3 wrap = clamp((dot(geometryNormal, directLight.direction)+skinWidth)/(1.0+skinWidth),0.,1.);
       vec3 diffuseLight = mix(irradiance,wrap*directLight.color/(1.0+skinWidth*.8),.59);
       reflectedLight.directDiffuse += diffuseLight * diffuseBRDF`)
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_physical_pars_fragment>',code)
  }
  skin.customProgramCacheKey=()=> 'skinWrap01'
  return skin
}

export async function createFace({head,tier}) {
  const loader=new THREE.TextureLoader()
  const [data,map,detail]=await Promise.all([
    fetch('./assets/face-motion.bin?v=7de981635814').then(r=>{if(!r.ok)throw Error('Face cache unavailable');return r.arrayBuffer()}).then(decode),
    loader.loadAsync('./assets/face-pigment.webp?v=7de981635814'),loader.loadAsync('./assets/face-detail.webp?v=7de981635814')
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
  let last=-1
  return {mesh,meshes,update(state){
    const frame=THREE.MathUtils.clamp(state.time*30,0,frames-1)
    const first=Math.floor(frame),second=Math.min(first+1,frames-1),f=frame-first
    qa.fromArray(rotation,first*4)
    qb.fromArray(rotation,second*4)
    head.quaternion.slerpQuaternions(qa,qb,f)
    head.updateMatrixWorld(true)
    const p=base.dynamic
    if(frame!==last){
      const start=first*rest.length,end=second*rest.length
      for(let i=0;i<rest.length;i++)p[i]=rest[i]+gain[i]*((1-f)*motion[i+start]+f*motion[i+end])
      const lift=(p[316]+p[1003]+p[322]+p[1009]+p[199]+p[889])/6
      skin.userData.contraction.value=THREE.MathUtils.smoothstep(lift,2.105,2.37)
      base.update()
      let source=p
      for(const layer of layers) source=layer.apply(source)
      position.needsUpdate=true
      geometry.computeVertexNormals()
      lips.update(p)
      last=frame
    }
    eyes.update(p,state)
    for(let i=0;i<meshes.length;i++){
      meshes[i].material=state.view==='wire'?wire:state.view==='clay'||state.view==='guides'?clay:materials[i]
    }
  }}
}
