// Blood: drops that spray from a hit, fall, and leave small spots on the ground that dry up.
import * as THREE from 'three';

const MAX = 300, SPOTS = 7;               // drops kept at once; seconds a spot stays on the ground
const UP = new THREE.Vector3(0, 1, 0);

export function makeBlood(scene, paint) {
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), new THREE.MeshLambertMaterial({ color: '#7d0b0e', emissive: '#260203', transparent: true }), MAX);
  const mist = new THREE.Sprite(new THREE.SpriteMaterial({ color: '#8c0d10', transparent: true, depthWrite: false, map: paint(64, 64, g => {
    const s = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    s.addColorStop(0, 'rgba(255,255,255,.95)'); s.addColorStop(.5, 'rgba(255,255,255,.4)'); s.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = s; g.fillRect(0, 0, 64, 64);
  }) }));
  drops.renderOrder = 1;                 // after the ground, or its layers would hide the spots
  drops.frustumCulled = false; drops.visible = mist.visible = false;
  drops.userData.skip = mist.userData.skip = true; drops.raycast = () => {};
  scene.add(drops, mist);

  const list = Array.from({ length: MAX }, () => ({ at: new THREE.Vector3(), go: new THREE.Vector3(), size: 0, life: 0, down: false }));
  const o = new THREE.Object3D(), way = new THREE.Vector3();
  let next = 0, mistAge = 9, power = 1;
  const rnd = (a, b) => a + Math.random() * (b - a);

  // at: where the bullet hit; dir: which way it was going
  const spray = (at, dir, strong) => {
    power = strong ? 1.35 : 1;
    const count = strong ? 130 : 90;
    for (let i = 0; i < count; i++) {
      const d = list[next]; next = (next + 1) % MAX;
      const out = i % 3 ? -rnd(.8, 6) : rnd(2, 7); // most back out of the wound, some onwards
      d.at.copy(at);
      d.go.copy(dir).multiplyScalar(out * power).add(way.set(rnd(-1.6, 1.6), rnd(-.4, 3.2), rnd(-1.6, 1.6)));
      d.size = (.007 + .026 * Math.random() ** 2.5) * power; d.life = SPOTS; d.down = false;
    }
    mist.position.copy(at).addScaledVector(dir, -.15); mistAge = 0;
  };

  const update = dt => {
    mistAge += dt;
    mist.visible = mistAge < .5;
    mist.scale.setScalar((.45 + mistAge * 1.9) * power);
    mist.material.opacity = Math.max(0, 1 - mistAge / .5);
    let any = false;
    list.forEach((d, i) => {
      if (d.life > 0) {
        any = true;
        if (d.down) {
          d.life -= dt;
          const s = (d.size * 2.4 + .02) * Math.min(1, Math.max(0, d.life) / 1.5);
          o.quaternion.identity(); o.scale.set(s, s && .006, s);
        } else {
          d.go.y -= 9.8 * dt; d.at.addScaledVector(d.go, dt);
          const speed = d.go.length();
          o.quaternion.setFromUnitVectors(UP, way.copy(d.go).divideScalar(speed || 1)); // stretched the way it flies
          o.scale.set(d.size, d.size * (1 + Math.min(3, speed * .5)), d.size);
          if (d.at.y <= .005) { d.down = true; d.at.y = .005; }
        }
      } else o.scale.setScalar(0);
      o.position.copy(d.at); o.updateMatrix(); drops.setMatrixAt(i, o.matrix);
    });
    drops.visible = any;
    if (any) drops.instanceMatrix.needsUpdate = true;
  };
  const clear = () => { mistAge = 9; list.forEach(d => { d.life = 0; }); update(0); };
  return { spray, update, clear };
}
