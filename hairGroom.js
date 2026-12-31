// Crown and nape in head-local centimetres. Angles start at the forehead.
// Opening and brush timing come from the original film. The later orbit and
// stills guide the nape, side volumes, part and warm, lightened lengths.
// The depth of overlapping locks and motion between views are inferred.
import * as THREE from 'three'
const {sin,cos,sqrt,abs,PI,min,max} = Math
const V = THREE.Vector3
const rad = PI / 180
const R = new V(7.65,10.6,9.5)
const center = new V(0,0,-7)
const line = [[0,6.49],[12,6.52],[25,6.58],[38,6.63],[47,6.47],[53,5.87],[58,4.95],[61,4.01],[67,3.27],[74,2.53],[80,1.57],[84,.31],[86,-1.58],[91,-1.66],[95,-.46],[99,.39],[107,.86],[119,.92],[125,.1],[130,-2.68],[136,-4.18],[154,-5.42],[180,-5.65]]
export const mix=(a,b,t)=>a+(b-a)*t
export const sat=x=>min(1,max(0,x))
export function ease(a,b,x) { const t=sat((x-a)/(b-a)); return t*t*(3-2*t) }
function boundary(phi) {
  const angle=abs(phi/rad)
  for(let k=1;k<line.length;k++){
    const [b,v]=line[k], [a,u]=line[k-1]
    if(angle<=b+1e-4) return mix(u,v,(angle-a)/(b-a))+.041*sin(11*phi)+.031*sin(29*phi)-.045*cos(15*phi)
  }
  return -5.65
}
function scalp(phi,y) {
  const t=sqrt(max(0,1-(y/R.y)**2))
  return new V(R.x*t*sin(phi), y, R.z*t*cos(phi)-7)
}
function normal(p){return p.clone().sub(center).divide(R).divide(R).normalize()}

// Tuck a dark, continuous undercoat behind the sparse perimeter. The exposed
// hairline itself comes from independent roots with varying lengths.
export function undercoat() {
  const points=[], ids=[], tint=[], cols=228, rows=35
  for(let i=0;i<=cols;i++){
    const a=(i/cols*2-1)*PI
    for(let j=0;j<=rows;j++){
      const clipper=ease(1.42,1.51,abs(a))*ease(1.74,1.6,abs(a))
      const y0=boundary(a)-.13+.04*sin(90*a)-.12*clipper
      const side=ease(.52,1.07,abs(a))*ease(1.75,1.33,abs(a))
      const p=scalp(a+Math.sign(a)*.039*side*(1-clipper)*ease(9,0,j),mix(y0,10.6,sin(j/rows*PI*.5)))
      p.addScaledVector(normal(p),.018+.06*ease(0,5,j)+.105*clipper*ease(6,0,j))
      points.push(...p.toArray())
      const b=1+.13*sin(42*a+j*.3)+.18*sin(87*a+j*.47)
      tint.push((.037+.022*clipper)*b,(.026+.018*clipper)*b,(.019+.018*clipper)*b,(1-.33*clipper)*ease(0,1.32,(p.y-y0)/(1+ease(4,6,y0)*.32)))
      if(i && j) {
        const n=i*(rows+1)+j
        ids.push(n-rows-2,n-1,n,n-rows-2,n,n-rows-1)
      }
    }
  }
  const g=new THREE.BufferGeometry()
  g.setAttribute('position',new THREE.Float32BufferAttribute(points,3))
  g.setAttribute('color',new THREE.Float32BufferAttribute(tint,4))
  g.setIndex(ids);g.computeVertexNormals()
  const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,transparent:true,depthWrite:false,roughness:.97,side:THREE.DoubleSide}))
  m.name='Undercoat';return m
}
function cubic(points,samples) {
  const spline=new THREE.CatmullRomCurve3(points)
  spline.arcLengthDivisions=45
  return spline.getSpacedPoints(samples)
}
function lengthen(points, length) {
  const last=points.length-1, gap=points[last].distanceTo(points[last-1])
  let sum=0
  for(let i=1;i<=last;i++) {
    const d=points[i].distanceTo(points[i-1])
    if(sum+d>length){
      points[i].lerp(points[i-1],1-(length-sum)/d)
      points.length=i+1
      return points
    }
    sum+=d
  }
  points[last].addScaledVector(points[last].clone().sub(points[last-1]),min(.56,(length-sum)/gap))
  return points
}

// Elevate the pompadour over the crown then follow the falling occiput.
// Shorter temporal and nape layers follow the skull toward the collar.
function sweep(g,n) {
  const {root,top,length,phase,lift,lock}=g
  const p=root.clone().sub(center).divide(R)
  const side=Math.sign(p.x), front=ease(-.46,.55,p.z)
  const toward=new V(-p.x*.35,-.89+1.49*ease(-.22,.36,p.z)*ease(.65,.91,abs(p.x)),-1.2)
  if(p.z<0) toward.z+=-1.35*p.z
  const axis=toward.addScaledVector(p,-p.dot(toward)).normalize()
  const start=Math.atan2(p.z,p.y)
  const out=[]
  for(let i=0;i<=n;i++) {
    const t=i/n, u=t*length
    const a=u/10.35, b=start-u/(11.85-.88*abs(p.x))
    const q=p.clone().multiplyScalar(cos(a)).addScaledVector(axis,sin(a))
    const x=p.x*(1-.13*t)-(.28+.094*lock)*sin(PI*t)*front+.044*sin(6*t+phase)*t
    const d=sqrt(max(0,1-x*x))
    q.lerp(new V(x,d*cos(b),d*sin(b)),top).normalize()
    const rise=1-Math.exp(-u*.4)
    const volume=mix(.36+.16*lift,.45+.78*front+.48*lift,top)
    const wave=.096*sin(7*t+phase)+.17*sin(9*t+.44*lock)*front
    const depth=rise*(volume*(1-.48*t)+wave)
    if(g.temple>.25) {
      const elevated=ease(-.52,2.34,root.y)
      const arc=Math.atan2(p.x,p.z)+side*(u/9.3)*(.075+.87*elevated)
      const y=root.y+u*(elevated*.97-.35+.19*lock)
      const lateral=scalp(arc,y).sub(center).divide(R)
      q.lerp(lateral,ease(.25,.91,g.temple)).normalize()
    }
    const pos=q.clone().multiply(R).add(center)
    pos.addScaledVector(normal(pos),depth)
    pos.x+=side*.11*sin(t*6.2+phase)*rise
    out.push(pos)
  }
  return out
}

// Construct arched temple locks by length. Front sections peel forward on
// the left stroke. Higher sections fall behind them toward the sideburns.
function drape(g,n,sign) {
  const {root,phase,length,lift,lock}=g, x=root.x*sign
  const z=root.z, front=ease(-8,.4,z)
  // Keep clumps from neighbouring follicles together as they leave the
  // ridge. Different lengths and curl phase expose the lighter underlayers.
  const lane=Math.floor((root.z+.46*x)*.97)
  const bend=sin(lane*4.4+.2), spiral=cos(lane*2.23), short=sin(lane*1.75)
  const wave=ease(-.5,3.5,x)*front
  const vy=10.41-.049*x*x+.59*lift+.85*front-1.42*wave+.49*bend
  const ridge=max(x+1.15,3.99+.52*x)
  const outer=8.68+.65*lift+.41*front+.22*sin(phase)+.68*bend-1.18*wave
  const falling=outer+.46+.51*lock+.69*spiral+1.08*wave
  const dz=-.92+.46*sin(phase)+1.36*front+2.51*wave+.87*spiral
  const points=[root,
    new V(sign*(x+1+.37*lock),mix(root.y,vy,.56)+.43,z-.48+1.16*wave),
    new V(sign*ridge,max(vy,root.y+.93),z+dz-.87+.55*wave),
    new V(sign*outer,6.57+.51*lift-.94*wave+.28*short,z+dz-.31+.25*bend),
    new V(sign*falling,2.88+.71*lift+.78*short,z+dz+.62*front-.9*spiral),
    new V(sign*(outer+.37+.66*cos(phase)+1.08*lock+1.25*short),-.57+.72*lock+.49*bend,z+dz+1.36*lock-.82*spiral),
    new V(sign*(outer-.44+.78*lock+.73*bend),-6.4,z+dz-1.4+cos(phase))]
  return cubic(lengthen(points,length+1.34*lock+1.57*short+.91*cos(phase)-1.87*wave),n)
}
function cross(g,n,sign) {
  // Sweep diagonally across the parietal ridge before the tips fall down.
  const {root,phase,length,lift,lock}=g,x=root.x*sign,z=root.z
  const crest=11.15+.64*lift-.048*x*x
  const bend=7.35+.67*lift+.49*lock
  const pts=[root,new V(sign*(x+.83+.29*lock),mix(root.y,crest,.64)+.28,z-1.49+.32*lock),
    new V(sign*(x*.64+2.87+.41*lock),crest+.32*lock,z-4.84-.76*lock),
    new V(sign*bend,8.4+.68*lift,z-8.23+.93*cos(phase)),
    new V(sign*(bend+1.43),4+.9*lock,z-10.15+.68*sin(phase)),
    new V(sign*(bend+.33),-3.6,z-11.3+1.1*sin(phase))]
  return cubic(lengthen(pts,length),n)
}
// Follow the short layer into the neck. The lowest strands gather in two
// loose points, while the heavier occipital layer turns back up above them.
function napeLayer(g,n) {
  const {root,phase,lock,lift}=g
  const x=root.x, y=root.y
  const angle=Math.atan2(x,-root.z-7)
  const bend=sin(x*1.41+root.z*.55)
  const extent=3.28+1.28*ease(1,-4,y)+.91*lock+.84*cos(phase)
  const end=max(-10.93+4.49*abs(angle)+.45*bend,y-extent)
  const points=[]
  for(let i=0;i<=n;i++){
    const t=i/n,h=mix(y,end,t)
    const gather=ease(-4.5,-9.42,h)
    const a=angle*(1-.24*t)+(.132*bend+.069*lift)*sin(PI*t)+.075*gather*sin(x*.7+phase*.14)+.11*sin(4.48*t)*t
    const r=max(.0,1-(h/10.6)**2)
    const radial=max(sqrt(r)*9.5,6.31+1.16*gather)+(.39+.16*lift+.11*sin(phase+6*t))*sin(t*2.13)
    const w=max(7.65*sqrt(r),5.71)+.25*sin(3*t)
    points.push(i===0?root.clone():new V(w*sin(a),h+.15*sin(7*t)*t,-7-radial*cos(a)))
  }
  return points
}
function mantle(g,n) {
  const {root,phase,lock,lift}=g
  const side=Math.sign(root.x)||1, a=Math.atan2(root.x,-root.z-7)
  const layer=Math.floor((root.x+.3*root.z)*.72)
  const turn=sin(layer*2.19+.34),wave=cos(layer*1.61+1.4)
  const anchor=mix(a,side*.57,.19)
  const h=root.y
  const length=h+4.45+1.32*turn+.66*lock-1.84*abs(a)
  const pts=[]
  for(let i=0;i<=n;i++) {
    const t=i/n, s=sin(PI*t)
    const y=h-t*length+.35*sin(4.8*t)*t+1.44*ease(.72,1,t)*t
    const arch=t*(2-t)
    const angle=mix(a,anchor,t)+arch*(.27*sin(6.4*t+turn*1.92)+.111*lock+.137*wave)
    const d=sqrt(max(.001,1-(y/10.6)**2))
    const volume=arch*(1.42+.68*lift+.37*wave+.35*sin(6.48*t+phase))+.51*s-.87*ease(.74,1,t)
    const x=(7.65*d+volume)*sin(angle),z=-7-(9.5*d+volume)*cos(angle)-arch*1.38
    pts.push(i===0?root.clone():new V(x,y,z))
  }
  return pts
}
// The top has a low winding part. The long left section rolls toward the
// temple. The shorter opposite section turns behind the ear before curling.
function release(g,n,sign) {
  const {root,phase,lock,lift}=g,x=root.x*sign,z=root.z
  const near=sign<0,front=ease(-6.12,-.1,z)
  const layer=Math.floor((z+.37*x)*.87+.33)
  const wave=sin(2.16*layer+1.24), curl=cos(3.53*layer+.3)
  const v=.72*wave+.31*lift
  const arch=near?10.3:9.87
  const first=max(root.y+.51,arch-.073*x*x+.48*lift+.41*wave)
  const outer=(near?7.46:6.72)+.43*v+.28*lock
  const sweepBack=mix(-14.88,near?-5.56:-9.6,front)+1.04*curl+.74*lift
  const drop=mix(-2.67,near?-1.42:-2.18,front)+1.43*wave+.81*lock
  const points=[root,
    new V(sign*(x-.37+.51*lock),mix(root.y,first,.58),z-1.49+.53*wave),
    new V(sign*max(x+.31,3.37+.42*x),first+.21*lift,mix(z-2.78,sweepBack,.21)+.74*curl),
    new V(sign*(5.91+.42*lift+.49*wave),7.26+.79*curl+.41*lock,mix(z-3.17,sweepBack,.42)+1.01*lock),
    new V(sign*outer,4.88+.84*v+.58*lock,sweepBack+1.2+1.04*lock+.57*sin(phase)),
    new V(sign*(outer+(near?1.01:1.27)+.36*wave+.32*curl),2.33+.76*curl,sweepBack-.61+.79*v),
    new V(sign*(outer+(near?1.44:2.52)-.52*curl),drop,sweepBack-2.13+.86*lock),
    new V(sign*(outer+(near?.79:2.47)+.69*lock),drop+.29+.48*wave,sweepBack-3.42+.75*sin(phase))]
  const arc=cubic(lengthen(points,(near?21.45:23.81)+2.33*wave+1.51*lock+1.31*lift-2.75*(1-front)),n)
  for(let i=1;i<=n;i++){
    const p=arc[i],w=sin(i/n*PI*.83),angle=i/n*9.6+wave*2.8+curl
    p.x+=w*(.33*sin(angle)+.28*lock)
    p.z+=w*(.47*cos(angle)+.14*lift)
    p.y+=w*.31*sin(angle+1.32)
    // Comb tips inward at the back of the ear. Free extrapolation of the
    // final spline tangent would send a few clusters out behind the head.
    const tail=ease(.62,1,i/n),rear=ease(-10,-17,p.z)
    const arcLimit=9.61-.68*rear-1.51*rear*rear
    const excess=max(0,abs(p.x)-arcLimit)
    p.x-=sign*excess*tail
    p.z+=max(0,-p.z-15.42)*tail*.87
    p.y-=tail*(.87+.95*wave+.72*curl+.45*lock)
    if(near){
      const tuck=ease(0,3.6,x)*ease(2,5,p.y)*ease(9.4,6,p.y)
      p.z-=1.37*tuck
      p.x+=.44*tuck
    }
    // Front sections loop above the helix before dropping behind it.
    // Only scattered fine wisps reach across its leading edge.
    const u=i/n
    const lockWidth=sat(1.05+.42*lock+.2*cos(phase))
    const passage=ease(.34,.81,u)*lockWidth
    const arcZ=mix(near?-7.35:-9.78,near?-14.18:-14.43,ease(.5,.94,u))
    const behind=near?.82:.84
    p.z=mix(p.z,arcZ+.67*wave+.48*lock,passage*behind)
    const tipY=near?.84+1.23*curl:-1.01+1.47*wave
    p.y=mix(p.y,mix(4.42+.51*wave,tipY,ease(.53,.97,u)),passage*.66)
    if(near && x>2.91){
      const hook=ease(2.91,4.8,x)*ease(.13,.32,u)
      p.y+=hook*(1.26+.64*curl+.83*sin(u*8))
      p.z-=hook*.72
    }
    const frontDrop=near?.83:.97
    p.x+=sign*passage*frontDrop*(.23+.39*wave+.34*lift)
    p.x-=sign*ease(-12.63,-16.35,p.z)*ease(.68,1,u)*.93
    if(near){
      const loose=ease(1.6,-1.26,x+.33*lock)*ease(.41,.95,u)
      p.y-=loose*2.04
      p.z+=loose*1.39
      p.x-=loose*.82
    }
  }
  return arc
}
// Distinct warm locks cross the crown or follow the rear rather than
// appearing as isolated golden flecks scattered across the whole hairstyle.
function highlight(g,n,band) {
  const {root,phase,lock,lift}=g
  const x=root.x,z=root.z,v=lift*.56+.2*cos(phase)
  if(band===3) {
    return cubic([root,
      new V(x-.08,10.55+v,z-2.33),
      new V(-3.4+.32*lock,11.78+v,-6.74+.39*lock),
      new V(-5.42+.47*lock,10.42+v,-8.94+.66*lift),
      new V(-6.81+.43*lock,8.93+v,-10.7+.62*lift),
      new V(-8.13+.31*lift,6.92+.74*lift,-11.85+.65*lock),
      new V(-8.47+.43*lock,5.49+lift,-11.66+lock),
      new V(-8.81+.48*lock,4.65+.74*lift,-9.8+.75*lock)],n)
  }
  const track=band===1?4.9:2.33,angle=band===1?.65:.31
  const t=track+.79*lock+.56*sin(phase)
  const curl=.61*lock+.48*sin(phase)+.07
  return cubic([root,
    new V(x+.42,11.45-.79*angle+v,z-1.76),
    new V(track*.73+v,10.64-1.54*angle+v,-11.27+.37*lock),
    new V(t+.34*curl,8.33-1.14*angle+v,-14.45+1.44*angle+v),
    new V(t-.37*curl,5.71+.74*lift,-17.05+1.95*angle-v),
    new V(t+.12*curl,2.93+.75*lock,-18.83+2.63*angle-v),
    new V(t+.67*curl,1.24+.79*lock+.68*lift,-18.79+2.51*angle-.61*lock),
    new V(t-.34*curl,.33+1.14*lift-.69*lock,-18.71+2.74*angle-.61*cos(phase))],n)
}

export function grow(count,segments) {
  let seed=928331
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const guides=[], shapes=Array.from({length:6},()=>new Float32Array(count*(segments+1)*3))
  const width=Math.sqrt(1300/count)
  for(let k=0;k<count;k++) {
    // Low discrepancy distribution, plus extra fine rooted rows across the front.
    const a=((k*.618033988749895)%1*2-1)*PI
    const concentrated=k%5===0, edge=k%7===2, extra=k%8===4
    const clip=extra&&k%16===4
    const border=k%12===7||(extra&&!clip)
    const az=extra?Math.sign(a)*(clip?1.484+.137*rand():1.228+.473*rand()):concentrated?a*.325:a
    const phi=border?Math.sign(a)*(.932+.57*((k*.35355339)%1)):az
    const y0=boundary(phi)
    const seedY=mix(y0,10.6,extra?rand()*.39:edge?rand()*.078:((k*.41421356237+.31)%1))+(rand()-.5)*.41
    const y=border?max(.76,y0+.24+.28*sin(k*1.182)):clip?1.48+1.13*cos(k*.37):abs(phi)>1.34&&abs(phi)<1.88?max(.44,seedY):seedY
    const root=scalp(phi,min(10.58,y+.52*ease(1.34,1.48,abs(phi))*ease(1.88,1.65,abs(phi))*ease(1.8,-.5,y)))
    const top=ease(3.2,6.3,y)*ease(-11.15,-6.4,root.z)
    const temple=ease(.75,1.29,abs(phi))*ease(2.42,1.89,abs(phi))*ease(7,2,y)
    const front=ease(-10,0,root.z)
    const phase=rand()*6.283, lock=sin(2.47*root.x+.54*root.z)
    const lift=(rand()-.5)*.94+.37*lock+.16*sin(root.z*3.1)
    const nape=ease(-5.2,1.5,y)
    let length=max(.68,mix((1.4+4.64*nape)*(1-.72*temple)+rand()*.69,13.6+7*front,top)+rand()*1.68-.76-1.13*temple*ease(1.46,-.56,y))
    const rear=ease(-10.16,-13.06,root.z),low=ease(1.97,-1.53,y)
    const gold=Math.cos(phase)>.61&&root.z< -2&&root.z> -7.57&&y>7.37
    const band=!gold?0:root.x>2.15&&root.x<4.3?1:root.x>0&&root.x<1.94?2:root.x<-.2&&root.x>-3.1?3:0
    // Local pigment follows the root, including on locks that cross the part.
    const hairline=ease(1.82,.06,y-y0)*front
    const silver=(.037+.123*temple+.04*front+.128*hairline+.067*ease(7,4,y)*front+.034*lock)*(1-.57*rear)
    const cropped=max(temple,low*rear,border?.91:0,clip?1:0)
    if(rear>0) length=mix(length,mix(y+8.2,5.97,low),rear)
    if(band)length=max(length,19.87)
    if(clip)length=y+1.92
    if(border)length=3.13+.69*lift+.75*lock
    const group={root,top,phase,lift,length,lock,silver,front,temple,band,rear,clip,cropped,hairline,
      width:width*(edge?.39:concentrated?.53:.67)*(.77+rand()*.42)*(1-temple*.39)*(band?.41:clip?.31:border?.52:1),
      brightness:.82+rand()*.34+.17*lock,part:.92+.74*sin(root.z*.39)+.34*sin(phase)}
    guides.push(group)
    const base=sweep(group,segments)
    if(clip){
      for(let i=1;i<=segments;i++){
        const t=i/segments,ratio=ease(1.485,1.625,abs(phi))
        const h=mix(root.y,-1.78+.94*ratio+.29*sin(phase)+.19*lift,t)
        const a=mix(abs(phi),1.556+.056*(ratio-.5)+.028*lift,t)
        const q=scalp(Math.sign(phi)*(a+.045*sin(PI*t)+.013*t*lock+.019*sin(phase+t*3.8)*t),h)
        base[i]=q.addScaledVector(normal(q),.12*sin(PI*t)+.01)
      }
    }
    if(border){
      for(let i=1;i<=segments;i++){
        const t=i/segments,h=root.y+t*(.49+.47*lift+.48*lock)+.22*sin(PI*t)
        const q=scalp(phi+Math.sign(phi)*(t*length*.153),h)
        base[i]=q.addScaledVector(normal(q),.17*sin(PI*t)+.06*t)
      }
    }
    if(rear>0){
      const cropped=napeLayer(group,segments),heavy=mantle(group,segments)
      for(let i=0;i<=segments;i++)base[i].lerp(heavy[i].lerp(cropped[i],low),rear)
    }
    let relaxed=base
    if(top>.02&&!border){
      const sign=root.x>group.part-.41?1:-1
      relaxed=release(group,segments,sign)
      const fwd=ease(-7,-1,root.z)
      const divide=ease(.09,2.96,abs(root.x-group.part+.41))
      const drapeAmount=top*ease(-9.88,-5,root.z)*mix(.13,1,divide)*mix(.83,1,fwd)
      for(let i=0;i<=segments;i++) relaxed[i].lerp(base[i],1-drapeAmount)
    }
    if(band){
      const light=highlight(group,segments,band)
      relaxed=light
      if(band!==3) for(let i=0;i<=segments;i++)base[i].lerp(light[i],.83)
    }
    const poses=top>.01&&!border?[base,cross(group,segments,-1),drape(group,segments,-1),cross(group,segments,1),drape(group,segments,1)]:[base,base,base,base,base]
    poses.push(relaxed)
    for(let j=0;j<poses.length;j++) for(let i=0;i<=segments;i++){
      const p=poses[j][i]
      if(j&&j<5) p.lerp(base[i],1-top*ease(-8.4,-3,root.z))
      if(j===5&&i&&top>.15){
        p.y+=1.12*ease(4,10.7,p.y)*ease(-1,-6,p.z)*ease(0,.32,i/segments)
        p.z-=1.72*ease(-10.4,-17.1,p.z)*ease(.14,.84,i/segments)
      }
      p.toArray(shapes[j],(k*(segments+1)+i)*3)
    }
  }
  return {guides,shapes,rand}
}
