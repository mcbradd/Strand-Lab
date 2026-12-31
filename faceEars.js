import * as THREE from 'three';

import {applySkinDiffusion, diffusionTexture} from './skin.js?v=ec5c9a6dbe3c';

// Profile-matched auricle in centimetres, with the posterior edge at positive u.
// Each contour runs around the rim from the root of the helix to the lobe.
const outline = [
  [-1.56, .22], [-1.58, 1.14], [-1.29, 2.26], [-.57, 2.95],
  [.28, 3.11], [1.12, 2.69], [1.54, 1.85], [1.72, .43],
  [1.64, -.81], [1.25, -1.77], [.66, -2.37], [-.24, -2.57],
  [-.49, -2.71], [-1.04, -2.96], [-1.51, -2.96], [-1.86, -2.52], [-1.89, -1.66], [-1.53, -.75]
];

// Tapered cartilage ridges. Each knot specifies u, height, width and relief.
const folds = [
  // Helix
  [[-1.16, 1.51, .21, .11], [-.84, 2.41, .24, .55], [-.23, 2.78, .27, .61],
   [.45, 2.72, .26, .43], [1.08, 2.19, .26, .57], [1.37, 1.25, .25, .56],
   [1.4, .31, .23, .57], [1.23, -.96, .23, .46], [.81, -1.74, .25, .42],
   [.13, -2.03, .29, .20], [-.57, -2.18, .29, .01]],
  // Antihelix and its lower branch
  [[-.17, 1.93, .19, 0], [.32, 1.91, .21, .36], [.76, 1.24, .21, .69],
   [.82, .49, .20, .7], [.78, -.46, .23, .45], [.45, -1.17, .29, .36],
   [-.03, -1.42, .27, .37], [-.49, -1.39, .25, .37], [-.72, -1.69, .25, .04]],
  [[-.61, 1.06, .17, 0], [-.19, 1.06, .17, .28], [.28, .79, .16, .46],
   [.75, .52, .21, .15]],
  // Root of helix
  [[-1.29, 1.76, .33, .22], [-1.13, 1.05, .31, .64], [-.85, .54, .26, .61],
   [-.38, .18, .21, .43], [.18, .08, .21, .04]],
  // Tragus
  [[-1.48, .12, .31, .21], [-1.23, -.04, .33, .81], [-1.04, -.46, .32, .9],
   [-1.05, -.87, .27, .66], [-.96, -1.12, .19, .17]]
];

function spline(points, closed) {
  const curve = new THREE.CatmullRomCurve3(points.map(([u, v]) => new THREE.Vector3(u, v, 0)), closed);
  return curve;
}

const rim = spline(outline, true);
const ridges = folds.map(points => {
  const curve = spline(points, false);
  return curve.getPoints((points.length - 1) * 9).map(({x, y}, i) => {
    const j = Math.min(points.length - 2, Math.floor(i / 9));
    const t = i / 9 - j;
    return [x, y, THREE.MathUtils.lerp(points[j][2], points[j + 1][2], t),
      THREE.MathUtils.lerp(points[j][3], points[j + 1][3], t)];
  });
});

function ridge(u, v, samples) {
  let relief = 0;
  for (const [x, y, width, height] of samples) {
    const distance = ((u - x) ** 2 + (v - y) ** 2) / (width * width);
    if (distance < 9) relief = Math.max(relief, height * Math.exp(-distance));
  }
  return relief;
}

function gaussian(u, v, x, y, width, height) {
  return Math.exp(-(((u - x) / width) ** 2 + ((v - y) / height) ** 2));
}

function auricle(side, tier) {
  const segments = tier === 'high' ? 144 : tier === 'medium' ? 100 : 72;
  const rings = segments / 2;
  const positions = [], colors = [], uv = [], indices = [];
  const tone = new THREE.Color(0xb78879);
  const vertex = (u, v, angle) => {
    const front = Math.max(0, Math.cos(angle));
    const lobe = gaussian(u, v, -.58, -2.20, 1.24, .76);
    const concha = gaussian(u, v, -.15, -.54, .81, .85);
    const canal = gaussian(u, v, -.63, -.7, .31, .29);
    const hollow = gaussian(u, v, -.25, 1.64, .62, .69);
    const crevice = gaussian(u, v, 1.04, 1.24, .2, 1.13);
    const relief = ridges.reduce((sum, samples) => sum + ridge(u, v, samples), 0);
    const scapha = gaussian(u, v, 1.09, -.19, .15, 1.2);
    const thickness = .29 + .24 * lobe + .14 * concha;
    const root = gaussian(u, v, -1.55, -2.24, .77, 1.39);
    const notch = gaussian(u, v, -.8, -1.24, .18, .31);
    const crease = gaussian(u, v, -.16, -1.68, .55, .12);
    const back = Math.max(0, -Math.cos(angle));
    const posterior = .32 * concha + .12 * hollow - .1 * crevice;
    const depth = .15 + .4 * u + .048 * v - .1 * lobe - .62 * root + thickness * Math.cos(angle)
      - back * posterior + front * (relief - .33 * concha - .21 * canal - .26 * hollow - .22 * crevice - .15 * scapha - .21 * notch - .09 * crease);
    const attachment = gaussian(u, v, -1.23, -2.49, 1.05, .96);
    const outer = gaussian(u, v, .11, 2.73, .76, .83);
    const tragus = gaussian(u, v, -1.1, -.25, .58, .85);
    const z = -10.7 - u - .08 * v + .37 * tragus + .45 * attachment + .14 * outer;
    const join = gaussian(u, v, -1.90, -2.13, .51, .86);
    const x = 7.55 + depth + .65 * outer - .32 * tragus + .66 * attachment + .38 * front * lobe;
    positions.push(side * (x - .88 * join), -2.52 + v, z);
    uv.push(u / 4 + .5, v / 7 + .5);
    const shadow = 1 - back * (.17 * concha + .12 * hollow) - front *
      (.57 * concha + .33 * canal + .41 * hollow + .24 * crevice + .22 * scapha
        + .32 * notch + .17 * crease + .11 * root);
    const blush = .08 + .07 * lobe + .16 * concha;
    colors.push(tone.r * shadow * (1 + blush * .26), tone.g * shadow * (1 - blush),
      tone.b * shadow * (1 - blush * .79));
  };
  for (let row = 0; row <= rings; row++) {
    const angle = Math.PI * row / rings;
    const count = row === 0 || row === rings ? 1 : segments;
    for (let i = 0; i < count; i++) {
      const point = rim.getPoint(i / segments);
      vertex(point.x * Math.sin(angle), point.y * Math.sin(angle), angle);
    }
  }
  const triangle = (a, b, c) => side > 0 ? indices.push(a, c, b) : indices.push(a, b, c);
  const last = positions.length / 3 - 1;
  for (let i = 0; i < segments; i++) {
    const next = (i + 1) % segments;
    triangle(0, 1 + i, 1 + next);
    for (let row = 1; row < rings - 1; row++) {
      const a = 1 + (row - 1) * segments + i;
      const b = 1 + (row - 1) * segments + next;
      triangle(a, a + segments, b);
      triangle(b, a + segments, b + segments);
    }
    triangle(last, last - segments + next, last - segments + i);
  }
  // Relax the sampled relief to smooth junctions between cartilage ridges.
  const neighbors = Array.from({length: last + 1}, () => []);
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = indices.slice(i, i + 3);
    neighbors[a].push(b);
    neighbors[b].push(c);
    neighbors[c].push(a);
  }
  for (let pass = 0; pass < 2; pass++) {
    const previous = positions.slice();
    for (let i = 0; i <= last; i++) {
      let sum = 0;
      for (const j of neighbors[i]) sum += previous[j * 3];
      positions[i * 3] = THREE.MathUtils.lerp(previous[i * 3], sum / neighbors[i].length, .48);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function createEars({head, tier, skin}) {
  const pores = new Uint8Array(256 * 256);
  const pigment = new Uint8Array(256 * 256 * 4);
  let seed = 48;
  for (let i = 0; i < pores.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const u = (i % 256 - 128) / 64;
    const v = (Math.floor(i / 256) - 128) / 36.57;
    const grain = (seed >>> 24) / 255 - .5;
    const mottling = Math.sin(9 * v + 5 * u) * Math.cos(13 * u + 8 * v);
    const lines = gaussian(u, v, -1.12, -1.78, .4, .65)
      * Math.pow(Math.max(0, Math.cos(49 * u + 12 * v + Math.sin(6 * v))), 6);
    pores[i] = 127 + grain * 158 - lines * 57;
    const tone = Math.min(250,231 + grain * 38 + mottling * 8 - lines * 19);
    pigment.set([tone, tone - 4 * mottling, tone - 3 * mottling, 255], i * 4);
  }
  const bumpMap = new THREE.DataTexture(pores, 256, 256, THREE.RedFormat);
  bumpMap.generateMipmaps = true;
  bumpMap.minFilter = THREE.LinearMipmapLinearFilter;
  bumpMap.magFilter = THREE.LinearFilter;
  bumpMap.needsUpdate = true;
  const map = new THREE.DataTexture(pigment, 256, 256);
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  const material = new THREE.MeshPhysicalMaterial({
    vertexColors: true, roughness: .65, specularIntensity: .43, map, bumpMap, bumpScale: .016
  });
  const response = diffusionTexture();
  material.onBeforeCompile = shader => {
    if (skin?.map) {
      shader.uniforms.earSurface = {value: skin.map};
      shader.fragmentShader = 'uniform sampler2D earSurface;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        vec2 detailUv = vec2(8.5+123.*vMapUv.x,64.5+390.*vMapUv.y)/1536.;
        vec3 earDetail = texture2D(earSurface,detailUv).rgb;
        diffuseColor.rgb *= clamp(.41+.59*earDetail/vec3(.45,.24,.18),vec3(.65),vec3(1.35));
      `);
    }
    applySkinDiffusion(shader, response, skin?.userData.scatter ?? {value: 1});
  };
  material.customProgramCacheKey = () => skin?.map ? 'earDiffusion02' : 'earDiffusion01';
  const meshes = [-1, 1].map(side => {
    const mesh = new THREE.Mesh(auricle(side, tier), material);
    mesh.name = side < 0 ? 'Ear left' : 'Ear right';
    mesh.castShadow = mesh.receiveShadow = true;
    head.add(mesh);
    return mesh;
  });
  return {meshes, update() {}};
}
