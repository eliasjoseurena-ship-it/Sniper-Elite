// Grizzly and polar bears: how they look, move, notice you and make up their minds.
//
//  forage / walk  minding their own business
//  alert          saw or heard you: a quick rear up and roar if you're near, a long stare if not
//  warn           a breath between attacks: head down, growling
//  charge         runs straight at you, and only stops if you get away
//  retreat        wanders off     flee  runs for it     dead  shot
import * as THREE from 'three';
import { fuse } from './forest.js';
import { bearVoice } from './sound.js';

const NEAR = 42, LOST = 60;
const { sin, cos, abs, max, min, hypot, random, PI } = Math;
const rnd = (a, b) => a + random() * (b - a);
const clamp = (v, a, b) => max(a, min(b, v));
const wrap = a => Math.atan2(sin(a), cos(a));

/* ---------- body ---------- */
function shapes({ FUR, DARK, TIP, TAN, HORN, HUMP, BLOOD }) {
  const lump = (x, y, z, rx, ry, rz, detail = 18, shag = .02) => {
    const g = new THREE.SphereGeometry(1, detail, Math.round(detail * .7)), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { // uneven, like thick fur (same bump for points that touch)
      const a = p.getX(i), b = p.getY(i), c = p.getZ(i);
      const k = 1 + shag * (sin(a * 13 + c * 7) + sin(b * 17 + a * 5) + sin(c * 15 + b * 9));
      p.setXYZ(i, a * k, b * k, c * k);
    }
    g.computeVertexNormals();
    return g.scale(rx, ry, rz).translate(x, y, z);
  };
  const claw = (x, y, z) => new THREE.ConeGeometry(.012, .075, 5).rotateX(-1.9).translate(x, y, z);
  const BLACK = '#17120f';

  const torso = fuse([[lump(0, 1, -.42, .43, .47, .56), FUR], [lump(0, .93, .12, .45, .44, .66), FUR], [lump(0, .97, .58, .42, .45, .46), FUR],
    [lump(0, 1.37 - .1 * (1 - HUMP), -.42, .27, .22 * HUMP, .36), TIP], [lump(0, 1.27, .1, .3, .13, .55), TIP], [lump(0, 1.12, 1.02, .09, .09, .08, 10), DARK]]);
  const head = fuse([[lump(0, .02, -.16, .29, .32, .42), FUR], [lump(0, .1, -.52, .25, .23, .27), FUR], [lump(0, .02, -.79, .115, .1, .2, 28, .01), TAN],
    [lump(0, .055, -.975, .052, .042, .035, 10, 0), BLACK], [lump(-.18, .29, -.45, .08, .085, .045, 10), DARK], [lump(.18, .29, -.45, .08, .085, .045, 10), DARK],
    [lump(-.105, .15, -.757, .026, .028, .02, 8, 0), BLACK], [lump(.105, .15, -.757, .026, .028, .02, 8, 0), BLACK]]);
  const tooth = x => new THREE.ConeGeometry(.012, .045, 5).translate(x, .045, -.2);
  const jaw = fuse([[lump(0, 0, -.12, .085, .042, .16, 24, .01), TAN], [lump(0, .022, -.12, .06, .03, .13, 10, 0), '#7a2f30'], [tooth(-.05), '#f0e6cf'], [tooth(.05), '#f0e6cf']]);
  const upper = r => fuse([[lump(0, -.18, 0, r, .33, r * 1.15, 14), FUR]]);
  const lower = fuse([[lump(0, -.2, 0, .115, .27, .125, 14), DARK], [lump(0, -.42, -.07, .13, .07, .19, 12, .01), DARK],
    ...[-.08, -.03, .03, .08].map(x => [claw(x, -.44, -.27), HORN])]);
  if (BLOOD) { // soaked around the mouth, with splashes up the face and down the chest
    const wet = (x, y, z) => .035 * (sin(x * 41 + z * 23) + sin(y * 37 - z * 29 + x * 11));
    stain(head, (x, y, z) => z > -.945 || y < .01 ? (-.64 - z) * 7 + (.05 - y) * 8 + wet(x, y, z) * 14 : 0, BLOOD);
    stain(jaw, (x, y, z) => 1.1 + wet(x, y, z) * 8, BLOOD);
    stain(torso, (x, y, z) => (-.8 - z) * 9 + (1.05 - y) * 1.5 + wet(x, y, z) * 9, BLOOD);
  }
  return { torso, head, jaw, front: upper(.185), hind: upper(.225), lower };
}

// Colour parts of a shape; how(x, y, z) says how much, from 0 to 1
function stain(geo, how, tone) {
  const p = geo.attributes.position, c = geo.attributes.color, t = new THREE.Color(tone), was = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    was.fromBufferAttribute(c, i);
    if (was.r + was.g + was.b < .1) continue; // eyes and nose stay black
    was.lerp(t, clamp(how(p.getX(i), p.getY(i), p.getZ(i)), 0, .94));
    c.setXYZ(i, was.r, was.g, was.b);
  }
}

// Each kind keeps to its own land. inside: where they may walk; safe: you're out of their reach
export const GRIZZLY = {
  start: [[-58, 13], [-74, -16], [-88, 40], [-118, 8], [-52, 56], [-46, -46], [-98, -48], [-122, 62], [-66, 92], [-82, -86],
    [-150, 34], [-150, -22], [-104, 104], [-124, -84], [-48, 128]],
  size: [.92, 1.14], look: { FUR: '#7a5233', DARK: '#553622', TIP: '#8a6040', TAN: '#b08a60', HORN: '#cbbd9e', HUMP: 1 },
  inside: x => x < -29, safe: me => me.x > -26, middle: me => [min(me.x, -45), me.z], deeper: [-100, 0], ring: [92, 116], // the trees hide them arriving
};
export const POLAR = {
  start: [[14, 72], [-12, 96], [52, 84], [30, 122], [78, 132], [-8, 146], [92, 62], [56, 160], [122, 96], [134, 150], [20, 180], [100, 176]],
  size: [1.12, 1.34], look: { FUR: '#ded6c3', DARK: '#cdc3ac', TIP: '#e9e3d4', TAN: '#e0d8c6', HORN: '#2b2724', HUMP: .35, BLOOD: '#7a0a0c' },
  inside: (x, z) => z > 39 && x > -19, safe: me => me.z < 36 || me.x < -24, middle: me => [max(me.x, 0), max(me.z, 55)], deeper: [0, 130], ring: [165, 205],  // wide open, so they come from further away
};

export function makeBears(scene, { mat, paint, blocked, hurt, killed }, { start, size, look, inside, safe: isSafe, middle, deeper, ring }) {
  const G = shapes(look), fur = mat('#ffffff', { roughness: 1, vertexColors: true });
  const shadeMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: look.BLOOD ? .5 : 1, // softer on snow
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -60, map: paint(64, 64, g => {
    const s = g.createRadialGradient(32, 32, 4, 32, 32, 32);
    s.addColorStop(0, 'rgba(0,0,0,.6)'); s.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = s; g.fillRect(0, 0, 64, 64);
  }) });

  const build = () => {
    const root = new THREE.Group(), tip = new THREE.Group(), body = new THREE.Group(), bear = {};
    scene.add(root); root.add(tip);
    const add = (geo, parent, part) => { const o = new THREE.Mesh(geo, fur); o.userData.bear = bear; o.userData.part = part; parent.add(o); return o; };
    const joint = (parent, x, y, z) => { const j = new THREE.Group(); j.position.set(x, y, z); parent.add(j); return j; };
    // The front half swings up around the hips when the bear stands
    const HX = .95, HZ = .58;
    body.position.set(0, HX, HZ); tip.add(body);
    const chest = joint(body, 0, -HX, -HZ);
    add(G.torso, chest, 'body');
    const head = joint(chest, 0, 1.12, -.78); add(G.head, head, 'head');
    const jaw = joint(head, 0, -.06, -.62); add(G.jaw, jaw, 'head');
    const leg = (parent, x, z, geo) => {
      const j = joint(parent, x, .95, z); add(geo, j, 'body');
      const k = joint(j, 0, -.44, 0); add(G.lower, k, 'body');
      return { j, k };
    };
    const legs = [leg(chest, -.27, -.5, G.front), leg(chest, .27, -.5, G.front), leg(tip, -.25, .58, G.hind), leg(tip, .25, .58, G.hind)];
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 3.1), shadeMat);
    shade.rotation.x = -PI / 2; shade.position.y = .02; shade.userData.skip = true; root.add(shade);
    return Object.assign(bear, { root, tip, body, head, jaw, legs, shade });
  };
  const bears = start.map(build);

  /* ---------- health bars ---------- */
  const strip = new THREE.PlaneGeometry(1, 1).translate(.5, 0, 0); // grows from its left end
  const flat = color => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, fog: false, toneMapped: false });
  const backing = flat('#16141b'), LEVELS = [flat('#e5342c'), flat('#f2b32c'), flat('#35d05b')];
  for (const b of bears) {
    b.bar = new THREE.Group(); b.bar.rotation.order = 'YXZ'; scene.add(b.bar);
    const back = new THREE.Mesh(strip, backing);
    b.fill = new THREE.Mesh(strip, LEVELS[2]);
    back.position.x = -.5; back.renderOrder = 2; b.fill.position.x = -.48; b.fill.renderOrder = 3;
    back.scale.y = .13; b.fill.scale.y = .085;
    back.userData.skip = b.fill.userData.skip = true;
    b.bar.add(back, b.fill);
  }
  const showBar = (b, me, d, dt) => {
    b.shown += (b.health - b.shown) * (1 - Math.exp(-dt * 9)); // drains instead of jumping
    b.bar.visible = b.root.visible && d < 100 && (b.mood !== 'dead' || b.age < .9);
    if (!b.bar.visible) return;
    const part = clamp(b.shown / 100, .001, 1);
    b.fill.scale.x = .96 * part;
    b.fill.material = LEVELS[part > .6 ? 2 : part > .3 ? 1 : 0];
    b.bar.position.set(b.x, (1.95 + b.rear * 1) * b.size + d * .008, b.z);
    b.bar.scale.setScalar(1.1 + d * .018);  // stays readable far away
    b.bar.rotation.set(me.pitch || 0, me.yaw || 0, 0);
  };

  /* ---------- life ---------- */
  const settle = (b, x, z) => {
    for (let k = 0; k < 30 && blocked(x, z, .8); k++) { x -= rnd(-.6, 1.4); z += rnd(-1.2, 1.2); }
    Object.assign(b, { x, z, dir: rnd(-PI, PI), speed: 0, health: 100, shown: 100, notice: 0, phase: rnd(0, 6), rear: 0, fall: 0, swipe: 0, hurtLeg: 1, gape: 0, stare: 0, nod: 0, size: rnd(...size) });
    b.root.scale.setScalar(b.size); b.root.visible = true; b.tip.rotation.z = 0; b.tip.position.y = 0;
    enter(b, random() < .6 ? 'forage' : 'walk');
  };
  const enter = (b, mood, time) => {
    b.mood = mood; b.age = 0; b.spoke = false;
    b.time = time ?? { forage: rnd(5, 12), walk: rnd(5, 11), alert: rnd(2.6, 4.6), warn: rnd(1, 1.6), charge: 14, retreat: rnd(6, 9), flee: rnd(7, 11), dead: 25 }[mood];
    if (mood === 'walk') b.goal = b.dir + rnd(-1.5, 1.5);
    if (mood === 'alert') b.stands = random() < .65;
  };
  const say = (b, me, kind) => {
    const v = clamp(1 - hypot(b.x - me.x, b.z - me.z) / 60, 0, 1) ** 1.4;
    if (v > .02) bearVoice(kind, v);
  };
  // A fresh bear, out of sight around you
  const wanderIn = (b, me) => {
    const [cx, cz] = middle(me);
    for (let k = 0; k < 40; k++) {
      const a = rnd(0, 2 * PI), r = rnd(...ring), x = cx + cos(a) * r, z = cz + sin(a) * r;
      if (inside(x, z) && !blocked(x, z, 1) && hypot(x - me.x, z - me.z) > ring[0] - 4 && bears.every(o => o === b || hypot(o.x - x, o.z - z) > 22)) return settle(b, x, z);
    }
    settle(b, cx + deeper[0], cz + deeper[1]);
  };
  const reset = () => bears.forEach((b, i) => { b.x = b.z = 1e4; settle(b, ...start[i]); });

  const save = () => bears.map(b => b.mood === 'dead' ? null : { x: b.x, z: b.z, health: b.health });
  const restore = (list, me) => bears.forEach((b, i) => {
    const s = Array.isArray(list) && list[i];
    if (!s || !inside(s.x, s.z) || !Number.isFinite(s.x + s.z) || !(s.health > 0)) return wanderIn(b, me);
    settle(b, s.x, s.z);
    if (s.health < 100) { b.health = b.shown = s.health; b.hurtLeg = .72; }
  });

  // Walk or run towards a heading, going round whatever is in the way
  const move = (b, want, pace, turning, dt) => {
    let best = want;
    for (const off of [0, .45, -.45, .9, -.9, 1.5, -1.5, 2.3, -2.3]) {
      const a = want + off;
      if ([1.1, 2.4].every(r => !blocked(b.x - sin(a) * r, b.z - cos(a) * r, .62))) { best = a; break; }
    }
    b.dir = wrap(b.dir + clamp(wrap(best - b.dir), -turning * dt, turning * dt));
    b.speed += (pace * b.hurtLeg - b.speed) * min(1, dt * 3.5);
    const nx = b.x - sin(b.dir) * b.speed * dt, nz = b.z - cos(b.dir) * b.speed * dt;
    const free = (x, z) => inside(x, z) && (!blocked(x, z, .5) || blocked(b.x, b.z, .5));
    if (free(nx, b.z)) b.x = nx;
    if (free(b.x, nz)) b.z = nz;
  };

  const think = (b, me, dt) => {
    const dx = me.x - b.x, dz = me.z - b.z, d = hypot(dx, dz), toYou = Math.atan2(-dx, -dz);
    const safe = isSafe(me);
    const angle = abs(wrap(toYou - b.dir));
    b.age += dt;

    // Eyes ahead, ears all round. Standing still or creeping along scoped is much harder to notice
    const seen = angle < 1.25 && d < 48 ? (1.7 - d / 40) * (me.pace > .1 ? 1 : .35) : 0;
    const heard = d < 26 ? (1 - d / 26) * me.pace * 2 : 0;
    b.notice = clamp(b.notice + (seen + heard - (seen + heard < .05 ? .15 : 0)) * dt, 0, 1);

    const stop = () => { b.speed += -b.speed * min(1, dt * 5); };
    const face = rate => { b.dir = wrap(b.dir + clamp(wrap(toYou - b.dir), -rate * dt, rate * dt)); };
    const over = b.age > b.time;
    let headDown = 0, rear = 0, stare = false;

    if (b.mood === 'forage' || b.mood === 'walk') {
      if (b.mood === 'forage') { stop(); headDown = 1; } else move(b, b.goal, 1.25, 1.1, dt);
      if (b.notice === 1 || d < 6) enter(b, 'alert', !safe && d < NEAR ? rnd(.7, 1.1) : undefined);
      else if (over) enter(b, b.mood === 'forage' ? 'walk' : 'forage');
    } else if (b.mood === 'alert') {
      const angry = !safe && d < NEAR;     // near enough to come for you
      stop(); face(angry ? 4 : 1.8); stare = true;
      rear = (angry || b.stands) && b.age < b.time - .3 && d > 6 ? 1 : 0;
      if (!b.spoke && b.age > .1) { b.spoke = true; say(b, me, angry ? 'growl' : 'huff'); }
      if (angry && b.age > .7 && (over || b.time > 1.2)) enter(b, 'charge');
      else if (over) { b.notice = .2; enter(b, safe && d < 30 ? 'retreat' : 'forage'); }
    } else if (b.mood === 'warn') {
      stop(); face(3); stare = true; headDown = .32;
      if (!b.spoke) { b.spoke = true; say(b, me, 'growl'); }
      if (over) enter(b, safe ? 'retreat' : d < NEAR ? 'charge' : 'alert');
    } else if (b.mood === 'charge') {
      if (!b.spoke) { b.spoke = true; say(b, me, 'roar'); }
      move(b, toYou, b.age < .25 ? 2 : 8.6, 3.4, dt); stare = true;
      if (d < 2.3 && !safe) {
        b.swipe = 1; say(b, me, 'roar'); hurt(-sin(b.dir), -cos(b.dir));
        enter(b, 'warn');
      } else if (safe || d > LOST || over) { b.notice = 0; enter(b, 'alert', 2.5); }
    } else if (b.mood === 'retreat' || b.mood === 'flee') {
      const run = b.mood === 'flee';
      move(b, toYou + PI + sin(b.age * .7 + b.phase * .01) * .35, run ? 8.2 : 1.9, run ? 3.6 : 1.5, dt);
      if (!run && !safe && d < 12) enter(b, 'charge');
      else if (over) { b.notice = 0; if (run && d < 45) b.time += 2; else enter(b, 'walk'); }
    }

    // Keep out of each other's way
    for (const o of bears) {
      if (o === b || o.mood === 'dead') continue;
      const ox = b.x - o.x, oz = b.z - o.z, l = hypot(ox, oz);
      if (l < 2.6 && l > .01) { const x = b.x + ox / l * dt * 1.5, z = b.z + oz / l * dt * 1.5; if (inside(x, z) && !blocked(x, z, .5)) { b.x = x; b.z = z; } }
    }
    return { headDown, rear, stare, angle: wrap(toYou - b.dir) };
  };

  const pose = (b, { headDown = 0, rear = 0, stare = false, angle = 0 }, dt) => {
    const ease = (from, to, rate) => from + (to - from) * (1 - Math.exp(-rate * dt));
    const running = clamp((b.speed - 2.4) / 3, 0, 1), going = clamp(b.speed / 1, 0, 1);
    b.phase += dt * (b.speed * (running ? 1.35 : 3.1) + .001);
    b.breath = (b.breath || 0) + dt * (running ? 7 : 2);
    b.rear = ease(b.rear, rear, 4.5); b.swipe = max(0, b.swipe - dt * 1.8);
    b.nod = ease(b.nod, headDown, 3.5); b.stare = ease(b.stare, stare ? clamp(angle, -.9, .9) : 0, 5);
    b.gape = ease(b.gape, b.mood === 'charge' || b.mood === 'warn' ? .5 + .15 * sin(b.age * 9) : 0, 8);

    const dead = b.mood === 'dead';
    if (dead) b.fall = min(1, b.fall + dt * 1.5);
    const f = b.fall * b.fall * (3 - 2 * b.fall), p = b.phase;
    b.root.position.set(b.x, -.03 + running * abs(sin(p)) * .12 - (dead ? max(0, b.age - b.time + 2) * .5 : 0), b.z);
    b.root.rotation.y = b.dir;
    b.tip.rotation.z = f * 1.45 * (b.side || 1); b.tip.position.y = f * .33;
    b.tip.position.x = f * .55 * (b.side || 1);
    b.shade.visible = !dead || b.age < b.time - 2;

    b.body.rotation.x = b.rear * 1.15 + running * sin(p) * .1 - b.nod * .1;
    b.body.position.y = .95 + sin(b.breath) * .008;
    b.head.rotation.set(-b.rear * .95 - b.nod * 1.02 + (b.mood === 'forage' ? sin(b.age * 2.6) * .07 * b.nod : 0) + running * -.12 - f * .25, b.stare, going * sin(p) * .03);
    b.jaw.rotation.x = -b.gape;

    const lag = running ? [0, .5, PI, PI + .5] : [0, PI, PI + .9, .9], reach = .36 + running * .42;
    b.legs.forEach(({ j, k }, i) => {
      const a = p + lag[i], front = i < 2, swing = sin(a) * reach * going, lift = -max(0, cos(a)) * (.55 + running * .5) * going;
      let hip = swing, knee = lift;
      if (front) { hip += b.rear * (-.7 + (i ? .1 : 0)); knee += b.rear * .55; }
      if (i === 1 && b.swipe) { const s = sin(b.swipe * PI); hip += s * 1.5; knee += s * .4; }
      if (dead) { hip = hip * (1 - f) + f * (front ? .45 : -.35) * (i % 2 ? .6 : 1.2); knee *= 1 - f * .4; }
      j.rotation.x = hip; k.rotation.x = knee;
    });
  };

  const update = (dt, me) => {
    for (const b of bears) {
      const d = hypot(b.x - me.x, b.z - me.z);
      if (b.mood === 'dead') {
        b.age += dt; b.speed *= Math.exp(-dt * 5);
        if (b.age > b.time + .5) { wanderIn(b, me); b.bar.visible = false; continue; }
        pose(b, {}, dt);
      } else if (d > ring[1] + 30 && !isSafe(me)) wanderIn(b, me); // you've walked away: meet a new one instead
      else pose(b, think(b, me, dt), dt);
      b.root.visible = d < 240; // a speck beyond that
      showBar(b, me, d, dt);
    }
  };

  // Every shot is heard. Near bears come for you, far ones bolt
  const bang = me => {
    for (const b of bears) {
      if (b.mood === 'dead') continue;
      const d = hypot(b.x - me.x, b.z - me.z);
      if (d > 130 || b.struck) { b.struck = false; continue; }
      if (b.mood === 'charge' && d < LOST) continue;
      enter(b, d < NEAR && !isSafe(me) ? 'charge' : 'flee');
    }
  };

  const shot = (mesh, me) => {
    const b = mesh.userData.bear;
    if (b.mood === 'dead') return;
    b.health -= mesh.userData.part === 'head' ? 100 : 55;
    b.struck = true;                       // it reacts to the hit, not the noise
    if (b.health <= 0) { b.side = random() < .5 ? -1 : 1; b.fall = 0; say(b, me, 'moan'); enter(b, 'dead'); killed(); return; }
    b.hurtLeg = .72; say(b, me, 'roar');
    enter(b, hypot(b.x - me.x, b.z - me.z) < LOST && !isSafe(me) ? 'charge' : 'flee');
  };

  reset();
  const herd = { update, bang, shot, reset, save, restore, bears };
  for (const b of bears) b.herd = herd;
  return herd;
}
