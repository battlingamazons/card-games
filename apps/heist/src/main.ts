import './style.css';
import { Sound } from './sound.ts';
import { DIRS, H, W, guardAt, idx, levelFor, safeStep, starsFor, type Level, type Pt } from './engine.ts';

const app = document.querySelector<HTMLDivElement>('#app')!;
const sound = new Sound();
const SAVE = 'heist-save-v1';

interface Save {
  level: number; // furthest level unlocked
  stars: Record<number, number>;
}
let save: Save = { level: 1, stars: {} };
try {
  const raw = localStorage.getItem(SAVE);
  if (raw) save = JSON.parse(raw) as Save;
} catch {
  /* ignore */
}
const persist = () => {
  try {
    localStorage.setItem(SAVE, JSON.stringify(save));
  } catch {
    /* ignore */
  }
};

// ---------- game state ----------
interface Snap {
  t: number;
  p: Pt;
  mask: number;
  moves: number;
}
let lvNum = 1;
let lv: Level = levelFor(1);
let t = 0; // the guards' clock
let p: Pt = [0, 0];
let mask = 0;
let moves = 0;
let hist: Snap[] = [];
let status: 'play' | 'caught' | 'won' = 'play';

// animation of the last step
let prevP: Pt = [0, 0];
let prevT = 0;
let animStart = -1000;
const ANIM = 170;
let pending: number | null = null;
let shake = 0; // time of last bump / catch
let flashRed = -1000;
let flashGreen = -1000;

interface Pop {
  text: string;
  x: number; // tile coords
  y: number;
  t0: number;
  color: string;
}
let pops: Pop[] = [];

// ---------- screen ----------
app.innerHTML = `
  <canvas></canvas>
  <div class="hud">
    <div class="pill" id="plv">Level 1</div>
    <div class="pill" id="pgem">💎 0/1</div>
    <div class="pill small" id="pmv">0</div>
    <div class="sp"></div>
    <button class="ibtn" id="undo" aria-label="Take back a step">↩️</button>
    <button class="ibtn" id="menu" aria-label="Levels">☰</button>
    <button class="ibtn" id="snd" aria-label="Sound">🔊</button>
  </div>
  <div class="tip" id="tip"></div>
  <div id="over"></div>`;
const canvas = app.querySelector('canvas')!;
const c = canvas.getContext('2d')!;
const hud = app.querySelector<HTMLDivElement>('.hud')!;
const $ = <T extends HTMLElement>(id: string) => app.querySelector<T>('#' + id)!;
const over = $('over');
const tip = $('tip');

let cw = 0;
let ch = 0;
let dpr = 1;
let ts = 40; // tile size in pixels
let ox = 0; // board origin
let oy = 0;

function resize() {
  dpr = window.devicePixelRatio || 1;
  cw = window.innerWidth;
  ch = window.innerHeight;
  canvas.width = Math.round(cw * dpr);
  canvas.height = Math.round(ch * dpr);
  const top = hud.getBoundingClientRect().bottom + 6;
  const bottom = 64;
  ts = Math.floor(Math.min(cw / (W + 0.4), (ch - top - bottom) / (H + 0.2), 96));
  ox = Math.round((cw - ts * W) / 2);
  oy = Math.round(top + (ch - top - bottom - ts * H) / 2);
}
window.addEventListener('resize', resize);

// ---------- helpers ----------
const gemsHave = () => {
  let n = 0;
  for (let i = 0; i < lv.gems.length; i++) if (mask & (1 << i)) n++;
  return n;
};
const allGems = () => mask === (1 << lv.gems.length) - 1;
const isWall = (x: number, y: number) => x < 0 || y < 0 || x >= W || y >= H || lv.walls[idx(x, y)];
const ease = (k: number) => 1 - (1 - k) * (1 - k);
const animating = (now: number) => now - animStart < ANIM;

function startLevel(n: number) {
  lvNum = n;
  lv = levelFor(n);
  t = 0;
  p = [lv.start[0], lv.start[1]];
  prevP = p;
  prevT = 0;
  mask = 0;
  moves = 0;
  hist = [];
  status = 'play';
  pending = null;
  pops = [];
  animStart = -1000;
  over.innerHTML = '';
  updateHud();
}

function updateHud() {
  $('plv').textContent = 'Level ' + lvNum;
  $('pgem').textContent = `💎 ${gemsHave()}/${lv.gems.length}`;
  $('pmv').textContent = String(moves);
  $('snd').textContent = sound.muted ? '🔇' : '🔊';
  $<HTMLButtonElement>('undo').disabled = hist.length === 0;
  if (status === 'won') tip.textContent = '';
  else if (moves === 0 && lvNum <= 3) tip.textContent = 'Tap beside the thief to sneak a step. Tap the thief to wait.';
  else if (allGems()) tip.textContent = 'Got them all! Back to the van! 🚐';
  else tip.textContent = 'Red tiles are lit now or next turn. Stay out of them.';
}

function pop(text: string, x: number, y: number, color: string) {
  pops.push({ text, x, y, t0: performance.now(), color });
}

// ---------- moving ----------
function doMove(di: number, now: number) {
  if (status !== 'play') return;
  const d = DIRS[di];
  const nx = p[0] + d[0];
  const ny = p[1] + d[1];
  if (isWall(nx, ny)) {
    sound.bump();
    shake = now;
    return;
  }
  hist.push({ t, p: [p[0], p[1]], mask, moves });
  const ok = safeStep(lv, nx, ny, t);
  prevP = [p[0], p[1]];
  prevT = t;
  p = [nx, ny];
  t += 1;
  moves += 1;
  animStart = now;
  if (di === 0) sound.wait();
  else sound.step();
  const gi = lv.gems.findIndex((g) => g[0] === nx && g[1] === ny);
  if (gi >= 0 && !(mask & (1 << gi))) {
    mask |= 1 << gi;
    sound.gem();
    pop('💎', nx, ny, '#7fe9ff');
  }
  if (!ok) {
    status = 'caught';
    flashRed = now;
    shake = now;
    sound.caught();
    pop('Spotted!', nx, ny, '#ff6b6b');
    updateHud();
    setTimeout(() => {
      if (status === 'caught') showCaught();
    }, 700);
    return;
  }
  if (allGems() && nx === lv.start[0] && ny === lv.start[1]) {
    status = 'won';
    flashGreen = now;
    sound.win();
    const stars = starsFor(lv.par, moves);
    save.stars[lvNum] = Math.max(save.stars[lvNum] ?? 0, stars);
    save.level = Math.max(save.level, lvNum + 1);
    persist();
    updateHud();
    setTimeout(() => {
      if (status === 'won') showWon(stars);
    }, 800);
    return;
  }
  updateHud();
}

function undo() {
  const s = hist.pop();
  if (!s) return;
  t = s.t;
  p = s.p;
  prevP = p;
  prevT = t;
  mask = s.mask;
  moves = s.moves;
  status = 'play';
  pending = null;
  animStart = -1000;
  over.innerHTML = '';
  updateHud();
}

// ---------- input ----------
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  sound.unlock();
  if (over.innerHTML) return;
  const now = performance.now();
  const pcx = ox + (p[0] + 0.5) * ts;
  const pcy = oy + (p[1] + 0.5) * ts;
  const dx = e.clientX - pcx;
  const dy = e.clientY - pcy;
  let di = 0;
  if (Math.hypot(dx, dy) > ts * 0.5) {
    di = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 2 : 4) : dy > 0 ? 3 : 1;
  }
  if (animating(now)) pending = di;
  else doMove(di, now);
});
$('undo').addEventListener('click', () => {
  sound.unlock();
  undo();
});
$('menu').addEventListener('click', () => {
  sound.unlock();
  showMenu();
});
$('snd').addEventListener('click', () => {
  sound.unlock();
  sound.toggle();
  sound.tap();
  updateHud();
});

// ---------- overlays ----------
function dialog(html: string) {
  over.innerHTML = `<div class="veil"><div class="dialog">${html}</div></div>`;
}
const starStr = (n: number) => '⭐'.repeat(n) + `<span class="off">${'⭐'.repeat(3 - n)}</span>`;

function showTitle() {
  dialog(`
    <div class="big">🥷💎</div>
    <h2>Heist Night</h2>
    <p>Sneak into the museum, steal the diamonds, and get back to the van.</p>
    <p class="sub">Guards walk back and forth. Their flashlight lights up the red tiles. Wait for the right moment, then tap beside your thief to sneak a step. No timer!</p>
    <button class="btn go" id="b1">${save.level > 1 ? 'Continue: Level ' + save.level : 'Start'}</button>
    ${save.level > 1 ? '<button class="btn alt" id="b2">Pick a level</button>' : ''}`);
  $('b1').onclick = () => {
    sound.unlock();
    startLevel(save.level);
  };
  const b2 = over.querySelector<HTMLButtonElement>('#b2');
  if (b2) b2.onclick = () => showMenu();
}

function showMenu() {
  const top = Math.max(save.level, 1);
  const cells: string[] = [];
  for (let i = 1; i <= top + 2; i++) {
    const locked = i > top;
    const st = save.stars[i] ?? 0;
    cells.push(
      `<button class="lvl${locked ? ' lock' : ''}${i === lvNum ? ' cur' : ''}" data-l="${i}" ${locked ? 'disabled' : ''}>${locked ? '🔒' : i}<span class="ls">${locked ? '' : st ? '⭐'.repeat(st) : '·'}</span></button>`,
    );
  }
  dialog(`<h2>Pick a level</h2><div class="lvls">${cells.join('')}</div><button class="btn alt" id="again">Start this level over</button><button class="btn go" id="close">Back to the game</button>`);
  $('again').onclick = () => startLevel(lvNum);
  over.querySelectorAll<HTMLButtonElement>('.lvl').forEach((b) => {
    b.onclick = () => startLevel(Number(b.dataset.l));
  });
  $('close').onclick = () => {
    over.innerHTML = '';
  };
}

function showCaught() {
  dialog(`
    <div class="big">🚨</div>
    <h2>Spotted!</h2>
    <p>A guard saw you. Take back that step, or start the level over.</p>
    <button class="btn go" id="b1">Take it back</button>
    <button class="btn alt" id="b2">Start over</button>`);
  $('b1').onclick = () => undo();
  $('b2').onclick = () => startLevel(lvNum);
}

function showWon(stars: number) {
  dialog(`
    <div class="big">🚐💨</div>
    <h2>Clean getaway!</h2>
    <div class="stars">${starStr(stars)}</div>
    <p>${moves} steps. ${moves <= lv.par + 2 ? 'Perfect run!' : 'The best possible is ' + lv.par + '.'}</p>
    <button class="btn go" id="b1">Next level</button>
    <button class="btn alt" id="b2">Play this one again</button>`);
  $('b1').onclick = () => startLevel(lvNum + 1);
  $('b2').onclick = () => startLevel(lvNum);
}

// ---------- drawing ----------
function emoji(ch1: string, cx: number, cy: number, size: number) {
  c.fillStyle = '#fff'; // emoji take their alpha from the fill colour
  c.font = `${size}px -apple-system, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(ch1, cx, cy + size * 0.06);
}

function tileXY(x: number, y: number): Pt {
  return [ox + x * ts, oy + y * ts];
}

function drawGuard(gx: number, gy: number, dx: number, dy: number) {
  const [px, py] = tileXY(gx, gy);
  const cx = px + ts / 2;
  const cy = py + ts / 2;
  emoji('👮', cx, cy, ts * 0.72);
  // a little white pointer showing which way the guard is about to walk
  if (dx || dy) {
    const k = ts * 0.44;
    const tx = cx + dx * k;
    const ty = cy + dy * k;
    c.fillStyle = '#fff';
    c.beginPath();
    c.moveTo(tx + dx * ts * 0.1, ty + dy * ts * 0.1);
    c.lineTo(tx - dx * ts * 0.06 + dy * ts * 0.12, ty - dy * ts * 0.06 + dx * ts * 0.12);
    c.lineTo(tx - dx * ts * 0.06 - dy * ts * 0.12, ty - dy * ts * 0.06 - dx * ts * 0.12);
    c.closePath();
    c.fill();
  }
}

function render(now: number) {
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.fillStyle = '#0f1226';
  c.fillRect(0, 0, cw, ch);

  // shake
  const sk = now - shake;
  if (sk < 350) {
    const m = (1 - sk / 350) * ts * 0.1;
    c.translate((Math.random() - 0.5) * 2 * m, (Math.random() - 0.5) * 2 * m);
  }

  // floor
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const [px, py] = tileXY(x, y);
      c.fillStyle = (x + y) % 2 ? '#1f2446' : '#242a50';
      c.fillRect(px, py, ts, ts);
    }
  }

  // lit tiles: strong where lit right now, softer where the beam will arrive next turn
  const L0 = lv.lit[t % 24];
  const L1 = lv.lit[(t + 1) % 24];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = idx(x, y);
      if (lv.walls[i]) continue;
      const [px, py] = tileXY(x, y);
      if (L0[i]) {
        c.fillStyle = 'rgba(255, 70, 70, 0.5)';
        c.fillRect(px, py, ts, ts);
      } else if (L1[i]) {
        c.fillStyle = 'rgba(255, 70, 70, 0.22)';
        c.fillRect(px, py, ts, ts);
        c.strokeStyle = 'rgba(255, 120, 120, 0.6)';
        c.lineWidth = 2;
        c.setLineDash([6, 5]);
        c.strokeRect(px + 3, py + 3, ts - 6, ts - 6);
        c.setLineDash([]);
      }
    }
  }

  // walls (display cases and crates)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!lv.walls[idx(x, y)]) continue;
      const [px, py] = tileXY(x, y);
      c.fillStyle = '#2c3260';
      c.fillRect(px, py, ts, ts);
      c.fillStyle = '#5a65a0';
      c.fillRect(px + 2, py + 2, ts - 4, ts * 0.78);
      c.fillStyle = '#6d79b8';
      c.fillRect(px + 2, py + 2, ts - 4, ts * 0.12);
    }
  }

  // the van (start and finish)
  {
    const [px, py] = tileXY(lv.start[0], lv.start[1]);
    const ready = allGems();
    if (ready) {
      const k = 0.5 + 0.5 * Math.sin(now / 160);
      c.fillStyle = `rgba(80, 230, 120, ${0.25 + 0.3 * k})`;
      c.fillRect(px, py, ts, ts);
      c.strokeStyle = '#5be07d';
      c.lineWidth = 3;
      c.strokeRect(px + 2, py + 2, ts - 4, ts - 4);
    } else {
      c.fillStyle = 'rgba(255,255,255,0.08)';
      c.fillRect(px, py, ts, ts);
    }
    emoji('🚐', px + ts / 2, py + ts / 2, ts * 0.7);
  }

  // diamonds
  lv.gems.forEach((g, i) => {
    if (mask & (1 << i)) return;
    const [px, py] = tileXY(g[0], g[1]);
    const k = Math.sin(now / 260 + i * 2);
    c.fillStyle = 'rgba(127, 233, 255, 0.18)';
    c.beginPath();
    c.arc(px + ts / 2, py + ts / 2, ts * (0.42 + 0.04 * k), 0, Math.PI * 2);
    c.fill();
    emoji('💎', px + ts / 2, py + ts / 2 + k * ts * 0.03, ts * 0.62);
  });

  // moving things share one animation clock
  const e = animating(now) ? ease((now - animStart) / ANIM) : 1;

  // guards
  for (const g of lv.guards) {
    const a = guardAt(g, t);
    let gx = a.x;
    let gy = a.y;
    if (e < 1) {
      const b = guardAt(g, prevT);
      gx = b.x + (a.x - b.x) * e;
      gy = b.y + (a.y - b.y) * e;
    }
    drawGuard(gx, gy, a.dx, a.dy);
  }

  // hints: where can the thief go?
  if (status === 'play' && e >= 1) {
    for (let di = 1; di < 5; di++) {
      const nx = p[0] + DIRS[di][0];
      const ny = p[1] + DIRS[di][1];
      if (isWall(nx, ny)) continue;
      const ok = safeStep(lv, nx, ny, t);
      const [px, py] = tileXY(nx, ny);
      c.beginPath();
      c.arc(px + ts / 2, py + ts / 2, ts * 0.12, 0, Math.PI * 2);
      c.fillStyle = ok ? 'rgba(110, 255, 150, 0.9)' : 'rgba(255, 120, 120, 0.9)';
      c.fill();
    }
  }

  // the thief
  {
    const x = prevP[0] + (p[0] - prevP[0]) * e;
    const y = prevP[1] + (p[1] - prevP[1]) * e;
    const [px, py] = tileXY(x, y);
    if (status === 'play') {
      c.strokeStyle = 'rgba(255,255,255,0.55)';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(px + ts / 2, py + ts / 2, ts * 0.42, 0, Math.PI * 2);
      c.stroke();
    }
    emoji('🥷', px + ts / 2, py + ts / 2, ts * 0.72);
  }

  // floating words
  pops = pops.filter((q) => now - q.t0 < 1100);
  for (const q of pops) {
    const k = (now - q.t0) / 1100;
    const [px, py] = tileXY(q.x, q.y);
    c.globalAlpha = 1 - k * k;
    c.fillStyle = q.color;
    c.strokeStyle = '#000';
    c.lineWidth = 5;
    c.font = `900 ${Math.round(ts * 0.5)}px ui-rounded, -apple-system, sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const yy = py - ts * (0.1 + k * 0.7);
    c.strokeText(q.text, px + ts / 2, yy);
    c.fillText(q.text, px + ts / 2, yy);
    c.globalAlpha = 1;
  }

  // screen flashes
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const fr = (now - flashRed) / 700;
  if (fr >= 0 && fr < 1) {
    c.fillStyle = `rgba(255, 30, 30, ${0.45 * (1 - fr)})`;
    c.fillRect(0, 0, cw, ch);
  }
  const fg = (now - flashGreen) / 700;
  if (fg >= 0 && fg < 1) {
    c.fillStyle = `rgba(60, 255, 120, ${0.3 * (1 - fg)})`;
    c.fillRect(0, 0, cw, ch);
  }
}

function frame(now: number) {
  if (pending !== null && !animating(now)) {
    const d = pending;
    pending = null;
    doMove(d, now);
  }
  render(now);
  requestAnimationFrame(frame);
}

// test hooks (used by my checks; harmless in play)
(window as unknown as Record<string, unknown>).__h = {
  get: () => ({ lvNum, t, p, mask, moves, status, par: lv.par, gems: lv.gems, start: lv.start }),
  move: (di: number) => doMove(di, performance.now() - 1000),
  start: (n: number) => startLevel(n),
  level: () => lv,
};

resize();
startLevel(save.level);
showTitle();
requestAnimationFrame(frame);
