// Seeing far: the world is cut into square pieces that are made beyond the haze, before you could
// notice them missing, and reused once they're behind you. Pieces far away use a simpler shape.
import * as THREE from 'three';

export const VIEW = 330;                  // how far you can see
const KEEP = VIEW + 25, DETAIL = 70;      // pieces are ready this far out; closer than DETAIL they get the full shape

// things(i, j) lists [x, y, z, size, height, turn] for the piece in column i, row j
export function makePieces(scene, { size, max, full, simple, material, colors, things }) {
  const live = new Map(), spare = [], at = new THREE.Object3D(), tint = new THREE.Color();
  let lastX = Infinity, lastZ = Infinity, queue = [];
  const make = (i, j) => {
    const list = things(i, j), key = i + ',' + j;
    if (!list.length) return live.set(key, null);
    const m = spare.pop() || new THREE.InstancedMesh(simple, material, max);
    m.count = Math.min(max, list.length);
    for (let n = 0; n < m.count; n++) {
      const [x, y, z, s, sy, turn] = list[n];
      at.position.set(x, y, z); at.scale.set(s, sy, s); at.rotation.set(0, turn, 0); at.updateMatrix();
      m.setMatrixAt(n, at.matrix);
      if (colors) m.setColorAt(n, tint.set(colors[Math.floor(turn * 97) % colors.length]));
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.geometry = full; m.computeBoundingSphere(); m.geometry = simple;
    scene.add(m); live.set(key, m);
  };
  const gap = (key, x, z) => { // from you to the nearest edge of a piece
    const [i, j] = key.split(',').map(Number), out = (v, lo) => Math.max(0, lo - v, v - lo - size);
    return Math.hypot(out(x, i * size), out(z, j * size));
  };
  const update = (x, z) => {
    if (Math.hypot(x - lastX, z - lastZ) > 6) {
      const jumped = Math.hypot(x - lastX, z - lastZ) > 60;
      lastX = x; lastZ = z; queue = [];
      for (const [key, m] of live) {
        const d = gap(key, x, z);
        if (d > KEEP + size) { live.delete(key); if (m) { scene.remove(m); spare.push(m); } }
        else if (m) m.geometry = d < DETAIL ? full : simple;
      }
      for (let i = Math.floor((x - KEEP) / size); i * size < x + KEEP; i++) {
        for (let j = Math.floor((z - KEEP) / size); j * size < z + KEEP; j++) {
          const key = i + ',' + j;
          if (!live.has(key) && gap(key, x, z) < KEEP) queue.push([i, j, key]);
        }
      }
      if (jumped) { // a fresh start: everything at once
        for (const [i, j, key] of queue) { make(i, j); const m = live.get(key); if (m && gap(key, x, z) < DETAIL) m.geometry = full; }
        queue = [];
      }
    }
    const next = queue.pop();             // otherwise a little each frame
    if (next) make(next[0], next[1]);
  };
  return { update };
}

// For hills and mountains: they stand out through the haze, and their feet fade into it
export function farMaterial(material, clear) {
  material.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vTall;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nvTall = (modelMatrix * instanceMatrix * vec4(position, 1.)).y;\n#else\nvTall = (modelMatrix * vec4(position, 1.)).y;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTall;')
      .replace('#include <fog_fragment>', `float haze = smoothstep(fogNear, fogFar, vFogDepth * ${clear.toFixed(3)});
  haze = max(haze, smoothstep(fogNear * 2., fogFar, vFogDepth) * (1. - smoothstep(0., 30., vTall)));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, haze);`);
  };
  material.customProgramCacheKey = () => 'far' + clear;
  return material;
}
