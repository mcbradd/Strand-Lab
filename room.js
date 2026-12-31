import * as THREE from 'three'

// Defocused, privacy-filtered room sweep. The white LED is baked
// with a soft halo in the panorama.
export async function createRoom({ scene, renderer }) {
  const url = new URL('./assets/room.webp?v=cdb9ee3bd8a7', import.meta.url)
  const panorama = await new THREE.TextureLoader().loadAsync(url.href)
  panorama.colorSpace = THREE.SRGBColorSpace
  panorama.mapping = THREE.EquirectangularReflectionMapping
  panorama.wrapS = THREE.RepeatWrapping
  const generator = new THREE.PMREMGenerator(renderer)
  const room = generator.fromEquirectangular(panorama)
  generator.dispose()
  panorama.dispose()

  scene.background = scene.environment = room.texture
  scene.backgroundRotation.y = scene.environmentRotation.y = 0
  scene.backgroundIntensity = 1.55
  scene.environmentIntensity = 0.22
  scene.backgroundBlurriness = 0
  return { update() {}, dispose() { room.dispose() } }
}

