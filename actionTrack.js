// Frame numbers are the edit clock at 30 Hz. Azimuth, angle from forehead
// around the crown, and twist describe the local tangent frame. Heights
// and obscured depth are inferred from the head envelope in centimeters.
import * as THREE from 'three'

const V = THREE.Vector3
const rad = Math.PI / 180
// [frame, side°, arc°, twist°, clearance, x offset, y offset, z offset, curl]
const paths = {
  back: [[0,0,32,-2],[.35,0,63,1],[.71,0,110,0],[.9,0,137,4,.1],[1,0,148,6,.58]],
  side: [[0,19,37,-21],[.36,28,62,-15],[.7,42,99,-11],[.9,46,132,-12,.04],[1,48,146,-12,.47]],
  right: [[0,28,36,-26],[.36,40,54,-22],[.72,57,83,-17],[1,63,115,-17,.6]],
  left: [[0,-33,37,43],[.34,-51,58,39],[.68,-61,90,43],[1,-64,128,55,.75]],
  draw: [[0,-5,37,20],[.28,-21,39,25,.1,0,0,.6],[.68,-32,33,27,.5,-2.5,0,1.75],[1,-27,22,27,.65,-6,-2,1.75]],
  lift: [[0,-2,32,-55,0,-1.35,-.38,.32,0],[.27,-6,49,-53,0,-1.4,-.5,.18,.65],[.56,-4,70,-44,.43,-1.94,-.6,.34,1],[.8,1,81,-33,1.22,-2.6,-.5,.99,1],[.91,4,80,-25,3.03,-1.2,0,1.4,.98],[1,8,69,-12,7,0,0,1,.48]],
  flick: [[0,16,35,-38,0,0,0,0,0],[.34,27,54,-18,0,0,0,0,.78],[.7,45,59,-8,.42,1,0,0,.87],[1,53,52,-6,4,2,0,0,0]],
  rake: [[0,-5,33,-47,0,-.8,0,0,.22],[.32,-8,54,-51,.25,-1.4,-.71,0,.91],[.6,-3,88,-29,0,-1.3,-.54,0,.56],[1,14,140,17,1.2,0,0,0,.05]]
}

// start, end, pass, bias across the part, twist adjustment
export const strokes = [
  [211,221,'draw',3,1], [235,247,'back',4], [259,284,'side',-10,10],
  [299,311,'back',-12,12], [331,341,'left',10,2],
  [372,385,'left',-2,16], [394,402,'left',-6,15],
  [418,431,'right'], [441,455,'right',-2,-6], [469,480,'back',3],
  [493,501,'draw',-4,10], [510,520,'draw',2,16], [530,540,'draw',1,-3],
  [552,568,'side'], [581,594,'right',-7,-4],
  [611,622,'left',9,-6], [632,645,'left',-6,17],
  [654,669,'left',0,5], [681,695,'left',7,-4],
  [714,724,'draw',2,11], [741,753,'back',-6], [765,781,'back',5,-3],
  [794,806,'right',4,-9], [822,831,'draw',-6,-12],
  [843,855,'back',0,5], [869,879,'draw',-2,-4],
  [941,962,'lift'], [975,995,'lift',-4,1], [1007,1021,'flick'], [1034,1057,'rake']
]

// The paddle continues moving as the ends slip free. These last touch
// frames were checked against the guide envelope, including tip splay.
const release=new Map([[211,216],[235,245],[259,281],[469,479],[765,780],[843,854],[418,430],[441,453],[552,566],[581,592],[794,804],[493,496],[510,518],[530,538],
  [714,718],[822,825],[869,873],[1007,1019],[941,961],[975,994],[1034,1055]])
// Additional stand-off over the full forelock, measured on return passes.
const offset=new Map([[235,.43],[299,.68],[331,.53],[611,2.08],[530,.39],[632,1.25],[741,.84],[843,.49]])
function key(f,a,b,c,h=0,x=0,y=0,z=0,curl=0) {
  return [f,a,b,c,h,x,y,z,curl]
}
const tracks = [
  [key(191,-42,-22,45,19,-8,-18,4),key(201,-28,15,39,12,-4,-8,1),key(207,3,12,24,7,.64,-1,1)],
  [key(927,53,2,-30,15,6,-17,0),key(936,31,18,-28,7,1,-3,1)]
]
for(let i=0;i<strokes.length;i++){
  const [start,end,name,across=0,twist=0] = strokes[i]
  const hand=start>900
  const t=tracks[+hand]
  const p=paths[name].map(([u,a,b,c,h=0,...rest])=>{
    const clearance=(offset.get(start)||0)*(u===0?.44:u===1?.47:1)
    // The first, slicker pass has less bulk to support the paddle after
    // it crosses the crown. Ease into the tighter rear contour.
    const contour=start===235?.87*THREE.MathUtils.smoothstep(u,.39,.84):0
    const releaseLift=start===469&&u===1?.16:0
    return key(start+(end-start)*u,a+across,b,c+twist,h+clearance-contour+releaseLift,...rest)
  })
  if(i>0 && start!==941) {
    const [f,a,b,c] = t.at(-1)
    const gap=start-f
    // Lift clear for recovery. Keep the handle on the same side of the
    // head all the way through the rotating return stroke.
    if(hand){
      t.push(key(f+gap*.39,39,42,-3,10,2,0,4),key(start-3,17,25,-24,5,0,-2,2))
    }else if(gap>23){
      t.push(key(f+6,-69,63,52,7,0,-4),key(f+12,-68,38,48,14,-6,-11),
             key(start-11,-60,31,50,15,-5,-8),key(start-5,p[0][1]-12,29,p[0][3],7))
    }else{
      const down=name==='draw', lastDraw=strokes[i-1][2]==='draw'
      t.push(key(f+gap*.38, lastDraw?-29:a*.57, lastDraw?38:92, c*.67, gap>12?6:4, lastDraw?-3:0,0,lastDraw?2:0))
      if(gap>7) t.push(key(start-Math.min(4,gap*.29),p[0][1]-5,down?20:40,p[0][3],gap>13?9:6,0,down?-3:0,1))
    }
  }
  t.push(...p)
}
tracks[0].push(key(886,-29,8,34,9,-5,-5),key(897,-38,-10,47,15,-7,-16))
tracks[1].push(key(1062,63,119,19,7,3,-5),key(1072,69,62,-1,15,3,-19))

// Unequal key intervals. Monotonic cubic interpolation avoids overshoot
// of clearance at the inflection between a pass and its recovery.
function tangent(a,b,c,j) {
  const s=(b[j]-a[j])/(b[0]-a[0]), u=(c[j]-b[j])/(c[0]-b[0])
  return s*u>0? 2*s*u/(s+u):0
}
export function sampleAction(time) {
  const f=time*30, hand=f>910
  const list=tracks[+hand]
  if(f<list[0][0] || f>list.at(-1)[0]) return null
  let i=1
  while(list[i][0]<f)i++
  const l=list[i-1], r=list[i], gap=r[0]-l[0], u=(f-l[0])/gap
  const [,a,b,c,h,dx,dy,dz,curl]=l.map((v,j)=>{
    const m=i>1?tangent(list[i-2],l,r,j):0
    const n=i<list.length-1?tangent(l,r,list[i+1],j):0
    return v+(r[j]-v)*u*u*(3-2*u)+gap*u*(1-u)*((1-u)*m-u*n)
  })
  const ca=Math.cos(a*rad),sa=Math.sin(a*rad),cb=Math.cos(b*rad),sb=Math.sin(b*rad)
  const n=new V(sa,ca*sb,ca*cb)
  const point=new V(n.x*8.42+dx,n.y*11.35+dy,n.z*10.08-7.55+dz)
  // Brush normal is the gradient of the scalp ellipsoid.
  n.divide(new V(8.42,11.35,10.08)).normalize()
  point.addScaledVector(n,h)
  const x=new V().crossVectors(new V(0,cb,-sb),n).normalize().applyAxisAngle(n,c*rad)
  const y=new V().crossVectors(n,x)
  const basis=new THREE.Matrix4().makeBasis(x,y,n)
  return {point,rotation:new THREE.Quaternion().setFromRotationMatrix(basis),hand,curl}
}

// The strands can slip between pins, but must not travel through the
// solid cushion. Test the guide position in the instantaneous paddle frame.
// Feather the perimeter and release, and never push roots into the scalp.
function cushion({point,rotation},pressure) {
  const m=new THREE.Matrix4().makeRotationFromQuaternion(rotation).elements
  return (data,id)=>{
    const x=data[id]-point.x,y=data[id+1]-point.y,z=data[id+2]-point.z
    const depth=x*m[8]+y*m[9]+z*m[10]-2.05
    if(depth<=0||depth>2.95)return
    const u=Math.abs(x*m[0]+y*m[1]+z*m[2]),v=Math.abs(x*m[4]+y*m[5]+z*m[6])
    const inside=Math.min(6.3-u,4-v)
    if(inside<=0)return
    const push=pressure*depth*THREE.MathUtils.smoothstep(inside,0,.63)
    const px=data[id]-m[8]*push,py=data[id+1]-m[9]*push,pz=data[id+2]-m[10]*push
    if(px*px/58.5225+py*py/112.36+(pz+7)**2/90.25<1.11)return
    data[id]=px;data[id+1]=py;data[id+2]=pz
  }
}

// On these returns the outer fibers reach the cushion just before the
// pins begin to pull. Repel them without advancing the recorded stroke.
const earlyCushion=new Set([611,741,843])
export function sampleContact(time, pose=sampleAction(time)) {
  if(!pose) return null
  const frame=time*30
  const hit=strokes.find(([start,end])=>frame>=start-(earlyCushion.has(start)?1.75:0)-1e-6 && frame<=(release.get(start)??end)+1e-6)
  if(!hit) return null
  if(frame<hit[0]-1e-6) {
    const pressure=THREE.MathUtils.smoothstep(frame-hit[0],-1.75,-1.25)
    return {point:pose.point.clone(),delta:new V(),radius:5.5,resolve:cushion(pose,pressure)}
  }
  const f0=Math.max(hit[0],frame-.5),f1=Math.min(hit[1],frame+.5)
  const delta=sampleAction(f1/30).point.sub(sampleAction(f0/30).point).multiplyScalar(1/(f1-f0))
  const end=release.get(hit[0])??hit[1]
  const pressure=THREE.MathUtils.smoothstep(Math.min(frame-hit[0],end-frame),0,1)
  const contact={point:pose.point.clone(),delta:delta.multiplyScalar(pressure),radius:pose.hand?4.8:5.5}
  if(!pose.hand)contact.resolve=cushion(pose,THREE.MathUtils.smoothstep(end-frame,0,1))
  return contact
}
