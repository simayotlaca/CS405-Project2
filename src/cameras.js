import * as THREE from 'three/webgpu';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// 3D de Casteljau interpolation adapted from w6a.js (Week 6).
function bez(P, t) {
  let Q = P;
  while (Q.length > 1) {
    const R = [];
    for (let i = 0; i + 1 < Q.length; i++) R.push(Q[i].clone().lerp(Q[i + 1], t));
    Q = R;
  }
  return Q[0];
}
function dbez(P, t) {
  const n = P.length - 1, D = [];
  for (let i = 0; i < n; i++) D.push(P[i + 1].clone().sub(P[i]).multiplyScalar(n));
  return bez(D, t);
}

// P1 = P0 + v0 * T / 3 keeps the starting velocity continuous when rebuilding a curve.
class Curve {
  constructor() { this.P = [V3(), V3(), V3(), V3()]; this.T = 1; this.t = 1; }
  start(p0, v0, p3, v3, T) {
    this.P[0].copy(p0); this.P[1].copy(p0).addScaledVector(v0, T / 3);
    this.P[2].copy(p3).addScaledVector(v3, -T / 3); this.P[3].copy(p3);
    this.T = T; this.t = 0;
  }
  step(dt) {
    this.t += dt / this.T;
    const extra = Math.max(0, this.t - 1) * this.T;
    this.t = Math.min(1, this.t);
    return extra;
  }
  pos() { return bez(this.P, this.t); }
  vel() { return dbez(this.P, this.t).multiplyScalar(1 / this.T); }
}

const viewDir = (yaw, pitch) => V3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));

const CHASE = V3(0, 3.2, -12);
const AHEAD = V3(0, 1.2, 30);
const COCKPIT = V3(0, 1.0, 1.25);
const COCKPIT_LOOK = V3(0, 0.9, 60);
const CHASE_T = 0.3;
const SWITCH_T = 1.0;
const INTRO_SEG = 2.2;

// Mirroring the control points at P3 and P6 keeps the intro segments C¹.
const INTRO_POS = [
  V3(-36, 22, -100), V3(-32, 17, -78), V3(-28, 12, -56), V3(-22, 8, -36),
  V3(), V3(-15, 3, 0), V3(-11, 3.5, -6),
  V3(), CHASE.clone(), CHASE.clone()];
INTRO_POS[4] = INTRO_POS[3].clone().multiplyScalar(2).sub(INTRO_POS[2]);
INTRO_POS[7] = INTRO_POS[6].clone().multiplyScalar(2).sub(INTRO_POS[5]);
const INTRO_LOOK = [
  V3(0, 1, 40), V3(0, 1, 35), V3(0, 1, 25), V3(0, 1, 15),
  V3(), V3(0, 1, 0), V3(0, 1.1, 6),
  V3(), AHEAD.clone(), AHEAD.clone()];
INTRO_LOOK[4] = INTRO_LOOK[3].clone().multiplyScalar(2).sub(INTRO_LOOK[2]);
INTRO_LOOK[7] = INTRO_LOOK[6].clone().multiplyScalar(2).sub(INTRO_LOOK[5]);

export class Cameras {
  constructor(camera, ship) {
    this.cam = camera; this.ship = ship;
    this.mode = 'intro';
    this.look = V3();
    this.cp = new Curve(); this.cl = new Curve();
    this.sp = new Curve(); this.sl = new Curve();
    this.sPos = V3(); this.sVel = V3(); this.sLook = V3(); this.sLookVel = V3();
    this.back = new Curve(); this.backLook = new Curve();
    this.free = null;
    this.u = 0;
  }

  startIntro() {
    this.mode = 'intro'; this.u = 0;
    const R = this.ship.root;
    this.introPos = INTRO_POS.map(p => R.localToWorld(p.clone()));
    this.introLook = INTRO_LOOK.map(p => R.localToWorld(p.clone()));
  }
  updateIntro(dt) {
    this.u = Math.min(3, this.u + dt / INTRO_SEG);
    const k = Math.min(2, Math.floor(this.u)), t = this.u - k;  // Segment index and local t as in w6a.js evalU.
    this.cam.position.copy(bez(this.introPos.slice(3 * k, 3 * k + 4), t));
    this.look.copy(bez(this.introLook.slice(3 * k, 3 * k + 4), t));
    this.cam.lookAt(this.look);
    if (this.u >= 3) this.beginChase(this.cam.position, V3(), this.look, V3());
  }
  get introDone() { return this.mode !== 'intro'; }

  beginChase(pos, vel, look, lookVel) {
    this.cp.start(pos, vel, pos, vel, CHASE_T); this.cp.t = 1;
    this.cl.start(look, lookVel, look, lookVel, CHASE_T); this.cl.t = 1;
    this.mode = 'chase';
  }
  newChaseCurves() {
    const R = this.ship.root, v = this.ship.velocity;
    const p3 = R.localToWorld(CHASE.clone()).addScaledVector(v, CHASE_T);
    const l3 = R.localToWorld(AHEAD.clone()).addScaledVector(v, CHASE_T);
    this.cp.start(this.cp.pos(), this.cp.vel(), p3, v, CHASE_T);
    this.cl.start(this.cl.pos(), this.cl.vel(), l3, v, CHASE_T);
  }
  updateChase(dt) {
    const extra = this.cp.step(dt); this.cl.step(dt);
    if (this.cp.t >= 1) {
      this.newChaseCurves();
      this.cp.step(extra); this.cl.step(extra);
    }
    this.cam.position.copy(this.cp.pos());
    this.look.copy(this.cl.pos());
    this.cam.lookAt(this.look);
  }

  updateCockpit() {
    const R = this.ship.root;
    this.cam.position.copy(R.localToWorld(COCKPIT.clone()));
    this.look.copy(R.localToWorld(COCKPIT_LOOK.clone()));
    this.cam.lookAt(this.look);
  }
  switchView() {
    if (this.mode === 'switch') return;
    const chase = this.mode === 'chase';
    this.target = chase ? 'cockpit' : 'chase';
    this.sp.start(this.sPos, this.sVel, chase ? COCKPIT : CHASE, V3(), SWITCH_T);
    this.sl.start(this.sLook, this.sLookVel, chase ? COCKPIT_LOOK : AHEAD, V3(), SWITCH_T);
    this.mode = 'switch';
  }
  updateSwitch(dt) {
    const lastPos = this.cam.position.clone(), lastLook = this.look.clone();
    this.sp.step(dt); this.sl.step(dt);
    const R = this.ship.root;
    this.cam.position.copy(R.localToWorld(this.sp.pos()));
    this.look.copy(R.localToWorld(this.sl.pos()));
    this.cam.lookAt(this.look);
    if (this.sp.t >= 1 && dt > 0) {
      if (this.target === 'cockpit') this.mode = 'cockpit';
      else {
        const vel = this.cam.position.clone().sub(lastPos).divideScalar(dt);
        const lookVel = this.look.clone().sub(lastLook).divideScalar(dt);
        this.beginChase(this.cam.position, vel, this.look, lookVel);
      }
    }
  }

  // Free camera controls adapted from the Week 9 CameraRig.
  startFree() {
    const dir = this.cam.getWorldDirection(V3());
    const yaw = Math.atan2(dir.x, dir.z), pitch = Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1));
    this.saved = { mode: this.mode, pos: this.cam.position.clone(), look: this.look.clone(), yaw, pitch };
    this.free = { yaw, pitch, vel: V3() };
    this.mode = 'free';
  }
  turnFree(dx, dy) {
    if (this.mode !== 'free') return;
    this.free.yaw -= dx * 0.004;
    this.free.pitch = THREE.MathUtils.clamp(this.free.pitch - dy * 0.004, -1.5, 1.5);
  }
  updateFree(dt, key) {
    const { yaw, pitch } = this.free, cam = this.cam;
    const fwd = viewDir(yaw, pitch);
    const right = V3(-Math.cos(yaw), 0, Math.sin(yaw));
    const speed = key.Shift ? 200 : 40;
    const k = c => key[c] || key[c.toUpperCase()];
    const move = V3();
    if (k('w')) move.add(fwd);
    if (k('s')) move.sub(fwd);
    if (k('d')) move.add(right);
    if (k('a')) move.sub(right);
    if (k('e')) move.y += 1;
    if (k('q')) move.y -= 1;
    this.free.vel.copy(move).multiplyScalar(speed);
    cam.position.addScaledVector(this.free.vel, dt);
    cam.lookAt(cam.position.clone().add(fwd));
  }
  // Interpolate yaw and pitch to avoid flipping when looking back.
  startReturn() {
    const T = THREE.MathUtils.clamp(this.cam.position.distanceTo(this.saved.pos) / 120, 1, 3);
    this.back.start(this.cam.position, this.free.vel, this.saved.pos, V3(), T);
    let turn = this.saved.yaw - this.free.yaw;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));  // Take the shorter turn, as in the Week 9 Driver.
    this.backLook.start(V3(this.free.yaw, this.free.pitch), V3(), V3(this.free.yaw + turn, this.saved.pitch), V3(), T);
    this.mode = 'return';
  }
  updateReturn(dt) {
    this.back.step(dt); this.backLook.step(dt);
    const t = this.back.t, a = this.backLook.pos();
    this.cam.position.copy(this.back.pos());
    this.look.copy(this.cam.position).add(viewDir(a.x, a.y));
    this.cam.lookAt(this.look);
    if (t >= 1) { this.look.copy(this.saved.look); this.mode = this.saved.mode; this.free = null; }
  }
  get returned() { return this.mode !== 'return'; }

  update(dt, realDt, key) {
    switch (this.mode) {
      case 'intro': this.updateIntro(dt); break;
      case 'chase': this.updateChase(dt); break;
      case 'cockpit': this.updateCockpit(); break;
      case 'switch': this.updateSwitch(dt); break;
      case 'free': this.updateFree(realDt, key); break;
      case 'return': this.updateReturn(realDt); break;
    }
    // Measure velocity in ship coordinates so a view change follows the ship through turns.
    if (dt > 0) {
      const R = this.ship.root, p = R.worldToLocal(this.cam.position.clone()), l = R.worldToLocal(this.look.clone());
      this.sVel.copy(p).sub(this.sPos).divideScalar(dt); this.sPos.copy(p);
      this.sLookVel.copy(l).sub(this.sLook).divideScalar(dt); this.sLook.copy(l);
    }
  }
  get inCockpit() { return this.mode === 'cockpit' || (this.mode === 'switch' && this.target === 'cockpit' && this.sp.t > 0.7); }
}
