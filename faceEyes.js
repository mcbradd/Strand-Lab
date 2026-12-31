import * as THREE from 'three'

const lids = [
  [[33,246,161,160,159,158,157,173,133], [33,7,163,144,145,153,154,155,133]],
  [[263,466,388,387,386,385,384,398,362], [263,249,390,373,374,380,381,382,362]]
]

// In a close-up under the ring light, the exposed lower-left iris goes
// from [80,61,42] at .53R to [129,107,66] at .66R, with a muted outer
// annulus. Fit those bands in linear light, removing the captured shadow.
// The fine tissue and occluded arc are synthesized independently per eye.
function pigment(seed) {
  const w = 1024, h = 128
  const fleck = seed===83 ? .604 : .676
  const fleckDepth = seed===83 ? .62 : .24
  const data = new Uint8Array(w * h * 4)
  const rand = () => (seed = Math.imul(seed,1664525) + 1013904223 >>> 0) / 4294967296
  const { lerp, smoothstep, clamp } = THREE.MathUtils
  function noise(n) {
    const row = Float32Array.from({length:n}, () => rand()*2-1)
    return t => {
      const x=t*n, i=Math.floor(x), f=x-i
      return lerp(row[i & (n-1)], row[(i+1) & (n-1)], f*f*(3-2*f))
    }
  }
  const [sector,ridge,bundles,threads,fine,shade] = [16,64,128,256,512,32].map(noise)
  const bell = x => Math.exp(-x*x)
  for (let x=0;x<w;x++) {
    const t=(x+.5)/w, a=t*Math.PI*2
    const flare=.485+.053*sector(t)+.031*ridge(t)+.017*bundles(t)
    const gold=clamp(.49-.31*Math.cos(a)+.32*sector(t)+.19*shade(t),0,1)
    for (let y=0;y<h;y++) {
      const r=(y+.5)/h, i=4*(y*w+x)
      const v=t+.0026*Math.sin(21*a+6*r)+.0018*Math.cos(13*a-8*r)+.001*Math.sin(32*r+8*a)
      const cloud=bundles(v), line=threads(v+.0009*Math.cos(25*r-28*a))
      const spoke=fine(v+.0012*Math.sin(14*r+35*a))
      const crypt=bell((r-flare+.01)/.063)*smoothstep(-.17,.58,cloud+.5*line)
      const fringe=bell((r-flare-.057)/.023)
      const folds=bell((r-.797-.012*ridge(t)-.026*sector(t))/.012)
      const tissue=1+.144*cloud+.15*line+.15*spoke+.093*shade(t)+.15*(rand()-.5)
      const spot=bell((t-fleck-.025*(r-.472))/.017)*bell((r-.472)/.072)
      const density=tissue*(1-.58*crypt+.18*fringe-.16*folds)*(1-fleckDepth*spot)
      const core=smoothstep(r,flare-.098,flare+.123)
      const outer=smoothstep(r,.65+.031*cloud,.91)
      const rim=1-.63*smoothstep(r,.814+.023*ridge(t),.955)
      // Warm stroma, olive outer fibers and a deep umber pupillary ruff.
      const channel=(inner,amber,olive,edge)=>Math.round(255*clamp(
        density*rim*lerp(lerp(inner,lerp(olive,amber,gold),core),edge,outer),0,1))
      data[i]=channel(.116,.301,.198,.155)
      data[i+1]=channel(.066,.187,.155,.122)
      data[i+2]=channel(.048,.080,.092,.099)
      data[i+3]=255
    }
  }
  const texture = new THREE.DataTexture(data,w,h,THREE.RGBAFormat)
  texture.wrapS = THREE.RepeatWrapping
  texture.generateMipmaps = true
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.needsUpdate = true
  return texture
}

const vertexShader = `
varying vec3 local;
varying vec3 viewRay;
varying vec2 lid;
void main(){
  local = position;
  lid = uv;
  vec4 eye = modelViewMatrix * vec4(position,1.);
  viewRay = -eye.xyz * mat3(modelViewMatrix);
  gl_Position = projectionMatrix * eye;
}`

const fragmentShader = `
uniform vec3 center, gaze, key, frontLight, windowLight;
uniform sampler2D fibers;
uniform float style, opening, pupilSize;
varying vec3 local, viewRay;
varying vec2 lid;
void main(){
  vec3 V = normalize(viewRay);
  vec3 unit = normalize(local-center);
  vec3 side = normalize(cross(vec3(0,1,0),gaze));
  vec3 up = cross(gaze,side);
  vec2 xy = vec2(dot(unit,side),dot(unit,up))*1.5;
  float radial = length(xy);
  float bulge = 1. - smoothstep(.28,.78,radial);
  vec3 N = normalize(unit + (side*xy.x + up*xy.y)*bulge*.69);
  // Refracted view ray intersects a shallow iris plane behind the corneal apex.
  vec3 ray = refract(-V,N,1./1.376);
  float depth = max(0.,1.5*dot(unit,gaze)-1.30);
  vec3 inset = ray * depth / max(.25,-dot(ray,gaze));
  vec2 iris = xy + vec2(dot(inset,side),dot(inset,up));
  float r = length(iris)/.61;
  float theta = atan(iris.y,iris.x) / 6.283185;
  // Use angular derivatives independent of the polar seam.
  vec2 tangent = vec2(-iris.y,iris.x) / max(.001,6.283185*dot(iris,iris));
  vec2 dx = vec2(dot(tangent,dFdx(iris)),dFdx(r));
  vec2 dy = vec2(dot(tangent,dFdy(iris)),dFdy(r));
  // Stretch the colored iris between the changing pupil and the fixed limbus.
  float stretch=.665/(1.-pupilSize);
  float contracted=.335+(r-pupilSize)*stretch;
  dx.y*=stretch;
  dy.y*=stretch;
  vec3 hazel=textureGrad(fibers,vec2(theta,contracted),dx,dy).rgb;
  float aa = max(.017,fwidth(r)*.64);
  hazel = mix(vec3(.008,.008,.016),hazel,smoothstep(pupilSize-aa,pupilSize+aa,r));
  float white = smoothstep(.936-aa,1.073+aa,r);
  float corner = smoothstep(.58,1.,lid.x);
  float temple = 1.-smoothstep(.0,.28,lid.x);
  vec3 sclera = mix(vec3(.397,.337,.31),vec3(.306,.093,.082),corner*.88+temple*.48);
  sclera *= .98+.025*sin(14.*local.y+11.*sin(6.*local.x));
  sclera *= 1.-.27*exp(-10.*max(r-.97,0.));
  sclera *= .68+.32*max(dot(N,V),0.);
  float phase = 97.*local.y+4.*sin(8.*local.x)+sin(27.*local.x);
  float vessels = sin(phase)*(1.-smoothstep(.5,2.,fwidth(phase)));
  sclera *= 1.-vec3(.06,.33,.31)*smoothstep(.97,1.,vessels)*(corner+temple);
  vec3 color = mix(hazel,sclera,white);
  float shadow = (1.-.70*exp(-3.3*(1.-lid.y)))*(1.-.54*exp(-5.*lid.y));
  shadow *= 1.-.33*(temple+corner);
  // Light scattered through the cornea fills the lower iris. The upper lid
  // casts a broader penumbra on the inset iris than on the exposed sclera.
  float diffuse=.46+.49*max(dot(N,key),0.);
  float irisLight=(.55+.45*shadow)*(.46+.42*diffuse);
  irisLight*=1.-.65*smoothstep(.26,.95,lid.y);
  color *= mix(irisLight,shadow*diffuse,white);
  color *= 1.-.17*smoothstep(.56,.97,r)*(1.-white);
  float upper = smoothstep(.78,1.,lid.y);
  float lower = 1.-smoothstep(.0,.21,lid.y);
  color = mix(color,vec3(.061,.021,.018),upper*.94);
  color = mix(color,vec3(.242,.091,.073),lower*.84);
  color = mix(color,vec3(.21,.064,.051),smoothstep(.8,1.,lid.x));
  float spec = max(0., dot(N,normalize(V+key)));
  vec3 reflected = reflect(-V,N);
  // The close-up shows a small annular catchlight. Integrate its width over
  // the pixel footprint so a subpixel ring fades to a stable bright point.
  float separationAngle=length(reflected-key);
  float footprint=min(.28,.55*fwidth(separationAngle));
  float lineWidth=.035+footprint;
  float ring=(separationAngle-.124)/lineWidth;
  float glint=exp(-ring*ring)*(.099/lineWidth)+.042*pow(spec,90.);
  vec3 softbox = frontLight;
  vec3 separation = reflected-softbox;
  float fill = .20*exp(-dot(separation*vec3(7.5,18.,7.5),separation*vec3(7.5,18.,7.5)));
  // A second far window catches the cornea as the face turns away from the key.
  vec3 windowDelta = (reflected-windowLight)*vec3(8.,17.,8.);
  fill += .11*exp(-dot(windowDelta,windowDelta));
  float tear = lid.y-.095;
  float meniscus = exp(-460.*tear*tear);
  float reflection = .049*pow(max(0.,dot(reflected,normalize(vec3(.3,.46,.8)))),9.);
  color += vec3(1.,.96,.89)*(glint+fill+reflection+meniscus*(.022+.11*spec*spec))*(1.-upper);
  color = mix(vec3(.066,.024,.021),color,smoothstep(.14,.31,opening));
  if(style>0.) color = vec3(.48)*(.5+.55*max(dot(N,key),0.));
  gl_FragColor = vec4(color,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

function surface(head, side, high) {
  const columns = high ? 64 : 32
  const rows = high ? 16 : 10
  const geometry = new THREE.BufferGeometry()
  const count = (columns+1)*(rows+1)
  const points = new THREE.BufferAttribute(new Float32Array(3*count),3)
  const uv = new THREE.BufferAttribute(new Float32Array(2*count),2)
  const index = []
  for (let j=0;j<=rows;j++) {
    for (let i=0;i<=columns;i++) {
      const a = j*(columns+1)+i
      uv.setXY(a,i/columns,j/rows)
      if (i<columns && j<rows) index.push(a,a+1,a+columns+1,a+1,a+columns+2,a+columns+1)
    }
  }
  geometry.setIndex(index)
  geometry.setAttribute('position',points)
  geometry.setAttribute('uv',uv)
  const center = new THREE.Vector3(side ? 3.15 : -3.15,0,-1.5)
  const gaze = new THREE.Vector3()
  const key = new THREE.Vector3()
  const material = new THREE.ShaderMaterial({
    vertexShader, fragmentShader, side:THREE.DoubleSide,
    uniforms:{ windowLight:{value:new THREE.Vector3()}, frontLight:{value:new THREE.Vector3()}, center:{value:center}, gaze:{value:gaze}, key:{value:key},
      pupilSize:{value:.335},fibers:{value:pigment(83+side)}, style:{value:0}, opening:{value:0} }
  })
  const mesh = new THREE.Mesh(geometry,material)
  mesh.frustumCulled = false
  head.add(mesh)
  const lashes = new THREE.BufferGeometry()
  const lashCount = high ? 90 : 54
  const tips = new THREE.BufferAttribute(new Float32Array(lashCount*5*3),3)
  const strips = []
  for (let i=0;i<lashCount;i++) {
    const a = i*5
    strips.push(a,a+1,a+2,a+1,a+3,a+2,a+2,a+3,a+4)
  }
  lashes.setIndex(strips)
  lashes.setAttribute('position',tips)
  const fringe = new THREE.Mesh(lashes,new THREE.MeshBasicMaterial({color:0x291914,side:THREE.DoubleSide}))
  fringe.frustumCulled = false
  head.add(fringe)
  const lo = new THREE.Vector3(), hi = new THREE.Vector3(), p = new THREE.Vector3()
  function sample(source, curve, t, out) {
    const segment = Math.min(7,Math.floor(t*8))
    const a = curve[segment]*3, b = curve[segment+1]*3
    return out.fromArray(source,a).lerp(p.fromArray(source,b),8*t-segment)
  }
  return (source,state,light,orientation) => {
    material.uniforms.frontLight.value.set(-.21,.27,.94).normalize().applyQuaternion(orientation)
    material.uniforms.windowLight.value.set(.16,-.056,.982).normalize().applyQuaternion(orientation)
    key.copy(light)
    material.uniforms.style.value = state.view === 'beauty' ? 0 : 1
    material.wireframe = state.view === 'wire'
    fringe.visible = state.view === 'beauty'
    gaze.fromArray(source,(468+side*5)*3).sub(center)
    gaze.z = Math.sqrt(Math.max(.55,2.25-gaze.x*gaze.x-gaze.y*gaze.y))
    gaze.normalize()
    material.uniforms.pupilSize.value=(state.pupil??4.1)/12.2
    if(state.look && state.eyeTarget){
      p.copy(state.eyeTarget).applyQuaternion(orientation).sub(center).normalize()
      const visible=THREE.MathUtils.smoothstep(p.z,.12,.74)
      p.z=Math.max(.52,p.z)
      p.x=THREE.MathUtils.clamp(p.x/p.z,-.39,.39)
      p.y=THREE.MathUtils.clamp(p.y/p.z,-.21,.19)
      p.z=1
      gaze.lerp(p.normalize(),visible).normalize()
    }
    material.uniforms.opening.value = source[lids[side][0][4]*3+1]-source[lids[side][1][4]*3+1]
    for (let i=0;i<=columns;i++) {
      sample(source,lids[side][0],i/columns,hi)
      sample(source,lids[side][1],i/columns,lo)
      for (let j=0;j<=rows;j++) {
        const t = j/rows
        p.copy(lo).lerp(hi,t)
        // Keep the actual opening watertight at its linear boundary.
        const dx = p.x-center.x
        const z = center.z+Math.sqrt(Math.max(0,2.25-dx*dx-p.y*p.y))
        const irisDistance = Math.hypot(dx-1.5*gaze.x,p.y-1.5*gaze.y)
        const bulge = .073*(1-THREE.MathUtils.smoothstep(irisDistance,0,.72))
        p.z += Math.max(0,z+bulge-p.z)*4*t*(1-t)
        points.setXYZ(j*(columns+1)+i,p.x,p.y,p.z)
      }
    }
    for (let i=0;i<lashCount;i++) {
      const lower = i >= lashCount*.87
      const t = (lower ? (i/lashCount-.87)*6.24 : i/lashCount*.996)+.008*Math.sin(i*7.9)
      sample(source,lids[side][lower ? 1 : 0],.035+t,hi)
      const len = (.13+.22*Math.sin(t*3.14))*(1+.23*Math.sin(i*91.3))*(lower ? .32 : 1)
      const fan = (t-.61+.06*Math.sin(i*8))*len*(side ? -1 : 1)
      const open = THREE.MathUtils.smoothstep(material.uniforms.opening.value,.04,.58)
      const lift = lower ? -.44 : THREE.MathUtils.lerp(-.5,.22,open)
      const width = lower ? .003 : .014
      const a = i*5
      tips.setXYZ(a,hi.x-width,hi.y,hi.z)
      tips.setXYZ(a+1,hi.x+width,hi.y,hi.z)
      tips.setXYZ(a+2,hi.x+fan*.5-width*.59,hi.y+len*lift*.21,hi.z+len*.53)
      tips.setXYZ(a+3,hi.x+fan*.5+width*.59,hi.y+len*lift*.21,hi.z+len*.53)
      tips.setXYZ(a+4,hi.x+fan,hi.y+len*lift,hi.z+len)
    }
    points.needsUpdate = tips.needsUpdate = true
  }
}

export function createEyes({head,tier}) {
  const eyes = [surface(head,0,tier==='high'),surface(head,1,tier==='high')]
  const light = new THREE.Vector3()
  const orientation = new THREE.Quaternion()
  let key
  return { update(positions,state) {
    if (!key) head.parent?.traverse(node => {
      if (node.isDirectionalLight && (!key || node.intensity>key.intensity)) key = node
    })
    if (key) light.copy(key.position).sub(key.target.position)
    else light.set(6,5,5)
    light.applyQuaternion(head.getWorldQuaternion(orientation).invert()).normalize()
    for (const eye of eyes) eye(positions,state,light,orientation)
  }}
}
