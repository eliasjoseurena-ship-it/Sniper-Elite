// The sniper rifle model. It points along -Z with the origin at the grip.
import * as THREE from 'three';

export const MUZZLE = -.93; // z of the barrel's tip

export function makeRifle(mat) {
  const gun = new THREE.Group();
  const metal = mat('#2e3036', { roughness: .42, metalness: .55 });
  const olive = mat('#59643d', { roughness: .75 });
  const rubber = mat('#1c1c1f');
  const glass = mat('#4c8f7a', { roughness: .1, metalness: .6, emissive: '#15382e' });

  const put = (geo, m, x, y, z, rx = 0) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z); o.rotation.x = rx;
    gun.add(o);
    return o;
  };
  const box = (w, h, d, m, x, y, z, rx) => put(new THREE.BoxGeometry(w, h, d), m, x, y, z, rx);
  // Tube along the barrel: front radius, back radius
  const tube = (front, back, len, m, y, z) => put(new THREE.CylinderGeometry(back, front, len, 24), m, 0, y, z, Math.PI / 2);

  // Stock, drawn from the side and given thickness
  const side = new THREE.Shape();
  [[-.36, .012], [-.36, -.03], [-.02, -.035], [.01, -.045], [.03, -.125], [.07, -.125], [.075, -.05],
    [.13, -.035], [.2, -.06], [.36, -.105], [.36, .022], [.17, .024], [.09, .004], [.02, .012]]
    .forEach(([z, y], i) => side[i ? 'lineTo' : 'moveTo'](z, y));
  const stock = new THREE.ExtrudeGeometry(side, { depth: .034, bevelEnabled: true, bevelSize: .005, bevelThickness: .005, bevelSegments: 2 });
  stock.translate(0, 0, -.017); stock.rotateY(-Math.PI / 2);
  put(stock, olive, 0, 0, 0);
  box(.046, .135, .022, rubber, 0, -.042, .375);
  box(.036, .022, .13, olive, 0, .035, .235);

  // Receiver, magazine, trigger, bolt
  box(.04, .036, .27, metal, 0, .024, -.06);
  box(.028, .07, .075, metal, 0, -.065, -.1, -.08);
  box(.006, .026, .006, metal, 0, -.055, -.015, .25);
  const guard = put(new THREE.TorusGeometry(.025, .003, 8, 20), metal, 0, -.05, -.02); guard.rotation.y = Math.PI / 2;
  const handle = put(new THREE.CylinderGeometry(.005, .005, .05, 10), metal, .042, .016, .045); handle.rotation.z = 1.1;
  put(new THREE.SphereGeometry(.011, 14, 10), metal, .066, .004, .045);

  // Barrel and muzzle brake
  tube(.0105, .014, .66, metal, .026, -.52);
  tube(.018, .018, .075, metal, .026, -.885);
  for (const z of [-.865, -.885, -.905]) box(.038, .012, .008, rubber, 0, .026, z);

  // Bipod, folded forward
  for (const x of [-.02, .02]) put(new THREE.CylinderGeometry(.005, .005, .24, 10), metal, x, -.035, -.46, Math.PI / 2);
  box(.055, .02, .025, metal, 0, -.028, -.34);

  // Scope
  const y = .077;
  tube(.015, .015, .3, metal, y, -.06);
  tube(.028, .016, .05, metal, y, -.215);
  tube(.028, .028, .07, metal, y, -.275);
  tube(.017, .022, .03, metal, y, .085);
  tube(.022, .022, .05, rubber, y, .122);
  tube(.0245, .0245, .004, glass, y, -.3095);
  tube(.0185, .0185, .004, glass, y, .1465);
  put(new THREE.CylinderGeometry(.012, .012, .024, 18), metal, 0, y + .022, -.05);
  const knob = put(new THREE.CylinderGeometry(.012, .012, .024, 18), metal, .022, y, -.05); knob.rotation.z = Math.PI / 2;
  for (const z of [-.13, .02]) {
    box(.022, .036, .022, metal, 0, .055, z);
    tube(.0185, .0185, .022, metal, y, z);
  }
  return gun;
}
