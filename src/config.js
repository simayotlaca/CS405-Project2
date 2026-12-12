import * as THREE from 'three/webgpu';

export const PLANET = { z: 7000, radius: 600 };
export const ARRIVE = 1.5 * PLANET.radius;
export const ROUTE = 60;
export const SPEED = { min: 36, max: 100, start: 60 };
export const SHIP_RADIUS = 4.2;
export const LIVES = 3;
export const SKY_RADIUS = 20000;

export const SUN_DIR = new THREE.Vector3(-0.75, 0.35, -0.25).normalize();

// Seeded mulberry32 from Week 9 lib.js keeps the asteroid field the same on restart.
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
