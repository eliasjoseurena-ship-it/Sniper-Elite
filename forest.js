// The big gateway in the west fence and the pine forest behind it.
// Returns { solids, areas, update }: boxes you can't walk through, places you can walk,
// and update(x), which turns the light and air green as you go in.
import * as THREE from 'three';

export const GATE = { x: -24, z: 10, w: 8, h: 7 };
export const WOODS = { x0: -72, x1: -24.6, z0: -28, z1: 46 };

// Same forest every time you play
let seed = 7;
const rand = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const rnd = (a, b) => a + rand() * (b - a);

export function buildForest(scene, { mat, paint, hemi, tuft }) {
  seed = 7;
  const solids = [], at = new THREE.Object3D(), tint = new THREE.Color();
  const put = (geo, m, x, y, z, parent = scene) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
  const crowd = (geo, m, list, colors) => { // list: [x, y, z, scaleXZ, scaleY, turn, lean]
    const o = new THREE.InstancedMesh(geo, m, list.length);
    list.forEach(([x, y, z, s, sy = s, turn = 0, lean = 0], i) => {
      at.position.set(x, y, z); at.scale.set(s, sy, s); at.rotation.set(lean, turn, 0); at.updateMatrix();
      o.setMatrixAt(i, at.matrix);
      if (colors) o.setColorAt(i, tint.set(colors[i % colors.length]));
    });
    scene.add(o);
    return o;
  };

  /* path: warehouse door, through the gate, winding between the trees to two clearings */
  const line = new THREE.CatmullRomCurve3([[0, 5], [-4, 8.6], [-13, 9.8], [-24, 10], [-33, 8], [-41, 15], [-51, 17], [-60, 8], [-56, -5], [-44, -13], [-36, -18]].map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const trail = line.getSpacedPoints(110);
  const clearings = [[-51, 17, 7.5], [-36, -18, 6]];
  const open = (x, z, gap) => clearings.some(([a, b, r]) => Math.hypot(x - a, z - b) < r) || trail.some(p => Math.hypot(p.x - x, p.z - z) < gap);

  const ground = (geo, map, order) => {
    const o = put(geo, new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: order * 2, polygonOffsetUnits: order * 40 }), 0, 0, 0);
    o.renderOrder = order; o.userData.skip = true;
    return o;
  };
  const floor = ground(new THREE.PlaneGeometry(74, 100), paint(512, 512, (g, w, h) => {
    g.fillStyle = '#4b5230'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { g.fillStyle = ['rgba(92,66,38,.4)', 'rgba(38,48,24,.4)', 'rgba(120,110,60,.22)'][i % 3]; g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 3), rnd(1, 3)); }
    g.globalCompositeOperation = 'destination-in'; // fade out towards the field
    const s = g.createLinearGradient(0, 0, w, 0); s.addColorStop(.88, '#000'); s.addColorStop(1, 'transparent');
    g.fillStyle = s; g.fillRect(0, 0, w, h);
  }), -3);
  floor.rotation.x = -Math.PI / 2; floor.position.set(-60, -.026, 9);

  const pos = [], uv = [], index = [];
  trail.forEach((p, i) => {
    const d = line.getTangentAt(i / 110), w = 1.7;
    pos.push(p.x - d.z * w, -.02, p.z + d.x * w, p.x + d.z * w, -.02, p.z - d.x * w);
    uv.push(0, i / 3, 1, i / 3);
    if (i) index.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2, i * 2 + 1, i * 2 - 1);
  });
  const ribbon = new THREE.BufferGeometry();
  ribbon.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  ribbon.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  ribbon.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  ribbon.setIndex(index);
  ground(ribbon, paint(128, 128, (g, w, h) => {
    g.fillStyle = '#96704a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) { g.fillStyle = i % 2 ? 'rgba(70,48,28,.3)' : 'rgba(200,165,120,.25)'; g.fillRect(rnd(0, w), rnd(0, h), 3, 2); }
    g.globalCompositeOperation = 'destination-in';
    const s = g.createLinearGradient(0, 0, w, 0);
    s.addColorStop(0, 'transparent'); s.addColorStop(.28, '#000'); s.addColorStop(.72, '#000'); s.addColorStop(1, 'transparent');
    g.fillStyle = s; g.fillRect(0, 0, w, h);
  }), -2);

  /* pines */
  const pines = [];
  const plant = (n, x0, x1, z0, z1, gap, inside) => {
    for (let i = 0, tries = 0; i < n && tries < n * 14; tries++) {
      const x = rnd(x0, x1), z = rnd(z0, z1);
      const within = x > WOODS.x0 && x < WOODS.x1 && z > WOODS.z0 && z < WOODS.z1;
      if (within !== inside || open(x, z, 2.6) || pines.some(p => (p[0] - x) ** 2 + (p[2] - z) ** 2 < gap * gap)) continue;
      const s = rnd(.85, 1.45);
      pines.push([x, 0, z, s, s * rnd(.9, 1.25), rnd(0, 6.3)]); i++;
      if (inside) solids.push([x - .3 * s, x + .3 * s, z - .3 * s, z + .3 * s]);
    }
  };
  plant(270, WOODS.x0, -27.5, WOODS.z0, WOODS.z1, 2.7, true);
  plant(190, -90, -26, -44, 62, 2.6, false);
  const cone = (r, h, y) => new THREE.ConeGeometry(r, h, 9).translate(0, y, 0);
  const greens = ['#416d49', '#375f42', '#4e7a4d', '#5b8148'];
  crowd(new THREE.CylinderGeometry(.16, .34, 4.4, 8).translate(0, 2.1, 0), mat('#5b4131'), pines);
  const leaf = mat('#ffffff', { roughness: 1 });
  for (const c of [cone(2.1, 3.6, 4.6), cone(1.65, 3.2, 6.5), cone(1.1, 2.8, 8.3)]) crowd(c, leaf, pines, greens);

  /* boulders mark the edge you can't pass */
  const rocks = [], { x0, x1, z0, z1 } = WOODS;
  const rock = (x, z) => rocks.push([x + rnd(-.4, .4), .25, z + rnd(-.4, .4), rnd(1.1, 1.7), rnd(.8, 1.4), rnd(0, 6)]);
  for (let x = x0; x < x1; x += 2.1) { rock(x, z0 - .6); rock(x, z1 + .6); }
  for (let z = z0; z < z1; z += 2.1) rock(x0 - .6, z);
  for (let i = 0; i < 26; i++) {
    const x = rnd(x0 + 2, -29), z = rnd(z0 + 2, z1 - 2);
    if (open(x, z, 2.8)) continue;
    const s = rnd(.4, .9); rocks.push([x, .1, z, s, s * .8, rnd(0, 6)]); solids.push([x - s * .8, x + s * .8, z - s * .8, z + s * .8]);
  }
  crowd(new THREE.IcosahedronGeometry(1, 1), mat('#ffffff', { roughness: 1, flatShading: true }), rocks, ['#6e6a66', '#5f6158', '#7b736b']);

  /* undergrowth: grass, mushrooms, fallen logs */
  const low = [];
  while (low.length < 1300) { const x = rnd(x0, -25), z = rnd(z0, z1); if (!trail.some(p => Math.hypot(p.x - x, p.z - z) < 1.5)) low.push([x, -.03, z, rnd(.9, 2.1), rnd(.8, 1.9), rnd(0, 6)]); }
  const grass = crowd(tuft, new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide }), low, ['#587a3a', '#466a38', '#6f8240']);
  grass.userData.skip = true; grass.raycast = () => {};
  const caps = [];
  for (let i = 0; i < 24; i++) { const [x, , z] = pines[i * 9], a = rnd(0, 6.3); for (let k = 0; k < 3; k++) caps.push([x + Math.cos(a + k * .5) * .65, 0, z + Math.sin(a + k * .5) * .65, rnd(.7, 1.4)]); }
  crowd(new THREE.CylinderGeometry(.025, .035, .14, 8).translate(0, .06, 0), mat('#e6d8bd'), caps);
  crowd(new THREE.SphereGeometry(.09, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, .12, 0), mat('#b8402f'), caps);
  const bark = mat('#5a4232'), cut = mat('#c39a68');
  for (const [x, z, turn, len] of [[-54.5, 20, .5, 3.4], [-48, 21.5, 2.2, 2.8], [-34, -21, 1.1, 3.2], [-39.5, 5.5, .2, 3]]) {
    const log = new THREE.Group(); log.position.set(x, .3, z); log.rotation.y = turn; scene.add(log);
    put(new THREE.CylinderGeometry(.33, .37, len, 14), bark, 0, 0, 0, log).rotation.z = Math.PI / 2;
    for (const s of [-1, 1]) put(new THREE.CircleGeometry(.33, 18), cut, s * (len / 2 + .005), 0, 0, log).rotation.y = s * Math.PI / 2;
    for (let k = -1; k <= 1; k++) { const a = x + Math.cos(turn) * k * len * .36, b = z - Math.sin(turn) * k * len * .36; solids.push([a - .4, a + .4, b - .4, b + .4]); }
  }

  /* evening light falling between the trees */
  const beam = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, opacity: .3, map: paint(64, 128, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, 'rgba(255,190,110,.9)'); s.addColorStop(1, 'rgba(255,190,110,0)');
    g.fillStyle = s; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-in';
    const e = g.createLinearGradient(0, 0, w, 0); e.addColorStop(0, 'transparent'); e.addColorStop(.5, '#000'); e.addColorStop(1, 'transparent');
    g.fillStyle = e; g.fillRect(0, 0, w, h);
  }) });
  for (const [x, z, s] of [[-52, 19, 1.3], [-49, 14, 1], [-55, 15, .9], [-37, 11, 1], [-60, 4, 1.1], [-47, -11, 1], [-36, -17, 1.3], [-33, -20, .9]]) {
    const o = put(new THREE.PlaneGeometry(2.6 * s, 13), beam, x, 6.9, z); o.rotation.set(.35, .6, .42); o.userData.skip = true;
  }

  /* the gateway */
  const gate = new THREE.Group(); gate.position.set(GATE.x, 0, GATE.z); gate.rotation.y = Math.PI / 2; scene.add(gate); // its front faces the field
  const timber = mat('#6b4a32', { roughness: .9 }), plank = mat('#8a6240'), iron = mat('#2c2b30', { roughness: .5, metalness: .5 });
  const stone = mat('#7d7872', { roughness: 1, flatShading: true }), moss = mat('#5a7440', { roughness: 1 });
  const g = (geo, m, x, y, z) => put(geo, m, x, y, z, gate);
  const half = GATE.w / 2 + .6, top = GATE.h;
  for (const s of [-1, 1]) {
    g(new THREE.CylinderGeometry(.95, 1.2, 1.5, 9), stone, s * half, .7, 0);
    g(new THREE.CylinderGeometry(.42, .52, top, 14), timber, s * half, top / 2 + .4, 0);
    for (const y of [1.75, top - .5]) g(new THREE.CylinderGeometry(.54, .54, .2, 14), iron, s * half, y, 0);
    const brace = g(new THREE.CylinderGeometry(.17, .17, 2.5, 10), timber, s * (half - 1), top - .75, 0); brace.rotation.z = s * -.8;
    // Tall doors, standing open towards the forest
    const door = new THREE.Group(); door.position.set(s * (GATE.w / 2 + .1), 0, -.25); door.rotation.y = s * -1.9; gate.add(door);
    for (let i = 0; i < 6; i++) put(new THREE.BoxGeometry(.52, 3.9 + Math.sin(i / 5 * Math.PI / 2) * .8, .11), plank, -s * (.36 + i * .55), 2.2 + Math.sin(i / 5 * Math.PI / 2) * .4, 0, door);
    for (const y of [.9, 3.3]) put(new THREE.BoxGeometry(3.3, .24, .18), iron, -s * 1.7, y, 0, door);
    // Lanterns
    g(new THREE.BoxGeometry(.06, .06, .9), iron, s * half, 3.9, .8);
    g(new THREE.CylinderGeometry(.17, .14, .42, 8), new THREE.MeshBasicMaterial({ color: '#ffd27a' }), s * half, 3.5, 1.15);
    for (const y of [3.27, 3.74]) g(new THREE.CylinderGeometry(.2, .2, .06, 8), iron, s * half, y, 1.15);
    const zz = GATE.z;
    solids.push([GATE.x - 1, GATE.x + 1, zz + s * half - 1, zz + s * half + 1]);
    // The open door leaves
    for (let i = 1; i <= 5; i++) { const a = GATE.x - .25 - i * .62, b = zz + s * (GATE.w / 2 + .1 + i * .2); solids.push([a - .3, a + .3, b - .15, b + .15]); }
  }
  for (const [y, r, over] of [[top + .3, .4, 1.6], [top - .75, .24, .7]]) g(new THREE.CylinderGeometry(r, r, half * 2 + over, 14), timber, 0, y, 0).rotation.z = Math.PI / 2;
  for (const s of [-1, 1]) { // little roof on top
    const r = g(new THREE.BoxGeometry(half * 2 + 2.6, .14, 1.35), plank, 0, top + 1.05, s * .52); r.rotation.x = s * .62;
  }
  for (const [x, w] of [[-3.2, 1.8], [.6, 2.4], [3.6, 1.3]]) g(new THREE.SphereGeometry(1, 14, 8), moss, x, top + 1.36, 0).scale.set(w * .6, .16, .5);

  const board = document.createElement('canvas'); board.width = 1024; board.height = 256;
  const sign = new THREE.CanvasTexture(board); sign.colorSpace = THREE.SRGBColorSpace; sign.anisotropy = 8;
  const letter = () => {
    const c = board.getContext('2d');
    c.fillStyle = '#4b3323'; c.fillRect(0, 0, 1024, 256);
    c.strokeStyle = 'rgba(20,12,6,.35)'; c.lineWidth = 3;
    for (let y = 22; y < 256; y += 30) { c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(300, y + 14, 700, y - 14, 1024, y + 4); c.stroke(); }
    c.fillStyle = '#ffe9c4'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '190px "Saira Stencil One", Impact, sans-serif'; c.fillText('FOREST', 512, 140);
    sign.needsUpdate = true;
  };
  letter(); document.fonts?.load('190px "Saira Stencil One"').then(letter, () => {});
  const face = mat('#ffffff', { map: sign });
  g(new THREE.BoxGeometry(5.4, 1.35, .16), [timber, timber, timber, timber, face, face], 0, top - 1.95, .1);
  for (const x of [-2.1, 2.1]) g(new THREE.CylinderGeometry(.03, .03, .8, 6), iron, x, top - 1, .1);

  /* air and light */
  const dusk = scene.fog.color.clone(), shade = new THREE.Color('#83845f'), day = hemi.color.clone(), dim = new THREE.Color('#e6e6bd');
  const near = scene.fog.near, distance = scene.fog.far, power = hemi.intensity;
  let last = -1;
  const update = x => {
    const t = THREE.MathUtils.smoothstep(-x, -GATE.x + 1, -GATE.x + 16);
    if (t === last) return;
    last = t;
    scene.fog.color.lerpColors(dusk, shade, t);
    scene.fog.near = THREE.MathUtils.lerp(near, 9, t); scene.fog.far = THREE.MathUtils.lerp(distance, 62, t);
    hemi.color.lerpColors(day, dim, t); hemi.intensity = power * (1 + .4 * t);
  };

  const areas = [
    [WOODS.x0 + 1.2, WOODS.x1 - .3, WOODS.z0 + 1.2, WOODS.z1 - 1.2],
    [GATE.x - 2, GATE.x + 2, GATE.z - GATE.w / 2, GATE.z + GATE.w / 2],
  ];
  return { solids, areas, update };
}
