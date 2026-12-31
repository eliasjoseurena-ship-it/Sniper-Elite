// Legs, hips and boots for the soldier. Used for the mirror and for looking down at yourself.
import * as THREE from 'three';

const THIGH = .42, SHIN = .37; // hip to knee, knee to ankle

function weave() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#e4e4e4'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 26; i++) { // soft folds and wear
    const x = Math.random() * 128, y = Math.random() * 128, r = 8 + Math.random() * 20;
    const s = g.createRadialGradient(x, y, 0, x, y, r), dark = Math.random() < .6;
    s.addColorStop(0, dark ? 'rgba(60,60,60,.28)' : 'rgba(255,255,255,.3)'); s.addColorStop(1, 'rgba(128,128,128,0)');
    g.fillStyle = s; g.fillRect(0, 0, 128, 128);
  }
  for (let y = 0; y < 128; y += 2) for (let x = 0; x < 128; x += 2) {
    g.fillStyle = `rgba(0,0,0,${(x + y) % 4 ? .03 : .16})`; g.fillRect(x, y, 1, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function makeLegs(mat) {
  const cloth = mat('#5f5744', { map: weave(), roughness: .95 });
  const pad = mat('#34382b', { roughness: .7 });
  const leather = mat('#3a2f28', { roughness: .6 });
  const sole = mat('#17161a', { roughness: .9 });
  const lace = mat('#8a7a5c');
  const belt = mat('#26231f', { roughness: .6 });

  const put = (geo, m, parent, x, y, z) => {
    const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o;
  };
  // Outline as [radius, height], lowest point first (the other way round comes out inside out)
  const curve = pts => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(22), 24);

  // Boot outline from above, toe pointing -Z
  const print = grow => {
    const s = new THREE.Shape(), g = grow;
    s.moveTo(0, -.085 - g);
    s.bezierCurveTo(.03 + g, -.085 - g, .036 + g, -.06, .034 + g, -.02);
    s.bezierCurveTo(.032 + g, .03, .05 + g, .07, .048 + g, .12);
    s.bezierCurveTo(.046 + g, .165, .025 + g, .19 + g, 0, .19 + g);
    s.bezierCurveTo(-.025 - g, .19 + g, -.044 - g, .165, -.045 - g, .12);
    s.bezierCurveTo(-.046 - g, .07, -.032 - g, .03, -.034 - g, -.02);
    s.bezierCurveTo(-.036 - g, -.06, -.03 - g, -.085 - g, 0, -.085 - g);
    return s;
  };
  const flat = (shape, depth, bevel) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 14 }).rotateX(-Math.PI / 2);

  const boot = parent => {
    const f = new THREE.Group(); f.position.y = -SHIN; parent.add(f);
    put(flat(print(.002), .018, .004), sole, f, 0, -.105, 0);
    put(flat(print(-.018), .014, .02), leather, f, 0, -.07, 0);           // rounded foot
    const toe = put(new THREE.SphereGeometry(.05, 24, 16), leather, f, 0, -.055, -.125); toe.scale.set(.86, .62, 1.05);
    const top = put(new THREE.SphereGeometry(.05, 24, 16), leather, f, 0, -.036, -.045); top.scale.set(.8, .75, 1.7); top.rotation.x = -.32;
    put(new THREE.CylinderGeometry(.046, .046, .11, 22), leather, f, 0, 0, .015);
    for (let i = 0; i < 5; i++) {
      const l = put(new THREE.CapsuleGeometry(.0032, .042, 3, 8), lace, f, 0, -.017 + i * .0085, -.098 + i * .015);
      l.rotation.z = Math.PI / 2 + (i % 2 ? .22 : -.22);
    }
    return f;
  };

  const leg = side => {
    const j = new THREE.Group(); j.position.set(side * .098, .9, 0);
    put(curve([[.001, -.495], [.05, -.48], [.07, -.43], [.073, -.37], [.086, -.25], [.098, -.1], [.1, 0], [.07, .055], [.001, .07]]), cloth, j, 0, 0, 0);
    const k = new THREE.Group(); k.position.y = -THIGH; j.add(k);
    // Trousers gather over the top of the boot
    put(curve([[.045, -.375], [.07, -.37], [.076, -.335], [.067, -.28], [.066, -.2], [.073, -.09], [.069, 0], [.05, .045], [.001, .06]]), cloth, k, 0, 0, .006);
    const cup = put(new THREE.SphereGeometry(.062, 22, 16), pad, k, 0, .005, -.03); cup.scale.set(.95, 1.25, .8);
    const f = boot(k); f.rotation.order = 'YXZ';
    return { j, k, f };
  };

  const legs = [leg(-1), leg(1)];
  const hips = new THREE.Group();
  put(curve([[.001, -.13], [.09, -.105], [.165, -.03], [.178, .04], [.17, .1]]), cloth, hips, 0, .9, 0).scale.set(1.08, 1, .74);
  put(new THREE.CylinderGeometry(.178, .182, .04, 32), belt, hips, 0, .99, 0).scale.set(1.09, 1, .77);
  put(new THREE.BoxGeometry(.05, .034, .012), lace, hips, 0, .99, -.139);
  // Plain length of trouser leg, for carrying a thigh on out of view
  const sleeve = curve([[.001, -.34], [.06, -.32], [.095, -.25], [.1, -.12], [.1, .05], [.1, .2], [.1, .32]]);
  return { hips, legs, cloth, sleeve };
}
