import * as THREE from 'three'
import {setup} from './interface.js?v=0f4484c1357e'
import {soundtrack} from './sound.js?v=0f4484c1357e'

const $=id=>document.getElementById(id), canvas=$('stage'),clamp=THREE.MathUtils.clamp
const V=THREE.Vector3, up=new V(0,1,0)
const fail=error=>{
 console.error(error)
 $('boot').hidden=false
 $('loading').textContent=error.message?.includes('WebGL')?'WebGL 2 is unavailable. Enable hardware acceleration to view the portrait.':'The portrait could not load. Check your connection and try again.'
 $('retry').hidden=false;$('retry').onclick=()=>location.reload()
}
async function launch(){
 const query=new URLSearchParams(location.search)
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'})
 if(!gl)throw Error('WebGL 2 context unavailable')
 const renderer=new THREE.WebGLRenderer({canvas,context:gl,antialias:true})
 renderer.toneMapping=THREE.ACESFilmicToneMapping
 renderer.toneMappingExposure=1
 renderer.outputColorSpace=THREE.SRGBColorSpace
 const coarse=matchMedia('(pointer:coarse)').matches, threads=navigator.hardwareConcurrency||4
 const chosen=query.get('tier')
 const constrained=threads<=2||(navigator.deviceMemory||8)<=2
 const tier=['high','medium','low','eco'].includes(chosen)?chosen:constrained?'eco':coarse?(Math.min(screen.width,screen.height)<650?'low':'medium'):threads>=10?'high':threads<4?'low':'medium'
 const scene=new THREE.Scene(),head=new THREE.Group(),camera=new THREE.PerspectiveCamera(38,1,.5,300)
 head.name='Eye center';scene.add(head)
 const key=new THREE.DirectionalLight(0xfff5e7,2.1)
 const shadows=query.get('shadows')==='1'||(tier!=='eco'&&tier!=='low'&&query.get('shadows')!=='0')
 if(shadows){
   renderer.shadowMap.enabled=true
   renderer.shadowMap.type=THREE.PCFShadowMap
   key.castShadow=true
   const shadow=key.shadow
   const size={eco:384,low:512,medium:1024,high:1536}[tier]
   shadow.mapSize.set(size,size)
   Object.assign(shadow.camera,{left:-34,right:34,top:28,bottom:-34,near:18,far:160})
   shadow.camera.updateProjectionMatrix()
   shadow.normalBias=.056
   shadow.bias=-.00036
   shadow.intensity=.84
   shadow.radius=size/370
 }
 const rim=new THREE.DirectionalLight(0xfff5e8,2),fill=new THREE.DirectionalLight(0xc8ddff,.65)
 fill.position.set(-6,1,3);rim.position.set(-4,6,-5)
 scene.add(key,rim,fill,new THREE.HemisphereLight(0xfff4e9,0xb9bdca,1.55))
 const limits={high:3220000,medium:1810000,low:960000,eco:400000}
 let quality=1,yaw=0,pitch=0,distance=54,last=0,renderNext=true,autoFrame=true
 function orbit(a=yaw,b=pitch,z=distance,follow=false){
   autoFrame=follow
   yaw=a;pitch=clamp(b,-.58,1.46);distance=clamp(z,26,80)
   camera.position.setFromSphericalCoords(distance,Math.PI/2-pitch,yaw)
   camera.lookAt(0,0,0);camera.updateMatrixWorld();renderNext=true
 }
 const zoom=multiplier=>orbit(yaw,pitch,distance*multiplier)
 function resize(){
   const w=canvas.clientWidth||1,h=canvas.clientHeight||1
   camera.aspect=w/h;camera.fov=THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(19*Math.PI/180)*Math.max(1,.62/camera.aspect)))
   camera.updateProjectionMatrix()
   renderer.setPixelRatio(Math.min(devicePixelRatio,Math.sqrt(limits[tier]/w/h),2.6)*quality)
   renderer.setSize(w,h,false);renderNext=true
 }
 const home=()=>orbit(0,0,54,true)
 resize();home()
 new ResizeObserver(resize).observe($('viewer'))
 const params={scene,head,camera,renderer,tier}
 const names=['Face','Body','Action','Hair','Room']
 const parts={}
 let count=0
 await Promise.all(names.map(async n=>{
   const id=n.toLowerCase(),mod=await import('./'+id+'.js?v=0f4484c1357e')
   parts[id]=await mod['create'+n](tier==='eco'&&n!=='Hair'?{...params,tier:'low'}:params)
   $('loading').textContent='Building the portrait · '+ ++count+' / 5'
 }))
 const duration=1169/30
 const hair=parts.hair,diameter=hair.mesh.material.uniforms.diameter.value
 if(shadows){
   // A small bundle around each *moving* guide blocks the key on the forehead,
   // shoulders and hands. Reuse the existing position texture without CPU copies.
   const fibers=parts.hair.mesh, guideCount=parts.hair.guideCount
   const shadowGeo=new THREE.InstancedBufferGeometry()
   shadowGeo.setAttribute('position',fibers.geometry.getAttribute('position'))
   shadowGeo.setIndex(fibers.geometry.index)
   shadowGeo.instanceCount=guideCount
   const invisible=new THREE.MeshBasicMaterial({side:THREE.DoubleSide})
   invisible.colorWrite=false;invisible.depthWrite=false
   const caster=new THREE.Mesh(shadowGeo,invisible)
   caster.name='Lock shadows'
   caster.frustumCulled=false
   caster.castShadow=true
   caster.layers.set(1)
   key.shadow.camera.layers.enable(1)
   // The shadow camera includes layer 1. The color camera omits it.
   const depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide})
   depth.onBeforeCompile=shader=>{
     shader.uniforms.paths=fibers.material.uniforms.paths
     shader.uniforms.diameter={value:{high:.185,medium:.245,low:.34,eco:.43}[tier]}
     shader.vertexShader='uniform sampler2D paths; uniform float diameter;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
       ivec2 coord=ivec2(int(position.x)*3,gl_InstanceID);
       vec3 center=texelFetch(paths,coord,0).xyz;
       vec3 axis=texelFetch(paths,coord+ivec2(1,0),0).xyz;
       vec3 toSource=vec3(modelViewMatrix[0].z,modelViewMatrix[1].z,modelViewMatrix[2].z);
       vec3 span=cross(axis,toSource);
       float width=diameter*(1.0-smoothstep(.57,.98,position.y))*smoothstep(0.0,.18,position.y);
       vec3 transformed=center+position.z*width*span*inversesqrt(max(.0001,dot(span,span)));`)
   }
   caster.customDepthMaterial=depth
   head.add(caster)
 }
 const state={time:0,dt:0,rate:1,playing:!matchMedia('(prefers-reduced-motion: reduce)').matches,seek:true,mode:'film',view:'beauty',tool:'comb',wind:0,wet:0,strength:.72,lightAngle:0,contact:null,brush:null,reset:true}
 state.eyeTarget=camera.position
 const pause=()=>{state.playing=false}
 const seek=t=>{state.time=clamp(t,0,1168/30);state.seek=true;renderNext=true}
 const api={...params,parts,state,seek,pause,resize,orbit,zoom,home}
 const ui=setup(api)
 if(query.has('t')){pause();seek(+query.get('t')||0)}
 const sound=soundtrack(state,duration)
 window.strand=api
 const turnAxis=new V(.12,1,.18).normalize(),gestureQ=new THREE.Quaternion(),angular=new V()
 const nodAxis=new V(1,0,0)
 // Zero velocity and acceleration at each end. Compute angular inertia
 // from the same curve as the nod, even if the display drops a frame.
 function dip(t,start,duration,amplitude) {
   const u=clamp((t-start)/duration,0,1)
   angular.x+=amplitude*60*u*(1-u)*(1-2*u)/(duration*duration)
   return amplitude*u*u*u*(10+u*(6*u-15))
 }
 function shake(){
   state.shakePose=state.inertia=null
   state.pitch=0
   if(state.mode!=='play'||state.reset||state.flip>=2.95)state.flip=null
   if(state.flip!=null){
     angular.set(0,0,0)
     const t=state.flip,power=.68+.36*state.strength
     state.pitch=dip(t,0,.68,power)+dip(t,1.46,.53,-1.1*power)+dip(t,1.99,.47,.1*power)
     state.shakePose=gestureQ.setFromAxisAngle(nodAxis,state.pitch)
     state.inertia=angular
     state.flip+=state.dt
     return
   }
   if(state.mode!=='play'||state.reset||state.shake>=1.24)state.shake=null
   if(state.shake==null)return
   // Two side-to-side turns eased in and out. Use the analytic acceleration
   // of the same movement for the hair, independent of the display rate.
   const omega=Math.PI/1.24,x=state.shake*omega
   const amplitude=.18+.34*state.strength, env=Math.sin(x)**2
   const a=amplitude*env*Math.sin(4*x)
   const acceleration=amplitude*omega*omega*((2*Math.cos(2*x)-16*env)*Math.sin(4*x)+8*Math.sin(2*x)*Math.cos(4*x))
   state.shakePose=gestureQ.setFromAxisAngle(turnAxis,a)
   state.inertia=angular.copy(turnAxis).multiplyScalar(acceleration)
   state.shake+=state.dt
 }
 function draw(){
   shake()
   if(autoFrame){
     const f=state.time*30, ease=THREE.MathUtils.smoothstep
     const lift=ease(f,908,948)*(1-ease(f,1045,1087))
     const brush=ease(f,174,210)*(1-ease(f,878,915))
     const factor=clamp((camera.aspect-.48)/.27,.28,1)
     orbit(0,0,54+(15*lift+6*brush)*factor,true)
   }
   key.position.set(60,50,50).applyAxisAngle(up,state.lightAngle)
   for(const name of names)parts[name.toLowerCase()].update(state)
   // Fixed, seeded follower IDs are interleaved by guide. Preserve every
   // guide and broaden representative fibers when timing calls for fewer.
   const family=hair.strandCount/hair.guideCount
   const followers=chosen?family:Math.max(4,Math.round(family*quality*quality))
   hair.mesh.material.uniforms.diameter.value=diameter*Math.pow(family/followers,.65)
   if(state.view!=='guides')hair.mesh.geometry.instanceCount=followers*hair.guideCount
   renderer.render(scene,camera);ui.display()
   state.seek=state.reset=false
   if(state.contact)state.contact.delta.setScalar(0)
   if(state.release){state.contact=null;state.release=false}
   renderNext=false
 }
 connect(api,ui)
 $('loading').textContent='Lighting the scene…'
 draw()
 document.body.dataset.ready='true';$('boot').hidden=true
 let windowTicks=[],cooldown=0,signature=''
 function tick(now){
   const elapsed=last?(now-last)*.001:0;last=now
   if(!document.hidden){
     state.dt=Math.min(elapsed,.05)
     if(state.playing&&state.mode==='film'&&!state.seek){
       state.time+=elapsed*state.rate
       if(state.time>=duration){state.time%=duration;state.seek=true}
     }
     sound()
     const next=[state.playing,state.time,state.mode,state.view,state.lightAngle,state.tool,state.scatter,state.roughness,state.pupil,state.look].join('/')
     if(renderNext||signature!==next||state.seek||state.reset||state.mode==='play'){
       draw();signature=next
       if(cooldown>0)cooldown--
       else if(elapsed>0&&(state.playing||state.mode==='play')){
         windowTicks.push(elapsed)
         if(windowTicks.length>=48){
           windowTicks.sort((a,b)=>a-b)
           if(windowTicks[24]>.035&&quality>.72){quality=Math.max(.72,quality-.14);resize();cooldown=48}
           else if(windowTicks[36]<.018&&quality<.99){quality=Math.min(1,quality+.14);resize();cooldown=180}
           windowTicks=[]
         }
       }
     }
   }
   requestAnimationFrame(tick)
 }
 document.addEventListener('visibilitychange',()=>{last=0;renderNext=true})
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fail(Error('WebGL context lost'))})
 canvas.addEventListener('webglcontextrestored',()=>location.reload())
 requestAnimationFrame(tick)
}
function connect({state:s,head,parts,camera,orbit,zoom,home},ui){
 const pointers=new Map(),ray=new THREE.Raycaster(),inverse=new THREE.Matrix4(),plane=new THREE.Plane()
 let gesture='',prevSpan=0,grab=new V(),position=new V()
 const span=()=>{const [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y)}
 function aim(e){
   const box=canvas.getBoundingClientRect()
   ray.setFromCamera({x:2*(e.clientX-box.left)/box.width-1,y:1-2*(e.clientY-box.top)/box.height},camera)
   return ray.ray.clone().applyMatrix4(inverse.copy(head.matrixWorld).invert())
 }
 function cursor(e){$('cursor').style.left=e.clientX+'px';$('cursor').style.top=e.clientY+'px'}
 function release(){s.contact=null;s.release=false;$('cursor').hidden=true;gesture=''}
 canvas.onpointerdown=e=>{
   e.preventDefault();canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId)
   pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});release()
   if(pointers.size>1){prevSpan=span();gesture='pinch';return}
   if(s.mode==='film'||s.tool==='orbit'||e.button!==0){gesture='orbit';return}
   if(s.tool==='light'){gesture='light';return}
   const localRay=aim(e),hit=parts.hair.hitTest(localRay)
   if(!hit){gesture='orbit';return}
   gesture='drag';$('cursor').hidden=false;cursor(e)
   plane.setFromNormalAndCoplanarPoint(localRay.direction,hit)
   grab.copy(hit);s.contact={point:hit.clone(),delta:new V()}
 }
 canvas.onpointermove=e=>{
   const p=pointers.get(e.pointerId);if(!p)return
   const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY
   if(gesture==='pinch'&&pointers.size>=2){
     const dist=Math.max(1,span());zoom(prevSpan/dist);prevSpan=dist;return
   }
   if(gesture==='orbit'){
     const v=camera.position,u=4.5/Math.min(canvas.clientWidth,canvas.clientHeight)
     orbit(Math.atan2(v.x,v.z)-u*dx,Math.asin(v.y/v.length())+u*dy)
   }else if(gesture==='light')ui.light(s.lightAngle+dx*6.28/canvas.clientWidth)
   else if(gesture==='drag'&&s.contact){
     cursor(e)
     if(aim(e).intersectPlane(plane,position)){
       s.contact.point.copy(grab);s.contact.delta.add(position).sub(grab).clampLength(0,3.75)
       grab.copy(position)
     }
   }
 }
 function up(e){
   if(!pointers.delete(e.pointerId))return
   release()
   if(pointers.size===1)gesture='orbit'
   if(pointers.size>1){prevSpan=span();gesture='pinch'}
 }
 canvas.onpointerup=e=>{
   const stroke=s.contact
   up(e)
   if(stroke&&stroke.delta.lengthSq()>0&&pointers.size===0){
     s.contact=stroke;s.release=true
   }
 }
 canvas.onpointercancel=canvas.onlostpointercapture=up
 window.addEventListener('blur',()=>{pointers.clear();release()})
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(clamp(e.deltaY*(e.deltaMode?14:1),-120,120)*.0012))},{passive:false})
 canvas.ondblclick=()=>{if(s.mode==='film'||s.tool==='orbit')home()}
}
launch().catch(fail)
