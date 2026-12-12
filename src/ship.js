// +z points forward, +y up and +x to the pilot's left. Distances are in metres.
import * as THREE from 'three/webgpu';

export function makeShip(M) {
  const root = new THREE.Group();
  const mesh = (geometry, material, parent, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  const profile = [[0.001, -3.0], [0.55, -3.0], [0.72, -2.2], [0.78, -1.0], [0.72, 0.6], [0.55, 1.9],
                   [0.32, 2.9], [0.12, 3.5], [0.001, 3.75]].map(([r, y]) => new THREE.Vector2(r, y));
  const fuselage = mesh(new THREE.LatheGeometry(profile, 32), M.hull, root);
  fuselage.rotation.x = Math.PI / 2;

  const canopy = mesh(new THREE.SphereGeometry(0.5, 32, 16), M.glass, root, 0, 0.5, 1.2);
  canopy.scale.set(0.85, 0.8, 2.1);

  mesh(new THREE.BoxGeometry(0.1, 1.2, 1.4), M.hullBox, root, 0, 1.0, -2.2);

  const nozzle = mesh(new THREE.CylinderGeometry(0.5, 0.42, 0.45, 24, 1, true), M.chrome, root, 0, 0, -3.1);
  nozzle.rotation.x = Math.PI / 2;
  const disc = mesh(new THREE.CircleGeometry(0.42, 24), M.glow, root, 0, 0, -3.15);
  disc.rotation.y = Math.PI;
  const flames = [makeFlame(M.flame, 1.0, 5.0)];
  flames[0].position.z = -3.2;
  root.add(flames[0]);

  for (const side of [1, -1]) {
    const wing = new THREE.Group();
    wing.position.set(side * 0.5, -0.1, -0.6);
    root.add(wing);
    mesh(new THREE.BoxGeometry(3.6, 0.14, 2.0), M.hullBox, wing, side * 1.8, 0, 0);

    const pod = new THREE.Group();
    pod.position.set(side * 2.1, 0, -0.3);
    wing.add(pod);
    const podBody = mesh(new THREE.CylinderGeometry(0.34, 0.42, 2.4, 24), M.hull, pod);
    podBody.rotation.x = Math.PI / 2;
    const ring = mesh(new THREE.CylinderGeometry(0.44, 0.36, 0.3, 24, 1, true), M.chrome, pod, 0, 0, -1.3);
    ring.rotation.x = Math.PI / 2;
    const podDisc = mesh(new THREE.CircleGeometry(0.33, 24), M.glow, pod, 0, 0, -1.35);
    podDisc.rotation.y = Math.PI;
    const flame = makeFlame(M.flame, 0.75, 3.2);
    flame.position.z = -1.4;
    pod.add(flame);
    flames.push(flame);
  }

  return {
    root, canopy,
    velocity: new THREE.Vector3(),
    animate(time, f) {
      const flicker = 0.9 + 0.1 * Math.sin(time * 40);
      flames.forEach(fl => fl.scale.set(flicker, 1, (0.45 + 0.9 * f) * flicker));
    },
  };
}

function makeFlame(material, width, length) {
  const flame = new THREE.Group();
  const q = new THREE.Mesh(new THREE.PlaneGeometry(width, length), material);
  q.position.z = -length / 2;
  q.rotation.x = Math.PI / 2;
  flame.add(q);
  return flame;
}
