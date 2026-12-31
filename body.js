import * as THREE from 'three'
import { sampleAction } from './actionTrack.js?v=47fbb72d2522'

const { PI, sin, cos, exp, abs, pow } = Math
const V = (x, y, z) => new THREE.Vector3(x, y, z)
const color = value => new THREE.Color(value)
const mix = (a, b, t) => a + (b - a) * t
const sat = x => Math.min(1, Math.max(0, x))
const ease = t => sat(t) ** 2 * (3 - 2 * sat(t))
const peak = x => exp(-x*x)
const signPow = (x, p) => Math.sign(x) * pow(abs(x), p)

// Uniform Catmull-Rom interpolation of the pattern's cross sections.
function profile(rows, t) {
  const x = sat(t) * (rows.length - 1)
  const i = Math.min(rows.length - 2, Math.floor(x))
  const u = x - i
  const a = rows[Math.max(i-1, 0)]
  const b = rows[i]
  const c = rows[i+1]
  const d = rows[Math.min(i+2, rows.length-1)]
  return b.map((p, k) => p + .5 * u * (c[k] - a[k] +
    u * (2*a[k] - 5*p + 4*c[k] - d[k] + u * (3*(p - c[k]) + d[k] - a[k]))))
}

function textile() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')
  const pixels = ctx.createImageData(512, 512)
  let seed = 8411
  const noise = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const i = (y*512 + x)*4
      const warp = cos(x*PI/2 + .4*sin(y*PI/4))
      const weft = cos(y*PI/2 + .4*cos(x*PI/4))
      const value = 192 + 31*(noise()-.5) + 16*warp + 10*weft + 14*warp*weft
      pixels.data.set([value, value, value, 255], i)
    }
  }
  ctx.putImageData(pixels, 0, 0)
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.anisotropy = 4
  return texture
}

// Fixed-size swatches keep the irregular boundary of the yarn bands sharp
// even when the shoulder grids are simplified on mobile.
function bands() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 1024
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#8a8886'
  ctx.fillRect(0,0,256,1024)
  let seed = 85413
  const jitter = () => (seed = Math.imul(1664525,seed) + 1013904223 >>> 0) / 4294967296
  for (let x=0;x<256;x++) {
    const f = 1.5*sin(x*PI/4)+.89*sin(x*.6)+2.1*(jitter()-.5)
    ctx.fillStyle = '#43464b'
    ctx.fillRect(x,0,1,290+f)
    ctx.fillStyle = '#dad6ca'
    ctx.fillRect(x,290+f,1,134+1.3*f)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function complexion() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#b67f66'
  ctx.fillRect(0,0,1024,512)
  let seed = 1571
  const random = () => (seed = Math.imul(1664525,seed) + 1013904223 >>> 0) / 4294967296
  for (const scale of [32,16,8,4,2]) {
    for (let y=0;y<512;y+=scale) {
      for (let x=0;x<1024;x+=scale) {
        const alpha = random()*.042
        ctx.fillStyle = random() < .6 ? 'rgba(96,37,27,'+alpha+')' : 'rgba(250,205,182,'+alpha+')'
        ctx.fillRect(x,y,scale,scale)
      }
    }
  }
  for (let i=0; i<27000; i++) {
    const x = random()*1024
    const y = random()*512
    const intensity = ease((221-y)/128) * peak((x-512)/265)
    ctx.fillStyle = 'rgba(38,26,20,'+(.13+intensity*.38)+')'
    ctx.fillRect(x,y,.7+random(),.8+random()*intensity*1.5)
  }
  const softened = document.createElement('canvas')
  softened.width = canvas.width
  softened.height = canvas.height
  const output = softened.getContext('2d')
  output.drawImage(canvas,0,0)
  output.filter = 'blur(3px)'
  output.drawImage(canvas,0,0)
  const texture = new THREE.CanvasTexture(softened)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  texture.anisotropy = 4
  return texture
}

function print() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#2b282b'
  ctx.fillRect(0, 0, 1024, 1024)
  ctx.translate(510, 168)
  ctx.rotate(.05)
  ctx.fillStyle = '#e51a73'
  ctx.fillRect(-431, 113, 862, 670)
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#ff4c92'
  ctx.lineWidth = 8
  ctx.fillStyle = '#2a272c'
  const strokes = [
    'M0 0H128V31H84V430H45V31H0Z',
    'M0 72Q0 0 50 0Q100 0 100 72V356Q100 430 50 430Q0 430 0 356Z M39 75V350Q39 402 61 350V75Q61 19 39 75Z',
    'M0 0H36V175L70 0H112L72 201L115 430H71L36 228V430H0Z',
    'M0 0H36L52 175L67 0H106L70 247V430H31V247Z',
    'M0 72Q0 0 50 0Q100 0 100 72V356Q100 430 50 430Q0 430 0 356Z M39 75V350Q39 402 61 350V75Q61 19 39 75Z'
  ]
  ctx.translate(-315, 0)
  for (const [index, stroke] of strokes.entries()) {
    const shape = new Path2D(stroke)
    ctx.fill(shape, 'evenodd')
    ctx.stroke(shape)
    ctx.translate(index === 0 ? 148 : 123, 0)
  }
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? '#f6d74c' : '#50c1c4'
    ctx.strokeStyle = '#241f29'
    ctx.fillRect(-508+i*125, 185, 20, 20)
    ctx.strokeRect(-508+i*125, 185, 20, 20)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

export async function createBody({scene, head, tier}) {
  const root = new THREE.Group()
  root.name = 'Shoulders and jacket'
  scene.add(root)
  const fabric = textile()
  const material = (name, options = {}) => {
    const result = new THREE.MeshStandardMaterial({
      side: THREE.DoubleSide, roughness: .88, vertexColors: true,
      bumpMap: fabric, bumpScale: .035, ...options
    })
    result.name = name
    return result
  }
  const fleece = material('Heathered fleece',{map:bands()})
  const rib = material('Rib knit', {bumpScale: .045})
  const lining = material('Chartreuse lining', {roughness:.85, bumpScale:.038})
  const jersey = material('Printed jersey', {map:print(), bumpScale:.023})
  const pores = new Uint8Array(256 * 256)
  let seed = 48
  for (let i = 0; i < pores.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    pores[i] = seed >>> 24
  }
  const bumpMap = new THREE.DataTexture(pores,256,256,THREE.RedFormat)
  bumpMap.generateMipmaps = true
  bumpMap.minFilter = THREE.LinearMipmapLinearFilter
  bumpMap.magFilter = THREE.LinearFilter
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping
  bumpMap.channel = 1
  bumpMap.needsUpdate = true
  const skin = new THREE.MeshPhysicalMaterial({
    vertexColors:true, map:complexion(), roughness:.64, specularIntensity:.38, bumpMap, bumpScale:.007, side:THREE.DoubleSide
  })
  const metal = new THREE.MeshStandardMaterial({color:'#c5aa86',metalness:.38,roughness:.38})
  const scale = tier === 'low' ? .4 : tier === 'medium' ? .62 : .87
  const parts = []
  const patterns = new Map()

  // The grid retains a second coordinate set for the knit bump map.
  function grid(name, material, cols, rows, sample, closed = false) {
    const nx = Math.ceil(cols*scale)
    const ny = Math.ceil(rows*scale)
    const positions = [], colors = [], uv = [], uv1 = [], indices = []
    for (let j = 0; j <= ny; j++) {
      for (let i = 0; i <= nx; i++) {
        const u = i/nx
        const v = j/ny
        let [p, c, tex, weave] = sample(u,v)
        if (material === fleece) {
          weave = tex
          const y = p.y + .37*sin(p.x*.66 + p.z*.42) + .51*sin(p.x*.29 - p.z*.6)
          tex = [.065*p.x+.031*p.z, 1+(y+10)/51]
        }
        positions.push(p.x, p.y, p.z)
        colors.push(c.r, c.g, c.b)
        uv.push(...tex)
        uv1.push(...(weave || tex))
        if (j && i) {
          const a = j*(nx+1) + i
          indices.push(a-nx-2, a-1, a, a-nx-2, a, a-nx-1)
        }
      }
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions,3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors,3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2))
    geometry.setAttribute('uv1', new THREE.Float32BufferAttribute(uv1,2))
    geometry.setIndex(indices)
    function smooth() {
      geometry.computeVertexNormals()
      if (!closed) return
      const normals = geometry.attributes.normal
      for (let row = 0; row <= ny; row++) {
        const i = row*(nx+1)
        const n = V().fromBufferAttribute(normals,i).add(V().fromBufferAttribute(normals,i+nx)).normalize()
        normals.setXYZ(i,n.x,n.y,n.z)
        normals.setXYZ(i+nx,n.x,n.y,n.z)
      }
    }
    smooth()
    if (material !== skin && name !== 'Sleeve cap') {
      if (!patterns.has(material)) patterns.set(material, [])
      patterns.get(material).push(geometry)
      return
    }
    const mesh = new THREE.Mesh(geometry, material)
    mesh.name = name
    mesh.castShadow = mesh.receiveShadow = true
    root.add(mesh)
    parts.push(mesh)
    return {mesh, smooth, nx, ny}
  }

  // One draw per fabric. The moving neck and individual sleeves stay separate.
  function assemble() {
    for (const [material, panels] of patterns) {
      const geometry = new THREE.BufferGeometry()
      const count = panels.reduce((sum,panel)=>sum+panel.attributes.position.count,0)
      for (const [key,source] of Object.entries(panels[0].attributes)) {
        const array = new Float32Array(count*source.itemSize)
        let offset = 0
        for (const panel of panels) {
          array.set(panel.attributes[key].array,offset)
          offset += panel.attributes[key].array.length
        }
        geometry.setAttribute(key,new THREE.BufferAttribute(array,source.itemSize))
      }
      const indices = []
      let base = 0
      for (const panel of panels) {
        for (const index of panel.index.array) indices.push(index+base)
        base += panel.attributes.position.count
      }
      geometry.setIndex(indices)
      const mesh = new THREE.Mesh(geometry,material)
      mesh.name = material.name
      mesh.castShadow = mesh.receiveShadow = true
      parts.push(mesh)
      root.add(mesh)
    }
    patterns.clear()
  }

  fabric.channel = 1
  const throat = [
    [-4.5,5.5,5.6,-6.7], [-8,5.7,5.8,-6.9], [-10.8,5.65,5.55,-7.1],
    [-13,5.65,5.65,-6.9], [-15.1,5.98,5.9,-6.55], [-16.4,6.4,6.55,-6.25],
    [-17.4,7.3,7.45,-6.15], [-18.3,8.55,8.6,-6.0], [-19.5,9.7,9.7,-6.0],
    [-21.3,11,10.5,-6], [-23,11.8,11,-6]
  ]
  const neckPoint = (a,v) => {
    const [height, width, depth, z] = profile(throat,v)
    const s = sin(a), c = cos(a)
    const SCM = peak((abs(a) - (.18 + 1.65*(1-v)))/.19)
    const adam = peak(a/.23)*peak((v-.38)/.11)
    const hollow = peak(a/.22)*peak((v-.65)/.07)
    const muscle = .59*SCM*peak((v-.43)/.29) + .42*adam - .35*hollow
    const crease = .094*sin(49*v+2.4*s+1.75*c)*peak((v-.39)/.19)
    const cl = peak((v-.612-.084*abs(s))/.046)
    const radius = muscle + crease + .28*cl
    const nape = ease(-c*1.5) * peak((v-.2)/.18)
    const chin = ease(c*1.5) * peak((v-.25)/.11)
    return V(s*(width+radius+.16*nape),height + 2.3*(1-c)*ease((v-.35)*3.6) + .12*s,
      z+c*(depth+radius+.46*nape-.63*chin))
  }
  const collarV = a => .671 - .049*cos(a) + .021*sin(a)
  const neck = grid('Cervical spine and clavicles',skin,80,56,(u,v)=>{
    const a = PI*(2*u-1)
    const jaw = peak((a-.045)/1.22) * peak((v-.41)/.29)
    const throat = peak(a/.41) * peak((v-.72)/.17)
    const collarShadow = peak((v-1)/.15)
    const shade = .94 - .22*jaw - .12*throat - .19*collarShadow + .11*ease(-cos(a))*peak((v-.3)/.19)
    return [neckPoint(a,v*(collarV(a)+.042)),color('#ffffff').multiplyScalar(shade),[u,1-v],[12*u,5*v]]
  },true)
  const neckPositions = neck.mesh.geometry.attributes.position
  const rest = neckPositions.array.slice()
  const skinColor = neck.mesh.geometry.attributes.color
  const restTone = skinColor.array.slice()
    const collar = (a,t) => {
    const p = neckPoint(a,collarV(a) + .082*t)
    const thick = .20 + .13*sin(PI*t)
    p.x += thick*sin(a)
    p.z += thick*cos(a)
    p.y += .07*sin(6*a) + .12*sin(PI*t)
    return p
  }
  grid('Crew neck binding',rib,96,10,(u,v)=>{
    const a = PI*(2*u-1)
    const base = color('#2e2b2d')
    base.multiplyScalar(.86 + .15*sin(210*a) + .08*peak((v-.84)/.065))
    return [collar(a,v),base,[7*u,.23*v]]
  },true)
  const jerseyRows = [
    [-19, 8,9.1,-6],[-20.8,10.6,10.6,-5.94],[-22.9,13.6,11.6,-6.1],
    [-26,16.1,13.5,-6.2],[-32,17.1,14,-6.2],[-40,18,13.8,-6.6],[-57,19,14,-6.8]
  ]
  grid('Black tee',jersey,96,58,(u,v)=>{
    const a = PI*(2*u-1)
    const s = sin(a), c = cos(a)
    const [y,w,d,z] = profile(jerseyRows,v)
    const p = V(w*s, y+2.35*(1-c)*(1-v), z+d*c)
    const fold = (.32*sin(5*a+1.4*v) + .2*sin(11*a+9*v) + .11*sin(23*a-12*v)) * ease(v*5)
    p.add(V(s,0,c).multiplyScalar(fold))
    p.lerp(collar(a,.86),1-ease(v*5.8))
    p.y += .28*peak((v-.16)/.052)*sin(8*a+v*16)
    const shade = .56 + .4*ease(v*6) - .14*peak((v-.14)/.06)
    const base = color('#ffffff').multiplyScalar(shade)
    return [p,base,[sat(.5+p.x/25), sat(1+(p.y+19)/23)],[12*u,5*v]]
  },true)

  const shade = (p,t) => color('#ffffff').multiplyScalar(t * (.96+.04*sin(p.x*2.12+p.y*.58)))
  const armhole = (side,u,v) => {
    const a = u*PI*2
    const s = sin(a), c = cos(a)
    const [x,y,z,r] = profile([
      [18.4,-16.5,-6,0],[19,-17.5,-6,3.8],[19.7,-19.5,-6,5.6],
      [20.2,-22,-6,6.5],[20.4,-25.5,-6,6.85],[20.4,-28.1,-6,6.95],
      [20.3,-32.2,-6,6.75],[20.1,-37.5,-6,6.5],[20,-45,-6,6.3],[20,-57,-6,6.2]
    ],v)
    const fold = .19*sin(4*a+7*v) + .11*sin(12*a-5*v)
    return V(side*(x + s*(r+fold)*ease(v*10)), y + (-.68*s + .49*sin(3*a+6*v))*ease(v*10), z+(r+fold)*c*ease(v*10))
  }
  const sleeves = []
  for (const side of [-1,1]) {
    const sleeve = grid('Sleeve cap',fleece,56,44,(u,v)=>{
      const p = armhole(side,u,v)
      if (v>.91) {
        const inward = ease((v-.91)/.09)
        p.lerp(V(20*side,-56,-6),inward)
      }
      return [p,shade(p,.88+.1*cos(v*16+u*14)),[4*u,2*v]]
    },true)
    sleeves.push(sleeve.mesh)
  }
  const zipper = [
    [11.8,-20.3,6.25],[11.9,-21.5,7.4],[11.2,-23.8,8.55],[9.6,-26,9.5],
    [7.6,-28.8,10.4],[5.1,-31.6,10.85],[2.52,-34.5,10.9],[.35,-36.6,10.8],
    [.11,-38.8,10.65],[.12,-42.6,10.5],[.12,-48.3,10.1],[.12,-57,9.5]
  ]
  function zip(side,v) {
    const [x,y,z] = profile(zipper,v)
    const bias = .42*sin(PI*v*1.45) + .46*sin(v*PI*3)
    return V(x*side + bias, y+.15*sin(PI*v*2+side), z+ .22*sin(12*v))
  }

  function shell(side,u,v) {
    const p = zip(side,v)
    const [w,y,d,z] = profile([
      [20,-17,12.5,-6.4],[20.2,-18.6,12.7,-6.6],[20.5,-21.5,13.6,-6.8],
      [20,-24,14.7,-6.7],[19.4,-26.9,15.8,-6.8],[19.1,-29.7,16.7,-6.9],
      [18.6,-32.7,17,-6.9],[18.8,-35.9,17.6,-6.9],[19,-38.3,17.5,-6.9],
      [19.6,-42.3,17.4,-6.9],[20.4,-48.3,17.1,-6.9],[21.1,-57,16.4,-6.9]
    ],v)
    const a0 = Math.asin(sat(abs(p.x)/w))
    const a = mix(a0, PI, u)
    const s = sin(a), c = cos(a)
    const r = .41*sin(7*a+5*v) + .44*sin(12*a - 11*v) + .21*sin(18*a - 7*v)
    const neck = peak((a-1.15)/.42)
    const upper = ease(1-v*4.3)
    const point = V(side*(w+r)*s, y - upper*3.4*neck + .34*sin(7*a+13*v),
      z+(d+r)*c)
    point.lerp(p, 1-ease(u*7))
    point.y -= .62*peak((a-.84)/.25)*sin(9*v)
    return point
  }

  const hoodRows = [
    // x, y, z for neck seam, raised lining, hem, band, outside and back fold
    [[7.2,-16.4,1.3],[8.3,-14.4,1.8],[10.2,-16.6,4.1],[11.4,-18.9,5.3],[12.7,-20,6.4],[13.9,-20.4,6.25],[14.6,-19.5,4.5],[15,-19.2,2.1]],
    [[6.9,-15.2,-2.5],[7.9,-12.1,-2.1],[10.4,-12.6,.4],[12.6,-14.4,2.1],[15,-15.7,2.9],[16.7,-15.6,2.7],[17.8,-16.8,1.7],[18,-18.8,-1.6]],
    [[6.7,-14.3,-6.8],[7.9,-11.4,-7.2],[10,-11.5,-5.4],[12.5,-12.9,-3.8],[14.9,-12.1,-3.5],[16.7,-13.1,-4.2],[17.6,-15.6,-5.3],[17.7,-18.7,-6]],
    [[5.9,-13.9,-10.3],[7.1,-10.6,-11.2],[9.3,-10.3,-10.6],[12.7,-11.4,-10.3],[14.6,-11.2,-10.6],[15.7,-12.3,-11.1],[16.2,-15,-12.2],[15.9,-18.5,-12.3]],
    [[4.4,-13.2,-12.4],[5.6,-11.7,-14.3],[8.3,-10.8,-15.5],[9.5,-11.1,-16.6],[10.5,-11.2,-18.7],[10.7,-13.5,-19.8],[11.5,-17.4,-20.7],[13,-21,-18.6]],
    [[2.7,-12.8,-13],[3,-12.4,-15.5],[4,-12.8,-17.3],[5.3,-12.2,-19.1],[6.1,-12.8,-20.4],[6.8,-14.7,-21.7],[6.4,-19,-23],[7.5,-24,-21.8]],
    [[0,-12.7,-13.2],[0,-12.9,-15.8],[0,-13,-18],[0,-12.6,-19.5],[0,-13.3,-21.4],[0,-16,-22.7],[0,-20.8,-24.4],[0,-25.3,-23.1]]
  ]
  function hood(side,u,v) {
    const points = hoodRows.map(row=>profile(row,v))
    const [x,y,z] = profile(points,u)
    const fade = ease((1-u)*6)*ease(u*6)
    const phase = u*9 + side*1.3
    const drift = .46*sin(phase+v*8) + .29*sin(phase*3.1-v*3) + .15*sin(phase*6.1+v*17)
    const ridge = .35*sin(14*v+phase) + .26*sin(26*v+3*phase) + .14*sin(47*v-phase)
    return V(side*(x + fade*(.9*drift + ridge)),
      y + (.62*drift+.85*ridge)*fade + .83*side*sin(PI*u),
      z + (.54*ridge+.6*drift)*fade)
  }

  function panel(side,u,v) {
    const inner = profile([
      [7.2,-16.4,1.3],[6.9,-18,3.1],[6.6,-20.5,5.55],[5.4,-22.9,6.87],
      [4.4,-25.8,8.14],[3.3,-28.5,9.18],[1.59,-32.5,10.27],[.25,-36.5,10.73]
    ], v)
    const p = V(side*inner[0],inner[1],inner[2])
    const outer = zip(side,v*7/11)
    outer.lerp(hood(side,0,4/7),1-ease(v*4))
    const q = p.lerp(outer,u)
    q.lerp(hood(side,0,4*u/7),1-ease(v*7))
    const drape = .43*sin(6*u+9*v) + .28*sin(16*u-7*v+side) + .21*sin(26*u+9*v) + .12*sin(32*u+32*v)
    const fullness = sin(PI*u) * ease((1-v)*3) * ease(v*7)
    const seam = peak((v-.51+.17*u)/.015)
    q.z += fullness*(1.05+drape-.21*seam)
    q.y -= fullness * (.33+.25*drape)
    q.x += side*.37*fullness*sin(8*v+6*u)
    return q
  }
  const tape = color('#d9d5c8')
  const lime = color('#c1e900')
  for (const side of [-1,1]) {
    grid('Jacket shell',fleece,82,48,(u,v)=>{
      const p = shell(side,u,v)
      return [p,shade(p,.91+.08*sin(12*u+v*24)),[u*6,v*5]]
    })
    grid('Folded hood lining',lining,82,42,(u,v)=>{
      const p = hood(side,u,v*4/7)
      const fold = peak((v-.69+.07*sin(8*u))/ .022)
      const tuck = peak((v-.48+.13*sin(u*12+side))/.085)
      const pleat = peak((v-.87+.05*sin(21*u+side))/.038)
      const tone = .29 + .69*ease(v*2.9) - .21*fold - .21*tuck - .15*pleat
        - .14*peak((u-.28)/.25) - .12*peak((v-.95)/.048)
      return [p,lime.clone().multiplyScalar(tone),[u*3.2,v*1.3]]
    })
    grid('Hood facing',rib,82,10,(u,v)=>{
      const p = hood(side,u,(4+v)/7)
      const tone = .79 + .16*sin(v*4.9) + .11*cos(u*2*PI*28)
      return [p,color('#777475').multiplyScalar(tone),[u*4,v*.25]]
    })
    grid('Hood drape',fleece,82,28,(u,v)=>{
      const p = hood(side,u,(5+v*2)/7)
      return [p,shade(p,.9+.1*sin(10*u+13*v)),[u*4,v*1.2]]
    })
    grid('Jacket lining',lining,34,54,(u,v)=>{
      const p = panel(side,u,v)
      const seam = peak((v-.51+.17*u)/.015)
      const tone = .43 + .42*ease(u*4) - .23*seam - .12*peak((u-.93)/.05) - .14*peak((u-.39-.09*sin(11*v))/.14)
      return [p,lime.clone().multiplyScalar(tone),[u*.9,v*2.8]]
    })
    grid('Zip tape',rib,10,84,(u,v)=>{
      const p = zip(side,v)
      const width = .93 * (1-ease((v-.6)*12))
      p.x -= side*width*(1-u)
      p.z += .24 + .1*sin(PI*u)
      const stripe = peak((u-.7)/.084)
      return [p,tape.clone().multiplyScalar(.85-.31*stripe),[u*.15,v*4]]
    })
  }
  for (const side of [-1,1]) {
    grid('Shoulder yoke',fleece,56,16,(u,v)=>{
      const p = shell(side,u,0)
      const inner = hood(side,Math.min(1,1.23*u),.015)
      const yoke = p.lerp(inner,v)
      yoke.y -= 1.51*sin(PI*v)
      return [yoke,shade(yoke,.76),[u*5,v]]
    })
    grid('Hood throat',fleece,48,12,(u,v)=>{
      const p = hood(side,0,mix(4/7,1,u))
      const q = shell(side,.19*u,0)
      const bridge = p.lerp(q,v)
      bridge.z -= .13*sin(PI*v)
      return [bridge,shade(bridge,.78),[u,.8*v]]
    })
    grid('Hood underside',fleece,62,16,(u,v)=>{
      const inner = hood(side,u,1)
      const end = shell(side,mix(.13,1,u),.33*u)
      end.y -= .91
      return [inner.lerp(end,v),shade(inner,.68),[u*5,v]]
    })
    grid('Jacket facing',fleece,28,44,(u,v)=>{
      const outer = panel(side,1,v)
      const inner = panel(side,0,v)
      inner.z -= 1.94
      inner.y -= .92
      inner.x -= side*.67
      const p = outer.lerp(inner,u)
      p.z -= .16*sin(PI*u)
      return [p,shade(p,.41),[u,v*3]]
    })
  }
  const seamMaterial = material('Cotton thread',{bumpMap:null})
  for (const side of [-1,1]) {
    grid('Inner collar facing',lining,52,14,(u,v)=>{
      const p = hood(side,u,0)
      const edge = collar(side*mix(.97,PI,u),.63)
      edge.z -= .15*cos(PI*u)
      edge.x -= side*.45
      p.lerp(edge,v)
      p.y -= .42*sin(PI*v)
      const shade = .18 + .24*peak(v/.27)
      return [p,lime.clone().multiplyScalar(shade),[u*4,v*.4]]
    })
    grid('Facing return',lining,21,8,(u,v)=>{
      const p = panel(side,0,u*.4)
      const q = collar(side*mix(1,.63,u),.7)
      q.z -= .25
      p.lerp(q,v)
      p.y -= .44*sin(PI*v)
      return [p,lime.clone().multiplyScalar(.15+.2*peak(v/.2)),[u,v*.4]]
    })
  }
  for (const side of [-1,1]) {
    grid('Jacket lower edge',seamMaterial,74,5,(u,v)=>{
      const p = shell(side,u,1)
      p.lerp(V(0,-55.4,-6.2),v)
      return [p,color('#383737'),[u*5,v*2]]
    })
  }
  const seamColor = color('#585455')
  const trimColor = color('#a5a396')
  const stripeColor = color('#272327')
  for (const side of [-1,1]) {
    grid('Striped neck tape',rib,8,54,(u,v)=>{
      const p = panel(side,.16+.86*v,.015+.105*v)
      const edge = panel(side,.16+.86*v,.028+.105*v)
      const across = edge.sub(p).normalize()
      p.addScaledVector(across,(u-.5)*.45)
      p.z += .14 + .046*sin(PI*u)
      p.y += .1
      const shade = sin(PI*13*v+.6*u) < 0 ? stripeColor : tape
      return [p,shade,[u*.064,v*.87]]
    })
    grid('Satin piping',seamMaterial,6,66,(u,v)=>{
      const p = panel(side,.054,v)
      p.x += side*(u-.5)*.16
      p.z += .042+.084*sin(PI*u)
      return [p,lime.clone().multiplyScalar(.72),[u*.04,v*2]]
    })
    grid('Shoulder seam',seamMaterial,84,4,(u,v)=>{
      const p = shell(side,u,.268+.006*v)
      p.z += .035*cos(PI*u)
      p.x += side*.035*sin(PI*u)
      return [p,seamColor,[u*3,v*.04]]
    })
    grid('Edge bound in jersey',seamMaterial,66,6,(u,v)=>{
      const p = hood(side,u,(4+v*.08)/7)
      p.y += .041
      return [p,trimColor,[u*4,v*.05]]
    })
  }
  assemble()
  const stitching = new THREE.InstancedMesh(new THREE.BoxGeometry(.03,.107,.034),
    new THREE.MeshStandardMaterial({color:seamColor,roughness:.9}),480)
  stitching.name = 'Zip tape topstitching'
  const seamTransform = new THREE.Matrix4()
  let stitches = 0
  for (const side of [-1,1]) {
    const line = new THREE.CatmullRomCurve3(Array.from({length:100}, (_,i)=>{
      const p = zip(side,i/99)
      p.z += .332
      p.x -= side*.29
      return p
    }))
    const n = Math.floor(line.getLength()/.2)
    for (let i=0; i<n; i++) {
      const p = line.getPointAt(i/n)
      const tangent = line.getTangentAt(i/n)
      seamTransform.makeRotationZ(Math.atan2(tangent.x,-tangent.y))
      seamTransform.setPosition(p)
      stitching.setMatrixAt(stitches,seamTransform)
      stitches++
    }
  }
  stitching.count = stitches
  root.add(stitching)
  parts.push(stitching)
  
  const tooth = new THREE.BoxGeometry(.31,.166,.14)
  const teeth = new THREE.InstancedMesh(tooth,metal,420)
  teeth.name = 'Brass zipper'
  const matrix = new THREE.Matrix4()
  let count = 0
  for (const side of [-1,1]) {
    const line = new THREE.CatmullRomCurve3(Array.from({length:110}, (_,i)=>zip(side,i/109)))
    const n = Math.floor(line.getLength()/.21)
    for(let i=0;i<n;i++){
      const p = line.getPointAt(i/n)
      const tangent = line.getTangentAt(i/n)
      p.z += .33
      p.x += side*.08
      matrix.makeRotationZ(Math.atan2(tangent.x,-tangent.y))
      matrix.setPosition(p)
      teeth.setMatrixAt(count++,matrix)
    }
  }
  teeth.count = count
  teeth.castShadow = true
  root.add(teeth)
  const clay = new THREE.MeshStandardMaterial({color:'#c5b6a4',roughness:.81,side:THREE.DoubleSide})
  const wire = new THREE.MeshBasicMaterial({color:'#97897d',wireframe:true})
  parts.push(teeth)
  const beauty = parts.map(mesh=>mesh.material)
  let view
  const point = V()
  const moving = V()
  const chin = V()
  const light = V()
  const up = V(0,1,0)
  const inverse = new THREE.Quaternion()
  const normals = neck.mesh.geometry.attributes.normal
  const update = state => {
    if (view !== state.view) {
      view = state.view
      parts.forEach((mesh,i)=>mesh.material=view==='wire'?wire:view==='clay'||view==='guides'?clay:beauty[i])
    }
    const action = state.mode === 'film' ? sampleAction(state.time) : null
    sleeves[0].visible = !action || action.hand
    sleeves[1].visible = !action || !action.hand
    const t = state.time
    const breath = 1.22 + sin(t*1.66-.27)*.11 + sin(t*2.4)*.05
    root.position.y = breath
    const headQ = head.quaternion
    chin.set(0,-11.9,-.85).applyQuaternion(headQ).sub(root.position)
    light.set(6,5,5).applyAxisAngle(up,state.lightAngle || 0).normalize()
    for (let j=0;j<=neck.ny;j++) {
      const weight = 1-ease((j/neck.ny-.06)*1.15)
      for (let i=0;i<=neck.nx;i++) {
        const k = j*(neck.nx+1)+i
        point.fromArray(rest,k*3)
        moving.copy(point).applyQuaternion(headQ).sub(root.position)
        point.lerp(moving,weight)
        const constrict = .044 * peak((j/neck.ny-.45)/.23)
        point.x *= 1-constrict
        point.z = mix(point.z,-6.7,constrict)
        neckPositions.setXYZ(k,point.x,point.y,point.z)
        moving.copy(point).sub(chin)
        const depth = -moving.dot(light)
        const lateral = moving.addScaledVector(light,depth).length()
        const shadow = ease((6.4-lateral)/4.5) * ease((depth+2)/3.6) * ease((10-depth)/5)
        const tint = restTone[k*3] * (1-.52*shadow)
        skinColor.setXYZ(k,tint,tint*(1-.08*shadow),tint*(1-.07*shadow))
      }
    }
    neckPositions.needsUpdate = true
    skinColor.needsUpdate = true
    neck.smooth()
    // Blend the nape's shading into the cranium near the join.
    inverse.copy(headQ).invert()
    for (let k=0; k<neckPositions.count; k++) {
      point.fromBufferAttribute(neckPositions,k).add(root.position).applyQuaternion(inverse)
      const rear = ease((-point.z-6.5)/3)
      if (!rear) continue
      point.set(point.x/7.65,point.y/10.6,(point.z+7)/9.5)
      const w = rear * .74 * ease((1.27-point.length())/.26)
      point.set(point.x/7.65,point.y/10.6,point.z/9.5).normalize().applyQuaternion(headQ)
      moving.fromBufferAttribute(normals,k).lerp(point,w).normalize()
      normals.setXYZ(k,moving.x,moving.y,moving.z)
    }
  }
  return {update, root, parts}
}
