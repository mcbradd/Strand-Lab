import {icon} from './interface.js?v=20a474ffcdf8'

// Load the small mix once. A local blob makes random access work on static
// hosts without byte ranges and keeps later loops off the network.
const mixURL='./assets/film.mp3?v=20a474ffcdf8'
function loadMix(){
 // Pages accepts byte ranges, so the browser can seek the stream directly.
 // The development server may only return full files.
 if(location.protocol==='https:')return Promise.resolve(mixURL)
 return fetch(mixURL).then(r=>{
   if(!r.ok)throw Error('Soundtrack unavailable')
   return r.blob().then(b=>URL.createObjectURL(b))
 }).catch(()=>mixURL)
}
const firstMix=loadMix()

// A browser can deny audible autoplay for a fresh visit. That is temporary.
// Only the sound button sets a preference for future visits.
export function soundtrack(state,duration){
 const audio=document.getElementById('narration'),button=document.getElementById('sound')
 const key='strand-lab-muted'
 let muted=false,blocked=false,failed=false,pending=false,serial=0,startAt=0,waitingSince=0
 function attach(src){
   failed=false
   audio.src=src
   paint()
   start()
 }
 firstMix.then(attach)
 try{muted=localStorage.getItem(key)==='1'}catch{}
 const running=()=>state.mode==='film'&&state.playing&&!document.hidden
 function paint(){
   const off=muted||blocked||failed
   const name=failed?'Retry sound':off?'Enable sound':'Mute sound'
   button.setAttribute('aria-label',name);button.title=name
   button.dataset.sound=failed?'failed':blocked?'blocked':muted?'off':'on'
   button.innerHTML=icon(off?'silent':'volume')+(blocked||failed?'<span>'+name+'</span>':'')
 }
 function halt(){
   serial++;pending=false
   if(!audio.paused)audio.pause()
 }
 function align(){
   startAt=Math.min(state.time,duration-.004)
   if(audio.readyState>0&&Math.abs(audio.currentTime-startAt)>.012)audio.currentTime=startAt
 }
 function start(){
   if(!audio.src||muted||blocked||failed||pending||!running()||!audio.paused)return
   const n=++serial
   pending=true;waitingSince=performance.now();align()
   audio.playbackRate=state.rate
   audio.play().then(()=>{
     if(serial!==n)return
     pending=false
     if(!running()||muted){halt();return}
     if(!audio.seeking&&Math.abs(audio.currentTime-state.time)>.3)align()
   }).catch(e=>{
     if(serial!==n)return
     pending=false
     if(e.name==='AbortError')return
     blocked=e.name==='NotAllowedError'
     failed=!blocked
     paint()
   })
 }
 button.addEventListener('click',()=>{
   muted=!(muted||blocked||failed)
   try{localStorage.setItem(key,muted?'1':'0')}catch{}
   if(failed){audio.src=mixURL;audio.load()}
   blocked=failed=false
   if(muted)halt()
   else{
     state.playing=true
     start()
   }
   paint()
 })
 // Try inside the actual user activation, including on iOS. Ignore a mute
 // click and preserve the user's explicit choice through navigation.
 function gesture(e){
   if(button.contains(e.target)||muted||!running())return
   if(blocked){blocked=false;paint()}
   start()
 }
 document.addEventListener('pointerup',e=>{if(e.target.id==='stage')gesture(e)})
 document.addEventListener('click',gesture)
 document.addEventListener('keydown',gesture)
 document.addEventListener('visibilitychange',()=>document.hidden?halt():start())
 audio.addEventListener('error',()=>{
   halt()
   // Some versions of WebKit decode MPEG audio only from a direct URL.
   if(audio.src.startsWith('blob:')){
     URL.revokeObjectURL(audio.src)
     attach(mixURL)
   }else{failed=true;paint()}
 })
 audio.addEventListener('loadedmetadata',()=>{
   if(!pending)align()
   else if(startAt>.01&&Math.abs(audio.currentTime-startAt)>.03)audio.currentTime=startAt
 })
 paint()
 return function tick(){
   if(!running()||muted){
     if(pending||!audio.paused)halt()
     if(state.seek)align()
     return
   }
   if(state.seek)align()
   if(audio.playbackRate!==state.rate)audio.playbackRate=state.rate
   start()
   // Do not pull the playhead away from its requested position while native
   // playback starts. Denied autoplay continues silently on display time.
   if(pending&&!state.seek&&performance.now()-waitingSince<1800)state.time=startAt
   if(!pending&&!blocked&&!failed&&!audio.paused&&!state.seek&&!audio.seeking&&audio.readyState>=2){
     state.time=Math.min(duration-.001,audio.currentTime)
   }
 }
}
