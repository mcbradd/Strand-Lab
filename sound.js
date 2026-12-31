import {icon} from './interface.js?v=0f4484c1357e'

// Load the small mix once. A local blob makes random access work on static
// hosts without byte ranges and keeps later loops off the network.
const mixURL='./assets/film.mp3?v=0f4484c1357e'
function loadMix(){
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
 let muted=false,blocked=false,failed=false,pending=false,serial=0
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
   if(audio.readyState>0)audio.currentTime=Math.min(state.time,duration-.004)
 }
 function start(){
   if(!audio.src||muted||blocked||failed||pending||!running()||!audio.paused)return
   const n=++serial
   pending=true;align()
   audio.playbackRate=state.rate
   audio.play().then(()=>{
     if(serial!==n)return
     pending=false
     if(!running()||muted){halt();return}
     if(Math.abs(audio.currentTime-state.time)>.08)align()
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
 audio.addEventListener('loadedmetadata',align)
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
   // The media clock governs mouth motion during audible playback. While
   // blocked or loading the silent fallback continues on display time.
   if(!pending&&!blocked&&!failed&&!audio.paused&&!state.seek&&!audio.seeking&&audio.readyState>=2){
     state.time=Math.min(duration-.001,audio.currentTime)
   }
 }
}
