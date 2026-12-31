import * as THREE from 'three';

// Inferred auricle in centimetres, with the posterior edge at positive u.
// Each contour runs around the rim from the root of the helix to the lobe.
const outline = [
  [-1.45, .22], [-1.46, 1.42], [-1.08, 2.52], [-.52, 3.12],
  [.32, 3.22], [1.1, 2.75], [1.56, 1.7], [1.65, .53],
  [1.44, -.74], [.87, -1.94], [.43, -2.79], [-.16, -3.18],
  [-.81, -3.07], [-1.18, -2.52], [-1.29, -1.6], [-1.48, -.81]
];

// Tapered cartilage ridges. Each knot specifies u, height, width and relief.
const folds = [
  [[-.86, 1.94, .17, .04], [-.54, 2.62, .25, .42], [.15, 2.83, .26, .48],
   [.86, 2.39, .28, .49], [1.18, 1.48, .23, .52], [1.28, .5, .21, .48],
   [1.11, -.69, .22, .37], [.65, -1.69, .23, .18], [.28, -2.04, .22, 0]],
  [[-.19, 1.94, .17, 0], [.32, 1.96, .23, .27], [.61, 1.32, .24, .48],
   [.65, .53, .27, .55], [.57, -.31, .25, .62], [.18, -.96, .25, .51],
   [-.33, -1.35, .23, .46], [-.62, -1.75, .25, .1]],
  [[-.78, 1.11, .18, 0], [-.29, 1.14, .19, .25], [.13, .89, .19, .34],
   [.57, .52, .23, .16]],
  [[-1.33, 1.56, .31, .2], [-.99, .91, .31, .52], [-.67, .48, .25, .6],
   [-.15, .22, .19, .33], [.15, .13, .2, .02]],
  [[-1.39, -.19, .32, .21], [-.98, -.38, .28, .72], [-.87, -.8, .25, .66],
   [-.94, -1.11, .18, .25]]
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
  const tone = new THREE.Color(0xbd846c);
  const vertex = (u, v, angle) => {
    const front = Math.max(0, Math.cos(angle));
    const lobe = gaussian(u, v, -.33, -2.36, .85, .88);
    const concha = gaussian(u, v, -.24, -.51, .77, .89);
    const canal = gaussian(u, v, -.53, -.6, .31, .35);
    const hollow = gaussian(u, v, -.22, 1.66, .53, .6);
    const crevice = gaussian(u, v, .78, 1.3, .22, 1.15);
    const relief = ridges.reduce((sum, samples) => sum + ridge(u, v, samples), 0);
    const scapha = gaussian(u, v, .85, .19, .16, 1.33);
    const thickness = .31 + .26 * lobe + .13 * concha;
    const back = Math.max(0, -Math.cos(angle));
    const posterior = .32 * concha + .12 * hollow - .1 * crevice;
    const depth = .33 + .45 * u + .065 * v - .17 * lobe + thickness * Math.cos(angle)
      - back * posterior + front * (relief - .28 * concha - .18 * canal - .21 * hollow - .17 * crevice - .12 * scapha);
    positions.push(side * (7.55 + depth), -1.4 + v, -7.3 - u);
    uv.push(u / 4 + .5, v / 7 + .5);
    const shadow = 1 - back * (.17 * concha + .12 * hollow) - front * (.38 * concha + .51 * canal + .23 * hollow + .17 * crevice + .18 * scapha);
    const blush = .11 + .17 * lobe + .24 * concha;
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

export function createEars({head, tier}) {
  const pores = new Uint8Array(256 * 256);
  let seed = 48;
  for (let i = 0; i < pores.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    pores[i] = seed >>> 24;
  }
  const bumpMap = new THREE.DataTexture(pores, 256, 256, THREE.RedFormat);
  bumpMap.generateMipmaps = true;
  bumpMap.minFilter = THREE.LinearMipmapLinearFilter;
  bumpMap.magFilter = THREE.LinearFilter;
  bumpMap.needsUpdate = true;
  const material = new THREE.MeshPhysicalMaterial({
    vertexColors: true, roughness: .56, specularIntensity: .38, bumpMap, bumpScale: .006
  });
  const meshes = [-1, 1].map(side => {
    const mesh = new THREE.Mesh(auricle(side, tier), material);
    mesh.name = side < 0 ? 'Ear left' : 'Ear right';
    mesh.castShadow = mesh.receiveShadow = true;
    head.add(mesh);
    return mesh;
  });
  return {meshes, update() {}};
}

