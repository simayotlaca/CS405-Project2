import * as THREE from 'three/webgpu';

const BOOM_LIFE = 0.8;

export function makeEffects(scene, tex) {
  const glowing = (map, r, g, b) => {
    const m = new THREE.MeshBasicNodeMaterial({ map, transparent: true, depthWrite: false });
    m.color.setRGB(r, g, b);
    return m;
  };

  const boltGeo = new THREE.PlaneGeometry(1.2, 4.8);
  const boltMat = glowing(tex.laser, 3, 3, 3);
  const bolts = [];
  for (let i = 0; i < 12; i++) {
    const mesh = new THREE.Mesh(boltGeo, boltMat);
    mesh.visible = false;
    scene.add(mesh);
    bolts.push({ mesh, pos: mesh.position, vel: new THREE.Vector3(), life: 0, active: false });
  }

  const boomGeo = new THREE.PlaneGeometry(1, 1);
  const booms = [];
  for (let i = 0; i < 12; i++) {
    const mesh = new THREE.Mesh(boomGeo, glowing(tex.explosion, 2.5, 2.5, 2.5));
    mesh.visible = false;
    scene.add(mesh);
    booms.push({ mesh, age: 0, size: 1, active: false });
  }

  return {
    bolts,
    explode(pos, size) {
      const b = booms.find(b => !b.active);
      if (!b) return;
      b.active = true; b.age = 0; b.size = size;
      b.mesh.position.copy(pos);
      b.mesh.visible = true;
    },
    update(dt, camera) {
      for (const b of bolts) {
        b.mesh.visible = b.active;
        if (!b.active) continue;
        // Keep the bolt facing the camera with its tip along the projected velocity.
        b.mesh.up.copy(b.vel);
        b.mesh.lookAt(camera.position);
      }
      for (const b of booms) {
        if (!b.active) continue;
        b.age += dt;
        const k = b.age / BOOM_LIFE;
        if (k >= 1) { b.active = false; b.mesh.visible = false; continue; }
        b.mesh.scale.setScalar(b.size * (1 + 3 * k));
        b.mesh.material.opacity = 1 - k * k;
        b.mesh.lookAt(camera.position);
      }
    },
    reset() {
      bolts.forEach(b => { b.active = false; });
      booms.forEach(b => { b.active = false; b.mesh.visible = false; });
    },
  };
}
