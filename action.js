import * as THREE from 'three'
import {sampleAction, sampleContact} from './actionTrack.js?v=7de981635814'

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
  const lacquer=standard(0xb5a991,.3,{metalness:.27})
  const rubber=standard(0x221f1e,.77)
  const pin=standard(0x191919,.38)
  function shell(x,y,r,d,z,material,name){
    const s=new THREE.Shape()
    s.moveTo(-x+r,-y)
    s.lineTo(x-r,-y).quadraticCurveTo(x,-y,x,-y+r)
    s.lineTo(x,y-r).quadraticCurveTo(x,y,x-r,y)
    s.lineTo(-x+r,y).quadraticCurveTo(-x,y,-x,y-r)
    s.lineTo(-x,-y+r).quadraticCurveTo(-x,-y,-x+r,-y)
    const g=new THREE.ExtrudeGeometry(s,{depth:d,bevelThickness:d*.57,bevelSize:d*.56,bevelSegments:5,curveSegments:7})
    return add(parent,g,material,name).position.set(0,0,z)
  }
  shell(5.72,3.38,1.33,.61,2.89,lacquer,'Paddle • satin champagne')
  shell(5.54,3.24,1.29,.33,2.37,rubber,'Pneumatic base')
  // Elliptical cross section, thumb swell and hanging end.
  const profile=[[-18,0,0],[-17.84,.65,.43],[-17.47,1.08,.68],[-17.12,1.18,.74],[-16.6,1.2,.76],
    [-14.3,1.11,.69],[-11.8,1.15,.73],[-8.1,1.22,.78],[-7.25,1.33,.74],[-6.58,1.62,.68],[-6.05,2.27,.61],[-5.51,2.87,.58],[-4.6,2.86,.56]]
  const pos=[], idx=[]
  profile.forEach(([x,w,h],i)=>{
    for(let j=0;j<28;j++){
      const a=j*PI/14, k=i*28+j, l=i*28+(j+1)%28
      pos.push(x,w*cos(a),3.15+h*sin(a))
      if(i)idx.push(k-28,l-28,k,l-28,l,k)
    }
  })
  const handle=new THREE.BufferGeometry()
  handle.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
  handle.setIndex(idx)
  handle.computeVertexNormals()
  add(parent,handle,lacquer,'Grip')
  // Pins are concentric staggered rows, with a slight outward splay.
  const matrix=new THREE.Matrix4(),dir=new V(),q=new THREE.Quaternion(),p=new V()
  const brushSize=small?8:12
  const pins=new THREE.InstancedMesh(new THREE.CylinderGeometry(.046,.076,1,small?4:7),pin,460)
  const tips=new THREE.InstancedMesh(new THREE.SphereGeometry(.087,small?5:7,4),pin,460)
  const up=new V(0,1,0)
  let k=0
  for(let j=-brushSize;j<=brushSize;j++){
    for(let i=-7;i<=7;i++){
      const x=(j+.29*(i%2))*5.16/brushSize, y=i*.423
      if(Math.max(Math.abs(x)-4.32,0)**2+Math.max(Math.abs(y)-2.16,0)**2>1.18) continue
      const h=2.29-.22*(x*x/28+y*y/9)
      dir.set(.052*x,.076*y,-h)
      q.setFromUnitVectors(up,dir.clone().normalize())
      p.set(x,y,2.29).addScaledVector(dir,.5)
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

async function hand(parent,rake) {
  const url=new URL('./assets/action-'+(rake?'rake':'grip')+'.bin',import.meta.url)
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
    const digit=y>1.86?0:y>0?1:y>-1.84?2:3
    const len=[1,1.1,1.02,.86][digit], base=[6.3,5.99,6.25,6.96][digit]
    const mask=1-THREE.MathUtils.smoothstep(y,4.21,5.34)
    for(const [x,z,angle] of [[5.68,2.14,.29],[3.66,3.21,.37],[0,3.94,.15]]){
      const joint=base-x*len, dx=p.x-joint,dz=p.z-z
      const a=angle*(1-THREE.MathUtils.smoothstep(dx,-1,1))*mask
      p.set(joint+dx*cos(a)-dz*sin(a),p.y*(1-.055*a),z+dx*sin(a)+dz*cos(a))
    }
    p.z+=1.69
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
  for(let i=0;i<nv;i++){
    p.fromArray(coords,i*3)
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
    const amount=.83*(1-THREE.MathUtils.smoothstep(rel.length(),2.55,4.34))
    if(!amount)continue
    norm.fromBufferAttribute(geo.attributes.normal,i).lerp(rel.normalize(),amount).normalize()
    geo.attributes.normal.setXYZ(i,norm.x,norm.y,norm.z)
    if(rake)geo.morphAttributes.normal[0].setXYZ(i,norm.x,norm.y,norm.z)
  }
  const surface=standard(0xffffff,.56,{vertexColors:true})
  const palm=add(parent,geo,surface,rake?'Hand • finger comb':'Hand • wrapped grip')
  return value=>{if(rake)palm.morphTargetInfluences[0]=value}
}

// Analytic two-bone solve with an outboard elbow pole. Arm dimensions stay
// fixed through a seek, including when the performer turns his head.
function arm(parent) {
  const skin=standard(0xbd846c,.56), fabric=standard(0x6a696a,.94)

  function section(points,material,name) {
    const mesh=add(parent,new THREE.LatheGeometry(points.map(([y,r])=>new THREE.Vector2(r,y)),32),material,name)

    return mesh
  }
  const upper=section([[-.19,0],[-.18,1.67],[-.15,3.68],[-.1,5.54],[0,6.6],[.19,6.98],[.33,6.24],[.54,6.05],
    [.63,5.57],[.65,5.82],[.76,5.19],[.81,5.94],[.84,5.55],[.9,5.87],[.92,5.51],[.96,5.67],[.98,5.55],[1.04,5.36],[1.08,4.81],[1.12,3.99],[1.15,2.98],[1.17,1.73],[1.18,0]],fabric,'Sleeve')
  const lower=section([[-.11,0],[-.09,3.76],[0,4.12],[.16,4.46],[.26,4.59],[.42,4.1],
    [.6,3.42],[.75,2.86],[.87,2.48],[.93,2.33],[1,2.28],[1.047,1.93],[1.071,1.24],[1.08,0]],skin,'Forearm')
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
  const [,curl]=await Promise.all([hand(grip,false),hand(rake,true)])
  const solveArm=arm(root)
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
        if(o.material?.name==='Heathered fleece'&&o.material.map){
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
    const wrist=pose.hand?new V(15.2,-.26,3.99+1.69*pose.curl):new V(-15.62,5.42,1.92)
    local.position.copy(pose.point).applyMatrix4(head.matrixWorld)
    local.quaternion.copy(head.getWorldQuaternion(new THREE.Quaternion())).multiply(pose.rotation)
    wrist.applyQuaternion(local.quaternion).add(local.position)
    solveArm(wrist,pose.hand?1:-1)
  }
  return {update,root}
}
