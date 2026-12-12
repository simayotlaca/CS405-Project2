// Game loop and keyboard controls adapted from run() in Week 9 lib.js.
export function run({ renderer, camera, game, hud, frame }) {
  document.body.appendChild(renderer.domElement);

  const key = {};
  addEventListener('keydown', e => {
    if (!e.repeat) game.onKey(e.key.toLowerCase());
    key[e.key] = true;
    if (e.key.startsWith('Arrow') || e.key === ' ') e.preventDefault();
  });
  addEventListener('keyup', e => { key[e.key] = false; key[e.key.toLowerCase()] = false; key[e.key.toUpperCase()] = false; });
  addEventListener('blur', () => { for (const k in key) key[k] = false; });

  const cv = renderer.domElement;
  let dragging = false, lx = 0, ly = 0;
  cv.addEventListener('pointerdown', e => {
    if (game.state !== 'god') return;
    dragging = true; lx = e.clientX; ly = e.clientY;
    cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', e => {
    if (!dragging) return;
    game.cams.turnFree(e.clientX - lx, e.clientY - ly);
    lx = e.clientX; ly = e.clientY;
  });
  cv.addEventListener('pointerup', () => { dragging = false; });

  const resize = () => {
    renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize);
  resize();

  let last = performance.now();
  renderer.setAnimationLoop(() => {
    const now = performance.now();
    const realDt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const dt = game.update(realDt, key);
    frame(dt);
    hud.update(game);
  });
}
