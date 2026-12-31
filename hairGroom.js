// Crown and nape in head-local centimetres. Angles start at the forehead.
// The reference shows the temples and front. Nape, hidden crown and lengths
// at the back are design inferences. Preserve seed and follicle IDs on seek.
import * as THREE from 'three'
const {sin,cos,sqrt,abs,PI,min,max} = Math
const V = THREE.Vector3
const rad = PI / 180
const R = new V(7.65,10.6,9.5)
const center = new V(0,0,-7)
const line = [[0,6.06],[12,6.16],[25,6.33],[38,6.43],[47,6.22],[53,5.52],[57,4.04],[61,3.05],[66,2.4],[68,1.7],[71,-.8],[74,-1.3],[77,-1.25],[81,.15],[92,.7],[104,.46],[110,-.5],[117,-3],[122,-4.2],[150,-5.35],[180,-5.65]]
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
      const clipper=ease(1.13,1.25,abs(a))*ease(1.53,1.38,abs(a))
      const y0=boundary(a)-.27+.04*sin(90*a)-.65*clipper
      const side=ease(.52,1.07,abs(a))*ease(1.75,1.33,abs(a))
      const p=scalp(a+Math.sign(a)*.039*side*(1-clipper)*ease(9,0,j),mix(y0,10.6,sin(j/rows*PI*.5)))
      p.addScaledVector(normal(p),.018+.06*ease(0,5,j)+.105*clipper*ease(6,0,j))
      points.push(...p.toArray())
      const b=1+.13*sin(42*a+j*.3)+.18*sin(87*a+j*.47)
      tint.push(.037*b,.026*b,.019*b,ease(0,1.32,(p.y-y0)/(1+ease(4,6,y0)*.32)))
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
  points[last].addScaledVector(points[last].clone().sub(points[last-1]),(length-sum)/gap)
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
      const elevated=ease(-.7,2,root.y)
      const arc=Math.atan2(p.x,p.z)+side*(u/9.3)*(.19+.76*elevated)
      const y=root.y+u*(elevated*.6-.38)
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
export function grow(count,segments) {
  let seed=928331
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const guides=[], shapes=Array.from({length:5},()=>new Float32Array(count*(segments+1)*3))
  const width=Math.sqrt(1300/count)
  for(let k=0;k<count;k++) {
    // Low discrepancy distribution, plus extra fine rooted rows across the front.
    const a=((k*.618033988749895)%1*2-1)*PI
    const concentrated=k%5===0, edge=k%7===2, extra=k%8===4
    const phi=extra?Math.sign(a)*(1.077+.31*rand()):concentrated?a*.325:a
    const y0=boundary(phi)
    const y=mix(y0,10.6,extra?rand()*.39:edge?rand()*.078:((k*.41421356237+.31)%1))+(rand()-.5)*.41
    const root=scalp(phi,min(10.58,y+.24*ease(1.1,1.24,abs(phi))*ease(1.55,1.4,abs(phi))*ease(1.8,-.5,y)))
    const top=ease(3.2,6.3,y)*ease(-11.15,-6.4,root.z)
    const temple=ease(.61,1.2,abs(phi))*ease(2.16,1.7,abs(phi))*ease(7,2,y)
    const front=ease(-10,0,root.z)
    const phase=rand()*6.283, lock=sin(2.47*root.x+.54*root.z)
    const lift=(rand()-.5)*.94+.37*lock+.16*sin(root.z*3.1)
    const nape=ease(-5.2,1.5,y)
    const length=max(.68,mix((1.4+4.64*nape)*(1-.72*temple)+rand()*.69,13.6+7*front,top)+rand()*1.68-.76-1.13*temple*ease(1.46,-.56,y))
    const silver=.049+.19*temple+.051*front+.07*ease(7,4,y)*front+.036*lock
    const group={root,top,phase,lift,length,lock,silver,front,temple,
      width:width*(edge?.39:concentrated?.53:.67)*(.77+rand()*.42)*(1-temple*.39),
      brightness:.82+rand()*.34+.17*lock,part:.92+.74*sin(root.z*.39)+.34*sin(phase)}
    guides.push(group)
    const base=sweep(group,segments)
    const poses=top>.01?[base,cross(group,segments,-1),drape(group,segments,-1),cross(group,segments,1),drape(group,segments,1)]:[base,base,base,base,base]
    for(let j=0;j<poses.length;j++) for(let i=0;i<=segments;i++){
      const p=poses[j][i]
      if(j) p.lerp(base[i],1-top*ease(-8.4,-3,root.z))
      p.toArray(shapes[j],(k*(segments+1)+i)*3)
    }
  }
  return {guides,shapes,rand}
}
