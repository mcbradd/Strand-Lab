import * as THREE from 'three'

// Instanced tapered strips. Each member keeps its identity in the lock's
// transported frame, even under reverse playback or a camera roll.
const vertexShader=`
  attribute vec4 strand;
  attribute vec4 dye;
  attribute vec4 tone; // honey, cropped, frontal fringe, silver
  uniform sampler2D paths;
  uniform vec3 key;
  uniform float wet;
  uniform float heightPx;
  uniform float diameter;
  uniform float guides;
  uniform float roughness;
  varying vec3 sight;
  varying vec3 tangent;
  varying vec3 pigment;
  varying vec3 light;
  varying vec4 gloss;
  varying vec2 edge;
  void main() {
    int row=int(strand.x);
    int offset=int(position.x)*3;
    vec4 center=texelFetch(paths,ivec2(offset,row),0);
    vec4 direction=texelFetch(paths,ivec2(offset+1,row),0);
    vec4 right=texelFetch(paths,ivec2(offset+2,row),0);
    float t=position.y;
    float f=dye.w;
    vec3 T=direction.xyz;
    vec3 U=right.xyz;
    vec3 B=cross(T,U);
    float wave=f*37.0+ t*(7.0+f*8.1);
    float fly=strand.w;
    float loose=1.0+0.55*roughness;
    float frizz=(.019+.048*t+fly*t*t*.29)*min(1.,right.w*.59)*loose*(1.0-.76*wet);
    float shrink=1.0-wet*.55*smoothstep(.02,.35,t);
    // A short sideburn needs a tighter bundle than a long forelock,
    // including on sparse devices where one strip represents many hairs.
    float gather=direction.w*shrink*mix(.31,1.,smoothstep(.1,.62,right.w));
    vec2 curl=vec2(sin(wave),cos(wave*1.24));
    vec2 disc=strand.yz*gather+frizz*curl;
    float scuff=fly*(.54+.6*t+tone.z*(.36+.56*roughness))*sin(3.14159*t)*min(1.,right.w*.51);
    disc+=scuff*vec2(cos(14.0*f),sin(14.0*f))*(1.0-wet);
    float taper=1.-smoothstep(.58+f*.27,1.,t);
    float shorten=(f-.58)*right.w*t*t;
    vec3 p=center.xyz+(1.0-guides)*(disc.x*U+disc.y*B+shorten*T);
    // Fill the close-cut rows by spreading individual hairs along the skin.
    if(tone.y>.3 && guides<.5) {
      float spread=tone.y*smoothstep(.1,.45,right.w)*(1.-smoothstep(.67,1.1,right.w));
      p.y+=spread*(f-.5)*(.54+1.02*t);
      vec3 q=p+vec3(0.,0.,7.);
      p+=q*spread*max(0.,(1.011+.012*f)/length(q/vec3(7.65,10.6,9.5))-1.);
    }
    if(t<.13 && guides<.5) {
      vec3 q=p+vec3(0.,0.,7.);
      q*=mix((.976+.022*f)/length(q/vec3(7.65,10.6,9.5)),1.,smoothstep(.0,.13,t));
      p=q-vec3(0.,0.,7.);
    }
    vec3 v=(modelViewMatrix*vec4(p,1.)).xyz;
    vec3 Tv=normalize(mat3(modelViewMatrix)*T);
    vec3 D=cross(Tv,v);
    D*=inversesqrt(max(dot(D,D),.0000001));
    float pixelWorld=max(.00001,-2.*v.z/(projectionMatrix[1][1]*heightPx));
    float width=diameter*(.63+.64*f)*(.21+.79*smoothstep(.0,.13,t))*(1.-fly*.35)*taper;
    float radius=max(width*.5,.44*pixelWorld)*(.4+.6*taper);
    float opacity=clamp(width/(2.*radius),.88,1.)*(1.-tone.y*.25*(1.-f)-fly*.23);
    #ifndef COVERAGE
      radius=max(width*.5,.34*pixelWorld)*sqrt(taper);
    #endif
    if(guides>.5){radius=1.0*pixelWorld;opacity=1.;}
    gl_Position=projectionMatrix*vec4(v+D*(position.z*radius),1.);
    sight=-v;
    tangent=normalize(Tv+mat3(modelViewMatrix)*(U*curl.y-B*curl.x)*frizz*.57);
    light=mat3(viewMatrix)*key;
    vec3 N=normalize(mat3(modelViewMatrix)*(p+vec3(0.,0.,7.)));
    float sky=clamp(dot(N,mat3(viewMatrix)*vec3(0.,1.,0.))*.55+.6,0.,1.);
    float direct=clamp(.48+.66*dot(N,light),.05,1.);
    float ao=mix(center.w,max(.38,center.w),smoothstep(11.,17.,-p.z));
    ao=max(ao,.64*(1.-smoothstep(.4,.76,right.w)));
    direct*=1.-.19*tone.y;
    gloss=vec4(sky,direct,ao,f);
    edge=vec2(position.z,opacity*(1.-smoothstep(.76+.17*f,1.,t))*(.19+.81*smoothstep(.0,.044+.08*(1.-f),t)));
    pigment=dye.rgb*mix(vec3(.73,.72,.75),vec3(1.26,1.17,1.06),t)*(1.-.5*wet);
    // Keratin and scatter from the skin soften contrast in the first mm.
    pigment+=vec3(.023,.017,.012)*smoothstep(.51,.96,t)*smoothstep(1.22,2.6,right.w)*(.22+1.15*f);
    // A few fine threads run through to the tip. Adjacent fibres fade sooner.
    float lights=tone.x*smoothstep(.09+.19*f,.38+.17*f,t);
    lights*=1.-.82*smoothstep(.49+.5*f,.93+.34*f,t);
    pigment+=tone.w*tone.z*vec3(.047,.052,.058)*(1.-smoothstep(.06,.47,t))*(1.-.46*wet);
    pigment=mix(pigment,vec3(.69,.408,.196)*(.72+.51*f)*(1.-.46*wet),lights);
    float growth=smoothstep(.0,1.16,t*right.w*7.4);
    pigment+=vec3(.018,.014,.012)*(1.-smoothstep(.37,.68,right.w));
    pigment=mix(vec3(.189,.119,.093)*(.58+.5*f)*(1.-.37*tone.y),pigment,.27+.73*growth);
    if(guides>.5)edge.y=1.;
  }
`

// Longitudinal scattering uses the signed root-to-tip tangent. The cylinder
// lobes are an approximation with broad area lights and local optical depth.
const fragmentShader=`
  varying vec3 sight;
  varying vec3 tangent;
  varying vec3 pigment;
  varying vec3 light;
  varying vec4 gloss;
  varying vec2 edge;
  uniform float wet;
  uniform float clay;
  uniform float guides;
  vec3 fiber(vec3 T, vec3 V, vec3 L, vec3 base, float seed) {
    float i=clamp(dot(T,L),-.999,.999);
    float o=clamp(dot(T,V),-.999,.999);
    float ci=sqrt(1.-i*i), co=sqrt(1.-o*o);
    float phi=clamp((dot(L,V)-i*o)/max(.09,ci*co),-1.,1.);
    float azimuth=.5+.5*phi;
    float longitudinal=(i+o)/(ci+co+.03);
    float r=longitudinal-.091+.051*seed;
    float trt=longitudinal+.126;
    float tt=longitudinal+.035;
    float reflection=exp2(-r*r*(58.+41.*wet))*sqrt(azimuth)*(.077+.084*wet);
    float bounce=exp2(-trt*trt*20.)*(.31+.18*azimuth);
    float through=exp2(-tt*tt*35.)*pow(1.-azimuth,3.)*1.27;
    return ci*(base*(.44+bounce+through)+vec3(reflection));
  }
  void main(){
    vec3 T=normalize(tangent), V=normalize(sight);
    float seed=gloss.w, ao=gloss.z;
    float sky=gloss.x;
    vec3 base=mix(pigment,vec3(.29,.27,.255),clay);
    vec3 key=fiber(T,V,light,base,seed)*gloss.y*vec3(1.1,1.02,.94);
    vec3 rim=fiber(T,V,mat3(viewMatrix)*normalize(vec3(-.58,.71,-.56)),base,seed);
    vec3 fill=fiber(T,V,mat3(viewMatrix)*normalize(vec3(-.75,.27,.64)),base,seed);
    vec3 ambient=(.19+.25*sky)*base*vec3(.97,.99,1.08);
    vec3 color=(ambient+.23*fill+.44*rim)*(.46+.54*ao)+key*ao;
    color=mix(color,mix(vec3(.06,.58,.91),vec3(1.,.61,.12),seed),guides);
    float coverage=edge.y*(1.-.28*smoothstep(.61,1.1,abs(edge.x)));
    #ifndef COVERAGE
      coverage=1.;
    #endif
    gl_FragColor=vec4(color,coverage);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`
export function fibers(data,guides,segments,family,diameter,rand,msaa) {
  const paths=new THREE.DataTexture(data,3*(segments+1),guides.length,THREE.RGBAFormat,THREE.FloatType)
  paths.needsUpdate=true
  const uniforms={paths:{value:paths},key:{value:new THREE.Vector3()},heightPx:{value:1050},
    wet:{value:0},roughness:{value:0},clay:{value:0},guides:{value:0},diameter:{value:diameter}}
  const material=new THREE.ShaderMaterial({vertexShader,fragmentShader,uniforms,
    defines:msaa?{COVERAGE:1}:{},side:THREE.DoubleSide,alphaToCoverage:msaa})
  const geometry=new THREE.InstancedBufferGeometry()
  const pos=[], idx=[]
  for(let i=0;i<=segments;i++){
    pos.push(i,i/segments,-1, i,i/segments,1)
    const j=i*2
    if(i)idx.push(j-2,j-1,j,j-1,j+1,j)
  }
  geometry.setIndex(idx)
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
  const count=family*guides.length, strands=new Float32Array(count*4), dyes=new Float32Array(count*4)
  const tones=new Float32Array(count*4)
  for(let i=0;i<count;i++){
    const k=i%guides.length, g=guides[k]
    const angle=rand()*6.2832
    const radius=Math.sqrt(rand())*g.width
    const loose=rand()<.029?.23+rand()*.75:0
    const fly=loose||((i*47)%103<5?g.hairline*.68:0)
    const silver=rand()<(g.clip?.087:g.silver*(1.-.18*g.hairline))
    const b=g.brightness*(.66+rand()*.65)*(1-.14*g.rear)*(1-.19*g.temple)*(g.clip?1.26:1)
    const separation=Math.abs(Math.sin(i*3.45135+g.phase*2.91))
    // Viewed from behind, the bleached lock is to the left of centre.
    // Its two ribbons overlap when slick and separate when released.
    const main=g.band===1||g.band===2
    const streak=Math.exp(-((g.root.x-5.34)**2)*4.7-((g.root.z+3.92)**2)*.36)
    const ribbon=g.band===1?.48+.39*g.lock:.78+.15*g.lock
    const honey=main?ribbon*(.12+.88*separation**2)
      :(.012+.094*Math.max(0,g.lock)*g.front+.86*streak)*g.top*separation**2
    tones.set([honey,g.cropped,g.hairline,silver?1:0],i*4)
    strands.set([k,radius*Math.cos(angle),radius*Math.sin(angle),fly],i*4)
    dyes.set(silver?[.167*b,.162*b,.16*b,rand()]:[.052*b,.041*b,.038*b,rand()],i*4)
  }
  geometry.setAttribute('strand',new THREE.InstancedBufferAttribute(strands,4))
  geometry.setAttribute('dye',new THREE.InstancedBufferAttribute(dyes,4))
  geometry.setAttribute('tone',new THREE.InstancedBufferAttribute(tones,4))
  geometry.instanceCount=count
  const mesh=new THREE.Mesh(geometry,material)
  mesh.frustumCulled=false
  mesh.name='Tapered fibres'
  mesh.raycast=()=>{}
  return {mesh,uniforms,paths,count}
}
