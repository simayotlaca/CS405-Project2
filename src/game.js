import * as THREE from 'three/webgpu';
import { PLANET, ARRIVE, ROUTE, SPEED, SHIP_RADIUS, LIVES } from './config.js';

const PLANET_CENTRE = new THREE.Vector3(0, 0, PLANET.z);
const FIRE_GAP = 0.15;
const BOLT_SPEED = 450, BOLT_LIFE = 1.6;
const SIDE_ACCEL = 85, SIDE_DRAG = 2.6;

// With a unit ray direction, the smaller root gives the entry distance.
function raySphere(o, d, c, r) {
  const m = o.clone().sub(c);
  const b = m.dot(d), c2 = m.dot(m) - r * r;
  const disc = b * b - c2;
  if (disc < 0) return null;
  const s = -b - Math.sqrt(disc);
  if (s < 0) return c2 < 0 ? 0 : null;
  return s;
}

export class Game {
  constructor(ship, rocks, fx, cams) {
    this.ship = ship; this.rocks = rocks; this.fx = fx; this.cams = cams;
    this.state = 'start';
    this.reset();
    this.cams.startIntro();
  }

  reset() {
    const s = this.ship;
    s.root.position.set(0, 0, 0);
    s.root.lookAt(0, 0, 1);
    s.velocity.set(0, 0, 0);
    this.speed = SPEED.start;
    this.wanted = SPEED.start;
    this.side = new THREE.Vector2();
    this.lives = LIVES; this.score = 0;
    this.blink = 0;
    this.cool = 0;
    this.flash = 0;
    this.time = 0;
    this.rocks.reset(); this.fx.reset();
  }

  onKey(c) {
    const s = this.state;
    if (c === 'enter' && s === 'start') { this.state = 'intro'; return; }
    if (c === 'r' && s !== 'start') { this.reset(); this.cams.startIntro(); this.state = 'intro'; return; }
    if (c === 'p') {
      if (s === 'playing') this.state = 'paused';
      else if (s === 'paused') this.state = 'playing';
    }
    if (c === 'g') {
      if (s === 'playing') { this.cams.startFree(); this.state = 'god'; }
      else if (s === 'god') { this.cams.startReturn(); this.state = 'return'; }
    }
    if (c === 'c' && s === 'playing') this.cams.switchView();
  }

  update(realDt, key) {
    // Game time stays frozen until the free camera finishes flying back.
    const stopped = this.state === 'start' || this.state === 'paused' || this.state === 'god' || this.state === 'return';
    const dt = stopped ? 0 : realDt;
    this.time += dt;
    if (this.state === 'playing' && dt > 0) this.play(dt, key);
    this.moveBolts(dt);
    this.rocks.update(dt);
    this.ship.animate(this.time, THREE.MathUtils.clamp((this.speed - SPEED.min) / (SPEED.max - SPEED.min), 0, 1));
    this.ship.root.visible = stopped || this.blink <= 0 || Math.floor(this.blink * 10) % 2 === 0;
    this.cams.update(dt, realDt, key);
    if (this.state === 'intro' && this.cams.introDone) this.state = 'playing';
    if (this.state === 'return' && this.cams.returned) this.state = 'playing';
    this.fx.update(dt, this.cams.cam);
    this.ship.canopy.visible = !this.cams.inCockpit;
    this.flash = Math.max(0, this.flash - 2 * dt);
    return dt;
  }

  play(dt, key) {
    const k = c => key[c] || key[c.toUpperCase()];
    if (k('w')) this.wanted += 35 * dt;
    if (k('s')) this.wanted -= 35 * dt;
    this.wanted = THREE.MathUtils.clamp(this.wanted, SPEED.min, SPEED.max);
    this.speed += THREE.MathUtils.clamp(this.wanted - this.speed, -30 * dt, 30 * dt);
    const ax = (key.ArrowLeft ? 1 : 0) - (key.ArrowRight ? 1 : 0);
    const ay = (key.ArrowUp ? 1 : 0) - (key.ArrowDown ? 1 : 0);
    this.side.x += (SIDE_ACCEL * ax - SIDE_DRAG * this.side.x) * dt;
    this.side.y += (SIDE_ACCEL * ay - SIDE_DRAG * this.side.y) * dt;
    const p = this.ship.root.position;
    for (const axis of ['x', 'y']) {
      const minSpeed = (-ROUTE - p[axis]) * SIDE_DRAG;
      const maxSpeed = (ROUTE - p[axis]) * SIDE_DRAG;
      this.side[axis] = THREE.MathUtils.clamp(this.side[axis], minSpeed, maxSpeed);
    }
    this.move(dt);

    this.cool -= dt;
    if (!key[' ']) this.cool = Math.max(this.cool, 0);
    else if (this.cool <= 0) { this.fire(); this.cool += FIRE_GAP; }
    if (this.blink > 0) this.blink -= dt;
    this.collide();
    if (p.distanceTo(PLANET_CENTRE) < ARRIVE) { this.stop(); this.state = 'win'; }
  }

  move(dt) {
    const s = this.ship, p = s.root.position;
    s.velocity.set(this.side.x, this.side.y, this.speed);
    p.addScaledVector(s.velocity, dt);
    s.root.lookAt(p.clone().add(s.velocity));
  }

  stop() {
    this.speed = 0; this.ship.velocity.set(0, 0, 0);
    this.fx.bolts.forEach(b => { b.active = false; });
  }

  fire() {
    const b = this.fx.bolts.find(b => !b.active);
    if (!b) return;
    const forward = this.ship.root.getWorldDirection(new THREE.Vector3());
    b.active = true; b.life = BOLT_LIFE;
    b.pos.copy(this.ship.root.position).addScaledVector(forward, 4);
    b.vel.copy(forward).multiplyScalar(BOLT_SPEED).add(this.ship.velocity);
  }

  // Test the entire segment so a fast shot cannot skip over a rock.
  moveBolts(dt) {
    if (dt === 0) return;
    for (const b of this.fx.bolts) {
      if (!b.active) continue;
      const len = b.vel.length() * dt, d = b.vel.clone().normalize();
      let hit = null, best = len;
      for (const a of this.rocks.list) {
        if (!a.alive) continue;
        const s = raySphere(b.pos, d, a.pos, a.r);
        if (s !== null && s <= best) { best = s; hit = a; }
      }
      b.pos.addScaledVector(d, best);
      b.life -= dt;
      if (hit) { this.destroy(hit); this.score++; b.active = false; }
      else if (b.life <= 0) b.active = false;
    }
  }

  collide() {
    const p = this.ship.root.position;
    for (const a of this.rocks.list) {
      if (!a.alive || a.pos.distanceTo(p) >= SHIP_RADIUS + a.r) continue;
      this.destroy(a);
      if (this.blink > 0) continue;
      this.lives--;
      this.flash = 1;
      if (this.lives === 0) {
        this.stop();
        this.state = 'gameover';
        return;
      }
      this.blink = 2;
    }
  }

  destroy(a) {
    this.rocks.kill(a);
    this.fx.explode(a.pos, a.r * 2.2);
  }

  get distance() { return Math.max(0, this.ship.root.position.distanceTo(PLANET_CENTRE) - ARRIVE); }
}
