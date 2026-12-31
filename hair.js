import * as THREE from 'three'
import {grow,undercoat,ease,sat,mix} from './hairGroom.js?v=0f4484c1357e'
import {fibers} from './hairFiber.js?v=0f4484c1357e'
import {lag} from './hairMotion.js?v=0f4484c1357e'

const profiles={
  high:[1230,24,28,.027],
  medium:[836,19,19,.038],
  low:[539,15,13,.061],
  eco:[352,12,8,.084]
}
const {sin,cos,sqrt,min,max,abs}=Math
const V=THREE.Vector3
// Absolute frame, left sweep, right sweep, split, lift, roughness.
// Strokes travel along each lock, with the ends following the roots.
const keys=[
  [0,.28,.08,.29,0,.03],[203,.28,.08,.29,0,.03],
  [220,.97,.05,.17,.27,.19],[232,.96,.05,.23,0,.15],
  [247,.86,.04,.28,.04,.09],[259,.86,.04,.28,0,.09],
  [280,.69,.13,.42,.01,.05],[299,.73,.12,.43,0,.06],
  [311,.5,.06,.28,.04,.07],[324,.69,.06,.31,0,.07],
  [343,.23,.05,.31,.02,.04],[367,.28,.05,.28,0,.04],
  [386,.14,.09,.31,0,.03],[406,.13,.08,.3,0,.03],
  [435,.21,.21,.79,.02,.03],[454,.25,.26,.84,0,.02],
  [468,.32,.25,.81,0,.02],[483,.28,.14,.57,0,.02],
  [492,.34,.15,.65,0,.02],[503,.91,.19,.86,.13,.14],
  [509,.92,.2,.9,0,.09],[523,.98,.23,.92,.22,.11],
  [528,.94,.2,.96,0,.12],[541,1,.23,.92,.19,.15],
  [551,.97,.19,.85,0,.13],[567,.99,.09,.53,0,.17],
  [584,1,.08,.31,0,.15],[602,.88,.07,.3,0,.13],
  [610,.91,.08,.27,0,.12],[622,.56,.08,.24,.1,.09],
  [631,.69,.07,.21,.03,.11],[645,.35,.07,.27,.03,.09],
  [653,.47,.07,.24,.03,.11],[669,.28,.05,.19,.03,.08],
  [680,.35,.07,.23,.02,.08],[696,.26,.06,.14,.03,.07],
  [712,.38,.08,.31,0,.08],[725,.97,.11,.44,.18,.12],
  [740,.92,.1,.37,0,.12],[754,.58,.11,.42,.04,.08],
  [764,.64,.1,.31,0,.08],[784,.31,.1,.41,0,.06],
  [810,.4,.18,.74,0,.04],[821,.48,.21,.87,0,.06],
  [833,.98,.22,.94,.16,.11],[843,.92,.2,.75,0,.08],
  [856,.36,.15,.55,.07,.05],[868,.51,.13,.42,0,.07],
  [880,.95,.19,.56,.22,.15],[900,.88,.23,.64,.04,.1],
  [937,.87,.29,.8,.01,.08],[951,.54,.21,.55,.53,.47],
  [962,.68,.58,.9,1,.85],[973,.98,.65,.92,.25,1],
  [988,.7,.57,.86,.95,.98],[1001,.94,.69,.92,.31,1],
  [1018,.84,.98,.99,.65,1],[1033,.95,.93,.98,.21,.98],
  [1055,.36,.39,.91,.13,.64],[1071,.72,.77,.97,.04,.59],
  [1091,.88,.67,.95,.09,.6],[1110,.79,.59,.94,.03,.49],
  [1132,.9,.63,.94,.02,.42],[1169,.89,.62,.93,.01,.43]
]
function sample(frame) {
  let i=1
  while(i<keys.length-1 && keys[i][0]<frame)i++
  const a=keys[i-1], b=keys[i], f=ease(a[0],b[0],frame)
  const j=max(0,min(lag.length/3-2,Math.floor(frame*.5)))
  const motion=n=>mix(lag[j*3+n],lag[j*3+n+3],sat(frame*.5-j))*.02
  return {left:mix(a[1],b[1],f),right:mix(a[2],b[2],f),part:mix(a[3],b[3],f),
    lift:mix(a[4],b[4],f),rough:mix(a[5],b[5],f),x:motion(0),y:motion(1),z:motion(2)}
}
// Rear-view and side-view fits use the ear as a fixed reference. The crown
// stays rounded after a pass while the lower ends lie closer to the neck.
const rearPasses=[242,273,306,476,561,748,774,850]
function brushedBack(f){
  let pressure=ease(216,204,f)
  for(const p of rearPasses)pressure=max(pressure,ease(p-2,p+6,f)*ease(p+54,p+29,f))
  return pressure
}
function shadows(N) {
  // Nearest guide envelope in light space, splatted and bilinearly filtered.
  const map=new Float32Array(N*N),right=new V(), up=new V()
  return (data,key) => {
    right.set(key.z,0,-key.x).normalize().multiplyScalar(N/42)
    up.crossVectors(key,right)
    map.fill(-40)
    for(let i=0;i<data.length;i+=12) {
      const x=data[i], y=data[i+1], z=data[i+2]+7
      const a=(x*right.x+z*right.z+N*.5)|0, b=(x*up.x+y*up.y+z*up.z+N*.5)|0
      const h=x*key.x+y*key.y+z*key.z
      if(a>0&&b>0&&a<N-1&&b<N-1){
        const j=a+b*N
        map[j]=max(map[j],h);map[j+1]=max(map[j+1],h)
        map[j+N]=max(map[j+N],h);map[j+N+1]=max(map[j+N+1],h)
      }
    }
    for(let i=0;i<data.length;i+=12){
      const x=data[i],y=data[i+1],z=data[i+2]+7
      const a=x*right.x+z*right.z+N*.5,b=x*up.x+y*up.y+z*up.z+N*.5
      if(a<1||b<1||a>=N-1||b>=N-1)continue
      const j=(a|0)+(b|0)*N
      const d=mix(mix(map[j],map[j+1],a%1),mix(map[j+N],map[j+N+1],a%1),b%1)
      const depth=max(0,d-(x*key.x+y*key.y+z*key.z)-.22)
      data[i+3]*=.18+.82/(1+.73*depth)
    }
  }
}
export async function createHair({head,renderer,tier='high'}) {
  const [size,n,family,diameter]=profiles[tier]||profiles.high
  const {guides,shapes,rand}=grow(size,n)
  const count=(n+1)*size
  const data=new Float32Array(count*12), drag=new Float32Array(count*3)
  const gl=renderer.getContext(),msaa=gl.getParameter(gl.SAMPLES)>1
  const {mesh,uniforms:u,paths,count:total}=fibers(data,guides,n,family,diameter,rand,msaa)
  const springs=new Float32Array(count*3),velocity=new Float32Array(count*3)
  const local=new Float32Array(count*3)
  for(let j=0;j<size;j++)for(let i=0;i<=n;i++){
    const cur=(j*(n+1)+i)*3,t=i/n,g=guides[j]
    local[cur]=sin(g.phase+t*6.78)
    local[cur+1]=cos(g.phase+t*5.22)
    local[cur+2]=1-.54*ease(.14,.93,t)+.157*sin(8*t+g.phase)*t
  }
  const cap=undercoat()
  head.add(mesh,cap)
  const shade=shadows(tier==='eco'?30:tier==='low'?42:66)
  // Two bending modes propagate the nod from roots to tips. Their targets
  // are head-local gravity. Interpolate along an arc over the crown so the
  // ends travel outside the skull when the head comes back up.
  const bend=new Float32Array(4), gravity=new V()
  let clock=0,lastMode='',lastKey='',touched=false
  const inv=new THREE.Quaternion(), key=new V(), first=new V(), tangent=new V(), up=new V(0,1,0)
  function update(s) {
    const film=s.mode!=='play',contact=film?null:s.contact, wind=s.wind||0,wet=s.wet||0
    const dt=min(.05,s.dt||0),acc=film?null:s.inertia
    const guideMode=s.view==='guides'
    cap.visible=!guideMode && s.view!=='wire'
    mesh.geometry.instanceCount=guideMode?size:total
    u.guides.value=+guideMode
    u.clay.value=+(s.view==='clay')
    u.heightPx.value=renderer.domElement.height
    u.wet.value=wet
    if(s.reset || s.mode!==lastMode) {
      drag.fill(0);springs.fill(0);velocity.fill(0);bend.fill(0);clock=0;touched=false;lastKey=''
    }
    lastMode=s.mode
    clock+=dt
    const k=[s.time,s.lightAngle,wet,wind,film].join('/')
    if(k===lastKey&&!contact&&!touched&&!wind&&!acc)return
    lastKey=k
    const time=s.time, f=30*time
    const motion=Array.from({length:n+1},(_,i)=>sample(f-4.25*i/n))
    const brush=film?s.brush:null
    const settled=ease(1047,1103,f)
    const pressed=brushedBack(f)
    const base=shapes[0]
    u.roughness.value=motion[0].rough
    u.key.value.set(6,5,5).applyAxisAngle(up,s.lightAngle||0).normalize()
    key.copy(u.key.value).applyQuaternion(inv.copy(head.quaternion).invert())
    const tossing=!film&&(s.flip!=null || bend.some(v=>abs(v)>.0001))
    if(tossing){
      gravity.set(0,-1,0).applyQuaternion(inv)
      const target=ease(.04,.77,gravity.z)*ease(.02,.65,s.pitch||0)
      const count=max(1,Math.ceil(dt*120)),step=dt/count
      for(let h=0;h<count;h++){
        bend[1]+=step*(155*(target-bend[0])-(19+wet*4)*bend[1])
        bend[0]+=step*bend[1]
        bend[3]+=step*(91*(bend[0]-bend[2])-(13+wet*6)*bend[3])
        bend[2]+=step*bend[3]
      }
    }
    const breeze=film?time:clock
    // The fingers trap a tuft, carry its middle upward, then let the
    // unconstrained ends fan to the left. Profile after release is inferred.
    const ruffle=f>937&&f<1010
    const rake=f<972?f-941:f-975
    const pick=ruffle?ease(5,17,rake)*ease(31,20,rake):0
    const tear=ruffle?ease(16,23,rake)*ease(31,23,rake):0
    // The second lift turns through the crown and releases toward screen
    // right, with a short, delayed fall over the forehead.
    const flick=ease(984,994,f)*ease(1016,1005,f)
    const arc=ease(985,998,f),fall=ease(997,1006,f)
    const strength=s.strength??.65
    let active=false
    for(let j=0;j<size;j++){
      const g=guides[j], {phase,lift,top,root}=g
      const start=j*(n+1)
      const right=ease(g.part-1.2,g.part+1.2,root.x)
      const scale=.35+.65*top
      const length=g.length,phaseSine=sin(phase)
      const loose=tossing?top*ease(-9,-4.2,root.z)*ease(7,15,length):0
      const grip=pick*top*ease(-5.36,-1,root.z)*ease(4.58,1.42,abs(root.x+1.22+phaseSine*.43))
      const eject=flick*top*ease(-6.6,-1.68,root.z)*ease(5.94,2.31,abs(root.x-.28+.57*phaseSine))
      for(let i=0;i<=n;i++){
        const t=i/n,m=motion[i],cur=(start+i)*3,id=cur*4
        const part=right*m.part
        const L=sat(m.left*(1-part)+m.rough*.081*phaseSine+.063*g.lock*m.left)
        const R=sat(m.right*part*(1+.112*g.lock))
        const a=min(1,L*2), b=max(0,L*2-1), c=min(1,R*2), d=max(0,R*2-1)
        const w=(1-a)*(1-c),w1=(a-b)*(1-R*.7),w2=b,w3=(c-d)*(1-L*.7),w4=d
        const norm=1/(w+w1+w2+w3+w4)
        const A=shapes[1],B=shapes[2],C=shapes[3],D=shapes[4]
        let x=(base[cur]*w+A[cur]*w1+B[cur]*w2+C[cur]*w3+D[cur]*w4)*norm
        let y=(base[cur+1]*w+A[cur+1]*w1+B[cur+1]*w2+C[cur+1]*w3+D[cur+1]*w4)*norm
        let z=(base[cur+2]*w+A[cur+2]*w1+B[cur+2]*w2+C[cur+2]*w3+D[cur+2]*w4)*norm
        if(settled>0){
          const amount=settled*(.97-.085*ease(1126,1164,f))
          x=mix(x,shapes[5][cur],amount)
          y=mix(y,shapes[5][cur+1],amount)
          z=mix(z,shapes[5][cur+2],amount)
        }
        const free=t*scale*(.42+.58*t),vol=top*t*(2-t)
        const scrunch=m.rough*vol*(1-.49*settled)
        const k1=local[cur],k2=local[cur+1]
        x+=m.x*free+scrunch*(k1+lift)+m.lift*vol*(2.1*phaseSine-x*.18)
        y+=m.y*free+scrunch*(k2+lift*.66)+m.lift*vol*(3.2+1.56*lift)-wet*free*1.9
        z+=m.z*free+scrunch*(.89*k1+.2)+m.lift*vol*(2.41+1.19*k2)
        if(grip>0){
          const reach=ease(0,.55,t),tip=ease(.32,1,t)
          const spacing=g.lock+phaseSine*.73
          const flare=tear*(1+lift*.36)
          const peak=mix(12.8,16.34,ease(11,20,rake))
          x=mix(x,-.5+.21*root.x+.76*spacing+tip*(-6.32-3.61*flare+2.12*k1)-1.82*flare,grip*reach)
          y=mix(y,peak+.75*lift+tip*(.96+1.58*k2-3.07*flare)+1.23*flare*spacing+1.49*sin(tip*3.14159),grip*reach)
          z=mix(z,-.86+root.z*.34+k1+tip*(1.4+1.43*k1)+1.1*flare,grip*reach)
        }
        if(eject>0){
          const tail=ease(.19,1,t),splay=g.lock+.69*k1
          const drift=eject*ease(0,.49,t)
          const fling=mix(-5.94,14.01,arc)-7.26*fall
          const bx=.78+.42*root.x+fling*tail+splay*(.81+1.82*tail)
          const by=12.61+2.66*k2*tail+(5.79-7.91*fall-4.04*arc)*tail-.59*fall+1.35*lift
          const bz=-2.96+.47*root.z+3.07*tail+5.52*fall+1.58*g.lock+.69*k1
          x=mix(x,bx,drift);y=mix(y,by,drift);z=mix(z,bz,drift)
        }
        if(i&&loose>0) {
          const turn=loose*sat(mix(bend[0],bend[2],ease(0,.86,t))-.055*phaseSine*abs(bend[3]))
          const distance=length*t*(.92+.085*g.lock+.07*phaseSine)
          const fold=ease(0,9,distance)
          const u=distance*(.51+.34*fold)
          const wave=sin(phase+6*t)+g.lock+sin(root.x*2.2+root.z*.6+9*t)
          const splay=phaseSine*.22+g.lock*.32
          const dx=root.x+u*(root.x*.031+splay*.26)+wave*t
          const dy=root.y+distance*(.58-.58*fold)-max(0,distance-8)*(.51-.116*splay)+t*wave
          const dz=root.z+u+t*(.55*wave+.8*lift)
          x=mix(x,dx,turn)
          y=mix(y,dy,turn)+4*turn*(1-turn)*min(10,distance*.76)
          z=mix(z,dz,turn)
        }
        let ax=0,ay=0,az=0
        if(wind>0){
          const force=wind*free*(1-.58*wet)
          const gust=breeze*3.5-t*2.1+root.z*.15
          ax=force*(4.4+2.2*sin(gust)+.66*sin(phase+breeze*7))
          ay=force*(2.4+1.75*cos(gust*.86)+sin(phase+t*5+breeze*5))
          az=force*(1.22*cos(gust)-.97)
          if(film){x+=ax;y+=ay;z+=az}
        }
        if(i&&z< -11.8&&y<9.5&&y> -6.3){
          const back=ease(-11.8,-16,z)*ease(0,.38,t)
          const pack=ease(-6.3,-3.7,y)*ease(.1,-1.9,y)
          const round=ease(-.3,4.1,y)*ease(9.5,6,y)
          z+=back*((.53+1.08*pressed)*pack-(2.57-.35*pressed)*round)
        }
        if(brush){
          const p=brush.point,v=brush.delta
          const dx=x-p.x,dy=y-p.y,dz=z-p.z
          const atten=sat(1-(dx*dx+dy*dy+dz*dz)/(brush.radius*brush.radius))
          const weight=atten*atten*ease(0,.21,t)*min(.76,1.15/max(.1,sqrt(v.x*v.x+v.y*v.y+v.z*v.z)))
          x+=v.x*weight;y+=v.y*weight;z+=v.z*weight
        }
        if(i&&!film && (contact || touched || wind || acc)) {
          const relax=1-dt*(.028+.015*wet)
          let X=drag[cur]*relax,Y=drag[cur+1]*relax,Z=drag[cur+2]*relax
          // Keep the combed rest shape, and solve elastic displacement about
          // that shape separately. Damped stretch and adjacent-node bending
          // act on the transient channel, substepped to keep gusts stable.
          let dx0=springs[cur],dy0=springs[cur+1],dz0=springs[cur+2]
          let vx=velocity[cur],vy=velocity[cur+1],vz=velocity[cur+2]
          const sub=Math.max(1,Math.ceil(dt*90)),step=dt/sub
          const rigidity=(127+56*(1-top)+29*(1-t))*(1-.28*wet)
          if(acc) {
            // Base excitation around the eye-centre pivot, -alpha cross p.
            const q=.7*free*(1-.16*wet)/rigidity
            ax+=q*(acc.z*y-acc.y*z)
            ay+=q*(acc.x*z-acc.z*x)
            az+=q*(acc.y*x-acc.x*y)
          }
          const damp=1/(1+step*(6.7+4*wet+1.75*(1-t)))
          const next=i===n?cur:cur+3
          const adjX=springs[cur-3]+springs[next],adjY=springs[cur-2]+springs[next+1],adjZ=springs[cur-1]+springs[next+2]
          for(let s=0;s<sub;s++){
            vx=(vx+step*(rigidity*(ax-dx0)+109*(adjX-2*dx0)))*damp
            vy=(vy+step*(rigidity*(ay-dy0)+109*(adjY-2*dy0)))*damp
            vz=(vz+step*(rigidity*(az-dz0)+109*(adjZ-2*dz0)))*damp
            dx0+=vx*step;dy0+=vy*step;dz0+=vz*step
          }
          if(contact){
            const p=contact.point,v=contact.delta
            const dx=x+X+dx0-p.x,dy=y+Y+dy0-p.y,dz=z+Z+dz0-p.z
            const factor=sat(1-(dx*dx+dy*dy+dz*dz)/((4+strength*3)**2))
            const k=factor*factor*(.18+1.7*strength)*ease(0,.21,t)*scale
            if(s.tool==='comb'){
              X+=k*v.x;Y+=k*v.y;Z+=k*v.z
            } else if(s.tool==='lift'){
              dx0+=k*v.x;dy0+=k*(v.y+dt*16);dz0+=k*v.z
              const grip=1-sat(.8*k)
              vx*=grip;vy*=grip;vz*=grip
            } else if(s.tool==='wind'){
              vx+=k*(v.x*9+dt*415);vy+=k*(v.y*9+dt*184);vz+=k*(v.z*9-dt*85)
            }
          }
          const limiter=min(1,(length*.43*ease(0,.42,t))/sqrt(.000001+X*X+Y*Y+Z*Z))
          x+=(drag[cur]=X*limiter);y+=(drag[cur+1]=Y*limiter);z+=(drag[cur+2]=Z*limiter)
          const range=min(1,(length*.52*ease(0,.48,t))/sqrt(.000001+dx0*dx0+dy0*dy0+dz0*dz0))
          x+=(springs[cur]=dx0*range);y+=(springs[cur+1]=dy0*range);z+=(springs[cur+2]=dz0*range)
          velocity[cur]=vx*range;velocity[cur+1]=vy*range;velocity[cur+2]=vz*range
          if(abs(X)+abs(Y)+abs(Z)+abs(dx0)+abs(dy0)+abs(dz0)+.05*(abs(vx)+abs(vy)+abs(vz))>.007)active=true
        }
        if(i){
          // Limit extension with a pinned root, then project out of scalp.
          const dx=x-data[id-12],dy=y-data[id-11],dz=z-data[id-10]
          const hard=(length/n)*(top*.37+1.12)
          const excess=1-hard/sqrt(dx*dx+dy*dy+dz*dz+.000001)
          if(excess>0){x-=dx*excess;y-=dy*excess;z-=dz*excess}
          const radius=sqrt(x*x/58.5225+y*y/112.36+(z+7)*(z+7)/90.25)
          const margin=1+min(.043,.012*i)*(.53+.47*top)
          if(radius<margin){
            const q=margin/max(radius,.001)
            x*=q;y*=q;z=(z+7)*q-7
          }
        }
        data[id]=x;data[id+1]=y;data[id+2]=z
        if(i&&brush?.resolve)brush.resolve(data,id)
        data[id+3]=.62+.38*ease(0,.26,t)
      }
      for(let i=0;i<=n;i++){
        const id=(start+i)*12,prev=i?id-12:id,next=i===n?id:id+12
        tangent.set(data[next]-data[prev],data[next+1]-data[prev+1],data[next+2]-data[prev+2]).normalize()
        tangent.toArray(data,id+4)
        if(i===0){
          first.set((root.z+7)/9.5,0,-root.x/7.65)
          if(first.lengthSq()<.00001)first.set(1,.2,.3).cross(tangent)
        }
        first.addScaledVector(tangent,-first.dot(tangent)).normalize()
        first.toArray(data,id+8)
        const t=i/n
        data[id+7]=local[(start+i)*3+2]
        data[id+11]=length*.135
      }
    }
    touched=active||tossing
    shade(data,key)
    paths.needsUpdate=true
  }
  function hitTest(ray) {
    const p=ray.origin,v=ray.direction
    let closest=Infinity,best=-1
    // An opaque head blocks hits on the far side, including at the nape.
    const x=p.x/7.65,y=p.y/10.6,z=(p.z+7)/9.5
    const u=v.x/7.65,vv=v.y/10.6,w=v.z/9.5
    const a=u*u+vv*vv+w*w,b=u*x+vv*y+w*z
    const disc=b*b-a*(x*x+y*y+z*z-1)
    if(disc>=0&&b<0)closest=(-b-sqrt(disc))/a+.58
    for(let i=0;i<data.length;i+=12) {
      const x=data[i]-p.x,y=data[i+1]-p.y,z=data[i+2]-p.z
      const t=x*v.x+y*v.y+z*v.z
      if(t<0||t>closest)continue
      const r2=x*x+y*y+z*z-t*t
      if(r2<1.14){closest=t;best=i}
    }
    return best<0?null:new V().fromArray(data,best)
  }
  return {update,hitTest,mesh,guideCount:size,strandCount:total,segments:n}
}
