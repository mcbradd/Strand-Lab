import * as THREE from 'three'

// Artist Workshop by Oliksiy Yakovlyev, Poly Haven (CC0).
// https://polyhaven.com/a/artist_workshop | https://polyhaven.com/license
export async function createRoom({ scene, renderer }) {
  const response = await fetch(new URL('./assets/room.rgba16f?v=47fbb72d2522', import.meta.url))
  if (!response.ok) throw new Error('Room HDR failed to load')
  const pixels = new Uint16Array(await response.arrayBuffer())
  if (pixels.length !== 512 * 256 * 4) throw new Error('Incomplete room HDR')

  const panorama = new THREE.DataTexture(pixels, 512, 256, THREE.RGBAFormat, THREE.HalfFloatType)
  panorama.colorSpace = THREE.LinearSRGBColorSpace
  panorama.mapping = THREE.EquirectangularReflectionMapping
  panorama.wrapS = THREE.RepeatWrapping
  panorama.minFilter = panorama.magFilter = THREE.LinearFilter
  panorama.needsUpdate = true
  const generator = new THREE.PMREMGenerator(renderer)
  const room = generator.fromEquirectangular(panorama)
  generator.dispose()
  panorama.dispose()

  scene.background = scene.environment = room.texture
  scene.backgroundRotation.y = scene.environmentRotation.y = -0.34
  scene.backgroundIntensity = 1.22
  scene.environmentIntensity = 0.22
  scene.backgroundBlurriness = 0.028
  return { update() {}, dispose() { room.dispose() } }
}





