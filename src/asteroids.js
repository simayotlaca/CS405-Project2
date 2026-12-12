import * as THREE from 'three/webgpu';
import { rng, ROUTE } from './config.js';

// 3D value noise adapted from noise3 in Week 9 lib.js.
function noise3(seed) {
  const R = rng(seed), H = new Float32Array(4096);
  for (let i = 0; i < 4096; i++) H[i] = R();
  const hash = (x, y, z) => H[((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) & 4095];
  const smooth = t => t * t * (3 - 2 * t);
  const lerp = (a, b, t) => a + (b - a) * t;
  return (x, y, z) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    const fx = smooth(x - X), fy = smooth(y - Y), fz = smooth(z - Z);
    const z0 = lerp(lerp(hash(X, Y, Z), hash(X + 1, Y, Z), fx), lerp(hash(X, Y + 1, Z), hash(X + 1, Y + 1, Z), fx), fy);
    const z1 = lerp(lerp(hash(X, Y, Z + 1), hash(X + 1, Y, Z + 1), fx), lerp(hash(X, Y + 1, Z + 1), hash(X + 1, Y + 1, Z + 1), fx), fy);
    return lerp(z0, z1, fz);
  };
}

function rockGeometry(seed, wSeg = 48, hSeg = 32) {
  const g = new THREE.SphereGeometry(1, wSeg, hSeg);
  const n = noise3(seed), p = g.attributes.position, v = new THREE.Vector3();
  let rMax = 0;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    let h = 0, amp = 0.5, f = 1.2;
    for (let o = 0; o < 3; o++) { h += amp * (n(v.x * f + 11, v.y * f + 7, v.z * f + 3) - 0.5); amp *= 0.5; f *= 2.1; }
    v.multiplyScalar(1 + 0.35 * h);
    p.setXYZ(i, v.x, v.y, v.z);
    rMax = Math.max(rMax, v.length());
  }
  g.userData.rMax = rMax;
  g.computeVertexNormals();
  // Average normals at the UV seam and poles so duplicate vertices get the same lighting.
  const nor = g.attributes.normal, sum = new THREE.Vector3();
  for (let row = 0; row <= hSeg; row++) {
    const first = row * (wSeg + 1);
    const step = row === 0 || row === hSeg ? 1 : wSeg;
    sum.set(0, 0, 0);
    for (let c = 0; c <= wSeg; c += step) sum.add(v.fromBufferAttribute(nor, first + c));
    sum.normalize();
    for (let c = 0; c <= wSeg; c += step) nor.setXYZ(first + c, sum.x, sum.y, sum.z);
  }
  return g;
}

const SWING = 15;
const TINTS = [0xff6f91, 0xb57bff, 0xffa64d, 0xffd93d, 0x5fe3a1, 0x58c8ff, 0xff8fd8];

export function makeAsteroids(scene, material) {
  const geometry = rockGeometry(405);
  const R = rng(405);
  const list = [];
  const rand = (a, b) => a + (b - a) * R();
  const add = (pos, size, drift) => {
    const a = {
      start: pos.clone(), pos: pos.clone(),
      swing: drift.clone().normalize().multiplyScalar(SWING),
      w: drift.length() / SWING,
      scale: new THREE.Vector3(size * rand(0.8, 1.2), size * rand(0.8, 1.2), size * rand(0.8, 1.2)),
      q0: new THREE.Quaternion().setFromEuler(new THREE.Euler(rand(0, 6.3), rand(0, 6.3), rand(0, 6.3))),
      axis: new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(),
      spin: rand(0.15, 1.0),
      color: new THREE.Color(TINTS[Math.floor(R() * TINTS.length)]).multiplyScalar(rand(0.8, 1)),
      alive: true,
    };
    a.quat = a.q0.clone();
    a.r = geometry.userData.rMax * Math.max(a.scale.x, a.scale.y, a.scale.z);
    list.push(a);
  };
  const driftOrNot = p => R() < p
    ? new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-0.2, 0.2)).normalize().multiplyScalar(rand(2, 9))
    : new THREE.Vector3();
  const side = 0.7 * ROUTE;
  for (const zc of [700, 1350, 2050, 2750, 3500, 4300, 5150])
    for (let i = 0; i < 10; i++)
      add(new THREE.Vector3(rand(-side, side), rand(-side, side), zc + rand(-130, 130)), rand(2.5, 8.5), driftOrNot(0.45));
  for (let i = 0; i < 26; i++)
    add(new THREE.Vector3(rand(-side, side), rand(-side, side), rand(450, 5700)), rand(2.5, 7), driftOrNot(0.6));

  const mesh = new THREE.InstancedMesh(geometry, material, list.length);
  list.forEach((a, i) => { a.index = i; mesh.setColorAt(i, a.color); });
  // Moving rocks can leave the original bounding sphere.
  mesh.frustumCulled = false;
  scene.add(mesh);

  const M = new THREE.Matrix4(), dq = new THREE.Quaternion(), ZERO = new THREE.Vector3();
  const write = a => mesh.setMatrixAt(a.index, M.compose(a.pos, a.quat, a.alive ? a.scale : ZERO));
  let time = 0;
  const field = {
    list,
    update(dt) {
      if (dt === 0) return;
      time += dt;
      for (const a of list) {
        if (!a.alive) continue;
        if (a.w > 0) a.pos.copy(a.start).addScaledVector(a.swing, Math.sin(a.w * time));
        dq.setFromAxisAngle(a.axis, a.spin * dt);
        a.quat.premultiply(dq);
        write(a);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
    kill(a) { a.alive = false; write(a); mesh.instanceMatrix.needsUpdate = true; },
    reset() {
      time = 0;
      for (const a of list) { a.alive = true; a.pos.copy(a.start); a.quat.copy(a.q0); write(a); }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
  return field;
}
