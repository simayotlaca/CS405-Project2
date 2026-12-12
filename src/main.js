import * as THREE from 'three/webgpu';
import { vec2, vec3, vec4, float, uniform, texture, positionGeometry,
         atan, asin, fract, select, abs, dFdx, dFdy, mix, pass, screenUV } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { PLANET, SKY_RADIUS, SUN_DIR, SPEED } from './config.js';
import { makeShip } from './ship.js';
import { makeAsteroids } from './asteroids.js';
import { makeEffects } from './effects.js';
import { Cameras } from './cameras.js';
import { Game } from './game.js';
import { Hud } from './hud.js';
import { run } from './loop.js';

const renderer = new THREE.WebGPURenderer({ antialias: true });
await renderer.init();
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.5, 30000);

const loader = new THREE.TextureLoader();
async function load(file, colour, repeat) {
  const t = await loader.loadAsync('assets/textures/' + file);
  t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
const [sky, planetMap, hullMap, hullBoxMap, rockMap, rockNormal, laser, flame, explosion] = await Promise.all([
  load('sky.jpg', true),
  load('planet.jpg', true),
  load('hull.jpg', true, [3, 6]),
  load('hull.jpg', true, [2, 2]),
  load('rock.jpg', true, [2, 1]),
  load('rock_normal.png', false, [2, 1]),
  load('fx_laser.png', true),
  load('fx_flame.png', true),
  load('fx_explosion.png', true),
]);

// Spherical UVs and seam handling adapted from Week 9 steps 4 and 5.
const sphUV = d => vec2(atan(d.z, d.x).div(2 * Math.PI).add(0.5), asin(d.y.clamp(-1, 1)).div(Math.PI).add(0.5));
// Use the smaller UV gradient at the seam to avoid a blurry mip level.
function wrapped(tex, st) {
  const st2 = vec2(fract(st.x.add(0.5)), st.y);
  const pick = d => select(abs(d(st).x).lessThan(abs(d(st2).x)), d(st), d(st2));
  return texture(tex, st).grad(pick(dFdx), pick(dFdy));
}

const dome = new THREE.Mesh(new THREE.SphereGeometry(SKY_RADIUS, 64, 32),
                            new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide }));
dome.material.colorNode = wrapped(sky, sphUV(positionGeometry.normalize()));
scene.add(dome);
sky.mapping = THREE.EquirectangularReflectionMapping;
scene.environment = sky;

const sun = new THREE.DirectionalLight(0xfff2e0, 3);
sun.position.copy(SUN_DIR).multiplyScalar(1000);
scene.add(sun);

const planet = new THREE.Mesh(new THREE.SphereGeometry(PLANET.radius, 128, 64),
                              new THREE.MeshStandardNodeMaterial({ roughness: 0.9 }));
planet.material.colorNode = wrapped(planetMap, sphUV(positionGeometry.normalize()));
planet.position.set(0, 0, PLANET.z);
scene.add(planet);

const paint = map => new THREE.MeshPhysicalNodeMaterial({ map, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.03 });
const glass = new THREE.MeshStandardNodeMaterial({ color: 0x223344, metalness: 0, roughness: 0.05 });
const glowing = (map, r, g, b) => {
  const m = new THREE.MeshBasicNodeMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  m.color.setRGB(r, g, b);
  return m;
};
const engineGlow = new THREE.MeshBasicNodeMaterial();
engineGlow.color.setRGB(0.4, 1, 1.3);
const ship = makeShip({
  hull: paint(hullMap),
  hullBox: paint(hullBoxMap),
  glass,
  chrome: new THREE.MeshStandardNodeMaterial({ color: 0xdddddd, metalness: 1, roughness: 0.12 }),
  glow: engineGlow,
  flame: glowing(flame, 2.5, 2.5, 2.5),
});
scene.add(ship.root);

const rockMat = new THREE.MeshStandardNodeMaterial({ map: rockMap, normalMap: rockNormal, roughness: 0.45, metalness: 0 });
const rocks = makeAsteroids(scene, rockMat);
const fx = makeEffects(scene, { laser, explosion });

const pipeline = new THREE.RenderPipeline(renderer);
const colour = pass(scene, camera).getTextureNode('output');
const speed = uniform(0), hit = uniform(0);
const toCentre = screenUV.sub(0.5);
let sum = vec3(0);
for (let i = 0; i < 8; i++) sum = sum.add(colour.sample(screenUV.sub(toCentre.mul(speed.mul(i / 8)))).rgb);
const glow = bloom(colour, 0.6, 0.35, 0.92);
const vignette = float(1).sub(toCentre.length().mul(0.9).pow(2.5));
let final = sum.div(8).add(glow.rgb).mul(vignette);
final = mix(final, vec3(1, 0.1, 0.15), hit.mul(0.6).mul(toCentre.length().mul(1.6).clamp(0, 1)));
pipeline.outputNode = vec4(final, 1);

const cams = new Cameras(camera, ship);
const hud = new Hud();
const game = new Game(ship, rocks, fx, cams);
run({ renderer, camera, game, hud, frame(dt) {
  dome.position.copy(camera.position);
  planet.rotation.y += 0.01 * dt;
  speed.value = 0.05 * Math.max(0, game.speed - 70) / (SPEED.max - 70);
  hit.value = game.flash;
  pipeline.render();
} });
