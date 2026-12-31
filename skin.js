import * as T from 'three'

// Preintegrate the diffuse response over a curved surface in centimeters.
// The radii are artistic estimates, not measurements of the performer.
// The normalized two-exponential radial density has mixture weights 1/4,
// 3/4 and scale lengths d and 3d after accounting for ring area.
// References: Christensen & Burley (2015), FaceWorks (Reed, 2014).
const W=129,H=49, maxCurvature=4
export function buildProfile(){
 const out=new Uint8Array(W*H*4)
 const samples=56
 for(let y=0;y<H;y++){
   const curvature=maxCurvature*y/(H-1)
   for(let c=0;c<3;c++){
     const d=[.085,.039,.021][c]
     const values=new Float64Array(W)
     for(let i=0;i<samples;i++){
       const u=(i+.5)/samples
       const dist=-Math.log(1-u)*d
       for(let lobe=0;lobe<2;lobe++){
         const angle=Math.min(Math.PI,dist*(lobe?3:1)*curvature)
         const y0=Math.sin(angle),z0=Math.cos(angle)
         for(let x=0;x<W;x++){
           // Average max(0,a+b*cos(phi)) analytically over the ring.
           const mu=x*2/(W-1)-1
           const a=mu*z0,b=Math.sqrt(1-mu*mu)*y0
           let f=Math.max(0,a)
           if(Math.abs(a)<b){
             const limit=Math.acos(-a/b)
             f=(limit*a+b*Math.sin(limit))/Math.PI
           }
           values[x]+=f*(lobe?.75:.25)/samples
         }
       }
     }
     for(let x=0;x<W;x++){
       const o=4*(x+W*y)
       out[o+c]=Math.round(255*Math.sqrt(Math.min(1,values[x])))
       out[o+3]=255
     }
   }
 }
 return out
}
export function diffusionTexture(){
 const tex=new T.DataTexture(buildProfile(),W,H,T.RGBAFormat,T.UnsignedByteType)
 tex.magFilter=tex.minFilter=T.LinearFilter
 tex.needsUpdate=true
 return tex
}
export function applySkinDiffusion(shader,lookup,strength){
 shader.uniforms.skinResponse={value:lookup}
 shader.uniforms.diffusionGain=strength
 const chunk=T.ShaderChunk.lights_physical_pars_fragment
 const match='reflectedLight.directDiffuse += irradiance * diffuseBRDF'
 if(!chunk.includes(match))throw Error('Check direct diffuse lighting in this Three.js revision')
 const direct=chunk.replace(match,`
   // Keep high-frequency pores in the specular response. Scattered light
   // follows smoother normals, with longer red than blue paths.
   float facing=clamp(dot(skinSmoothNormal,directLight.direction),-1.,1.);
   vec2 location=vec2((64.*(facing+1.)+.5)/129.,(skinCurvature*12.+.5)/49.);
   vec3 lut=texture2D(skinResponse,location).rgb;
   vec3 indirectSkin=lut*lut*directLight.color;
   vec3 illumination=mix(irradiance,indirectSkin,diffusionGain*vec3(.94,.85,.73));
   reflectedLight.directDiffuse += illumination * diffuseBRDF`)
 shader.fragmentShader=`uniform sampler2D skinResponse;
   uniform float diffusionGain;
   vec3 skinSmoothNormal;
   float skinCurvature;
   `+shader.fragmentShader.replace('#include <lights_physical_pars_fragment>',direct)
   .replace('#include <normal_fragment_maps>',`
     skinSmoothNormal=normal;
     vec3 dpX=dFdx(vViewPosition),dpY=dFdy(vViewPosition);
     vec3 dnX=dFdx(normal),dnY=dFdy(normal);
     float curvature=sqrt((dot(dnX,dnX)+dot(dnY,dnY))/max(1e-8,dot(dpX,dpX)+dot(dpY,dpY)));
     skinCurvature=min(4.,curvature);
     #include <normal_fragment_maps>`)
}
