const glyphs={
 volume:'M3 9H7L13 4V20L7 15H3ZM16 8Q20 12 16 16M19 5Q25 12 19 19',
 silent:'M3 9H7L13 4V20L7 15H3ZM16 9L22 15M22 9L16 15',
 flip:'M19 13C19 6 12 4 8 9C5 12 7 17 10 18L10 21L16 19L18 15M4 13Q1 5 10 3Q17 1 21 7M17 7H21V3M10 13L11 14M13 16L14 17',
 shake:'M7 6C4 11 5 19 11 20C17 21 19 15 18 8C17 3 10 2 7 6M9 10H10M14 10H15M10 15Q12 17 14 15M3 5Q0 11 3 16M21 5Q24 11 21 16',
 film:'M3 4H21V20H3ZM7 4V20M17 4V20M3 9H7M17 9H21M3 15H7M17 15H21M7 12H17',
 brush:'M4 20C6 17 4 14 9 14L11 16C11 21 7 21 4 20ZM9 14L18 3Q22 1 21 6L11 16',
 layers:'M2 8L12 3L22 8L12 13ZM2 12L12 17L22 12M2 16L12 21L22 16',
 full:'M4 9V4H9M15 4H20V9M20 15V20H15M9 20H4V15',
 close:'M5 5L19 19M19 5L5 19',plus:'M5 12H19M12 5V19',minus:'M5 12H19',
 center:'M9 4H5Q4 4 4 5V9M15 4H19Q20 4 20 5V9M20 15V19Q20 20 19 20H15M9 20H5Q4 20 4 19V15M15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12',
 orbit:'M8 7C-3 9 -1 18 12 18C26 18 25 9 16 7M9 15L12 18L9 21M15 9A3 3 0 1 1 9 9A3 3 0 1 1 15 9',
 comb:'M2 12L11 3L21 13L19 15L10 6M3 11L10 18M5 9L12 16M7 7L14 14M9 5L16 12M2 12L9 19',
 lift:'M3 18Q10 18 12 4M8 8L12 4L15 9M9 20Q15 18 17 11M15 21Q20 19 21 14',
 wind:'M2 8H12C18 8 16 1 12 3L11 4M2 12H19C23 12 23 6 19 7M5 16H14C18 16 18 22 13 21L12 20',
 light:'M17 12A5 5 0 1 1 7 12A5 5 0 1 1 17 12M12 1V3M12 21V23M1 12H3M21 12H23M4 4L5.5 5.5M18.5 18.5L20 20M4 20L5.5 18.5M18.5 5.5L20 4',
 reset:'M3 10A9 9 0 1 1 4 17M3 4V10H9',
 pause:'M6 4H9V20H6ZM15 4H18V20H15Z',start:'M6 4L20 12L6 20Z',arrow:'M4 12H20M13 5L20 12L13 19'
}
export function icon(shape){
 return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+glyphs[shape]+'"/></svg>'
}
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon))
const $=id=>document.getElementById(id)
const chapters=[[0,'Slicked back'],[6.9,'First sweep'],[16.4,'The side part'],[23.4,'Brush back'],[31.3,'Tousle'],[35.3,'Release']]
export function setup(api){
 const {parts,tier,state:s}=api
 const click=(id,fn)=>$(id).addEventListener('click',fn)
 const select=(attr,val)=>document.querySelectorAll('[data-'+attr+']').forEach(b=>b.setAttribute('aria-pressed',b.dataset[attr]===val))
 let prev=-1, label='', wasPlaying=true, beforeDrawer=false, rateIndex=0
 const rates=[1,.5,.25,1.5]
 const hair=parts.hair
 const notes=[
  ['The groom',hair.guideCount.toLocaleString('en-US')+' curves grow from the scalp. The GPU spreads up to '+hair.strandCount.toLocaleString('en-US')+' tapered fibers around them. In Playground, the comb changes their resting shape. Shake the head to see the tips lag behind. Wet locks gather together and settle faster.'],
  ['Light on hair','Move the key light. Each highlight follows the direction of the fiber. The shader estimates a pale surface reflection, a tinted internal reflection and light coming through from behind. Silver strands absorb less light.'],
  ['Skin and expression','MediaPipe follows 478 facial landmarks. Photographs supply skin color. As the light moves, the shader estimates how far each color spreads under a curved patch of skin. Red travels farther. Lower diffusion to see the change along the nose. Roughness controls the width of the highlights.'],
  ['Eyes','Light bends at a curved cornea above a recessed iris. Enlarge the pupils to compress the colored fibers, or turn the key light to move its ring reflection. Follow camera replaces the recorded gaze within a limited arc.'],
  ['Flip and shake','Try Flip in Playground from a side view. As the head tips forward, longer locks bend toward gravity. A spring delays the ends on the way back. Shake drives the same guides with angular acceleration. Add wetness to damp the rebound.'],
  ['Motion and reconstruction','The original 30 fps take sets the clock for 26 strokes and four hand gestures. Tracking bridges 53 uncertain head poses and 79 expression samples. A separate brushing take guides the paddle angle, highlights, and fall of the forelock. Depth and hidden surfaces are estimates. The camera orbits the midpoint between the eyes.'],
  ['Studio and controls','A wide-angle phone sweep supplies the blurred studio colors and indirect light. Screen contents are removed. The panorama rotates with the view and has no positional parallax. Space pauses the film, arrow keys step frames, H restores the front view and Esc closes this panel.']
 ]
 for(const [heading,copy] of notes){
   const el=document.createElement('details'),h=document.createElement('summary'),p=document.createElement('p')
   h.textContent=heading;p.textContent=copy;el.append(h,p);$('notes').append(el)
   if(heading==='Skin and expression'){
     for(const [field,name,initial] of [['scatter','Diffusion',100],['roughness','Roughness',81]]){
       const label=document.createElement('label'),input=document.createElement('input'),readout=document.createElement('output')
       label.className='adjust';label.textContent=name;input.type='range';input.min=field==='roughness'?12:0;input.max=100;input.value=initial;input.id=field
       label.append(input,readout);el.append(label)
       function adjust(){s[field]=Number(input.value)/100;readout.textContent=input.value+'%';range(field)}
       input.oninput=()=>{view('beauty');adjust()};adjust()
     }
   }
   const presets={
     'The groom':['See the guides',()=>view('guides')],
     'Light on hair':['Move light behind',()=>{view('beauty');light(2.04)}],
     'Skin and expression':['Inspect skin',()=>{view('beauty');api.orbit(-.34,.04,29);light(.74)}],
     'Eyes':['Inspect eyes',()=>{view('beauty');api.orbit(0,0,26);light(-.54)}]
   }
   if(heading==='Eyes'){
     const label=document.createElement('label')
     label.className='adjust'
     label.innerHTML='Pupil <input aria-label="Pupil diameter in millimeters" type="range" id="pupil" min="2" max="7" step=".1" value="4.1"><output id="size">4.1 mm</output>'
     el.append(label)
     $('pupil').oninput=()=>{view('beauty');range('pupil');s.pupil=+$('pupil').value;$('size').textContent=s.pupil.toFixed(1)+' mm'}
     range('pupil')
     const b=document.createElement('button')
     b.id='look';b.textContent='Follow camera';b.className='inspect';b.setAttribute('aria-pressed','false')
     b.onclick=()=>{s.look=!s.look;b.setAttribute('aria-pressed',s.look);view('beauty')}
     el.append(b)
   }
   if(presets[heading]){
     const [title,act]=presets[heading]
     const inspect=document.createElement('button');inspect.textContent=title;inspect.className='inspect'
     inspect.onclick=()=>{api.pause();beforeDrawer=false;act()};el.append(inspect)
   }
   el.ontoggle=()=>{if(el.open)for(const item of $('notes').children)if(item!==el)item.open=false}
 }
 $('notes').firstChild.open=true
 $('status').textContent='WebGL 2 · '+tier[0].toUpperCase()+tier.slice(1)+' detail'
 if(!location.search.includes('tier=eco')){
   const economy=document.createElement('a')
   economy.href='?tier=eco';economy.textContent='Load lighter version ↗'
   $('status').parentNode.append(economy)
 }else{
   const auto=document.createElement('a')
   auto.href='./';auto.textContent='Use automatic detail ↗'
   $('status').parentNode.append(auto)
 }
 const help={beauty:'Drag the portrait to orbit. Move the key to compare the skin, eyes and hair under the same light.',guides:'Each visible curve controls a bundle of fibers. Try a stroke in the Playground, then return to Final.',wire:'The moving triangles reveal where the face bends as the expression changes.',clay:'A matte surface emphasizes the shape of the forehead, cheeks and jaw.'}
 function view(v){s.view=v;select('view',v);$('viewHelp').textContent=help[v]}
 document.querySelectorAll('[data-view]').forEach(el=>el.onclick=()=>view(el.dataset.view))
 view('beauty')
 function open(yes){
   $('drawer').hidden=!yes;document.body.classList.toggle('open',yes);$('breakdown').setAttribute('aria-expanded',yes)
   if(yes){beforeDrawer=s.playing;api.pause();$('close').focus()}else{$('breakdown').focus();if(beforeDrawer&&s.mode==='film') s.playing=true}
   api.resize()
 }
 click('breakdown',()=>open($('drawer').hidden));click('close',()=>open(false))
 click('neutral',()=>{
   api.home();view('beauty');light(0)
   $('pupil').value=4.1;$('pupil').oninput();s.look=false;$('look').setAttribute('aria-pressed','false')
   for(const [id,value] of [['scatter',100],['roughness',81]]){$(id).value=value;$(id).oninput()}
 })
 function range(id){
   const r=$(id);r.style.setProperty('--pc',(r.value-r.min)/(r.max-r.min)*100+'%')
 }
 function light(a){
   s.lightAngle=a;const d=Math.round(180*Math.atan2(Math.sin(a),Math.cos(a))/Math.PI)
   $('lightAngle').value=d;$('degrees').textContent=d+'°';range('lightAngle')
 }
 $('lightAngle').oninput=e=>light(e.target.value*Math.PI/180)
 function param(id){s[id]=Number($(id).value)/100;range(id)}
 for(const id of ['wind','wet','strength']){$(id).oninput=()=>param(id);param(id)}
 light(0)
 const tips={comb:'Drag through a lock to comb it. Drag outside the hair to orbit.',lift:'Pull a lock upward and let go.',wind:'Hold on the hair for a gust. Drag to steer it.',light:'Drag sideways to move the key light.',orbit:'Drag to orbit. Pinch or scroll to zoom.'}
 function tool(t){
   s.tool=t;select('tool',t);$('tip').textContent=tips[t]
   $('stage').style.cursor=s.mode==='film'||t==='orbit'?'grab':t==='light'?'ew-resize':'crosshair'
 }
 document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>tool(b.dataset.tool))
 function reset(){s.reset=true;light(0);for(const id of ['wind','wet','strength']){$(id).value=id==='strength'?72:0;param(id)}}
 function mode(next){
   if(next===s.mode)return
   if(next==='play'){wasPlaying=s.playing;api.pause()}else{reset();s.playing=wasPlaying}
   s.mode=next;s.reset=true;document.body.dataset.mode=next;tool('comb')
   for(const id of ['film','play'])$(id).setAttribute('aria-pressed',next===id)
 }
 click('play',()=>mode('play'));click('film',()=>mode('film'));click('reset',reset)
 click('shake',()=>{s.flip=null;s.shake=0})
 click('flip',()=>{s.shake=null;s.flip=0})
 click('home',api.home)
 click('near',()=>api.zoom(.84));click('far',()=>api.zoom(1.19))
 click('toggle',()=>{s.playing=!s.playing})
 click('speed',()=>{rateIndex=(rateIndex+1)%rates.length;s.rate=rates[rateIndex];$('speed').textContent=s.rate+'×'})
 if(!document.fullscreenEnabled)$('full').hidden=true
 click('full',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{$('full').hidden=true}})
 for(const [t,name] of chapters){
   const b=document.createElement('button');b.textContent=name;b.onclick=()=>api.seek(t);$('beats').append(b)
 }
 const r=$('seek')
 r.oninput=()=>{api.pause();api.seek(+r.value)}
 document.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&!$('drawer').hidden) open(false)
   if(e.altKey||e.ctrlKey||e.metaKey||e.target.matches('input,summary,button,a'))return
   if(e.key==='h'||e.key==='H')api.home()
   if(s.mode!=='film')return
   if(e.code==='Space'){e.preventDefault();s.playing=!s.playing}
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){api.pause();api.seek(s.time+(e.key==='ArrowLeft'?-1:1)/30)}
 })
 function display(){
   $('shake').disabled=s.shake!=null
   $('flip').disabled=s.flip!=null
   const i=chapters.findLastIndex(([t])=>s.time>=t)
   if(i!==prev){prev=i;$('number').textContent='0'+(i+1);$('title').textContent=chapters[i][1];Array.from($('beats').children).forEach((b,j)=>b.setAttribute('aria-current',j===i))}
   const current=s.playing?'Pause':'Play'
   if(label!==current){label=current;$('toggle').innerHTML=icon(s.playing?'pause':'start');$('toggle').setAttribute('aria-label',current)}
   if(+r.value!==s.time){r.value=s.time;range('seek')}
   const t='00:'+String(Math.floor(s.time)).padStart(2,'0')
   if($('time').textContent!==t)$('time').textContent=t
 }
 return {display,light}
}
