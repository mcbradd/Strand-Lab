import * as THREE from './vendor/three.js'

document.querySelector('a').hidden = !location.pathname.endsWith('/fiber.html')
const canvas = document.querySelector('canvas')
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
const scene = new THREE.Scene()
scene.background = new THREE.Color(0x120f0e)
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20)
camera.position.z = 8

// Each tube follows its own path through a twisting bundle. The frame is
// defined by the tangent and the viewing axis, since x always increases.
let seed = 137
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}
const sides = 7
const segments = 160
const positions = [], normals = [], tangents = [], traits = [], indices = []
const p = new THREE.Vector3(), t = new THREE.Vector3()
const n = new THREE.Vector3(), b = new THREE.Vector3(), radial = new THREE.Vector3()
function strand(index) {
  const width = random() * 2 - 1
  const depth = (random() * 2 - 1) * Math.sqrt(1 - width * width)
  const loose = index < 70
  const drift = (random() - .5) * (loose ? .88 : .11)
  const phase = random() * 6.28
  const radius = (.003 + random() * .0032) * (loose ? .65 : 1)
  const pigment = random()
  const variation = random()
  const tip = loose ? .65 + random() * .35 : 1
  function point(u, out) {
    const x = 3.5 * u - 1.75
    const twist = x * 1.6 + .4
    const wave = Math.sin(2.55 * x + .58 + drift * .7)
    const offset = width * Math.cos(twist) - depth * Math.sin(twist)
    const lift = width * Math.sin(twist) + depth * Math.cos(twist)
    const y = .63 * x + .3 * wave + .335 * offset +
      drift * Math.sin(3 * x + phase) + .025 * Math.sin(6 * x + phase)
    return out.set(x, y, .24 * lift + .19 * Math.cos(x * 3 + phase) * drift)
  }
  for (let j = 0; j <= segments; j++) {
    const u = tip * j / segments
    point(u, p)
    point(u + .0001, t).sub(p).normalize()
    n.set(-t.y, t.x, 0).normalize()
    b.crossVectors(t, n)
    const thickness = radius * Math.min(1, (segments - j) / 14)
    for (let k = 0; k < sides; k++) {
      const theta = k * Math.PI * 2 / sides
      radial.copy(n).multiplyScalar(Math.cos(theta)).addScaledVector(b, Math.sin(theta))
      const a = positions.length / 3
      positions.push(p.x + thickness * radial.x, p.y + thickness * radial.y, p.z + thickness * radial.z)
      normals.push(radial.x, radial.y, radial.z)
      tangents.push(t.x, t.y, t.z)
      traits.push(pigment, variation)
      if (j === 0) continue
      const next = k === sides - 1 ? a + 1 - sides : a + 1
      indices.push(a - sides, next - sides, a, a, next - sides, next)
    }
  }
}
for (let i = 0; i < 620; i++) strand(i)
const geometry = new THREE.BufferGeometry()
for (const [name, data, size] of [
  ['position', positions, 3], ['normal', normals, 3],
  ['direction', tangents, 3], ['traits', traits, 2]
]) {
  geometry.setAttribute(name, new THREE.Float32BufferAttribute(data, size))
  data.length = 0
}
geometry.setIndex(indices)
indices.length = 0

const uniforms = {
  angle: { value: 0 }, roughness: { value: 0 }, silver: { value: 0 }
}
const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: `
    attribute vec3 direction;
    attribute vec2 traits;
    varying vec3 T, N, pos;
    varying vec2 fiber;
    void main(){
      T = direction;
      N = normal;
      pos = position;
      fiber = traits;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
    }`,
  fragmentShader: `
    uniform float angle, roughness, silver;
    varying vec3 T, N, pos;
    varying vec2 fiber;
    float lobe(float x, float width){
      return exp(-.5 * x*x / (width*width));
    }
    void main(){
      vec3 light = normalize(vec3(cos(angle), sin(angle), .72));
      vec3 tangent = normalize(T);
      vec3 normal = normalize(N);
      float theta = asin(clamp(dot(tangent,light),-1.,1.)) * .5;
      float gray = step(fiber.x, silver);
      vec3 body = mix(vec3(.042,.019,.012),vec3(.32,.3,.275),gray);
      float visibility = smoothstep(-.31,.22,pos.z);
      float lambert = max(dot(light,normal),0.);
      float r = lobe(theta + .045 + .028*(fiber.y-.5), .023 + .15*roughness);
      float trt = lobe(theta - .14, .065 + .19*roughness);
      float facing = max(0.,dot(normal,normalize(light + vec3(0.,0.,1.))));
      vec3 tint = mix(vec3(.72,.24,.075),vec3(.96,.88,.75),gray);
      vec3 color = body * (.1 + .65*lambert) * (.55 + fiber.y);
      color += vec3(1.,.94,.86) * r * pow(facing,6.) * (1.6 - .87*roughness);
      color += tint * trt * (.16 + .65*lambert) * (.56 - .3*roughness);
      color *= .075 + .925 * visibility;
      color += vec3(.038,.028,.025) * pow(1.-abs(normal.z),3.);
      gl_FragColor = vec4(color,1.);
      #include <colorspace_fragment>
    }`
})
const lock = new THREE.Mesh(geometry, material)
scene.add(lock)
function draw() {
  renderer.render(scene, camera)
}
function resize() {
  const ratio = innerWidth / innerHeight
  renderer.setPixelRatio(Math.min(2, devicePixelRatio))
  renderer.setSize(innerWidth, innerHeight, false)
  camera.left = -ratio
  camera.right = ratio
  camera.updateProjectionMatrix()
  lock.scale.set(1.04 * ratio, ratio < .85 ? .34 : .87, 1)
  lock.position.y = ratio < .85 ? .02 : 0
  draw()
}
for (const input of document.querySelectorAll('input')) {
  const output = input.parentElement.querySelector('output')
  function update() {
    const value = input.valueAsNumber
    const rotation = input.id === 'angle'
    uniforms[input.id].value = rotation ? value * Math.PI / 180 : value / 100
    output.value = value + (rotation ? '°' : '%')
    input.style.setProperty('--value', (value-input.min) / (input.max-input.min) * 100 + '%')
    draw()
  }
  input.addEventListener('input', update)
  update()
}
const angle = document.querySelector('#angle')
let start
canvas.addEventListener('pointerdown', event => {
  canvas.setPointerCapture(event.pointerId)
  start = { x: event.clientX, y: event.clientY, angle: angle.valueAsNumber }
})
canvas.addEventListener('pointermove', event => {
  if (!start || !canvas.hasPointerCapture(event.pointerId)) return
  const delta = (event.clientX - start.x + start.y - event.clientY) * 240 / innerWidth
  angle.value = Math.round(((start.angle + delta + 180) % 360 + 360) % 360 - 180)
  angle.dispatchEvent(new Event('input'))
})
canvas.addEventListener('lostpointercapture', () => { start = null })
window.addEventListener('resize', resize)
resize()

