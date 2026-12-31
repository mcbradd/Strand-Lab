import * as THREE from 'three'
import {sampleAction, sampleContact} from './actionTrack.js?v=cdb9ee3bd8a7'

const V = THREE.Vector3
const {sin,cos,PI}=Math
const standard=(color,roughness,extra={})=>new THREE.MeshStandardMaterial({color,roughness,...extra})
function add(parent,geometry,material,name) {
  const mesh=new THREE.Mesh(geometry,material)
  mesh.name=name
  mesh.castShadow=true
  mesh.receiveShadow=true
  parent.add(mesh)
  return mesh
}

function brush(parent,small) {
  const lacquer=standard(0x969b82,.33,{metalness:.23})
  const rubber=standard(0x232630,.66)
  const pin=standard(0x141924,.32)
  // One continuous injection-moulded outline, including the shoulders
  // narrowing into the neck and the through-hole in the thumb swell.
  const outline=new THREE.Shape()
  outline.moveTo(5.74,0)
  outline.lineTo(5.74,2.08)
  outline.bezierCurveTo(5.74,3.42,5.16,3.82,4.04,3.82)
  outline.lineTo(-4.22,3.82)
  outline.bezierCurveTo(-6.04,3.82,-5.49,1.48,-7.64,1.04)
  outline.bezierCurveTo(-11.1,.56,-12.5,1.24,-14.56,1.17)
  outline.bezierCurveTo(-17.2,1.11,-17.74,.55,-17.74,0)
  outline.bezierCurveTo(-17.74,-.55,-17.2,-1.11,-14.56,-1.17)
  outline.bezierCurveTo(-12.5,-1.24,-11.1,-.56,-7.64,-1.04)
  outline.bezierCurveTo(-5.49,-1.48,-6.04,-3.82,-4.22,-3.82)
  outline.lineTo(4.04,-3.82)
  outline.bezierCurveTo(5.16,-3.82,5.74,-3.42,5.74,-2.08)
  outline.lineTo(5.74,0)
  const eye=new THREE.Path()
  eye.absarc(-16.22,0,.66,0,2*PI,true)
  outline.holes.push(eye)
  const shell=new THREE.ExtrudeGeometry(outline,{depth:.49,bevelThickness:.36,bevelSize:.28,
    bevelSegments:7,curveSegments:14})
  add(parent,shell,lacquer,'Satin olive paddle').position.z=2.91

  // Five rows of soft raised grip dots wrap both faces of the handle.
  const band=new THREE.Shape()
  band.moveTo(-9.34,-1.03)
  band.lineTo(-6.85,-1.42).lineTo(-6.85,1.42).lineTo(-9.34,1.03)
  band.closePath()
  const collar=new THREE.ExtrudeGeometry(band,{depth:1.19,bevelThickness:.1,bevelSize:.13,
    bevelSegments:4,curveSegments:6})
  add(parent,collar,rubber,'Non-slip collar').position.z=2.56
  const matrix=new THREE.Matrix4(),dir=new V(),q=new THREE.Quaternion(),p=new V()
  const dots=new THREE.InstancedMesh(new THREE.SphereGeometry(.145,small?5:9,6),rubber,50)
  let dot=0
  for(const side of [-1,1])for(let i=0;i<5;i++)for(let j=-2;j<=2;j++){
    dots.setMatrixAt(dot++,matrix.makeTranslation(-9.08+i*.49,j*(.454+.037*i),3.155+side*.657))
  }
  dots.name='Raised grip texture'
  parent.add(dots)

  const pad=new THREE.Shape()
  const x=5.22,y=3.25,r=1.33
  pad.moveTo(-x+r,-y)
  pad.lineTo(x-r,-y).quadraticCurveTo(x,-y,x,-y+r)
  pad.lineTo(x,y-r).quadraticCurveTo(x,y,x-r,y)
  pad.lineTo(-x+r,y).quadraticCurveTo(-x,y,-x,y-r)
  pad.lineTo(-x,-y+r).quadraticCurveTo(-x,-y,-x+r,-y)
  const cushion=new THREE.ExtrudeGeometry(pad,{depth:.28,bevelThickness:.175,bevelSize:.225,
    bevelSegments:5,curveSegments:9})
  add(parent,cushion,rubber,'Pneumatic cushion').position.z=2.38

  // Staggered field with clipped corners, spreading edge pins and a
  // gently convex envelope. Use the same contact envelope at every tier.
  const pins=new THREE.InstancedMesh(new THREE.CylinderGeometry(.048,.068,1,small?4:7),pin,300)
  const tips=new THREE.InstancedMesh(new THREE.SphereGeometry(.094,small?5:7,4),pin,300)
  const up=new V(0,1,0)
  let k=0
  for(let j=-9;j<=9;j++){
    for(let i=-7;i<=7;i++){
      const x=(j+.32*(i%2))*.542, y=i*.421
      if(Math.max(Math.abs(x)-3.79,0)**2+Math.max(Math.abs(y)-1.81,0)**2>1.73) continue
      const sx=x/4.92,sy=y/2.95
      const h=2.28-.42*sx*sx-.27*sy*sy
      dir.set(.64*sx**3,.54*sy**3,-h)
      q.setFromUnitVectors(up,dir.clone().normalize())
      p.set(x,y,2.28).addScaledVector(dir,.5)
      pins.setMatrixAt(k,matrix.compose(p,q,new V(1,dir.length(),1)))
      p.addScaledVector(dir,.5)
      tips.setMatrixAt(k++,matrix.makeTranslation(p.x,p.y,p.z))
    }
  }
  pins.count=tips.count=k
  pins.name='Nylon pins'
  tips.name='Ball tips'
  parent.add(pins,tips)
}

async function hand(parent,rake,map) {
  const url=new URL('./assets/action-'+(rake?'rake':'grip')+'.bin?v=cdb9ee3bd8a7',import.meta.url)
  const data=await (await fetch(url)).arrayBuffer()
  const [nv,nt]=new Uint32Array(data,0,2)
  const occlusion=new Uint8Array(data,8+nv*6+nt*6,nv)
  const coords=Float32Array.from(new Int16Array(data,8,nv*3),x=>x*.001)
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.BufferAttribute(coords,3))
  geo.setIndex(new THREE.BufferAttribute(new Uint16Array(data,8+nv*6,nt*3),1))
  geo.computeVertexNormals()
  // Joint-dependent deformation. Starting with a gently bent hand, curl
  // the distal, middle and proximal phalanges in order, preserving length.
  function flex(p) {
    if(!rake)return p
    const y=p.y
    // Account for splay toward the tips so no joint cuts across a nail.
    const row=y/(1+.075*Math.max(0,6.32-p.x))
    const digit=row>1.86?0:row>0?1:row>-1.84?2:3
    const len=[1,1.1,1.02,.86][digit], base=[6.3,5.99,6.25,6.96][digit]
    const mask=1-THREE.MathUtils.smoothstep(row,3.91,5.02)
    const tip=1-THREE.MathUtils.smoothstep(p.x,1,5.3)
    for(const [x,z,angle] of [[5.68,2.14,.29],[3.66,3.21,.37],[0,3.94,.15]]){
      const joint=base-x*len, dx=p.x-joint,dz=p.z-z
      const a=angle*(1-THREE.MathUtils.smoothstep(dx,-1,1))*mask
      p.set(joint+dx*cos(a)-dz*sin(a),p.y*(1-.055*a),z+dx*sin(a)+dz*cos(a))
    }
    // Cup the four pads to the crown. The long middle digit contacts
    // earliest and the little finger folds under the lifted lock.
    p.z+=1.01+tip*[.18,.98,.27,-1.18][digit]
    if(digit===3){
      p.y+=tip*1.09
      p.x+=tip*.42
    }else if(digit===2)p.y+=tip*.24
    return p
  }
  const pigment=[],target=[], p=new V(), base=new THREE.Color(0xbd846c)
  const flush=new THREE.Color(0xaf6050),nail=new THREE.Color(0xddaa98)
  // Color the dorsal part of each distal phalanx in the bind pose.
  // This keeps the nails on the fingers through every blend shape.
  const nails=[]
  for(let i=0;i<4;i++){
    const x=[6.3,5.99,6.25,6.96][i], y=[2.82,.97,-.94,-2.68][i], l=[1,1.1,1.02,.86][i]
    if(rake){
      nails.push([new V(x-6.47*l-.52,y*1.48,1.71),new V(-.66,.047*y,-.75),new V(-.75,0,.66),i===3?.44:.52])
    }else{
      nails.push([new V([-8.1,-10.04,-12.04,-13.8][i]-.045,-2.35,1.82-.055*Math.max(i-1,0)),
        new V(0,.56,-.83),new V(0,-.83,-.56),i===3?.42:.54])
    }
  }
  const rel=new V(),norm=new V()
  const uv=[]
  for(let i=0;i<nv;i++){
    p.fromArray(coords,i*3)
    uv.push(p.x*.12+p.z*.054,p.y*.12+p.z*.092)
    const grain=(sin(13*p.x+7*p.z)*sin(27*p.y)+sin(7*p.z-3*p.y))*.019
    const crease=rake?Math.exp(-((p.x-2.5)**2)/.11):Math.exp(-((p.y+.95)**2)/.12)
    const shade=(1-grain-.07*crease-(rake? .12*Math.max(0,1-p.z*.24):.24*Math.max(0,1-Math.abs(p.z-3)*.32)))*occlusion[i]/255
    const tip=rake?p.x<1:p.y<-2
    const color=base.clone().lerp(flush,Math.min(1,crease*.36+(tip?.29:0)))
    norm.fromBufferAttribute(geo.attributes.normal,i)
    for(const [center,axis,normal,width] of nails){
      rel.copy(p).sub(center)
      if(rel.lengthSq()>1.6 || norm.dot(normal)<.3)continue
      const h=rel.dot(axis),w=rake?rel.y:rel.x
      const mask=1-THREE.MathUtils.smoothstep((h/.69)**4+(w/width)**4,.66,1.43)
      color.lerp(nail,mask*.94)
      if(h>.42)color.multiplyScalar(1+.28*mask)
    }
    color.multiplyScalar(shade).toArray(pigment,i*3)
    if(rake)flex(p).toArray(target,i*3)
  }
  geo.setAttribute('color',new THREE.Float32BufferAttribute(pigment,3))
  if(rake){
    const curled=geo.clone()
    curled.setAttribute('position',new THREE.Float32BufferAttribute(target,3))
    curled.computeVertexNormals()
    geo.morphAttributes.position=[curled.attributes.position]
    geo.morphAttributes.normal=[curled.attributes.normal]
  }
  // Match surface normals around the wrist to the cap of the forearm.
  const joint=rake?new V(15.2,-.26,3.99):new V(-15.62,5.42,1.92)
  for(let i=0;i<nv;i++){
    rel.fromArray(coords,i*3).sub(joint)
    const amount=1-THREE.MathUtils.smoothstep(rel.length(),3.04,5.12)
    if(!amount)continue
    const color=geo.attributes.color
    const c=new THREE.Color().fromBufferAttribute(color,i).lerp(base,amount)
    color.setXYZ(i,c.r,c.g,c.b)
    norm.fromBufferAttribute(geo.attributes.normal,i).lerp(rel.normalize(),amount).normalize()
    geo.attributes.normal.setXYZ(i,norm.x,norm.y,norm.z)
    if(rake)geo.morphAttributes.normal[0].setXYZ(i,norm.x,norm.y,norm.z)
  }
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  const surface=new THREE.MeshPhysicalMaterial({vertexColors:true,roughness:.6,specularIntensity:.35,map,bumpMap:map,bumpScale:.022})
  const palm=add(parent,geo,surface,rake?'Hand • finger comb':'Hand • wrapped grip')
  return value=>{if(rake)palm.morphTargetInfluences[0]=value}
}

// Analytic two-bone solve with an outboard elbow pole. Arm dimensions stay
// fixed through a seek, including when the performer turns his head.
function arm(parent,map) {
  const skin=new THREE.MeshPhysicalMaterial({color:0xbd846c,roughness:.6,specularIntensity:.35,map,bumpMap:map,bumpScale:.022}), fabric=standard(0x6a696a,.94)

  function section(points,material,name) {
    const mesh=add(parent,new THREE.LatheGeometry(points.map(([y,r])=>new THREE.Vector2(r,y)),32),material,name)

    return mesh
  }
  const upper=section([[-.19,0],[-.18,1.67],[-.15,3.68],[-.1,5.54],[0,6.6],[.19,6.98],[.33,6.24],[.54,6.05],
    [.63,5.57],[.65,5.82],[.76,5.19],[.81,5.94],[.84,5.55],[.9,5.87],[.92,5.51],[.96,5.67],[.98,5.55],[1.04,5.36],[1.08,4.81],[1.12,3.99],[1.15,2.98],[1.17,1.73],[1.18,0]],fabric,'Sleeve')
  const lower=section([[-.11,0],[-.09,3.76],[0,4.12],[.16,4.46],[.26,4.59],[.42,4.1],
    [.6,3.42],[.75,2.86],[.87,2.48],[.93,2.33],[1,2.28],[1.047,1.93],[1.071,1.24],[1.08,0]],skin,'Forearm')
  // Ribbed roll at the elbow, oriented to the bare forearm so it stays
  // closed when the sleeve bunches during the high reaches.
  const roll=new THREE.LatheGeometry([[.045,4.17],[.082,5.39],[.11,5.59],[.13,5.37],[.155,5.21],
    [.18,5.24],[.197,5.08],[.209,5.16],[.218,4.91],[.216,4.47],[.19,4.22]].map(([y,r])=>new THREE.Vector2(r,y)),144)
  const ribs=[],rib=roll.attributes.position
  for(let i=0;i<rib.count;i++){
    const a=roll.attributes.uv.getX(i)*2*PI
    const t=rib.getY(i),k=cos(48*a)
    const shade=.67+.15*k+.11*sin(t*344)+.14*cos(3*a)
    const r=1+.008*k+.018*sin(7*a+.4)+.014*sin(5*a+8*t)
    rib.setXYZ(i,rib.getX(i)*r,t+.014*cos(4*a-1.3)+.008*sin(7*a),rib.getZ(i)*r)
    ribs.push(shade,shade,shade)
  }
  roll.setAttribute('color',new THREE.Float32BufferAttribute(ribs,3))
  roll.computeVertexNormals()
  add(lower,roll,standard(0x4f5054,.9,{vertexColors:true}),'Ribbed cuff')
  const forearm=lower.geometry.attributes
  const tones=[]
  const outward=new V(), radial=new V()
  for(let i=0;i<forearm.position.count;i++){
    const x=forearm.position.getX(i), y=forearm.position.getY(i),z=forearm.position.getZ(i)
    const shade=.59+.41*THREE.MathUtils.smoothstep(y,.19,.32)
    tones.push(shade,shade,shade)
    radial.set(x,(y-1)*26,z)
    const w=1-THREE.MathUtils.smoothstep(radial.length(),3.04,5.12)
    if(!w)continue
    // Transform to physical dimensions, then back into the unit lathe.
    outward.fromBufferAttribute(forearm.normal,i)
    outward.y/=26
    outward.normalize().lerp(radial.normalize(),w)
    outward.y*=26
    outward.normalize()
    forearm.normal.setXYZ(i,outward.x,outward.y,outward.z)
  }
  lower.geometry.setAttribute('color',new THREE.Float32BufferAttribute(tones,3))
  skin.vertexColors=true
  const sleeve=upper.geometry,attrs=sleeve.attributes
  const weave=[],dye=[]
  for(let i=0;i<attrs.position.count;i++){
    const x=attrs.position.getX(i), z=attrs.position.getZ(i),t=attrs.position.getY(i)
    const ripple=.34*sin(.7*x+.43*z)+.4*sin(x*.37-z*.6)
    const shade=.8+.08*cos(t*23+x*.27+z*.56)+.075*sin(t*88+x+z)
    weave.push(attrs.uv.getX(i)*4,t*4)
    attrs.uv.setXY(i,attrs.uv.getX(i)*2,1+(-10-t*31.5+ripple)/51)
    dye.push(shade,shade,shade)
  }
  sleeve.setAttribute('uv1',new THREE.Float32BufferAttribute(weave,2))
  sleeve.setAttribute('color',new THREE.Float32BufferAttribute(dye,3))
  const up=new V(0,1,0)
  function fit(mesh,a,b){
    const d=b.clone().sub(a)
    mesh.position.copy(a)
    mesh.scale.y=d.length()
    mesh.quaternion.setFromUnitVectors(up,d.normalize())
  }
  return (wrist,side)=>{
    const shoulder=new V(19*side,-20,-6)
    const dir=wrist.clone().sub(shoulder)
    const d=dir.length()
    dir.normalize()
    const pole=new V(side,-.33,.42)
    pole.addScaledVector(dir,-pole.dot(dir)).normalize()
    const h=Math.min(31.5,Math.max(0,(d*d+31.5**2-26**2)/(2*d)))
    const elbow=shoulder.clone().addScaledVector(dir,h).addScaledVector(pole,Math.sqrt(Math.max(0,31.5**2-h*h)))
    fit(upper,shoulder,elbow)
    fit(lower,elbow,wrist)
  }
}

export async function createAction({scene,head,tier}){
  const root=new THREE.Group(), local=new THREE.Group()
  root.name='Film gestures'
  scene.add(root)
  root.add(local)
  const grip=new THREE.Group(), rake=new THREE.Group()
  local.add(grip,rake)
  brush(grip,tier==='low')
  // Private procedural pore texture, shared across the two wrists.
  const pores=new Uint8Array(256*256*4)
  let seed=134
  for(let i=0;i<pores.length;i+=4){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const n=seed>>>24
    const value=255-n*.09-(n<4?37:0)
    pores[i]=value
    pores[i+1]=value-2
    pores[i+2]=value-3
    pores[i+3]=255
  }
  const map=new THREE.DataTexture(pores,256,256,THREE.RGBAFormat)
  map.generateMipmaps=true
  map.wrapS=map.wrapT=THREE.RepeatWrapping
  map.minFilter=THREE.LinearMipmapLinearFilter
  map.magFilter=THREE.LinearFilter
  map.needsUpdate=true
  const [,curl]=await Promise.all([hand(grip,false,map),hand(rake,true,map)])
  const solveArm=arm(root,map)
  const clay=standard(0xc5b6a4,.81), wire=new THREE.MeshBasicMaterial({color:0x97897d,wireframe:true})
  const parts=[]
  root.traverse(o=>{if(o.isMesh)parts.push([o,o.material])})
  root.visible=false
  let oldView
  // Share the jacket texture and its second weave UV set with the torso.
  // Action and Body may finish async initialization in either order.
  const sleeve=parts.find(([o])=>o.name==='Sleeve')
  let dressed=false
  function update(state) {
    const pose=state.mode==='film'?sampleAction(state.time):null
    root.visible=!!pose
    state.brush=null
    if(!pose)return
    if(!dressed){
      scene.traverse(o=>{
        if(o.material?.name==='Sleeve stripes'&&o.material.map){
          sleeve[1]=o.material
        }
      })
      dressed=true
    }
    if(oldView!==state.view){
      oldView=state.view
      for(const [o,beauty] of parts)o.material=oldView==='wire'?wire:oldView==='clay'?clay:beauty
    }
    state.brush=sampleContact(state.time,pose)
    grip.visible=!pose.hand
    rake.visible=pose.hand
    if(pose.hand)curl(pose.curl)
    const wrist=pose.hand?new V(15.2,-.26,3.99+1.01*pose.curl):new V(-15.62,5.42,1.92)
    local.position.copy(pose.point).applyMatrix4(head.matrixWorld)
    local.quaternion.copy(head.getWorldQuaternion(new THREE.Quaternion())).multiply(pose.rotation)
    wrist.applyQuaternion(local.quaternion).add(local.position)
    solveArm(wrist,pose.hand?1:-1)
  }
  return {update,root}
}
