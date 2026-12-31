// First-person warehouse with a working mirror.
// createGame(canvas, stick) builds everything up front and returns { start, stop }.
import * as THREE from 'three';
import { Reflector } from './vendor/three/Reflector.js';

const ROOM = { w: 10, d: 14, h: 5 };   // metres
const EYE = 1.65, RADIUS = 0.35, SPEED = 3.2;
const SPAWN = { x: 0, z: -3.4, yaw: 0 }; // looking at the mirror
const MIRROR = { w: 3.2, h: 2.5, y: 1.55 };
const BODY_LAYER = 1;                  // drawn only in the mirror

/* ---------- textures, painted in code ---------- */
function paint(w, h, draw, rx = 1, ry = 1, color = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const rnd = (a, b) => a + Math.random() * (b - a);

function concrete(g, w, h) {
  g.fillStyle = '#85807b'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = Math.random() < .5 ? 'rgba(40,35,35,.10)' : 'rgba(255,245,230,.07)';
    g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 3), rnd(1, 3));
  }
  for (let i = 0; i < 14; i++) {
    const x = rnd(80, w - 80), y = rnd(80, h - 80), r = rnd(25, 80);
    const s = g.createRadialGradient(x, y, 0, x, y, r);
    s.addColorStop(0, 'rgba(35,28,28,.22)'); s.addColorStop(1, 'rgba(35,28,28,0)');
    g.fillStyle = s; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.strokeStyle = 'rgba(30,25,25,.55)'; g.lineWidth = 4; g.strokeRect(0, 0, w, h);
}
function ribs(g, w, h) {
  const s = g.createLinearGradient(0, 0, w, 0);
  s.addColorStop(0, '#a2a2a2'); s.addColorStop(.25, '#fff'); s.addColorStop(.5, '#fff');
  s.addColorStop(.75, '#a2a2a2'); s.addColorStop(1, '#a2a2a2');
  g.fillStyle = s; g.fillRect(0, 0, w, h);
}
function planks(g, w, h) {
  for (let i = 0; i < 5; i++) {
    const y = i * h / 5;
    g.fillStyle = ['#a5774a', '#97693f', '#ad8052', '#9c7046', '#a87a4c'][i];
    g.fillRect(0, y, w, h / 5);
    for (let k = 0; k < 22; k++) {
      g.fillStyle = 'rgba(60,32,14,.16)';
      g.fillRect(rnd(-60, w), y + rnd(0, h / 5), rnd(40, 200), 1.5);
    }
    g.fillStyle = '#3d2614'; g.fillRect(0, y, w, 4);
  }
  g.strokeStyle = '#7b5330'; g.lineWidth = 44; g.strokeRect(22, 22, w - 44, h - 44);
  g.strokeStyle = '#3d2614'; g.lineWidth = 3; g.strokeRect(45, 45, w - 90, h - 90);
  g.fillStyle = '#2b2422';
  for (const x of [22, w - 22]) for (const y of [22, h - 22]) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }
}
function sunset(g, w, h) {
  const s = g.createLinearGradient(0, 0, 0, h);
  s.addColorStop(0, '#a94e4b'); s.addColorStop(1, '#ffc07a');
  g.fillStyle = s; g.fillRect(0, 0, w, h);
  g.fillStyle = '#74374a';
  g.beginPath(); g.moveTo(0, h); g.lineTo(0, h * .8);
  g.quadraticCurveTo(w * .3, h * .55, w * .6, h * .78); g.quadraticCurveTo(w * .8, h * .88, w, h * .7);
  g.lineTo(w, h); g.fill();
}

export function createGame(canvas, stick) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;  // nothing that casts a shadow moves
  renderer.shadowMap.needsUpdate = true;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#1b1a22');
  const camera = new THREE.PerspectiveCamera(70, 1, .05, 60);
  camera.rotation.order = 'YXZ';

  const mat = (color, more = {}) => new THREE.MeshStandardMaterial({ color, roughness: .85, ...more });
  const solids = []; // boxes the player can't walk through
  const add = (geo, m, x, y, z, parent = scene) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    parent.add(o);
    return o;
  };
  const box = (w, h, d, m, x, y, z, parent) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z, parent);
  const block = (x, z, w, d) => solids.push([x - w / 2, x + w / 2, z - d / 2, z + d / 2]);

  /* ---------- shell ---------- */
  const { w: W, d: D, h: H } = ROOM;
  const plane = (w, h, m, x, y, z, rx, ry) => {
    const o = add(new THREE.PlaneGeometry(w, h), m, x, y, z);
    o.rotation.set(rx, ry, 0); o.castShadow = false;
    return o;
  };
  plane(W, D, mat('#fff', { map: paint(512, 512, concrete, W / 3.5, D / 3.5), roughness: .7 }), 0, 0, 0, -Math.PI / 2, 0);
  const metal = (len, color) => {
    const t = paint(64, 8, ribs, len / .3, 1);
    const b = paint(64, 8, ribs, len / .3, 1, false);
    return mat(color, { map: t, bumpMap: b, bumpScale: 1.5, roughness: .6, metalness: .25 });
  };
  plane(W, H, metal(W, '#7f8f94'), 0, H / 2, -D / 2, 0, 0);
  plane(W, H, metal(W, '#7f8f94'), 0, H / 2, D / 2, 0, Math.PI);
  plane(D, H, metal(D, '#7f8f94'), -W / 2, H / 2, 0, 0, Math.PI / 2);
  plane(D, H, metal(D, '#7f8f94'), W / 2, H / 2, 0, 0, -Math.PI / 2);
  plane(W, D, metal(W, '#5c6468'), 0, H, 0, Math.PI / 2, 0);

  const steel = mat('#3b3d45', { roughness: .5, metalness: .5 });
  for (const z of [-6.9, -2.3, 2.3, 6.9]) {
    for (const x of [-W / 2 + .1, W / 2 - .1]) box(.2, H, .2, steel, x, H / 2, z);
    box(W, .22, .16, steel, 0, H - .13, z);
    box(W, .1, .1, steel, 0, H - .75, z);
    for (let i = 0; i < 10; i++) {
      const b = box(.06, .8, .06, steel, -4.5 + i, H - .45, z);
      b.rotation.z = i % 2 ? .9 : -.9;
    }
  }
  const curb = mat('#5d5a58');
  for (const s of [-1, 1]) {
    box(.08, .3, D, curb, s * (W / 2 - .04), .15, 0);
    box(W, .3, .08, curb, 0, .15, s * (D / 2 - .04));
  }

  /* ---------- sunset windows and the light they throw ---------- */
  const sky = new THREE.MeshBasicMaterial({ map: paint(256, 128, sunset) });
  const glow = new THREE.MeshBasicMaterial({ color: '#ff8a4a', transparent: true, opacity: .2, blending: THREE.AdditiveBlending, depthWrite: false });
  for (const z of [-4.6, 0, 4.6]) {
    plane(2.4, 1.1, sky, -W / 2 + .03, 3.4, z, 0, Math.PI / 2);
    for (const y of [2.82, 3.98]) box(.12, .09, 2.55, steel, -W / 2 + .06, y, z);
    for (const k of [-1.23, -.41, .41, 1.23]) box(.1, 1.2, .06, steel, -W / 2 + .06, 3.4, z + k);
    for (const k of [-.82, 0, .82]) {
      const g = new THREE.BufferGeometry(), a = .35, y = .012;
      g.setAttribute('position', new THREE.Float32BufferAttribute([
        -2.2, y, z + k + a, -2.2, y, z + k - a, .2, y, z + k - a + .7,
        -2.2, y, z + k + a, .2, y, z + k - a + .7, .2, y, z + k + a + .7], 3));
      const patch = new THREE.Mesh(g, glow);
      glow.side = THREE.DoubleSide;
      scene.add(patch);
    }
  }

  /* ---------- lamps ---------- */
  scene.add(new THREE.HemisphereLight('#ffe3cc', '#8d7a78', 2.5));
  const sun = new THREE.DirectionalLight('#ff9a5c', .7);
  sun.position.set(-6, 4, -1);
  scene.add(sun);
  const shade = mat('#2f6b45', { side: THREE.DoubleSide, roughness: .4 });
  const bulb = new THREE.MeshBasicMaterial({ color: '#fff1cf' });
  for (const z of [-3.6, 3.4]) {
    add(new THREE.CylinderGeometry(.012, .012, .9), steel, 0, H - .45, z).castShadow = false;
    add(new THREE.CylinderGeometry(.07, .36, .26, 28, 1, true), shade, 0, 4.0, z).castShadow = false;
    add(new THREE.SphereGeometry(.1, 16, 12), bulb, 0, 3.95, z).castShadow = false;
    const l = new THREE.SpotLight('#ffe2b0', 46, 14, 1.2, .6, 1.8);
    l.position.set(0, 3.9, z); l.target.position.set(0, 0, z);
    l.castShadow = true; l.shadow.mapSize.set(1024, 1024);
    l.shadow.bias = -.0005; l.shadow.normalBias = .03;
    l.shadow.camera.near = .2;
    scene.add(l, l.target);
  }

  /* ---------- roll-up door ---------- */
  const slat = mat('#b4553f', { roughness: .55, metalness: .2 });
  for (let i = 0; i < 14; i++) box(3.6, .2, .06, slat, 0, .13 + i * .222, D / 2 - .06);
  for (const x of [-1.9, 1.9]) box(.18, 3.2, .16, steel, x, 1.6, D / 2 - .08);
  box(4, .4, .4, steel, 0, 3.35, D / 2 - .2);

  /* ---------- crates, shelf, barrels ---------- */
  const wood = mat('#fff', { map: paint(512, 512, planks) });
  const crate = (s, x, z, turn = 0, y = 0) => {
    box(s, s, s, wood, x, y + s / 2, z).rotation.y = turn;
    const r = s * (Math.abs(Math.cos(turn)) + Math.abs(Math.sin(turn)));
    if (!y) block(x, z, r, r);
  };
  crate(1.2, -4.1, -5.9); crate(1.2, -4.1, -4.55, .08); crate(.9, -4.15, -5.4, .3, 1.2);
  crate(1.3, -4, 5.8, -.06); crate(.9, -3.95, 4.5, .25); crate(.8, -4.05, 5.75, .5, 1.3);
  crate(.9, 3.2, 6.1, .2);

  const board = mat('#8a6239');
  const shelf = z0 => {
    for (const y of [.25, 1.25, 2.25]) box(.8, .06, 3, board, 4.45, y, z0);
    for (const z of [-1.47, 0, 1.47]) for (const x of [4.09, 4.81]) box(.06, 2.7, .06, steel, x, 1.35, z0 + z);
    const card = ['#b98d5c', '#a87c4e', '#c49a69'].map(c => mat(c));
    [[.28, -1, .5], [.28, -.35, .42], [.28, .75, .6], [1.28, -.9, .6], [1.28, .5, .45], [1.28, 1.05, .4], [2.28, -.6, .5], [2.28, .8, .55]]
      .forEach(([y, z, s], i) => box(.55, s * .8, s, card[i % 3], 4.45, y + s * .4, z0 + z));
    block(4.45, z0, .86, 3);
  };
  shelf(.2); shelf(3.6);

  const drums = [mat('#2f5d7c', { roughness: .45, metalness: .3 }), mat('#c9543a', { roughness: .45, metalness: .3 })];
  [[4.35, -6.2, 0], [3.65, -6.35, 1], [4.4, -5.45, 0]].forEach(([x, z, c]) => {
    add(new THREE.CylinderGeometry(.32, .32, .95, 28), drums[c], x, .475, z);
    for (const y of [.03, .33, .63, .93]) {
      const r = add(new THREE.TorusGeometry(.32, .018, 8, 28), drums[c], x, y, z);
      r.rotation.x = Math.PI / 2;
    }
    block(x, z, .64, .64);
  });

  /* ---------- mirror ---------- */
  const mz = -D / 2 + .14;
  const mirror = new Reflector(new THREE.PlaneGeometry(MIRROR.w, MIRROR.h), { color: 0xb8bcba, multisample: 4, textureWidth: 512, textureHeight: 512 });
  mirror.position.set(0, MIRROR.y, mz);
  mirror.camera.layers.enable(BODY_LAYER);
  scene.add(mirror);
  const frame = mat('#4c3423', { roughness: .6 });
  box(MIRROR.w + .1, MIRROR.h + .1, .08, frame, 0, MIRROR.y, mz - .06);
  for (const s of [-1, 1]) {
    box(.12, MIRROR.h + .24, .14, frame, s * (MIRROR.w / 2 + .06), MIRROR.y, mz);
    box(MIRROR.w, .12, .14, frame, 0, MIRROR.y + s * (MIRROR.h / 2 + .06), mz);
  }

  /* ---------- the player, seen only in the mirror ---------- */
  const me = new THREE.Group();
  const cloth = mat('#56613c'), trousers = mat('#4a4538'), dark = mat('#25242a'), skin = mat('#c98f6b'), scarf = mat('#8a7a55');
  const part = (geo, m, x, y, z, parent = me) => { const o = add(geo, m, x, y, z, parent); o.castShadow = false; return o; };
  const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 16);
  const torso = part(cap(.19, .34), cloth, 0, 1.15, 0); torso.scale.set(1.12, 1, .72);
  part(new THREE.CylinderGeometry(.2, .2, .07, 20), dark, 0, .92, 0).scale.set(1.02, 1, .74);
  const vest = part(new THREE.BoxGeometry(.34, .34, .3), mat('#3d452c'), 0, 1.2, 0);
  for (const x of [-.1, .02, .14]) part(new THREE.BoxGeometry(.09, .12, .05), scarf, x - .02, -.07, -.17, vest);
  const limb = (x, y, top, low, r, m, end) => {
    const j = new THREE.Group(); j.position.set(x, y, 0); me.add(j);
    part(cap(r, top - r), m, 0, -top / 2, 0, j);
    const k = new THREE.Group(); k.position.y = -top; j.add(k);
    part(cap(r * .85, low - r), m, 0, -low / 2, 0, k);
    end(k, low);
    return { j, k };
  };
  const boot = (k, l) => part(new THREE.BoxGeometry(.12, .11, .27), dark, 0, -l - .015, -.05, k);
  const hand = (k, l) => part(new THREE.SphereGeometry(.055, 14, 10), dark, 0, -l - .03, 0, k);
  const legs = [-1, 1].map(s => limb(s * .1, .9, .41, .4, .085, trousers, boot));
  const arms = [-1, 1].map(s => limb(s * .265, 1.4, .29, .27, .06, cloth, hand));
  const head = new THREE.Group(); head.position.y = 1.52; me.add(head);
  part(new THREE.CylinderGeometry(.085, .11, .13, 18), scarf, 0, -.02, 0, head);
  part(new THREE.SphereGeometry(.125, 24, 18), skin, 0, .13, 0, head).scale.set(.9, 1.1, 1);
  const wrap = part(new THREE.SphereGeometry(.132, 24, 12, 0, Math.PI * 2, 1.75, 1.4), scarf, 0, .14, 0, head); wrap.scale.set(.93, 1.1, 1.02);
  part(new THREE.SphereGeometry(.137, 24, 12, 0, Math.PI * 2, 0, 1.35), cloth, 0, .155, .003, head);
  const brim = part(new THREE.CylinderGeometry(.115, .115, .015, 24, 1, false, Math.PI / 2, Math.PI), cloth, 0, .185, -.09, head);
  brim.scale.z = 1.05;
  for (const s of [-1, 1]) {
    part(new THREE.SphereGeometry(.018, 12, 10), mat('#fff'), s * .043, .15, -.111, head);
    part(new THREE.SphereGeometry(.01, 10, 8), dark, s * .043, .15, -.125, head);
  }
  me.traverse(o => o.layers.set(BODY_LAYER));
  scene.add(me);

  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, map: paint(64, 64, (g) => {
      const s = g.createRadialGradient(32, 32, 4, 32, 32, 32);
      s.addColorStop(0, 'rgba(0,0,0,.55)'); s.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = s; g.fillRect(0, 0, 64, 64);
    }) }));
  blob.rotation.x = -Math.PI / 2;
  scene.add(blob);

  /* ---------- input ---------- */
  const keys = new Set();
  const touch = { move: null, look: null, x: 0, y: 0 };
  let yaw = 0, pitch = 0, px = 0, pz = 0, step = 0, sway = 0, playing = false, last = 0;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const MOVES = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };

  const turn = (dx, dy, k) => {
    yaw -= dx * k;
    pitch = Math.max(-1.45, Math.min(1.45, pitch - dy * k));
  };
  const lock = () => { try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* dragging still works */ } };
  const release = () => {
    keys.clear();
    touch.move = touch.look = null; touch.x = touch.y = 0;
    stick.classList.remove('on'); stick.removeAttribute('style');
    stick.firstElementChild.style.transform = '';
  };

  addEventListener('keydown', e => {
    if (!playing || !MOVES[e.code] || e.ctrlKey || e.metaKey) return;
    keys.add(e.code); e.preventDefault();
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', release);
  document.addEventListener('visibilitychange', () => { last = 0; });

  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') {
      if (document.pointerLockElement !== canvas) lock();
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    if (e.clientX < innerWidth / 2 && !touch.move) {
      touch.move = { id: e.pointerId, x: e.clientX, y: e.clientY };
      stick.style.left = e.clientX + 'px'; stick.style.top = e.clientY + 'px'; stick.style.bottom = 'auto';
      stick.classList.add('on');
    } else if (!touch.look) touch.look = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') {
      const locked = document.pointerLockElement === canvas;
      if ((locked || e.buttons & 1) && Math.abs(e.movementX) < 300 && Math.abs(e.movementY) < 300) turn(e.movementX, e.movementY, .0023);
      return;
    }
    const { move, look } = touch;
    if (move?.id === e.pointerId) {
      let dx = (e.clientX - move.x) / 50, dy = (e.clientY - move.y) / 50;
      const l = Math.hypot(dx, dy);
      if (l > 1) { dx /= l; dy /= l; }
      touch.x = dx; touch.y = dy;
      stick.firstElementChild.style.transform = `translate(${dx * 36}px,${dy * 36}px)`;
    } else if (look?.id === e.pointerId) {
      turn(e.clientX - look.x, e.clientY - look.y, .0055);
      look.x = e.clientX; look.y = e.clientY;
    }
  });
  const lift = e => {
    if (touch.look?.id === e.pointerId) touch.look = null;
    if (touch.move?.id === e.pointerId) {
      touch.move = null; touch.x = touch.y = 0;
      stick.classList.remove('on'); stick.removeAttribute('style');
      stick.firstElementChild.style.transform = '';
    }
  };
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);

  /* ---------- movement ---------- */
  const free = (x, z) => Math.abs(x) < W / 2 - RADIUS - .1 && Math.abs(z) < D / 2 - RADIUS - .2 &&
    !solids.some(([x0, x1, z0, z1]) => {
      const cx = Math.max(x0, Math.min(x, x1)), cz = Math.max(z0, Math.min(z, z1));
      return (x - cx) ** 2 + (z - cz) ** 2 < RADIUS ** 2;
    });

  function update(dt) {
    let x = touch.x, z = touch.y;
    for (const k of keys) { x += MOVES[k][0]; z += MOVES[k][1]; }
    const l = Math.hypot(x, z);
    if (l > 1) { x /= l; z /= l; }
    const s = Math.sin(yaw), c = Math.cos(yaw);
    const dx = (x * c + z * s) * SPEED * dt, dz = (z * c - x * s) * SPEED * dt;
    if (free(px + dx, pz)) px += dx;
    if (free(px, pz + dz)) pz += dz;

    const pace = Math.min(1, l);
    sway += (pace - sway) * Math.min(1, dt * 10);
    step += dt * 9 * pace;
    const bob = calm.matches ? 0 : Math.abs(Math.sin(step)) * .035 * sway;
    camera.position.set(px, EYE + bob, pz);
    camera.rotation.set(pitch, yaw, 0);

    me.position.set(px, 0, pz); me.rotation.y = yaw;
    blob.position.set(px, .02, pz);
    head.rotation.x = pitch * .6;
    [-1, 1].forEach((side, i) => {
      const a = Math.sin(step) * side * sway;
      legs[i].j.rotation.x = a * .55; legs[i].k.rotation.x = -Math.max(0, -a) * .8;
      arms[i].j.rotation.set(-a * .45, 0, side * .1); arms[i].k.rotation.x = .25 + sway * .3;
    });
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    mirror.getRenderTarget().setSize(Math.round(w * dpr), Math.round(h * dpr));
    camera.aspect = w / h;
    // Upright phones get a taller view so the room doesn't feel like a tunnel
    const tall = 2 * Math.atan(Math.tan(.48) / camera.aspect) * 180 / Math.PI;
    camera.fov = Math.max(68, Math.min(88, tall));
    camera.updateProjectionMatrix();
  }
  const sizer = new ResizeObserver(resize);
  sizer.observe(canvas);

  function tick(now) {
    const dt = last ? Math.min(.05, (now - last) / 1000) : 0;
    last = now;
    update(dt);
    renderer.render(scene, camera);
  }

  const spawn = () => {
    px = SPAWN.x; pz = SPAWN.z; yaw = SPAWN.yaw; pitch = -.06; step = sway = last = 0;
    release();
  };

  // Draw one frame behind the menu: the slow first-time work happens here, not on Play
  spawn(); resize(); tick(0);

  return {
    start() {
      spawn();
      playing = true;
      tick(performance.now());
      renderer.setAnimationLoop(tick);
    },
    stop() {
      playing = false;
      release();
      renderer.setAnimationLoop(null);
    },
  };
}
