// The Grasslands around the warehouse: sky, field, trees, fence and the building's outside.
// Returns { solids, areas, blocked, update }; boxes are [x0, x1, z0, z1].
import * as THREE from 'three';
import { buildForest, GATE } from './forest.js';

export const FIELD = { x0: -24, x1: 24, z0: -18, z1: 34 }; // inside the fence
const SUN = new THREE.Vector3(-.62, .2, .76).normalize();  // direction towards the sun

export function buildOutside(scene, { ROOM, DOOR, mat, metal, paint, steel, hemi }) {
  const { w: W, d: D, h: H } = ROOM;
  const solids = [];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const put = (geo, m, x, y, z, parent = scene) => {
    const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o;
  };
  const box = (w, h, d, m, x, y, z) => put(new THREE.BoxGeometry(w, h, d), m, x, y, z);

  /* sky; everything far away moves along once you leave the field, so you never reach it */
  const distant = new THREE.Group(); scene.add(distant);
  const dusk = '#e9a07a';
  scene.fog = new THREE.Fog(dusk, 30, 150);
  const sky = put(new THREE.SphereGeometry(190, 32, 24), new THREE.MeshBasicMaterial({
    side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false,
    map: paint(8, 512, (g, w, h) => {
      const s = g.createLinearGradient(0, 0, 0, h);
      s.addColorStop(0, '#5a2c40'); s.addColorStop(.28, '#a34d4c'); s.addColorStop(.44, '#e88a58'); s.addColorStop(.5, '#ffc78a'); s.addColorStop(1, '#ffc78a');
      g.fillStyle = s; g.fillRect(0, 0, w, h);
    }),
  }), 0, 0, 0, distant);
  sky.renderOrder = -2;
  const sun = put(new THREE.CircleGeometry(15, 48), new THREE.MeshBasicMaterial({ color: '#ffe3b0', fog: false, depthWrite: false, toneMapped: false }), ...SUN.clone().multiplyScalar(180), distant);
  sun.lookAt(0, 0, 0); sun.renderOrder = -1;
  for (const o of [sky, sun]) { o.userData.skip = true; o.raycast = () => {}; }

  /* ground and hills */
  const field = new THREE.Mesh(new THREE.CircleGeometry(170, 48), mat('#ffffff', { roughness: 1, map: paint(512, 512, (g, w, h) => {
    g.fillStyle = '#7d9c46'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = ['rgba(60,90,30,.25)', 'rgba(190,200,100,.2)', 'rgba(110,140,60,.3)'][i % 3];
      g.fillRect(rnd(0, w), rnd(0, h), 2, rnd(2, 7));
    }
  }, 60, 60) }));
  field.rotation.x = -Math.PI / 2; field.position.y = -.03; scene.add(field);
  // Dirt in front of the door
  const dirt = put(new THREE.PlaneGeometry(6, 9), new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 1, map: paint(256, 256, g => {
    const s = g.createRadialGradient(128, 60, 20, 128, 100, 128);
    s.addColorStop(0, 'rgba(150,112,74,.95)'); s.addColorStop(.6, 'rgba(150,112,74,.7)'); s.addColorStop(1, 'rgba(150,112,74,0)');
    g.fillStyle = s; g.fillRect(0, 0, 256, 256);
  }) }), 0, -.02, D / 2 + 4.3);
  dirt.rotation.x = -Math.PI / 2; dirt.userData.skip = true; dirt.renderOrder = -2;

  const ball = new THREE.SphereGeometry(1, 40, 20);
  const green = mat('#6d8f43'), far = mat('#8a4f56'), farther = mat('#a96158');
  for (const [m, dist, tall, wide, n, turn] of [[green, 78, 9, 26, 11, 0], [far, 112, 24, 34, 11, .3], [farther, 145, 38, 40, 12, .1]]) {
    for (let i = 0; i < n; i++) {
      const a = turn + i / n * Math.PI * 2;
      if (m === green && Math.sin(a) < -.35) continue; // the forest is there
      put(ball, m, Math.sin(a) * dist, -2, Math.cos(a) * dist, distant).scale.set(wide * rnd(.85, 1.2), tall * rnd(.6, 1.15), wide * .7);
    }
  }

  /* long evening shadows, painted on the ground */
  const shadow = new THREE.MeshBasicMaterial({ color: '#1d2414', transparent: true, opacity: .34, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -40 });
  const cast = (points, y) => { // points: outline on the ground, in order
    const g = new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, z))));
    const o = put(g, shadow, 0, y, 0); o.rotation.x = Math.PI / 2; o.userData.skip = true; o.renderOrder = -1;
  };
  const away = h => [-SUN.x / SUN.y * h * .55, -SUN.z / SUN.y * h * .55];
  const [bx, bz] = away(H + .6), hw = W / 2 + .1, hd = D / 2 + .1;
  cast([[-hw, -hd], [-hw + bx, -hd + bz], [hw + bx, -hd + bz], [hw + bx, hd + bz], [hw, hd], [hw, -hd]], -.012);

  /* trees */
  const bark = mat('#5d4030'), leaves = [mat('#5f7f38'), mat('#7b9440'), mat('#4e7038')];
  const crown = new THREE.IcosahedronGeometry(1, 2), trunk = new THREE.CylinderGeometry(.14, .22, 2.4, 10);
  const tree = (x, z, s, i) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); g.rotation.y = i; scene.add(g);
    put(trunk, bark, 0, 1.15, 0, g);
    [[0, 3.1, 0, 1.35], [.8, 2.6, .3, .9], [-.75, 2.7, -.2, .95], [.1, 2.6, -.8, .85], [0, 3.9, .1, .85]]
      .forEach(([a, b, c, r], k) => put(crown, leaves[(i + (k > 2)) % 3], a, b, c, g).scale.set(r, r * .82, r));
    const [sx, sz] = away(4 * s), l = Math.hypot(sx, sz), nx = -sz / l, nz = sx / l, p = [];
    for (let k = 0; k <= 14; k++) { const a = k / 14 * Math.PI * 2; p.push([x + sx * (.72 + Math.cos(a) * .4) + nx * Math.sin(a) * 1.5 * s, z + sz * (.72 + Math.cos(a) * .4) + nz * Math.sin(a) * 1.5 * s]); }
    cast(p, -.016 + i * .0004);
    if (x > FIELD.x0 && x < FIELD.x1 && z > FIELD.z0 && z < FIELD.z1) solids.push([x - .2 * s, x + .2 * s, z - .2 * s, z + .2 * s]);
  };
  [[-10, 13, 1.2], [11, 17, 1.35], [17, 7, 1], [-17, 24, 1.3], [5, 29, 1.1], [-15, -8, 1.15], [14, -11, 1.25],
    [-12, 46, 1.7], [16, 48, 1.5], [36, 26, 1.7], [38, -4, 1.5], [6, -34, 1.6], [30, -28, 1.5]]
    .forEach(([x, z, s], i) => tree(x, z, s, i));

  /* grass */
  const blade = [], normal = [];
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05, r = .05 + (i % 3) * .035, x = Math.cos(a) * r, z = Math.sin(a) * r, h = .2 + (i % 3) * .07;
    blade.push(x - Math.sin(a) * .018, 0, z + Math.cos(a) * .018, x + Math.sin(a) * .018, 0, z - Math.cos(a) * .018, x * 2.1, h, z * 2.1);
    for (let k = 0; k < 3; k++) normal.push(0, 1, 0);
  }
  const tuft = new THREE.BufferGeometry();
  tuft.setAttribute('position', new THREE.Float32BufferAttribute(blade, 3));
  tuft.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  const COUNT = 2600;
  const grass = new THREE.InstancedMesh(tuft, new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide }), COUNT);
  const at = new THREE.Object3D(), tint = new THREE.Color();
  for (let i = 0; i < COUNT;) {
    // Thicker near the door, thinner far away
    const a = rnd(0, Math.PI * 2), r = 4 + Math.random() ** 1.4 * 34, x = Math.sin(a) * r, z = Math.cos(a) * r + 3;
    if (Math.abs(x) < W / 2 + .4 && Math.abs(z) < D / 2 + .4) continue;
    if (Math.abs(x) < 1.8 && z > 0 && z < D / 2 + 6) continue;
    if (x < FIELD.x0 || (x < 0 && Math.abs(z - Math.min(10, 5 - x * .8)) < 1.5)) continue; // forest, path
    at.position.set(x, -.04, z); at.rotation.y = rnd(0, 6); at.scale.setScalar(rnd(.7, 1.7)); at.updateMatrix();
    grass.setMatrixAt(i, at.matrix);
    grass.setColorAt(i, tint.set(['#8fae4c', '#a9b957', '#76973f'][i % 3]));
    i++;
  }
  grass.userData.skip = true; grass.raycast = () => {}; // bullets go straight through
  scene.add(grass);

  /* fence */
  const wood = mat('#8a6a4a');
  const { x0, x1, z0, z1 } = FIELD, posts = [];
  for (let x = x0; x <= x1; x += 3) posts.push([x, z0], [x, z1]);
  for (let z = z0 + 3; z < z1; z += 3) {
    posts.push([x1, z]);
    if (Math.abs(z - GATE.z) > GATE.w / 2 + 1.5) posts.push([x0, z]);
  }
  const pole = new THREE.InstancedMesh(new THREE.BoxGeometry(.14, 1.25, .14), wood, posts.length);
  posts.forEach(([x, z], i) => { at.position.set(x, .57, z); at.rotation.set(0, 0, 0); at.scale.setScalar(1); at.updateMatrix(); pole.setMatrixAt(i, at.matrix); });
  scene.add(pole);
  for (const y of [.5, .95]) {
    for (const z of [z0, z1]) box(x1 - x0, .11, .05, wood, (x0 + x1) / 2, y, z);
    box(.05, .11, z1 - z0, wood, x1, y, (z0 + z1) / 2);
    // The west side leaves room for the forest gate
    const a = GATE.z - GATE.w / 2 - .6, b = GATE.z + GATE.w / 2 + .6;
    box(.05, .11, a - z0, wood, x0, y, (z0 + a) / 2);
    box(.05, .11, z1 - b, wood, x0, y, (z1 + b) / 2);
  }

  /* the warehouse from outside; these walls also keep the lamp's light in */
  const wall = (w, h, d, x, y, z) => {
    const o = box(w, h, d, metal(Math.max(w, d), '#8d9a9c'), x, y, z);
    o.castShadow = true;
    return o;
  };
  const t = .1, T = D / 2 + t / 2 + .01, side = (W - DOOR.w) / 2;
  wall(W + .22, H, t, 0, H / 2, -T);
  for (const s of [-1, 1]) {
    wall(t, H, D + .02, s * (W / 2 + t / 2 + .01), H / 2, 0);
    wall(side + .1, H, t, s * (DOOR.w / 2 + side / 2 + .05), H / 2, T);
  }
  wall(DOOR.w, H - DOOR.h, t, 0, (H + DOOR.h) / 2, T);

  const RISE = 1.1, slope = Math.atan2(RISE, W / 2), len = Math.hypot(W / 2, RISE) + .4;
  const roof = metal(D, '#4a4650');
  for (const s of [-1, 1]) {
    const o = box(len, .09, D + .9, roof, s * (W / 4 + .16), H + RISE / 2 - .02, 0);
    o.rotation.z = -s * slope;
  }
  const gable = new THREE.Shape([new THREE.Vector2(-W / 2 - .1, 0), new THREE.Vector2(W / 2 + .1, 0), new THREE.Vector2(0, RISE)]);
  for (const s of [-1, 1]) put(new THREE.ShapeGeometry(gable), mat('#66706f', { side: THREE.DoubleSide }), 0, H, s * (T + t / 2));

  const lit = new THREE.MeshBasicMaterial({ color: '#ffcf8a' });
  for (const z of [-1.6, 1.6]) {
    const x = -W / 2 - t - .02;
    put(new THREE.PlaneGeometry(2.4, 1.1), lit, x, 2.6, z).rotation.y = -Math.PI / 2;
    for (const y of [2.02, 3.18]) box(.08, .09, 2.55, steel, x, y, z);
    for (const k of [-1.23, -.41, .41, 1.23]) box(.07, 1.2, .06, steel, x, 2.6, z + k);
  }

  const X = W / 2 + .12, Zb = D / 2 + .12;
  solids.push([-X, -W / 2 + .1, -Zb, Zb], [W / 2 - .1, X, -Zb, Zb], [-X, X, -Zb, -D / 2 + .2],
    [-X, -DOOR.w / 2, D / 2 - .2, Zb], [DOOR.w / 2, X, D / 2 - .2, Zb]);
  const forest = buildForest(scene, { mat, paint, hemi, tuft });
  return {
    solids: [...solids, ...forest.solids],
    areas: [[FIELD.x0 + .5, FIELD.x1 - .5, FIELD.z0 + .5, FIELD.z1 - .5], ...forest.areas],
    blocked: forest.blocked,
    update(x, z) {
      forest.update(x, z);
      const past = (v, lo, hi) => Math.min(0, v - lo) + Math.max(0, v - hi), tile = 340 / 60;
      distant.position.set(past(x, FIELD.x0, FIELD.x1), 0, past(z, FIELD.z0, FIELD.z1));
      field.position.x = Math.round(distant.position.x / tile) * tile; // whole tiles, so the grass doesn't slide
      field.position.z = Math.round(distant.position.z / tile) * tile;
    },
  };
}
