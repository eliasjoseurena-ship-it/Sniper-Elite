// The Arctic: endless snow past the field's far fence, straight out from the warehouse door.
// Like the forest, every lump of ice is worked out from its place in a grid and nothing is stored.
// Returns { solids, areas, blocked, update }.
import * as THREE from 'three';
import { hash, around, crowdIn, fuse, signBoard } from './forest.js';
import { makePieces, farMaterial, VIEW } from './far.js';

export const ICE_GATE = { x: 0, z: 34, w: 7, h: 6 };
const WEST = -24, SOUTH = 34;             // snow is everything beyond both
const SPIKE = 13, BERG = 58, DRIFT = 9, POND = 46, PEAK = 250, STEP = 3;
const rnd = (a, b) => a + Math.random() * (b - a);

// [x, y, z, size, height, turn], kept clear of the fences and the way in
const place = (i, j, k, cell, gap, edge) => {
  if (hash(i, j, k) < gap) return null;
  const x = (i + .2 + hash(i, j, k + 1) * .6) * cell, z = (j + .2 + hash(i, j, k + 2) * .6) * cell;
  if (x < WEST + edge || z < SOUTH + edge || (Math.abs(x) < 6 + edge && z < SOUTH + 26)) return null;
  return [x, z, hash(i, j, k + 3), hash(i, j, k + 4), hash(i, j, k + 5) * 6.28];
};
const spikeAt = (i, j) => { const p = place(i, j, 41, SPIKE, .25, 4); return p && [p[0], -.1, p[1], .7 + p[2] * 1.1, .6 + p[3] * 1.5, p[4]]; };
const bergAt = (i, j) => { const p = place(i, j, 51, BERG, .2, 22); return p && [p[0], -.6, p[1], .8 + p[2] * .9, .7 + p[3] * 1.3, p[4]]; };
const driftAt = (i, j) => { const p = place(i, j, 61, DRIFT, .35, 5); return p && [p[0], -.12, p[1], 1 + p[2] * 2.2, .25 + p[3] * .35, p[4]]; };
const pondAt = (i, j) => { const p = place(i, j, 71, POND, .25, 12); return p && [p[0], -.02, p[1], 4 + p[2] * 6, 1, p[4]]; };
const SPIKE_R = .85, BERG_R = 4.6;
// Mountains start well past the gate and go on forever. size is the radius at the foot, in metres
const peakAt = (i, j) => {
  const x = (i + .2 + hash(i, j, 81) * .6) * PEAK, z = (j + .2 + hash(i, j, 82) * .6) * PEAK, s = 78 + hash(i, j, 83) * 42;
  return x < WEST + s + 40 || z < SOUTH + s + 150 ? null : [x, -1, z, s, s * (.85 + hash(i, j, 84) * .55), hash(i, j, 85) * 6.28];
};
const foot = a => 1 + .1 * Math.sin(a * 3 + 1) + .07 * Math.sin(a * 5 + 2); // how far the foot reaches each way

export function buildArctic(scene, { mat, paint }) {
  const solids = [], crowd = crowdIn(scene);
  const put = (geo, m, x, y, z, parent = scene) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };

  /* snow, fading into the grass along both fences */
  const WIDE = 784, TILE = 14;
  const snowMat = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -120, map: paint(512, 512, (g, w, h) => {
    g.fillStyle = '#e4edf3'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { // soft wind ripples, wrapped so the tiles join up
      const x = rnd(0, w), y = rnd(0, h), r = rnd(20, 70);
      for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
        const s = g.createRadialGradient(0, 0, 0, 0, 0, r);
        s.addColorStop(0, i % 2 ? 'rgba(255,255,255,.5)' : 'rgba(165,190,212,.28)'); s.addColorStop(1, 'rgba(255,255,255,0)');
        g.save(); g.translate(x + ox, y + oy); g.scale(1.8, .5); g.fillStyle = s; g.fillRect(-r, -r, r * 2, r * 2); g.restore();
      }
    }
    for (let i = 0; i < 1500; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.9)' : 'rgba(150,175,200,.35)'; g.fillRect(rnd(0, w), rnd(0, h), 1.5, 1.5); }
  }, WIDE / TILE, WIDE / TILE) });
  snowMat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFloor;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFloor = (modelMatrix * vec4(position, 1.)).xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFloor;')
      .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.a *= smoothstep(${WEST}., ${WEST + 2}., vFloor.x) * smoothstep(${SOUTH - 1}., ${SOUTH + 4}., vFloor.y);`);
  };
  const floor = put(new THREE.PlaneGeometry(WIDE, WIDE), snowMat, 0, -.026, 0);
  floor.rotation.x = -Math.PI / 2; floor.renderOrder = -3; floor.userData.skip = true;

  /* ice */
  const ice = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, flatShading: true, roughness: .35 });
  const shard = (r, h, x, z, tiltX, tiltZ, tone) => [new THREE.ConeGeometry(r, h, 5).translate(0, h / 2, 0).rotateX(tiltX).rotateZ(tiltZ).translate(x, 0, z), tone];
  const few = (r, h, x, z, tiltX, tiltZ, tone) => [new THREE.ConeGeometry(r, h, 4, 1, true).translate(0, h / 2, 0).rotateX(tiltX).rotateZ(tiltZ).translate(x, 0, z), tone];
  const SPIKES = 8;
  const spikes = makePieces(scene, { size: SPIKE * SPIKES, max: SPIKES * SPIKES, material: ice,
    simple: fuse([few(.55, 2.7, 0, 0, .05, -.08, '#b9dcee'), few(.42, 1.8, .45, .15, .1, -.4, '#9ccbe4'), few(.4, 1.5, -.4, .25, .25, .38, '#cfe8f4')]),
    things(i, j) {
      const list = [];
      if ((i + 1) * SPIKE * SPIKES > WEST && (j + 1) * SPIKE * SPIKES > SOUTH) for (let a = 0; a < SPIKES; a++) for (let b = 0; b < SPIKES; b++) { const t = spikeAt(i * SPIKES + a, j * SPIKES + b); if (t) list.push(t); }
      return list;
    },
    full: fuse([shard(.55, 2.7, 0, 0, .05, -.08, '#b9dcee'), shard(.42, 1.8, .45, .15, .1, -.4, '#9ccbe4'), shard(.4, 1.5, -.4, .25, .25, .38, '#cfe8f4'),
    shard(.34, 1.1, .05, -.5, -.45, .05, '#a9d3e9'), shard(.28, .9, -.35, -.35, -.3, .5, '#8fc0dc')]) });
  const rough = (() => { // a big uneven block, flat on top, with snow lying on it
    const g = new THREE.IcosahedronGeometry(1, 2).toNonIndexed(), p = g.attributes.position, c = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .16 * Math.sin(x * 5.1 + z * 3.7) + .12 * Math.sin(y * 6.3 + x * 2.9);
      p.setXYZ(i, x * k * 4.4, Math.max(0, Math.min(.72 + .1 * Math.sin(x * 4), y * k)) * 6.4, z * k * 3.9);
    }
    g.computeVertexNormals();
    const n = g.attributes.normal, white = new THREE.Color('#f4f9fc'), blue = new THREE.Color('#8fc2dd'), deep = new THREE.Color('#5f9fc4'), t = new THREE.Color();
    for (let i = 0; i < p.count; i++) { n.getY(i) > .55 && p.getY(i) > 2.6 ? t.copy(white) : t.lerpColors(deep, blue, Math.min(1, p.getY(i) / 4)); c.push(t.r, t.g, t.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    return g;
  })();
  const bergs = crowd(rough, ice, 110);

  /* really tall snowy mountains */
  const alp = (() => {
    const AROUND = 40, UP = 15, points = [], c = [];
    const point = (i, k) => {
      const r = i / UP, a = k / AROUND * Math.PI * 2, far = r * foot(a), x = Math.cos(a) * far, z = Math.sin(a) * far;
      const ridge = Math.sin(a * 4 + r * 3) * .55 + Math.sin(a * 9 - r * 7) * .3 + Math.sin(a * 17 + r * 19) * .15;
      let y = (1 - r) ** 1.25 * 1.8 * (1 + ridge * .3 * Math.sin(r * Math.PI));
      for (const [px, pz, h, w] of [[.38, .14, 1.02, .5], [-.3, -.34, .8, .46]]) y = Math.max(y, h * (1 - Math.hypot(x - px, z - pz) / w) ** 1 * (1 + ridge * .15)); // shoulders
      return new THREE.Vector3(x, r === 1 ? 0 : Math.max(0, y), z);
    };
    for (let i = 0; i < UP; i++) for (let k = 0; k < AROUND; k++) {
      const a = point(i, k), b = point(i, k + 1), d = point(i + 1, k), e = point(i + 1, k + 1);
      if (i) points.push([a, b, e]);
      points.push([a, e, d]);
    }
    const snow = new THREE.Color('#f5f9fc'), rock = new THREE.Color('#6f8297'), dark = new THREE.Color('#56687d'), n = new THREE.Vector3(), t = new THREE.Triangle(), pos = [];
    points.forEach((p, i) => {
      t.set(...p).getNormal(n);
      const steep = Math.abs(n.y) + Math.sin(i * 12.99) * .05, top = Math.max(...p.map(v => v.y));
      const tone = top > 1.25 || steep > .5 ? snow : i % 3 ? rock : dark;
      for (const v of p) { pos.push(v.x, v.y, v.z); c.push(tone.r, tone.g, tone.b); }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    g.computeVertexNormals();
    return g;
  })();
  const peaks = crowd(alp, farMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, side: THREE.DoubleSide }), .28), 60);
  const drifts = crowd(new THREE.SphereGeometry(1, 12, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.2, .62), mat('#eaf2f7', { roughness: 1 }), 1400);
  const ponds = crowd(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2).scale(1, 1, .7), new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: .15, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -160, map: paint(256, 256, g => {
    const s = g.createRadialGradient(128, 128, 20, 128, 128, 127);
    s.addColorStop(0, 'rgba(92,150,184,.95)'); s.addColorStop(.75, 'rgba(140,188,212,.9)'); s.addColorStop(.92, 'rgba(214,232,241,.6)'); s.addColorStop(1, 'rgba(230,240,246,0)');
    g.fillStyle = s; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(236,247,252,.65)'; g.lineWidth = 1.4; // cracks
    for (let i = 0; i < 9; i++) { let x = rnd(70, 186), y = rnd(70, 186), a = rnd(0, 6.28); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { a += rnd(-.6, .6); x += Math.cos(a) * 12; y += Math.sin(a) * 12; g.lineTo(x, y); } g.stroke(); }
  }) }), 190);
  ponds.userData.skip = true; ponds.raycast = () => {}; ponds.renderOrder = -2;

  /* falling snow */
  const FLAKES = 700, BOX = 36, TALL = 14, flakes = new Float32Array(FLAKES * 3), fall = [];
  for (let i = 0; i < FLAKES; i++) { flakes.set([rnd(0, BOX), rnd(0, TALL), rnd(0, BOX)], i * 3); fall.push(rnd(.8, 1.9)); }
  const dots = new THREE.BufferGeometry(); dots.setAttribute('position', new THREE.BufferAttribute(flakes, 3));
  const snowfall = new THREE.Points(dots, new THREE.PointsMaterial({ color: '#ffffff', size: .09, transparent: true, depthWrite: false, fog: false, map: paint(32, 32, g => {
    const s = g.createRadialGradient(16, 16, 0, 16, 16, 16); s.addColorStop(0, '#fff'); s.addColorStop(.5, 'rgba(255,255,255,.8)'); s.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = s; g.fillRect(0, 0, 32, 32);
  }) }));
  snowfall.frustumCulled = false; snowfall.raycast = () => {}; snowfall.userData.skip = true; scene.add(snowfall);

  /* the far fence carries on east, as far as you walk */
  const wood = mat('#8a6a4a'), RUN = 720, at = new THREE.Object3D();
  const fence = new THREE.Group(); fence.position.set(24, 0, SOUTH); scene.add(fence);
  for (const y of [.5, .95]) put(new THREE.BoxGeometry(RUN, .11, .05), wood, RUN / 2, y, 0, fence);
  const poles = new THREE.InstancedMesh(new THREE.BoxGeometry(.14, 1.25, .14), wood, RUN / STEP);
  for (let i = 0; i < RUN / STEP; i++) { at.position.set((i + 1) * STEP, .57, 0); at.updateMatrix(); poles.setMatrixAt(i, at.matrix); }
  fence.add(poles);

  /* the gate: timber under snow and icicles */
  const gate = new THREE.Group(); gate.position.set(ICE_GATE.x, 0, ICE_GATE.z); gate.rotation.y = Math.PI; scene.add(gate); // its front faces the field
  const timber = mat('#5f4a3c', { roughness: .9 }), iron = mat('#2c2b30', { roughness: .5, metalness: .5 }), white = mat('#eef5f9', { roughness: 1 });
  const clear = mat('#bfe0f0', { roughness: .3 });
  const g = (geo, m, x, y, z) => put(geo, m, x, y, z, gate);
  const half = ICE_GATE.w / 2 + .6, top = ICE_GATE.h;
  const clump = fuse([shard(.8, 2.6, 0, 0, .06, 0, '#a9d3e9'), shard(.6, 1.7, .6, .2, .1, -.35, '#cfe8f4'), shard(.6, 1.9, -.55, .2, .1, .3, '#8fc0dc'), shard(.5, 1.4, .1, .65, .45, 0, '#b9dcee'), shard(.5, 1.4, 0, -.65, -.45, .1, '#9ccbe4')]);
  for (const s of [-1, 1]) {
    g(clump, ice, s * half, -.1, 0).rotation.y = s;
    g(new THREE.CylinderGeometry(.38, .46, top, 14), timber, s * half, top / 2 + .2, 0);
    g(new THREE.CylinderGeometry(.5, .5, .18, 14), iron, s * half, top - .5, 0);
    g(new THREE.SphereGeometry(.58, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), white, s * half, top + .15, 0);
    solids.push([ICE_GATE.x + s * half - .95, ICE_GATE.x + s * half + .95, ICE_GATE.z - .95, ICE_GATE.z + .95]);
  }
  g(new THREE.CylinderGeometry(.34, .34, half * 2 + 1.6, 14), timber, 0, top - .1, 0).rotation.z = Math.PI / 2;
  g(new THREE.SphereGeometry(1, 30, 10), white, 0, top + .2, 0).scale.set(half + .6, .24, .42);
  for (let i = 0; i < 17; i++) { const l = .35 + (Math.sin(i * 5.3) + 1) * .35; g(new THREE.ConeGeometry(.07, l, 6), clear, -half + .7 + i * (half * 2 - 1.4) / 16, top - .38 - l / 2, 0).rotation.x = Math.PI; }
  const face = mat('#ffffff', { map: signBoard('ARCTIC', '#3f5564', '#f2fbff') });
  g(new THREE.BoxGeometry(4.6, 1.15, .16), [timber, timber, timber, timber, face, face], 0, top - 1.75, .12);
  g(new THREE.SphereGeometry(1, 20, 8), white, 0, top - 1.16, .12).scale.set(2.35, .1, .16);
  for (const x of [-1.8, 1.8]) g(new THREE.CylinderGeometry(.03, .03, .9, 6), iron, x, top - .85, .12);

  const snap = (v, step) => Math.round(v / step) * step;
  let laidX = Infinity, laidZ = 0, peakX = Infinity, peakZ = 0;
  const update = (x, z, cold, dt) => {
    // Nothing of this can be seen from deep in the forest or far behind the warehouse
    const near = x > WEST - VIEW && z > SOUTH - VIEW;
    spikes.update(x, z);
    if (Math.hypot(x - peakX, z - peakZ) > 60) { peakX = x; peakZ = z; peaks.lay(around(x, z, 1150, PEAK, peakAt).sort((a, b) => Math.hypot(a[0] - x, a[2] - z) - Math.hypot(b[0] - x, b[2] - z))); }
    for (const o of [floor, bergs, drifts, ponds, fence]) o.visible = near;
    snowfall.visible = cold > 0;
    if (cold > 0) {
      snowfall.material.opacity = cold * .9;
      for (let i = 0; i < FLAKES; i++) { // one box of flakes that keeps wrapping around you
        const k = i * 3, wrap = (v, c) => c - BOX / 2 + ((v - c + BOX / 2) % BOX + BOX) % BOX;
        flakes[k] = wrap(flakes[k] + dt * .7, x); flakes[k + 2] = wrap(flakes[k + 2] + dt * .25, z);
        flakes[k + 1] -= fall[i] * dt; if (flakes[k + 1] < 0) flakes[k + 1] += TALL;
      }
      dots.attributes.position.needsUpdate = true;
    }
    if (!near) return;
    const cx = Math.max(x, 0), cz = Math.max(z, SOUTH + 30);
    if (Math.abs(cx - laidX) < 8 && Math.abs(cz - laidZ) < 8) return;
    laidX = cx; laidZ = cz;
    bergs.lay(around(cx, cz, VIEW + 20, BERG, bergAt));
    drifts.lay(around(cx, cz, 190, DRIFT, driftAt)); ponds.lay(around(cx, cz, VIEW, POND, pondAt));
    floor.position.x = WEST + WIDE / 2 + Math.max(0, snap(x - WEST - WIDE / 2, TILE));
    floor.position.z = SOUTH - 2 + WIDE / 2 + Math.max(0, snap(z - SOUTH - WIDE / 2, TILE));
    fence.position.x = 24 + Math.max(0, snap(x - 24 - RUN / 2, STEP));
  };

  // Is someone of this size touching a spike, an iceberg or a mountain?
  const blocked = (x, z, size) => {
    if (z < SOUTH || x < WEST) return false;
    for (const [cell, make, r] of [[SPIKE, spikeAt, SPIKE_R], [BERG, bergAt, BERG_R]]) {
      const i = Math.floor(x / cell), j = Math.floor(z / cell);
      for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
        const t = make(a, b);
        if (t && Math.hypot(t[0] - x, t[2] - z) < size + r * t[3]) return true;
      }
    }
    const i = Math.floor(x / PEAK), j = Math.floor(z / PEAK);
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
      const t = peakAt(a, b);
      if (!t) continue;
      const dx = x - t[0], dz = z - t[2], c = Math.cos(t[5]), s = Math.sin(t[5]), d = Math.hypot(dx, dz);
      if (d < t[3] * 1.2 + size && d < t[3] * foot(Math.atan2(dx * s + dz * c, dx * c - dz * s)) + size - .6) return true;
    }
    return false;
  };

  const areas = [
    [WEST + .5, Infinity, SOUTH + .8, Infinity],
    [ICE_GATE.x - ICE_GATE.w / 2, ICE_GATE.x + ICE_GATE.w / 2, SOUTH - 2, SOUTH + 2],
  ];
  return { solids, areas, blocked, update };
}
