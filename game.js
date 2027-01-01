// First-person warehouse with a working mirror.
// createGame(canvas, stick, onGear, onMove, onHurt, onKill) builds everything up front and returns
// { start, stop, pause, equip, shoot, scope }. onGear({ equipped, scoped, looking, sprinting }) reports changes;
// onMove(x, z, yaw, health) says where and how you are, every frame; onHurt(out) that a bear got you
// (out: you passed out and wake up in the warehouse); onKill() that you dropped a bear;
// save() gives a small object that start(saved) picks up from; `looking` is true while the eye is at the scope.
import * as THREE from 'three';
import { Reflector } from './vendor/three/Reflector.js';
import { makeRifle, MUZZLE } from './rifle.js';
import { makeLegs } from './legs.js';
import { makeBears, GRIZZLY, POLAR } from './bears.js';
import { makeBlood } from './blood.js';
import { buildOutside } from './outside.js';
import { gunshot, boltClick, doorRumble, wakeSound } from './sound.js';

const ROOM = { w: 6, d: 7, h: 3.6 };   // metres
const DOOR = { w: 3, h: 2.5, wait: .6, time: 2.4 }; // rolls up shortly after you arrive
const EYE = 1.65, RADIUS = 0.35, SPEED = 3.2, SPRINT = 2; // twice as fast
const SPAWN = { x: 0, z: .1, yaw: 0 }; // looking at the mirror
const MIRROR = { w: 3.2, h: 2.5, y: 1.55 };
const ZOOM = 4, RELOAD = 1.15, AIM_TIME = .16, MAX_HOLES = 40;
const HEAL_AT = 3.7, HEAL_TIME = .6; // seconds: bullet holes shrink shut around the 4 second mark
const OWN_LAYER = 2;                   // drawn only through your own eyes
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
function sunset(g, w, h) {
  const s = g.createLinearGradient(0, 0, 0, h);
  s.addColorStop(0, '#a94e4b'); s.addColorStop(1, '#ffc07a');
  g.fillStyle = s; g.fillRect(0, 0, w, h);
  g.fillStyle = '#74374a';
  g.beginPath(); g.moveTo(0, h); g.lineTo(0, h * .8);
  g.quadraticCurveTo(w * .3, h * .55, w * .6, h * .78); g.quadraticCurveTo(w * .8, h * .88, w, h * .7);
  g.lineTo(w, h); g.fill();
}

export function createGame(canvas, stick, onGear, onMove, onHurt, onKill) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;  // nothing that casts a shadow moves
  renderer.shadowMap.needsUpdate = true;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#1b1a22');
  const camera = new THREE.PerspectiveCamera(70, 1, .1, 1700);
  camera.rotation.order = 'YXZ';

  const mat = (color, more = {}) => new THREE.MeshStandardMaterial({ color, roughness: .85, ...more });
  const add = (geo, m, x, y, z, parent = scene) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    parent.add(o);
    return o;
  };
  const box = (w, h, d, m, x, y, z, parent) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z, parent);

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
  const jamb = (W - DOOR.w) / 2; // the front wall, with a gap for the door
  for (const s of [-1, 1]) plane(jamb, H, metal(jamb, '#7f8f94'), s * (DOOR.w + jamb) / 2, H / 2, D / 2, 0, Math.PI);
  plane(DOOR.w, H - DOOR.h, metal(DOOR.w, '#7f8f94'), 0, (H + DOOR.h) / 2, D / 2, 0, Math.PI);
  plane(D, H, metal(D, '#7f8f94'), -W / 2, H / 2, 0, 0, Math.PI / 2);
  plane(D, H, metal(D, '#7f8f94'), W / 2, H / 2, 0, 0, -Math.PI / 2);
  plane(W, D, metal(W, '#5c6468'), 0, H, 0, Math.PI / 2, 0);

  const steel = mat('#3b3d45', { roughness: .5, metalness: .5 });
  for (const z of [-D / 2 + .1, D / 2 - .1]) {
    for (const x of [-W / 2 + .1, W / 2 - .1]) box(.2, H, .2, steel, x, H / 2, z);
    box(W, .2, .16, steel, 0, H - .1, z);
  }
  const curb = mat('#5d5a58');
  for (const s of [-1, 1]) {
    box(.08, .3, D, curb, s * (W / 2 - .04), .15, 0);
    box(jamb, .3, .08, curb, s * (DOOR.w + jamb) / 2, .15, D / 2 - .04);
  }

  box(W, .3, .08, curb, 0, .15, -D / 2 + .04);

  /* ---------- sunset windows and the light they throw ---------- */
  const sky = new THREE.MeshBasicMaterial({ map: paint(256, 128, sunset) });
  const glow = new THREE.MeshBasicMaterial({ color: '#ff8a4a', transparent: true, opacity: .2, blending: THREE.AdditiveBlending, depthWrite: false });
  for (const z of [-1.6, 1.6]) {
    plane(2.4, 1.1, sky, -W / 2 + .03, 2.6, z, 0, Math.PI / 2);
    for (const y of [2.02, 3.18]) box(.12, .09, 2.55, steel, -W / 2 + .06, y, z);
    for (const k of [-1.23, -.41, .41, 1.23]) box(.1, 1.2, .06, steel, -W / 2 + .06, 2.6, z + k);
    for (const k of [-.82, 0, .82]) {
      const g = new THREE.BufferGeometry(), a = .35, y = .012;
      g.setAttribute('position', new THREE.Float32BufferAttribute([
        -1.7, y, z + k + a, -1.7, y, z + k - a, .3, y, z + k - a + .7,
        -1.7, y, z + k + a, .3, y, z + k - a + .7, .3, y, z + k + a + .7], 3));
      const patch = new THREE.Mesh(g, glow);
      patch.userData.skip = true; // bullets ignore it
      glow.side = THREE.DoubleSide;
      scene.add(patch);
    }
  }

  /* ---------- lamps ---------- */
  const hemi = new THREE.HemisphereLight('#ffe3cc', '#8d7a78', 2.5);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ff9a5c', .7);
  sun.position.set(-6, 3, 6);
  scene.add(sun);
  const shade = mat('#2f6b45', { side: THREE.DoubleSide, roughness: .4 });
  const bulb = new THREE.MeshBasicMaterial({ color: '#fff1cf' });
  {
    const z = 0;
    add(new THREE.CylinderGeometry(.012, .012, .5), steel, 0, H - .25, z).castShadow = false;
    add(new THREE.CylinderGeometry(.07, .36, .26, 28, 1, true), shade, 0, H - .55, z).castShadow = false;
    add(new THREE.SphereGeometry(.1, 16, 12), bulb, 0, H - .6, z).castShadow = false;
    const l = new THREE.SpotLight('#ffe2b0', 27, 14, 1.2, .6, 1.8);
    l.position.set(0, H - .65, z); l.target.position.set(0, 0, z);
    l.castShadow = true; l.shadow.mapSize.set(1024, 1024);
    l.shadow.bias = -.0005; l.shadow.normalBias = .03;
    l.shadow.camera.near = .2;
    scene.add(l, l.target);
  }

  /* ---------- roll-up door ---------- */
  const slat = mat('#b4553f', { roughness: .55, metalness: .2 });
  const slats = Array.from({ length: 11 }, (_, i) => box(DOOR.w, .2, .06, slat, 0, .13 + i * .222, D / 2 - .06));
  let doorAge = 0, doorOpen = 0, rumbled = false;
  const updateDoor = dt => {
    if (doorOpen === 1 && slats[0].visible === false) return;
    doorAge += dt;
    if (doorAge > DOOR.wait && !rumbled) { rumbled = true; doorRumble(DOOR.time); }
    const t = Math.max(0, Math.min(1, (doorAge - DOOR.wait) / DOOR.time));
    doorOpen = t * t * (3 - 2 * t);
    slats.forEach((s, i) => {
      s.position.y = .13 + i * .222 + doorOpen * DOOR.h;
      s.visible = s.position.y < DOOR.h + .06; // the rest is rolled up in the housing
    });
    renderer.shadowMap.needsUpdate = true;     // the lamp now shines out through the gap
  };
  for (const x of [-1.59, 1.59]) box(.18, 2.5, .34, steel, x, 1.25, D / 2 + .01);
  box(3.36, .3, .3, steel, 0, 2.6, D / 2 - .15);

  const { solids, areas, blocked, update: updateWorld } = buildOutside(scene, { ROOM, DOOR, mat, metal, paint, steel, hemi });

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
  const cloth = mat('#56613c'), dark = mat('#25242a'), skin = mat('#c98f6b'), scarf = mat('#8a7a55');
  const part = (geo, m, x, y, z, parent = me) => { const o = add(geo, m, x, y, z, parent); o.castShadow = false; return o; };
  const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 16);
  const torso = part(cap(.19, .34), cloth, 0, 1.15, 0); torso.scale.set(1.12, 1, .72);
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
  const hand = (k, l) => part(new THREE.SphereGeometry(.055, 14, 10), dark, 0, -l - .03, 0, k);
  const { hips, legs } = makeLegs(mat);
  me.add(hips, ...legs.map(l => l.j));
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
  const mount = new THREE.Group(); me.add(mount);
  const bodyRifle = makeRifle(mat); bodyRifle.position.set(0, 0, -.26); mount.add(bodyRifle);
  me.traverse(o => o.layers.set(BODY_LAYER));
  scene.add(me);

  // Your own legs when you look down: the same ones the mirror shows. Nothing above them is
  // drawn; instead the thighs carry on back out of sight, so no belly blocks the view.
  const own = new THREE.Group(), lower = new THREE.Group();
  lower.position.z = .1; own.add(lower);
  const mine = makeLegs(mat), ownLegs = mine.legs;
  lower.add(...ownLegs.map(l => l.j));
  ownLegs.forEach(({ j }, i) => {
    j.rotation.y = i ? -.13 : .16;
    const back = part(mine.sleeve, mine.cloth, j.position.x * 1.04, .935, .24, lower);
    back.rotation.x = 1.4;
  });
  own.traverse(o => o.layers.set(OWN_LAYER));
  camera.layers.enable(OWN_LAYER);
  scene.add(own);

  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, map: paint(64, 64, (g) => {
      const s = g.createRadialGradient(32, 32, 4, 32, 32, 32);
      s.addColorStop(0, 'rgba(0,0,0,.55)'); s.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = s; g.fillRect(0, 0, 64, 64);
    }) }));
  blob.rotation.x = -Math.PI / 2;
  blob.userData.skip = true;
  scene.add(blob);

  /* ---------- the rifle in your hands, drawn on top so it never pokes into walls ---------- */
  const handScene = new THREE.Scene();
  const handCam = new THREE.PerspectiveCamera(55, 1, .01, 5);
  handScene.add(new THREE.HemisphereLight('#ffe9d2', '#6b5a58', 2.6));
  const key = new THREE.DirectionalLight('#ffd0a0', 2.2); key.position.set(-1, 2, 1); handScene.add(key);
  const held = new THREE.Group(); handScene.add(held);
  held.add(makeRifle(mat));
  const glove = (hx, hy, hz, ex, ey, ez) => {
    const from = new THREE.Vector3(hx, hy, hz), to = new THREE.Vector3(ex, ey, ez), dir = to.clone().sub(from);
    part(new THREE.SphereGeometry(.043, 18, 14), dark, hx, hy, hz, held).scale.set(.85, .85, 1.2);
    const arm = part(cap(.04, dir.length()), cloth, 0, 0, 0, held);
    arm.position.copy(from).addScaledVector(dir, .6);
    arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  };
  glove(.004, -.06, .035, .17, -.3, .33);
  glove(-.005, -.045, -.27, -.24, -.33, .1);

  const flashMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, map: paint(128, 128, g => {
    const s = g.createRadialGradient(64, 64, 2, 64, 64, 60);
    s.addColorStop(0, '#fff'); s.addColorStop(.25, '#ffdf8a'); s.addColorStop(1, 'rgba(255,120,30,0)');
    g.fillStyle = s; g.beginPath();
    for (let i = 0; i < 16; i++) { const r = i % 2 ? 22 : 62, a = i * Math.PI / 8; g.lineTo(64 + r * Math.cos(a), 64 + r * Math.sin(a)); }
    g.fill();
  }) });
  const flash = new THREE.Mesh(new THREE.PlaneGeometry(.3, .3), flashMat);
  flash.position.z = MUZZLE; held.add(flash);
  const flashLight = new THREE.PointLight('#ffc070', 0, 9, 1.6); scene.add(flashLight);

  const options = { look: 1, blood: true, sharp: true };

  /* ---------- bullet holes ---------- */
  const decal = (size, draw) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, map: paint(size, size, draw) });
  const holeMat = decal(64, g => {
    const s = g.createRadialGradient(32, 32, 6, 32, 32, 31);
    s.addColorStop(0, '#050505'); s.addColorStop(.35, '#0b0909'); s.addColorStop(.45, 'rgba(190,180,165,.85)'); s.addColorStop(1, 'rgba(60,50,45,0)');
    g.fillStyle = s; g.fillRect(0, 0, 64, 64);
  });
  const crackMat = decal(256, g => {
    g.strokeStyle = 'rgba(240,250,250,.85)'; g.lineWidth = 1.6;
    for (let i = 0; i < 15; i++) {
      let a = i * Math.PI * 2 / 15 + rnd(-.15, .15), r = 6;
      const end = rnd(60, 124);
      g.beginPath(); g.moveTo(128, 128);
      while (r < end) { r += rnd(10, 24); a += rnd(-.12, .12); g.lineTo(128 + r * Math.cos(a), 128 + r * Math.sin(a)); }
      g.stroke();
    }
    g.fillStyle = '#0a0a0c'; g.beginPath(); g.arc(128, 128, 8, 0, 7); g.fill(); g.stroke();
  });
  const woundMat = decal(64, g => {
    g.translate(32, 32);
    g.fillStyle = 'rgba(150,10,14,.9)'; g.beginPath(); // ragged red edge, dark in the middle
    for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, r = i % 2 ? rnd(24, 31) : rnd(15, 20); g.lineTo(r * Math.cos(a), r * Math.sin(a)); }
    g.fill();
    const s = g.createRadialGradient(0, 0, 3, 0, 0, 15);
    s.addColorStop(0, '#1c0203'); s.addColorStop(.6, '#4a0507'); s.addColorStop(1, 'rgba(150,10,14,0)');
    g.fillStyle = s; g.fillRect(-16, -16, 32, 32);
  });
  const woundGeo = new THREE.PlaneGeometry(.15, .15);
  const holeGeo = new THREE.PlaneGeometry(.055, .055), crackGeo = new THREE.PlaneGeometry(.5, .5);
  const holes = [];
  const puff = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, map: paint(64, 64, g => {
    const s = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    s.addColorStop(0, 'rgba(235,220,200,.9)'); s.addColorStop(1, 'rgba(235,220,200,0)');
    g.fillStyle = s; g.fillRect(0, 0, 64, 64);
  }) }));
  puff.userData.skip = true; scene.add(puff);
  const blood = makeBlood(scene, paint);
  const ray = new THREE.Raycaster(), Z = new THREE.Vector3(0, 0, 1);

  const back = new THREE.Raycaster();
  const keep = hole => {
    hole.userData.skip = true; hole.userData.age = 0; holes.push(hole);
    if (holes.length > MAX_HOLES) holes.shift().removeFromParent();
  };
  // A red hole that sits on the part it hit, so it moves with the bear
  const wound = ({ object, point, face }) => {
    const hole = new THREE.Mesh(woundGeo, woundMat);
    hole.position.copy(object.worldToLocal(point.clone())).addScaledVector(face.normal, .012);
    hole.quaternion.setFromUnitVectors(Z, face.normal); hole.rotateZ(rnd(0, 6.28));
    object.add(hole); keep(hole);
  };

  function punch() {
    camera.updateMatrixWorld();
    ray.setFromCamera(new THREE.Vector2(0, 0), camera);
    const dir = ray.ray.direction.clone();
    const all = ray.intersectObjects(scene.children, true).filter(h => h.object.isMesh && !h.object.userData.skip);
    // The bullet goes in one side of a bear, out the other, and on to whatever is behind
    const struck = new Set();
    let hit;
    for (const h of all) {
      const bear = h.object.userData.bear;
      if (!bear) { hit = h; break; }
      if (struck.has(bear)) continue;
      struck.add(bear);
      const head = h.object.userData.part === 'head';
      back.set(h.point.clone().addScaledVector(dir, 6), dir.clone().negate());
      const out = back.intersectObject(bear.root, true).find(o => o.object.userData.bear);
      if (options.blood) {
        wound(h);
        if (out) { wound(out); blood.spray(out.point, back.ray.direction, head); }
        blood.spray(h.point, dir, head);
      } else { puff.position.copy(h.point).addScaledVector(dir, -.1); puffAge = 0; } // still shows it hit
      bear.herd.shot(h.object, { x: px, z: pz });
    }
    if (!hit) return;
    const n = hit.face.normal.clone();
    if (hit.instanceId !== undefined) { // one of many copies: allow for its own turn and size
      const m = new THREE.Matrix4(); hit.object.getMatrixAt(hit.instanceId, m); n.transformDirection(m);
    }
    n.transformDirection(hit.object.matrixWorld);
    if (n.dot(dir) > 0) n.negate();
    const glass = hit.object === mirror;
    const hole = new THREE.Mesh(glass ? crackGeo : holeGeo, glass ? crackMat : holeMat);
    hole.position.copy(hit.point).addScaledVector(n, .004);
    hole.quaternion.setFromUnitVectors(Z, n); hole.rotateZ(rnd(0, 6.28));
    scene.add(hole); keep(hole);
    puff.position.copy(hit.point).addScaledVector(n, .06); puffAge = 0;
  }

  /* ---------- bears ---------- */
  const SWIPE = 34;                 // three swipes and you're out
  let health = 100, healing = 0, asleep = 0, shove = 0, shoveX = 0, shoveZ = 0;
  const world = { mat, paint, blocked, killed: onKill, hurt(x, z) {
    if (asleep) return;
    health = Math.max(0, health - SWIPE); healing = 0;
    shove = 1; shoveX = x; shoveZ = z; kick = 3;
    if (!health) asleep = 1.6;   // then you wake up back at the warehouse
    onHurt(!health);
  } };
  const grizzlies = makeBears(scene, world, GRIZZLY), polars = makeBears(scene, world, POLAR), herds = [grizzlies, polars];
  const updateHurt = dt => {
    healing += dt;
    if (healing > 6 && !asleep) health = Math.min(100, health + 8 * dt); // left alone for a bit, you recover
    if (shove > .02) {               // knocked back
      const k = shove * 9 * dt; shove *= Math.exp(-dt * 6);
      if (free(px + shoveX * k, pz)) px += shoveX * k;
      if (free(px, pz + shoveZ * k)) pz += shoveZ * k;
    }
    if (asleep && (asleep = Math.max(0, asleep - dt)) === 0) spawn();
  };

  /* ---------- gear ---------- */
  let equipped = false, scoped = false, looking = false, sprinting = false;
  let draw = 0, aim = 0, wait = 0, kick = 0, flashAge = 9, puffAge = 9, baseFov = 68;
  const report = () => onGear({ equipped, scoped, looking, sprinting });
  const equip = (on = !equipped) => {
    if (on === equipped) return;
    equipped = on; scoped = false; draw = 0;
    report();
  };
  const scope = () => { if (equipped) { scoped = !scoped; if (scoped) sprinting = false; report(); } };
  const sprint = (on = !sprinting) => {
    if (!playing || on === sprinting) return;
    sprinting = on; if (on) scoped = false;
    report();
  };
  const shoot = () => {
    if (!playing || asleep || !equipped || wait > 0 || draw < 1) return;
    punch();
    wait = RELOAD; kick = 1; flashAge = 0;
    flash.rotation.z = rnd(0, 6.28);
    gunshot(); boltClick(.42);
    for (const h of herds) h.bang({ x: px, z: pz });
  };

  // Bend an arm so the hand lands on a point given in body space
  const down = new THREE.Vector3(), goal = new THREE.Vector3();
  function reach({ j, k }, x, y, z) {
    const a = .29, b = .3;
    goal.set(x, y, z).applyEuler(mount.rotation).add(mount.position).sub(j.position);
    const d = Math.min(a + b - .005, goal.length());
    const bend = Math.PI - Math.acos((a * a + b * b - d * d) / (2 * a * b));
    k.rotation.x = bend;
    down.set(0, -a - b * Math.cos(bend), -b * Math.sin(bend)).normalize();
    j.quaternion.setFromUnitVectors(down, goal.normalize());
  }

  function updateGear(dt) {
    wait = Math.max(0, wait - dt);
    draw = Math.min(1, draw + dt / .3);
    aim = Math.max(0, Math.min(1, aim + (scoped ? dt : -dt) / AIM_TIME));
    kick *= Math.exp(-dt * 9);
    flashAge += dt; puffAge += dt;
    for (const h of holes) {
      h.userData.age += dt;
      h.scale.setScalar(Math.max(.001, Math.min(1, 1 - (h.userData.age - HEAL_AT) / HEAL_TIME)));
    }
    while (holes[0]?.userData.age > HEAL_AT + HEAL_TIME) holes.shift().removeFromParent(); // oldest first
    const eye = equipped && scoped && aim === 1;
    if (eye !== looking) { looking = eye; report(); }

    const fov = looking ? 2 * Math.atan(Math.tan(baseFov * Math.PI / 360) / ZOOM) * 180 / Math.PI : baseFov;
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
    camera.rotation.x = Math.min(1.5, pitch + kick * (looking ? .02 : .045));

    held.visible = equipped && !looking;
    const bolt = wait > 0 ? Math.sin(Math.PI * Math.max(0, Math.min(1, (RELOAD - .3 - wait) / .65 + .15))) * (wait < RELOAD - .3 ? 1 : 0) : 0;
    const up = 1 - (1 - draw) ** 3, still = calm.matches ? 0 : sway * (1 - aim);
    const side = .15 * Math.min(1, .35 + camera.aspect * .55);
    held.position.set(
      side * (1 - aim) + Math.sin(step) * .007 * still,
      -.15 + aim * .073 - (1 - up) * .35 + Math.abs(Math.cos(step)) * .007 * still - bolt * .02,
      -.42 + aim * .12 + kick * .07);
    held.rotation.set(kick * .09 - (1 - up) * .7 + bolt * .05, .045 * (1 - aim), bolt * .16);

    const lit = flashAge < .05;
    flash.visible = lit;
    flashLight.intensity = lit ? 26 : 0;
    flashLight.position.set(px - Math.sin(yaw) * .6, 1.6, pz - Math.cos(yaw) * .6);
    puff.visible = puffAge < .4;
    puff.scale.setScalar(.08 + puffAge * .7);
    puff.material.opacity = Math.max(0, .8 * (1 - puffAge / .4));

    bodyRifle.visible = equipped;
    if (equipped) {
      mount.position.set(.08, 1.38 + aim * .12, kick * .04);
      mount.rotation.set(pitch + kick * .06, 0, 0);
      reach(arms[1], .004, -.06, -.23);
      reach(arms[0], -.005, -.045, -.42);
    }
  }

  /* ---------- input ---------- */
  const keys = new Set();
  const touch = { move: null, looks: new Map(), x: 0, y: 0 }; // looks: every finger that turns the camera
  let yaw = 0, pitch = 0, px = 0, pz = 0, step = 0, sway = 0, playing = false, last = 0;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const MOVES = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };

  const turn = (dx, dy, k) => {
    k *= options.look;
    if (looking) k /= 2; // steadier through the scope, but still quick enough for a thumb
    yaw -= dx * k;
    pitch = Math.max(-1.25, Math.min(1.45, pitch - dy * k));
  };
  const lock = () => { try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* dragging still works */ } };
  const letGo = () => {
    touch.move = null; touch.looks.clear(); touch.x = touch.y = 0;
    stick.classList.remove('on'); stick.removeAttribute('style');
    stick.firstElementChild.style.transform = '';
  };
  const release = () => { keys.clear(); letGo(); };
  const trackLook = e => {
    // The first finger down means no other finger is really there: drop any the phone never reported lifting
    if (e.isPrimary) letGo();
    touch.looks.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };

  addEventListener('keydown', e => {
    if (!playing || e.ctrlKey || e.metaKey) return;
    if (e.code === 'Digit1' && !e.repeat) { wakeSound(); equip(); }
    if (e.key === 'Shift' && !e.repeat) sprint(true);
    if (!MOVES[e.code]) return;
    keys.add(e.code); e.preventDefault();
  });
  addEventListener('keyup', e => { keys.delete(e.code); if (e.key === 'Shift') sprint(false); });
  addEventListener('blur', release);
  document.addEventListener('visibilitychange', () => { last = 0; });

  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') {
      wakeSound();
      if (document.pointerLockElement !== canvas) lock();
      else if (e.button === 0) shoot();
      else if (e.button === 2) scope();
      return;
    }
    if (e.isPrimary) letGo();
    if (e.clientX < innerWidth / 2 && !touch.move) {
      touch.move = { id: e.pointerId, x: e.clientX, y: e.clientY };
      stick.style.left = e.clientX + 'px'; stick.style.top = e.clientY + 'px'; stick.style.bottom = 'auto';
      stick.classList.add('on');
    } else trackLook(e);
  });
  // Followed on the window, so a drag counts wherever it began (buttons too)
  addEventListener('pointermove', e => {
    if (!playing) return;
    if (e.pointerType === 'mouse') {
      const locked = document.pointerLockElement === canvas;
      if ((locked || e.buttons & 1) && Math.abs(e.movementX) < 300 && Math.abs(e.movementY) < 300) turn(e.movementX, e.movementY, .0023);
      return;
    }
    const { move } = touch, look = touch.looks.get(e.pointerId);
    if (move?.id === e.pointerId) {
      let dx = (e.clientX - move.x) / 50, dy = (e.clientY - move.y) / 50;
      const l = Math.hypot(dx, dy);
      if (l > 1) { dx /= l; dy /= l; }
      touch.x = dx; touch.y = dy;
      stick.firstElementChild.style.transform = `translate(${dx * 36}px,${dy * 36}px)`;
    } else if (look) {
      turn(e.clientX - look.x, e.clientY - look.y, .0055);
      look.x = e.clientX; look.y = e.clientY;
    }
  });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  const lift = e => {
    touch.looks.delete(e.pointerId);
    if (touch.move?.id === e.pointerId) {
      touch.move = null; touch.x = touch.y = 0;
      stick.classList.remove('on'); stick.removeAttribute('style');
      stick.firstElementChild.style.transform = '';
    }
  };
  addEventListener('pointerup', lift);
  addEventListener('pointercancel', lift);

  /* ---------- movement ---------- */
  const free = (x, z) => areas.some(([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1) && !blocked(x, z, RADIUS) &&
    !(doorOpen < .85 && Math.abs(x) < W / 2 && z > D / 2 - RADIUS - .2) && // shut until it's above your head
    !solids.some(([x0, x1, z0, z1]) => {
      const dx = x - Math.max(x0, Math.min(x, x1)), dz = z - Math.max(z0, Math.min(z, z1));
      return dx * dx + dz * dz < RADIUS * RADIUS;
    });

  // Keep the boot level with the floor, as far as an ankle bends
  const ankle = ({ j, k }) => Math.max(-.3, Math.min(.3, -(j.rotation.x + k.rotation.x)));

  function update(dt) {
    let x = touch.x, z = touch.y;
    for (const k of keys) { x += MOVES[k][0]; z += MOVES[k][1]; }
    const l = Math.hypot(x, z);
    if (l > 1) { x /= l; z /= l; }
    const s = Math.sin(yaw), c = Math.cos(yaw), speed = SPEED * (scoped ? .5 : sprinting ? SPRINT : 1);
    const dx = (x * c + z * s) * speed * dt, dz = (z * c - x * s) * speed * dt;
    if (asleep) x = z = 0;
    if (!asleep && free(px + dx, pz)) px += dx;
    if (!asleep && free(px, pz + dz)) pz += dz;

    const pace = Math.min(1, l);
    sway += (pace - sway) * Math.min(1, dt * 10);
    step += dt * 9 * pace * (sprinting ? 1.5 : 1);
    const bob = calm.matches ? 0 : Math.abs(Math.sin(step)) * (sprinting ? .055 : .035) * sway * (looking ? .15 : 1);
    camera.position.set(px, EYE + bob, pz);
    camera.rotation.set(pitch, yaw, 0);

    me.position.set(px, 0, pz); me.rotation.y = yaw;
    own.position.copy(me.position); own.rotation.y = yaw;
    blob.position.set(px, .02, pz);
    head.rotation.x = pitch * .6;
    [-1, 1].forEach((side, i) => {
      const a = Math.sin(step) * side * sway;
      legs[i].j.rotation.x = a * .55; legs[i].k.rotation.x = -Math.max(0, -a) * .8;
      legs[i].f.rotation.x = ankle(legs[i]);
      // Relaxed stance with one foot ahead of the other
      const o = ownLegs[i], lead = i ? .28 : .44;
      o.j.rotation.x = legs[i].j.rotation.x + lead;
      o.k.rotation.x = legs[i].k.rotation.x - lead * .7;
      o.f.rotation.x = ankle(o);
      arms[i].j.rotation.set(-a * .45, 0, side * .1); arms[i].k.rotation.x = .25 + sway * .3;
    });
    updateGear(dt);
    updateDoor(dt);
    updateWorld(px, pz, dt);
    blood.update(dt);
    const who = { x: px, z: pz, yaw, pitch, pace: Math.min(1, l) * (scoped ? .4 : sprinting ? 1.8 : 1) }; // running is loud
    for (const h of herds) h.update(dt, who);
    updateHurt(dt);
    onMove(px, pz, yaw, health);
    // Skip the reflection when the walls hide the mirror anyway
    mirror.visible = pz < 28 && (pz < D / 2 || Math.abs(px) < DOOR.w / 2 + (pz - D / 2) * .5); // too small to see from the Arctic
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio || 1, options.sharp ? 2 : 1);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    mirror.getRenderTarget().setSize(Math.round(w * dpr), Math.round(h * dpr));
    camera.aspect = w / h;
    // Upright phones get a taller view so the room doesn't feel like a tunnel
    const tall = 2 * Math.atan(Math.tan(.48) / camera.aspect) * 180 / Math.PI;
    baseFov = Math.max(68, Math.min(88, tall));
    camera.updateProjectionMatrix();
    handCam.aspect = camera.aspect;
    handCam.updateProjectionMatrix();
  }
  const sizer = new ResizeObserver(resize);
  sizer.observe(canvas);

  function tick(now) {
    const dt = last ? Math.min(.05, (now - last) / 1000) : 0;
    last = now;
    update(dt);
    renderer.autoClear = true;
    renderer.render(scene, camera);
    if (!held.visible) return;
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(handScene, handCam);
  }

  const spawn = () => {
    px = SPAWN.x; pz = SPAWN.z; yaw = SPAWN.yaw; pitch = -.06; step = sway = last = 0;
    equipped = scoped = looking = sprinting = false;
    aim = wait = kick = 0; flashAge = puffAge = 9; blood.clear();
    holes.forEach(h => h.removeFromParent()); holes.length = 0;
    health = 100; asleep = shove = 0; herds.forEach(h => h.reset());
    doorAge = doorOpen = 0; rumbled = false;
    slats.forEach(s => { s.visible = true; });
    release(); report();
  };

  // Pick up where a save left off. Anything that doesn't make sense is ignored and you start at home
  const resume = s => {
    if (!s || ![s.x, s.z, s.yaw, s.pitch].every(Number.isFinite)) return;
    if (s.door) { doorAge = 99; rumbled = true; updateDoor(0); }
    for (let r = 0; r < 5; r += .5) for (let a = 0; a < 6.2; a += .8) { // step aside if a tree is there now
      const x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r;
      if (!free(x, z)) continue;
      px = x; pz = z; yaw = s.yaw; pitch = Math.max(-1.25, Math.min(1.25, s.pitch));
      const kept = s.health ?? 100 - (s.wounds | 0) * SWIPE; // older saves counted swipes
      health = kept > 0 && kept <= 100 ? kept : 100; healing = 0;
      grizzlies.restore(s.bears, { x: px, z: pz }); polars.restore(s.polars, { x: px, z: pz });
      if (s.rifle) equip(true);
      return;
    }
  };

  // Draw one frame behind the menu: the slow first-time work happens here, not on Play
  // (rifle, flash and bullet marks included, so the first shot doesn't stutter either)
  spawn(); resize();
  equipped = true; draw = 1; flashAge = puffAge = 0;
  blood.spray(new THREE.Vector3(0, 1.6, -1), new THREE.Vector3(0, 0, -1));
  for (const m of [holeMat, crackMat, woundMat]) { const h = new THREE.Mesh(holeGeo, m); h.position.set(0, 1.6, -1); h.userData.age = 0; scene.add(h); holes.push(h); }
  tick(0);
  yaw = Math.PI; tick(0); // and the views outside
  yaw = Math.PI / 2; tick(0);
  pz = 60; tick(0);
  spawn();

  return {
    start(saved) {
      wakeSound();
      spawn();
      resume(saved);
      playing = true;
      tick(performance.now());
      renderer.setAnimationLoop(tick);
    },
    stop() {
      playing = false;
      release();
      renderer.setAnimationLoop(null);
    },
    // Everything needed to carry on later; null while a bear has knocked you out
    save: () => asleep ? null : { x: px, z: pz, yaw, pitch, health, rifle: equipped, door: doorAge > DOOR.wait, bears: grizzlies.save(), polars: polars.save() },
    // Freeze while something covers the view; everything stays as it was
    pause(on) {
      playing = !on; last = 0;
      release();
      renderer.setAnimationLoop(on ? null : tick);
    },
    equip() { wakeSound(); equip(); },
    sprint() { sprint(); },
    // From the settings: { look: turning speed, blood, sharp }
    tune(o) { Object.assign(options, o); resize(); },
    // Holding either button and dragging keeps aiming
    scope(e) { scope(); if (e?.pointerType === 'touch') trackLook(e); },
    shoot(e) {
      wakeSound(); shoot();
      if (e?.pointerType === 'touch') trackLook(e);
    },
  };
}
