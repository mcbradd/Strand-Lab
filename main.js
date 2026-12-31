import * as THREE from 'three'
import {setup} from './interface.js?v=7de981635814'

const $=id=>document.getElementById(id), canvas=$('stage'),clamp=THREE.MathUtils.clamp
const V=THREE.Vector3, up=new V(0,1,0)
const fail=error=>{
 console.error(error)
 $('boot').hidden=false
 $('loading').textContent=error.message?.includes('WebGL')?'WebGL 2 is unavailable. Enable hardware acceleration to view the portrait.':'The portrait could not load. Check your connection and try again.'
 $('retry').hidden=false;$('retry').onclick=()=>location.reload()
}
async function launch(){
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'})
 if(!gl)throw Error('WebGL 2 context unavailable')
 const renderer=new THREE.WebGLRenderer({canvas,context:gl,antialias:true})
 renderer.toneMapping=THREE.ACESFilmicToneMapping
 renderer.toneMappingExposure=1
 renderer.outputColorSpace=THREE.SRGBColorSpace
 const query=new URLSearchParams(location.search)
 const coarse=matchMedia('(pointer:coarse)').matches, threads=navigator.hardwareConcurrency||4
 const chosen=query.get('tier')
 const tier=['high','medium','low'].includes(chosen)?chosen:coarse?(Math.min(screen.width,screen.height)<650?'low':'medium'):threads>=10?'high':threads<4?'low':'medium'
 const scene=new THREE.Scene(),head=new THREE.Group(),camera=new THREE.PerspectiveCamera(38,1,.5,300)
 head.name='Eye center';scene.add(head)
 const key=new THREE.DirectionalLight(0xfff5e7,2.1)
 const rim=new THREE.DirectionalLight(0xfff5e8,2),fill=new THREE.DirectionalLight(0xc8ddff,.65)
 fill.position.set(-6,1,3);rim.position.set(-4,6,-5)
 scene.add(key,rim,fill,new THREE.HemisphereLight(0xfff4e9,0xb9bdca,1.55))
 const limits={high:3220000,medium:1810000,low:960000}
 let quality=1,yaw=0,pitch=0,distance=54,last=0,renderNext=true
 function orbit(a=yaw,b=pitch,z=distance){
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
 resize();orbit()
 new ResizeObserver(resize).observe($('viewer'))
 const params={scene,head,camera,renderer,tier}
 const names=['Face','Body','Action','Hair','Room']
 const parts={}
 let count=0
 await Promise.all(names.map(async n=>{
   const id=n.toLowerCase(),mod=await import('./'+id+'.js?v=7de981635814')
   parts[id]=await mod['create'+n](params)
   $('loading').textContent='Building the portrait · '+ ++count+' / 5'
 }))
 const duration=1169/30
 const state={time:0,dt:0,rate:1,playing:!matchMedia('(prefers-reduced-motion: reduce)').matches,seek:true,mode:'film',view:'beauty',tool:'comb',wind:0,wet:0,strength:.72,lightAngle:0,contact:null,brush:null,reset:true}
 const pause=()=>{state.playing=false}
 const seek=t=>{state.time=clamp(t,0,1168/30);state.seek=true;renderNext=true}
 const api={...params,parts,state,seek,pause,resize,orbit,zoom}
 const ui=setup(api)
 if(query.has('t')){pause();seek(+query.get('t')||0)}
 window.strand=api
 function draw(){
   key.position.set(6,5,5).applyAxisAngle(up,state.lightAngle)
   for(const name of names)parts[name.toLowerCase()].update(state)
   renderer.render(scene,camera);ui.display()
   state.seek=state.reset=false
   if(state.contact)state.contact.delta.setScalar(0)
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
     const next=[state.playing,state.time,state.mode,state.view,state.lightAngle,state.tool].join('/')
     if(renderNext||signature!==next||state.seek||state.reset||state.mode==='play'){
       draw();signature=next
       if(cooldown>0)cooldown--
       else if(elapsed>0&&(state.playing||state.mode==='play')){
         windowTicks.push(elapsed)
         if(windowTicks.length>=90){
           windowTicks.sort((a,b)=>a-b)
           if(windowTicks[44]>.035&&quality>.72){quality=Math.max(.72,quality-.14);resize();cooldown=100}
           else if(windowTicks[67]<.018&&quality<.99){quality=Math.min(1,quality+.14);resize();cooldown=200}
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
function connect({state:s,head,parts,camera,orbit,zoom},ui){
 const pointers=new Map(),ray=new THREE.Raycaster(),inverse=new THREE.Matrix4(),plane=new THREE.Plane()
 let gesture='',prevSpan=0,grab=new V(),position=new V()
 const span=()=>{const [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y)}
 function aim(e){
   const box=canvas.getBoundingClientRect()
   ray.setFromCamera({x:2*(e.clientX-box.left)/box.width-1,y:1-2*(e.clientY-box.top)/box.height},camera)
   return ray.ray.clone().applyMatrix4(inverse.copy(head.matrixWorld).invert())
 }
 function cursor(e){$('cursor').style.left=e.clientX+'px';$('cursor').style.top=e.clientY+'px'}
 function release(){s.contact=null;$('cursor').hidden=true;gesture=''}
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
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=up
 window.addEventListener('blur',()=>{pointers.clear();release()})
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(clamp(e.deltaY*(e.deltaMode?14:1),-120,120)*.0012))},{passive:false})
 canvas.ondblclick=()=>{if(s.mode==='film'||s.tool==='orbit')orbit(0,0,54)}
}
launch().catch(fail)
