// The big gateway in the fence and the endless pine forest behind it.
// Nothing is stored: every tree is worked out from its place in a grid, so the forest goes on
// forever, stays the same when you come back, and only the part around you is drawn.
// Returns { solids, areas, blocked, update }.
import * as THREE from 'three';
import { makePieces, VIEW } from './far.js';

export const GATE = { x: -24, z: 10, w: 8, h: 7 };
const EDGE = -24.6;                       // the forest is everything past this
const CELL = 5.2, ROW = 10;               // one tree per cell; cells along one side of a piece of forest
const FENCE_STEP = 3;

// Steady random number from 0 to 1 for a grid cell
export function hash(x, z, k) {
  let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(k, 1274126177);
  h = Math.imul(h ^ h >>> 13, 1274126177); h ^= h >>> 16;
  h = Math.imul(h, 2246822519); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}
const rnd = (a, b) => a + Math.random() * (b - a);

function treeAt(i, j) {
  if (hash(i, j, 1) < .12) return null; // a gap now and then
  const x = (i + .5 + (hash(i, j, 2) - .5) * .62) * CELL, z = (j + .5 + (hash(i, j, 3) - .5) * .62) * CELL;
  if (x > EDGE - 3 || (x > -36 && Math.abs(z - GATE.z) < 4.6)) return null; // room at the fence and gate
  const s = .85 + hash(i, j, 4) * .65;
  return [x, 0, z, s, s * (.9 + hash(i, j, 5) * .4), hash(i, j, 6) * 6.28];
}
const LOG_CELL = 27;
function logAt(i, j) {
  const x = (i + .2 + hash(i, j, 11) * .6) * LOG_CELL, z = (j + .2 + hash(i, j, 12) * .6) * LOG_CELL;
  return x > EDGE - 12 ? null : [x, .3, z, 1, 1, hash(i, j, 13) * 3.14];
}

// Join shapes into one, each with its own colour, so a whole tree is a single draw
export function fuse(parts) {
  const pos = [], normal = [], color = [], c = new THREE.Color();
  for (const [geo, tone] of parts) {
    const g = geo.toNonIndexed(); c.set(tone);
    pos.push(...g.attributes.position.array); normal.push(...g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++) color.push(c.r, c.g, c.b);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  return out;
}

const at = new THREE.Object3D(), tint = new THREE.Color();
// A set of copies that can be laid out again as you walk
export const crowdIn = scene => (geo, m, max, colors) => {
  const o = new THREE.InstancedMesh(geo, m, max);
  o.frustumCulled = false; o.count = 0; scene.add(o);
  o.lay = list => {
    o.count = Math.min(max, list.length);
    for (let i = 0; i < o.count; i++) {
      const [x, y, z, s, sy, turn] = list[i];
      at.position.set(x, y, z); at.scale.set(s, sy, s); at.rotation.set(0, turn, 0); at.updateMatrix();
      o.setMatrixAt(i, at.matrix);
      if (colors) o.setColorAt(i, tint.set(colors[Math.floor(turn * 97) % colors.length]));
    }
    o.instanceMatrix.needsUpdate = true;
    if (o.instanceColor) o.instanceColor.needsUpdate = true;
    o.computeBoundingSphere(); // bullets check this first
  };
  return o;
};
// Every cell within reach of a point
export const around = (cx, cz, reach, size, make) => {
  const list = [];
  for (let i = Math.floor((cx - reach) / size); i <= (cx + reach) / size; i++) {
    for (let j = Math.floor((cz - reach) / size); j <= (cz + reach) / size; j++) {
      const t = make(i, j);
      if (t && (t[0] - cx) ** 2 + (t[2] - cz) ** 2 < reach * reach) list.push(t);
    }
  }
  return list;
};

// A painted wooden board
export function signBoard(text, wood, ink) {
  const board = document.createElement('canvas'); board.width = 1024; board.height = 256;
  const sign = new THREE.CanvasTexture(board); sign.colorSpace = THREE.SRGBColorSpace; sign.anisotropy = 8;
  const letter = () => {
    const c = board.getContext('2d');
    c.fillStyle = wood; c.fillRect(0, 0, 1024, 256);
    c.strokeStyle = 'rgba(20,12,6,.35)'; c.lineWidth = 3;
    for (let y = 22; y < 256; y += 30) { c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(300, y + 14, 700, y - 14, 1024, y + 4); c.stroke(); }
    c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '190px "Saira Stencil One", Impact, sans-serif'; c.fillText(text, 512, 140);
    sign.needsUpdate = true;
  };
  letter(); document.fonts?.load('190px "Saira Stencil One"').then(letter, () => {});
  return sign;
}

export function buildForest(scene, { mat, paint, tuft }) {
  const solids = [];
  const put = (geo, m, x, y, z, parent = scene) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
  const crowd = crowdIn(scene);

  /* ground */
  const flat = (geo, extra, order) => {
    const o = put(geo, new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: order * 2, polygonOffsetUnits: order * 40, ...extra }), 0, 0, 0);
    o.renderOrder = order; o.userData.skip = true;
    return o;
  };
  const TILE = 12, WIDE = 768;
  const litter = fade => (g, w, h) => {
    g.fillStyle = '#4b5230'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5000; i++) { g.fillStyle = ['rgba(92,66,38,.4)', 'rgba(38,48,24,.4)', 'rgba(120,110,60,.22)'][i % 3]; g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 5), rnd(1, 5)); }
    if (!fade) return;
    g.globalCompositeOperation = 'destination-in';
    const s = g.createLinearGradient(0, 0, w, 0); s.addColorStop(0, '#000'); s.addColorStop(1, 'transparent');
    g.fillStyle = s; g.fillRect(0, 0, w, h);
  };
  const floor = flat(new THREE.PlaneGeometry(WIDE, WIDE), { map: paint(512, 512, litter(false), WIDE / TILE, WIDE / TILE) }, -3);
  const rim = flat(new THREE.PlaneGeometry(6, WIDE), { map: paint(256, 512, litter(true), 1, WIDE / TILE) }, -3); // fades into the field
  rim.material.map.wrapS = THREE.ClampToEdgeWrapping; // no thin line at its outer edge
  floor.rotation.x = rim.rotation.x = -Math.PI / 2;
  floor.position.y = rim.position.y = -.026;
  const FLOOR_X = EDGE - 3 - WIDE / 2; rim.position.x = EDGE;

  // Paths from the warehouse to the two gates, where they fade out
  const dirt = paint(128, 128, (g, w, h) => {
    g.fillStyle = '#96704a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) { g.fillStyle = i % 2 ? 'rgba(70,48,28,.3)' : 'rgba(200,165,120,.25)'; g.fillRect(rnd(0, w), rnd(0, h), 3, 2); }
    g.globalCompositeOperation = 'destination-in';
    const s = g.createLinearGradient(0, 0, w, 0);
    s.addColorStop(0, 'transparent'); s.addColorStop(.28, '#000'); s.addColorStop(.72, '#000'); s.addColorStop(1, 'transparent');
    g.fillStyle = s; g.fillRect(0, 0, w, h);
  });
  const trail = points => {
    const line = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    const STEPS = 40, pos = [], uv = [], tone = [], index = [];
    line.getSpacedPoints(STEPS).forEach((p, i) => {
      const d = line.getTangentAt(i / STEPS), w = 1.7, a = Math.min(1, (STEPS - i) / 7);
      pos.push(p.x - d.z * w, -.02, p.z + d.x * w, p.x + d.z * w, -.02, p.z - d.x * w);
      uv.push(0, i / 4, 1, i / 4); tone.push(1, 1, 1, a, 1, 1, 1, a);
      if (i) index.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2, i * 2 + 1, i * 2 - 1);
    });
    const ribbon = new THREE.BufferGeometry();
    ribbon.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    ribbon.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    ribbon.setAttribute('color', new THREE.Float32BufferAttribute(tone, 4));
    ribbon.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    ribbon.setIndex(index);
    flat(ribbon, { vertexColors: true, map: dirt }, -2);
  };
  trail([[0, 5], [-4, 8.6], [-13, 9.8], [-22, 10], [-27, 10]]);
  trail([[0, 6], [.7, 14], [-.5, 24], [0, 33], [0, 38]]);

  /* what grows here */
  const cone = (r, h, y) => new THREE.ConeGeometry(r, h, 9).translate(0, y, 0);
  const full = fuse([[new THREE.CylinderGeometry(.17, .38, 9, 8, 1, true).translate(0, 4.4, 0), '#5b4131'],
    [cone(2.3, 4, 9.2), '#46724c'], [cone(1.8, 3.6, 11.4), '#4b7950'], [cone(1.2, 3.2, 13.5), '#528254']]);
  const plain = (r, h, y) => new THREE.ConeGeometry(r, h, 6, 1, true).translate(0, y, 0);
  const simple = fuse([[new THREE.CylinderGeometry(.17, .38, 9, 4, 1, true).translate(0, 4.4, 0), '#5b4131'],
    [plain(2.3, 4, 9.2), '#46724c'], [plain(1.8, 3.6, 11.4), '#4b7950'], [plain(1.2, 3.2, 13.5), '#528254']]);
  const trees = makePieces(scene, {
    size: CELL * ROW, max: ROW * ROW, full, simple, material: mat('#ffffff', { roughness: 1, vertexColors: true }), colors: ['#ffffff', '#d3ddd6', '#f3f7cf', '#e3efe0'],
    things(i, j) {
      const list = [];
      if (i * CELL * ROW < EDGE) for (let a = 0; a < ROW; a++) for (let b = 0; b < ROW; b++) { const t = treeAt(i * ROW + a, j * ROW + b); if (t) list.push(t); }
      return list;
    },
  });
  const mushrooms = crowd(fuse([[new THREE.CylinderGeometry(.025, .035, .14, 8).translate(0, .06, 0), '#e6d8bd'],
    [new THREE.SphereGeometry(.09, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, .12, 0), '#b8402f']]), mat('#ffffff', { vertexColors: true }), 160);
  const LOG = 3.2;
  const cap = s => new THREE.CircleGeometry(.33, 16).rotateY(s * Math.PI / 2).translate(s * (LOG / 2 + .005), 0, 0);
  const logs = crowd(fuse([[new THREE.CylinderGeometry(.33, .35, LOG, 14).rotateZ(Math.PI / 2), '#5a4232'], [cap(1), '#c39a68'], [cap(-1), '#c39a68']]), mat('#ffffff', { vertexColors: true }), 90);
  const grass = crowd(tuft, new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide }), 1700, ['#587a3a', '#466a38', '#6f8240']);
  grass.userData.skip = true; grass.raycast = () => {};

  // Evening light falling between the trees
  const beams = crowd(new THREE.PlaneGeometry(2.6, 13).rotateZ(.42).rotateX(.35), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, opacity: .3, map: paint(64, 128, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, 'rgba(255,190,110,0)'); s.addColorStop(.4, 'rgba(255,190,110,.85)'); s.addColorStop(1, 'rgba(255,190,110,0)');
    g.fillStyle = s; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-in';
    const e = g.createLinearGradient(0, 0, w, 0); e.addColorStop(0, 'transparent'); e.addColorStop(.5, '#000'); e.addColorStop(1, 'transparent');
    g.fillStyle = e; g.fillRect(0, 0, w, h);
  }) }), 130);
  beams.userData.skip = true; beams.raycast = () => {};

  /* the field's fence carries on along the edge of the forest, as far as you walk */
  const wood = mat('#8a6a4a'), RUN = 720;
  const fence = dir => {
    const g = new THREE.Group(); scene.add(g);
    for (const y of [.5, .95]) put(new THREE.BoxGeometry(.05, .11, RUN), wood, 0, y, dir * RUN / 2, g);
    const n = RUN / FENCE_STEP, poles = new THREE.InstancedMesh(new THREE.BoxGeometry(.14, 1.25, .14), wood, n);
    at.rotation.set(0, 0, 0); at.scale.setScalar(1);
    for (let i = 0; i < n; i++) { at.position.set(0, .57, dir * (i + 1) * FENCE_STEP); at.updateMatrix(); poles.setMatrixAt(i, at.matrix); }
    g.add(poles); g.position.x = GATE.x;
    return g;
  };
  const fenceUp = fence(1), fenceDown = fence(-1), FIELD_Z = [-18, 34];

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

  const face = mat('#ffffff', { map: signBoard('FOREST', '#4b3323', '#ffe9c4') });
  g(new THREE.BoxGeometry(5.4, 1.35, .16), [timber, timber, timber, timber, face, face], 0, top - 1.95, .1);
  for (const x of [-2.1, 2.1]) g(new THREE.CylinderGeometry(.03, .03, .8, 6), iron, x, top - 1, .1);

  const snap = (v, step) => Math.round(v / step) * step;
  let treeX = Infinity, treeZ = 0, lowX = Infinity, lowZ = 0;
  const update = (x, z) => {
    trees.update(x, z);
    const near = x < EDGE + VIEW;
    for (const o of [logs, grass, mushrooms, beams, floor, rim]) o.visible = near;
    if (!near) return;
    const cx = Math.min(x, -55); // from the field you look at the first stretch of forest
    if (Math.abs(cx - treeX) > 7 || Math.abs(z - treeZ) > 7) {
      treeX = cx; treeZ = z;
      logs.lay(around(cx, z, 110, LOG_CELL, logAt));
      beams.lay(around(cx, z, 80, 19, (i, j) => {
        const bx = (i + hash(i, j, 21)) * 19, bz = (j + hash(i, j, 22)) * 19;
        return bx > EDGE - 5 ? null : [bx, 6.9, bz, .9 + hash(i, j, 23) * .5, 1, .6];
      }));
      const caps = [];
      for (const [a, , b, , , turn] of around(cx, z, 40, CELL, treeAt)) {
        if (turn < 5.7) continue; // around a few of the trees
        for (let k = 0; k < 3; k++) caps.push([a + Math.cos(turn + k * .5) * .65, 0, b + Math.sin(turn + k * .5) * .65, .8 + k * .25, .8 + k * .25, k]);
      }
      mushrooms.lay(caps);
      floor.position.x = FLOOR_X + Math.min(0, snap(x - FLOOR_X, TILE));
      floor.position.z = rim.position.z = snap(z, TILE);
      fenceUp.position.z = FIELD_Z[1] + Math.max(0, snap(z - FIELD_Z[1] - RUN / 2, FENCE_STEP));
      fenceDown.position.z = FIELD_Z[0] + Math.min(0, snap(z - FIELD_Z[0] + RUN / 2, FENCE_STEP));
    }
    const gx = Math.min(x, -40);
    if (Math.abs(gx - lowX) > 4 || Math.abs(z - lowZ) > 4) {
      lowX = gx; lowZ = z;
      grass.lay(around(gx, z, 34, 1.6, (i, j) => {
        const a = (i + hash(i, j, 31)) * 1.6, b = (j + hash(i, j, 32)) * 1.6;
        const up = Math.min(1, (34 - Math.hypot(a - gx, b - z)) / 9); // grows as you come closer, instead of popping up
        return a > EDGE - .4 || up <= 0 || hash(i, j, 33) < .2 ? null : [a, -.03, b, .9 + hash(i, j, 34) * 1.2, (.8 + hash(i, j, 35) * 1.1) * up, hash(i, j, 36) * 6.28];
      }));
    }
  };

  // Is a person of this size touching a trunk or a fallen log?
  const blocked = (x, z, size) => {
    if (x > EDGE) return false;
    const i = Math.floor(x / CELL), j = Math.floor(z / CELL);
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
      const t = treeAt(a, b);
      if (t && Math.hypot(t[0] - x, t[2] - z) < size + .3 * t[3]) return true;
    }
    const l = logAt(Math.floor(x / LOG_CELL), Math.floor(z / LOG_CELL));
    if (!l) return false;
    const dx = x - l[0], dz = z - l[2], c = Math.cos(l[5]), s = Math.sin(l[5]);
    const along = Math.max(-LOG / 2, Math.min(LOG / 2, dx * c - dz * s));
    return Math.hypot(dx - along * c, dz + along * s) < size + .33;
  };

  const areas = [
    [-Infinity, EDGE - .3, -Infinity, Infinity],
    [GATE.x - 2, GATE.x + 2, GATE.z - GATE.w / 2, GATE.z + GATE.w / 2],
  ];
  return { solids, areas, blocked, update };
}
