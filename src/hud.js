import { LIVES } from './config.js';

const CONTROLS = `<table class="keys">
  <tr><td>← → ↑ ↓</td><td>steer left / right / up / down</td></tr>
  <tr><td>W / S</td><td>faster / slower</td></tr>
  <tr><td>Space</td><td>fire the laser</td></tr>
  <tr><td>C</td><td>chase / cockpit view</td></tr>
  <tr><td>P</td><td>pause</td></tr>
  <tr><td>G</td><td>God mode (free camera)</td></tr>
  <tr><td>R</td><td>restart</td></tr></table>`;

const SCREENS = {
  start: () => `<div class="panel"><h1>Space Racer</h1>
    ${CONTROLS}<div class="go">Press Enter to start</div></div>`,
  paused: () => `<div class="panel"><h2>Paused</h2><p>P to continue · R to restart</p></div>`,
  god: () => `<div class="panel"><h2>God mode</h2><p>The game is paused. Drag the mouse to look · W A S D move ·
    Q / E down / up · Shift faster · G to return</p></div>`,
  gameover: g => `<div class="panel"><h2>Game over</h2><p>Score</p><div class="big">${g.score}</div>
    <div class="go">Press R to restart</div></div>`,
  win: g => `<div class="panel"><h2>You reached the planet!</h2><p>Score</p><div class="big">${g.score}</div>
    <div class="go">Press R to restart</div></div>`,
};

export class Hud {
  constructor() {
    this.lives = document.getElementById('lives');
    this.score = document.getElementById('score');
    this.dist = document.getElementById('distText');
    this.screen = document.getElementById('screen');
    this.lives.innerHTML = '<div class="life"></div>'.repeat(LIVES);
    this.shown = null;
  }
  update(game) {
    const s = game.state;
    for (let i = 0; i < LIVES; i++) this.lives.children[i].classList.toggle('lost', i >= game.lives);
    this.score.textContent = game.score;
    this.dist.textContent = (game.distance / 1000).toFixed(2) + ' km';
    if (this.shown !== s) {
      this.shown = s;
      this.screen.className = s === 'god' ? 'bottom' : '';
      this.screen.innerHTML = SCREENS[s] ? SCREENS[s](game) : '';
    }
  }
}
