import './style.css';
import { Sound } from './sound.ts';

const app = document.querySelector<HTMLDivElement>('#app')!;
const sound = new Sound();
const SAVE = 'santa-save-v1';

interface Save {
  level: number;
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

// ---------- level setup ----------
const housesFor = (lv: number) => Math.min(5 + lv * 2, 22);
const speedFor = (lv: number) => Math.min(105 + lv * 12, 230);
const chimneyFor = (lv: number) => Math.max(44 - lv * 3, 30); // chimney width: wide at first, narrower later
const gapFor = (lv: number) => Math.max(300 - lv * 12, 210);
const SPARE = 3; // presents in the sack beyond the number of houses

interface House {
  x: number; // left wall, world coordinates
  w: number;
  h: number; // wall height
  pk: number; // roof height above the walls
  cx: number; // chimney centre (world x)
  cw: number;
  color: string;
  done: boolean;
  naughty: boolean; // on the naughty list: no presents here!
  glow: number; // seconds of sparkle left
}
interface Tree {
  x: number;
  s: number;
}
interface Present {
  x: number;
  y: number;
  vy: number;
  vx: number;
  rot: number;
  vr: number;
  state: 'fall' | 'in' | 'bounce';
  t: number;
  color: string;
  into?: House;
}
interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

let level = save.level;
let houses: House[] = [];
let trees: Tree[] = [];
let presents: Present[] = [];
let sparks: Spark[] = [];
let sack = 0;
let delivered = 0;
let cam = 0;
let speed = 120;
let phase: 'title' | 'play' | 'done' | 'menu' = 'title';
let cool = 0;
let say = { text: '', t: 0 };
let time = 0;
let endTimer = 0;
let tipT = 0;
interface Pop {
  x: number; // world x
  y: number;
  text: string;
  color: string;
  size: number;
  t: number;
  ring: boolean;
}
let pops: Pop[] = [];
/** Show one message at a time (the newest wins). */
const showPop = (q: Pop) => {
  pops = [q];
};
let flash = 0; // green wash after a delivery
let naughtyHits = 0;
const niceCount = () => houses.filter((h) => !h.naughty).length;

const HOUSE_COLORS = ['#c9674a', '#d9a066', '#6c8ebf', '#9c7bb5', '#7fb069', '#d96c8a'];

function rnd(a: number, b: number) {
  return a + Math.random() * (b - a);
}

function startLevel(n: number) {
  level = n;
  save.level = n;
  persist();
  const N = housesFor(n);
  const cw = chimneyFor(n);
  houses = [];
  trees = [];
  presents = [];
  sparks = [];
  pops = [];
  flash = 0;
  let x = 950;
  for (let i = 0; i < N; i++) {
    const w = rnd(96, 128) * Math.min(hs, 1.6);
    const frac = rnd(0.22, 0.78);
    houses.push({ x, w, h: rnd(40, 68) * hs, pk: rnd(24, 34) * hs, cx: x - 6 + (w + 12) * frac, cw, color: HOUSE_COLORS[Math.floor(Math.random() * HOUSE_COLORS.length)], done: false, naughty: false, glow: 0 });
    const next = x + w + gapFor(n) * rnd(0.85, 1.25);
    for (let k = 0; k < 2; k++) trees.push({ x: x + w + 24 + (next - x - w - 48) * (0.25 + 0.5 * k) + rnd(-10, 10), s: rnd(0.7, 1.2) * hs });
    x = next;
  }
  // from level 2 some houses are on the naughty list; never the very first one
  const bad = n < 2 ? 0 : Math.min(1 + Math.floor((n - 2) / 2), Math.floor(N / 3));
  const idx = houses.map((_, i) => i).slice(1);
  for (let k = 0; k < bad && idx.length; k++) houses[idx.splice(Math.floor(Math.random() * idx.length), 1)[0]].naughty = true;
  sack = houses.length - bad + SPARE;
  delivered = 0;
  cam = 0;
  speed = speedFor(n);
  cool = 0;
  naughtyHits = 0;
  endTimer = 0;
  say = { text: '', t: 0 };
  tipT = bad ? 6 : 0;
  phase = 'play';
  updateHud();
  showOverlay();
}

const roofY = (h: House, px: number, G: number) => {
  const mid = h.x + h.w / 2;
  const half = h.w / 2 + 6;
  const k = Math.max(0, 1 - Math.abs(px - mid) / half);
  return G - h.h - h.pk * k;
};
const chimneyTop = (h: House, G: number) => roofY(h, h.cx, G) - 30;

// ---------- canvas ----------
const canvas = document.createElement('canvas');
const ctx = canvas.getContext('2d')!;
let W = 480;
let H = 320;
let G = 296;
let SX = 150;
let SY = 60;
let hs = 1; // how tall the houses and trees are drawn
let scale = 1;
let dpr = 1;
const stars = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random() * 0.7, r: rnd(0.8, 2), ph: Math.random() * 6 }));
const flakes = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), r: rnd(1.2, 3), v: rnd(20, 50), ph: Math.random() * 6 }));
const clouds = Array.from({ length: 5 }, () => ({ x: Math.random() * 1400, y: Math.random() * 0.4, s: rnd(0.8, 1.6) }));

function resize() {
  dpr = Math.min(3, window.devicePixelRatio || 1);
  const cw = document.documentElement.clientWidth;
  const ch = document.documentElement.clientHeight;
  canvas.width = Math.floor(cw * dpr);
  canvas.height = Math.floor(ch * dpr);
  scale = ch > cw ? cw / 320 : Math.min(cw / 380, ch / 360);
  W = cw / scale;
  H = ch / scale;
  G = H - 26;
  SX = Math.min(W * 0.3, 200);
  // on tall screens the town grows taller so the sky is used
  hs = Math.max(1, Math.min(2.2, (0.62 * H - 156) / 102));
  SY = Math.max(108, G - (102 * hs + 130)); // just above the tallest chimney, so it is always a short drop // always about the same height above the rooftops
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 200));

// ---------- drawing ----------
function rr(x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawSky() {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0b1330');
  g.addColorStop(0.6, '#26286b');
  g.addColorStop(1, '#5a4a8a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  for (const s of stars) {
    ctx.globalAlpha = 0.5 + 0.5 * Math.sin(time * 2 + s.ph);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(s.x * W, s.y * H, s.r, 0, 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // moon
  const mx = W > H ? W * 0.82 : W * 0.6;
  const my = 110;
  ctx.fillStyle = '#fff6c8';
  ctx.shadowColor = '#fff6c8';
  ctx.shadowBlur = 30;
  ctx.beginPath();
  ctx.arc(mx, my, 30, 0, 7);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#e9deaa';
  for (const [dx, dy, r] of [[-9, -5, 6], [8, 8, 4], [6, -12, 3]]) {
    ctx.beginPath();
    ctx.arc(mx + dx, my + dy, r, 0, 7);
    ctx.fill();
  }
  // clouds drift slowly
  ctx.fillStyle = 'rgba(160,170,230,0.25)';
  for (const c of clouds) {
    const x = (((c.x - cam * 0.08) % (W + 300)) + W + 300) % (W + 300) - 150;
    const y = 30 + c.y * H * 0.5;
    for (const [dx, dy, r] of [[0, 0, 22], [24, -8, 28], [52, 0, 22], [26, 6, 24]]) {
      ctx.beginPath();
      ctx.arc(x + dx * c.s, y + dy * c.s, r * c.s, 0, 7);
      ctx.fill();
    }
  }
  // far snowy hills
  ctx.fillStyle = '#3d4a8a';
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W + 40; x += 40) ctx.lineTo(x, G - 70 - 26 * Math.sin((x + cam * 0.2) / 130) - 14 * Math.sin((x + cam * 0.2) / 47));
  ctx.lineTo(W + 40, H);
  ctx.fill();
  ctx.fillStyle = '#6a77b8';
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W + 40; x += 40) ctx.lineTo(x, G - 36 - 18 * Math.sin((x + cam * 0.5) / 90 + 2) - 8 * Math.sin((x + cam * 0.5) / 33));
  ctx.lineTo(W + 40, H);
  ctx.fill();
}

function drawTree(sx: number, s: number) {
  ctx.save();
  ctx.translate(sx, G);
  ctx.scale(s, s);
  ctx.fillStyle = '#5a3d2b';
  ctx.fillRect(-4, -14, 8, 14);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = '#1f6b43';
    ctx.beginPath();
    ctx.moveTo(-26 + i * 4, -12 - i * 24);
    ctx.lineTo(0, -52 - i * 24);
    ctx.lineTo(26 - i * 4, -12 - i * 24);
    ctx.fill();
    ctx.fillStyle = '#f4f8ff';
    ctx.beginPath();
    ctx.moveTo(-14 + i * 2, -34 - i * 24);
    ctx.lineTo(0, -52 - i * 24);
    ctx.lineTo(14 - i * 2, -34 - i * 24);
    ctx.lineTo(8, -38 - i * 24);
    ctx.lineTo(0, -34 - i * 24);
    ctx.lineTo(-8, -38 - i * 24);
    ctx.fill();
  }
  ctx.fillStyle = '#ffd34d';
  ctx.beginPath();
  ctx.arc(0, -98, 5, 0, 7);
  ctx.fill();
  ctx.restore();
}

function drawHouse(h: House, sx: number) {
  const top = G - h.h;
  // walls
  ctx.fillStyle = h.naughty ? '#4b4660' : h.color;
  ctx.fillRect(sx, top, h.w, h.h);
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(sx, G - 6, h.w, 6);
  // chimney (behind the roof edge)
  const cx = sx + (h.cx - h.x);
  const ct = chimneyTop(h, G);
  ctx.fillStyle = '#8f3b2b';
  ctx.fillRect(cx - h.cw / 2 + 5, ct, h.cw - 10, 40);
  ctx.fillStyle = '#7a3224';
  for (let r = 0; r < 3; r++) ctx.fillRect(cx - h.cw / 2 + 5, ct + 8 + r * 9, h.cw - 10, 2);
  // roof
  ctx.fillStyle = '#3f3350';
  ctx.beginPath();
  ctx.moveTo(sx - 8, top + 2);
  ctx.lineTo(sx + h.w / 2, top - h.pk);
  ctx.lineTo(sx + h.w + 8, top + 2);
  ctx.fill();
  // snow on the roof
  ctx.fillStyle = '#f4f8ff';
  ctx.beginPath();
  ctx.moveTo(sx - 8, top + 2);
  ctx.lineTo(sx + h.w / 2, top - h.pk);
  ctx.lineTo(sx + h.w + 8, top + 2);
  ctx.lineTo(sx + h.w + 4, top - 3);
  ctx.lineTo(sx + h.w / 2, top - h.pk + 8);
  ctx.lineTo(sx - 4, top - 3);
  ctx.fill();
  // chimney top: dark opening and snowy rim
  ctx.fillStyle = '#f4f8ff';
  rr(cx - h.cw / 2, ct - 6, h.cw, 11, 5);
  ctx.fill();
  ctx.fillStyle = h.done ? '#ffb020' : h.naughty ? '#8a1020' : '#1a1020';
  rr(cx - h.cw / 2 + 5, ct - 3, h.cw - 10, 6, 3);
  ctx.fill();
  if (h.naughty) {
    ctx.font = '30px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('😈', cx, ct - 14 + Math.sin(time * 4 + h.x) * 3);
    ctx.textAlign = 'start';
  }
  // windows and door
  const lit = h.done && !h.naughty;
  const win = (wx: number, wy: number) => {
    ctx.fillStyle = lit ? '#ffd966' : h.naughty ? '#e0344a' : '#40527a';
    if (lit || h.naughty) {
      ctx.shadowColor = lit ? '#ffd966' : '#e0344a';
      ctx.shadowBlur = 14;
    }
    rr(wx, wy, 20, 22, 3);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(wx + 9, wy, 2, 22);
  };
  for (let wy = top + 14; wy + 22 <= G - 14; wy += 36) {
    win(sx + 12, wy);
    win(sx + h.w - 32, wy);
  }
  ctx.fillStyle = '#5a3d2b';
  rr(sx + h.w / 2 - 9, G - 30, 18, 30, 3);
  ctx.fill();
  // snow bank and a little wreath once delivered
  ctx.fillStyle = '#f4f8ff';
  rr(sx - 6, G - 7, h.w + 12, 9, 4);
  ctx.fill();
  if (lit) {
    ctx.fillStyle = '#2e9b4d';
    ctx.beginPath();
    ctx.arc(sx + h.w / 2, G - 20, 5, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#e53e3e';
    ctx.fillRect(sx + h.w / 2 - 1.5, G - 17, 3, 3);
  }
}

function drawPresent(p: Present, sx: number, sy: number, k = 1) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(p.rot);
  ctx.scale(k, k);
  ctx.fillStyle = p.color;
  rr(-11, -11, 22, 22, 3);
  ctx.fill();
  ctx.fillStyle = '#ffe27a';
  ctx.fillRect(-2.5, -11, 5, 22);
  ctx.fillRect(-11, -2.5, 22, 5);
  ctx.beginPath();
  ctx.arc(-4, -13, 4, 0, 7);
  ctx.arc(4, -13, 4, 0, 7);
  ctx.fill();
  ctx.restore();
}

function drawReindeer(x: number, y: number, nose: boolean, ph: number) {
  const run = Math.sin(time * 14 + ph);
  ctx.save();
  ctx.translate(x, y);
  // legs
  ctx.strokeStyle = '#6b4a2f';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  for (const [lx, off] of [[-13, 0], [-8, Math.PI], [9, Math.PI * 0.5], [14, Math.PI * 1.5]] as const) {
    const a = Math.sin(time * 14 + ph + off);
    ctx.beginPath();
    ctx.moveTo(lx, 6);
    ctx.lineTo(lx + a * 8, 18 - Math.abs(a) * 3);
    ctx.stroke();
  }
  // body, neck, head
  ctx.fillStyle = '#8b5e3c';
  ctx.beginPath();
  ctx.ellipse(0, 0, 21, 11, 0, 0, 7);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(10, -4);
  ctx.lineTo(24, -20 + run);
  ctx.lineTo(30, -12 + run);
  ctx.lineTo(16, 6);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(31, -17 + run, 9, 6.5, 0.4, 0, 7);
  ctx.fill();
  ctx.fillStyle = '#f4e4cf';
  ctx.beginPath();
  ctx.ellipse(-20, -2, 4, 5, 0.4, 0, 7);
  ctx.fill();
  // antlers
  ctx.strokeStyle = '#d6b88a';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(26, -22 + run);
  ctx.lineTo(22, -36 + run);
  ctx.moveTo(24, -29 + run);
  ctx.lineTo(31, -34 + run);
  ctx.moveTo(22, -36 + run);
  ctx.lineTo(16, -40 + run);
  ctx.stroke();
  // eye and nose
  ctx.fillStyle = '#1b1020';
  ctx.beginPath();
  ctx.arc(30, -19 + run, 1.6, 0, 7);
  ctx.fill();
  ctx.fillStyle = nose ? '#ff3b3b' : '#3a2518';
  if (nose) {
    ctx.shadowColor = '#ff3b3b';
    ctx.shadowBlur = 16;
  }
  ctx.beginPath();
  ctx.arc(38.5, -16 + run, nose ? 4 : 2.6, 0, 7);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.restore();
}

function drawSleigh(x: number, y: number) {
  const bob = Math.sin(time * 3) * 4;
  y += bob;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(0.88, 0.88);
  ctx.rotate(Math.sin(time * 3 + 1) * 0.03);
  // harness
  ctx.strokeStyle = '#ffd34d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(26, 4);
  ctx.lineTo(84, 2);
  ctx.moveTo(84, 2);
  ctx.lineTo(132, 2);
  ctx.stroke();
  drawReindeer(112, 0, false, 0);
  drawReindeer(160, -2, true, 2);
  // runner
  ctx.strokeStyle = '#e0b14a';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-34, 40);
  ctx.lineTo(40, 40);
  ctx.quadraticCurveTo(54, 40, 50, 28);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-14, 40);
  ctx.lineTo(-14, 28);
  ctx.moveTo(26, 40);
  ctx.lineTo(26, 28);
  ctx.stroke();
  // body of the sleigh
  ctx.fillStyle = '#d62f2f';
  ctx.beginPath();
  ctx.moveTo(-34, 4);
  ctx.lineTo(-34, 26);
  ctx.quadraticCurveTo(-34, 32, -26, 32);
  ctx.lineTo(34, 32);
  ctx.quadraticCurveTo(52, 32, 52, 10);
  ctx.lineTo(52, 4);
  ctx.quadraticCurveTo(34, 18, 20, 4);
  ctx.lineTo(-34, 4);
  ctx.fill();
  ctx.fillStyle = '#ffd34d';
  ctx.fillRect(-34, 22, 86, 3);
  // sack of presents
  ctx.fillStyle = '#7d5a3a';
  ctx.beginPath();
  ctx.ellipse(-20, -4, 20, 18, -0.15, 0, 7);
  ctx.fill();
  ctx.fillStyle = '#3aa564';
  rr(-34, -26, 14, 14, 2);
  ctx.fill();
  ctx.fillStyle = '#4a7fd6';
  rr(-18, -30, 14, 16, 2);
  ctx.fill();
  ctx.fillStyle = '#e8c547';
  ctx.fillRect(-28, -26, 2.5, 14);
  ctx.fillRect(-12, -30, 2.5, 16);
  // Santa
  ctx.fillStyle = '#d62f2f';
  ctx.beginPath();
  ctx.ellipse(18, -2, 15, 14, 0, 0, 7);
  ctx.fill();
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath();
  ctx.arc(20, -22, 10, 0, 7);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(11, -20);
  ctx.quadraticCurveTo(14, 2, 24, 2);
  ctx.quadraticCurveTo(32, -4, 29, -20);
  ctx.quadraticCurveTo(20, -14, 11, -20);
  ctx.fill();
  ctx.fillStyle = '#1b1020';
  ctx.beginPath();
  ctx.arc(24, -25, 1.7, 0, 7);
  ctx.fill();
  ctx.fillStyle = '#e8998d';
  ctx.beginPath();
  ctx.arc(26, -21, 2.4, 0, 7);
  ctx.fill();
  ctx.fillStyle = '#d62f2f';
  ctx.beginPath();
  ctx.moveTo(9, -27);
  ctx.quadraticCurveTo(14, -44, 28, -34);
  ctx.lineTo(31, -27);
  ctx.fill();
  ctx.fillStyle = '#fff';
  rr(8, -30, 24, 6, 3);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-1 + 28, -38, 4, 0, 7);
  ctx.fill();
  ctx.restore();
  // speech
  if (say.t > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, say.t * 3);
    ctx.font = '800 20px ui-rounded, -apple-system, sans-serif';
    const tw = ctx.measureText(say.text).width + 24;
    ctx.fillStyle = '#fff';
    rr(x + 90, y + 40, tw, 34, 14);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 104, y + 41);
    ctx.lineTo(x + 118, y + 41);
    ctx.lineTo(x + 96, y + 26);
    ctx.fill();
    ctx.fillStyle = say.text === 'Naughty list!' ? '#444' : '#c62828';
    ctx.textBaseline = 'middle';
    ctx.fillText(say.text, x + 102, y + 58);
    ctx.restore();
  }
}

function render() {
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
  drawSky();
  // houses and trees
  for (const t of trees) {
    const sx = t.x - cam;
    if (sx > -60 && sx < W + 60) drawTree(sx, t.s);
  }
  for (const h of houses) {
    const sx = h.x - cam;
    if (sx > -160 && sx < W + 160) drawHouse(h, sx);
  }
  // snowy ground
  ctx.fillStyle = '#eef4ff';
  ctx.fillRect(0, G, W, H - G + 2);
  ctx.fillStyle = '#c6d4f0';
  ctx.fillRect(0, G + 8, W, 3);
  // aiming line from the sleigh straight down
  if (phase === 'play') {
    ctx.save();
    ctx.setLineDash([3, 9]);
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(SX + 4, SY + 44);
    ctx.lineTo(SX + 4, G);
    ctx.stroke();
    ctx.restore();
  }
  // a green arrow when a chimney is right under the sleigh; a red cross on the naughty list
  for (const h of houses) {
    if (h.done) continue;
    const d = h.cx - cam - (SX + 4);
    if (Math.abs(d) < h.cw / 2 + 10 && phase === 'play') {
      const ct = chimneyTop(h, G);
      ctx.save();
      if (h.naughty) {
        const yy = ct - 34;
        ctx.shadowColor = '#ff4d4d';
        ctx.shadowBlur = 16;
        ctx.fillStyle = '#e53e3e';
        ctx.beginPath();
        ctx.arc(SX + 4, yy, 14, 0, 7);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(SX - 2, yy - 6);
        ctx.lineTo(SX + 10, yy + 6);
        ctx.moveTo(SX + 10, yy - 6);
        ctx.lineTo(SX - 2, yy + 6);
        ctx.stroke();
      } else {
        ctx.shadowColor = '#7dff9a';
        ctx.shadowBlur = 18;
        ctx.fillStyle = '#7dff9a';
        ctx.beginPath();
        ctx.moveTo(SX + 4, ct - 12);
        ctx.lineTo(SX - 6, ct - 28);
        ctx.lineTo(SX + 14, ct - 28);
        ctx.fill();
      }
      ctx.restore();
    }
  }
  // presents
  for (const p of presents) {
    const sx = p.x - cam;
    if (p.state === 'in') drawPresent(p, sx, p.y, Math.max(0, 1 - p.t * 3));
    else {
      ctx.save();
      ctx.globalAlpha = p.state === 'bounce' ? Math.max(0, 1 - p.t / 1.1) : 1;
      drawPresent(p, sx, p.y);
      ctx.restore();
    }
  }
  drawSleigh(SX, SY);
  // sparkles
  for (const s of sparks) {
    ctx.globalAlpha = Math.max(0, s.life * 1.6);
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(s.x - cam, s.y, 3, 0, 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // big messages and rings over the chimneys
  for (const q of pops) {
    const sx = q.x - cam;
    if (q.ring) {
      const k = Math.min(1, q.t / 0.6);
      ctx.strokeStyle = `rgba(125,255,154,${1 - k})`;
      ctx.lineWidth = 6 * (1 - k) + 1;
      ctx.beginPath();
      ctx.arc(sx, q.y + 14, 14 + k * 70, 0, 7);
      ctx.stroke();
    }
    const a = q.t < 1.1 ? 1 : Math.max(0, 1 - (q.t - 1.1) / 0.4);
    const size = q.size * (1 + 0.35 * Math.max(0, 1 - q.t * 5));
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = `900 ${size}px ui-rounded, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#10204a';
    // the words always appear in the same place on the screen, whichever chimney it was
    const tall = H > W;
    const mx = W * (tall ? 0.6 : 0.68);
    const my = (tall ? SY - 110 : Math.min(H * 0.38, SY + 80)) - Math.min(q.t, 0.4) * 20;
    ctx.strokeText(q.text, mx, my);
    ctx.fillStyle = q.color;
    ctx.fillText(q.text, mx, my);
    ctx.restore();
  }
  if (flash > 0) {
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    g.addColorStop(0, 'rgba(125,255,154,0)');
    g.addColorStop(1, `rgba(125,255,154,${flash * 0.5})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  // falling snow
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const f of flakes) {
    const x = (((f.x * W - cam * 0.15 + Math.sin(time + f.ph) * 14) % W) + W) % W;
    ctx.beginPath();
    ctx.arc(x, f.y * H, f.r, 0, 7);
    ctx.fill();
  }
}

// ---------- game rules ----------
const GRAV = 1000;
const PRESENT_COLORS = ['#e53e3e', '#3182ce', '#38a169', '#ed64a6', '#805ad5', '#ed8936'];

function sparkle(x: number, y: number, n: number, colors: string[]) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283;
    const v = rnd(40, 170);
    sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: rnd(0.5, 1), color: colors[i % colors.length] });
  }
}

function drop() {
  if (phase !== 'play' || sack <= 0 || cool > 0) return;
  sack--;
  cool = 0.22;
  presents.push({ x: cam + SX + 4, y: SY + 40, vy: 30, vx: 0, rot: 0, vr: rnd(-3, 3), state: 'fall', t: 0, color: PRESENT_COLORS[Math.floor(Math.random() * PRESENT_COLORS.length)] });
  sound.drop();
  updateHud();
}

function step(dt: number) {
  time += dt;
  cool = Math.max(0, cool - dt);
  say.t = Math.max(0, say.t - dt);
  if (tipT > 0) {
    tipT = Math.max(0, tipT - dt);
    const el = document.querySelector('#tip');
    if (el) el.textContent = tipT > 0 ? 'Skip the 😈 naughty houses!' : '';
  }
  for (const s of sparks) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vy += 300 * dt;
    s.life -= dt;
  }
  sparks = sparks.filter((s) => s.life > 0);
  for (const q of pops) q.t += dt;
  pops = pops.filter((q) => q.t < 1.5);
  flash = Math.max(0, flash - dt * 2.2);
  for (const h of houses) h.glow = Math.max(0, h.glow - dt);

  if (phase === 'play') {
    cam += speed * dt;
    for (const p of presents) {
      p.t += dt;
      if (p.state === 'fall') {
        const py = p.y;
        p.vy += GRAV * dt;
        p.y += p.vy * dt;
        p.x += p.vx * dt;
        p.rot += p.vr * dt;
        for (const h of houses) {
          if (p.x < h.x - 12 || p.x > h.x + h.w + 12) continue;
          const ct = chimneyTop(h, G);
          const inMouth = Math.abs(p.x - h.cx) <= h.cw / 2 + 4;
          if (!h.done && h.naughty && inMouth && py < ct + 2 && p.y >= ct) {
            // the naughty list: the present is thrown back out as coal
            h.done = true;
            delivered = Math.max(0, delivered - 1);
            naughtyHits++;
            p.state = 'bounce';
            p.t = 0;
            p.y = ct - 4;
            p.vy = -430;
            p.vx = rnd(-90, 90);
            p.color = '#2b2b30';
            sound.bad();
            sparkle(h.cx, ct - 6, 14, ['#555555', '#e53e3e', '#222222']);
            say = { text: 'Naughty list!', t: 1.4 };
            showPop({ x: h.cx, y: ct - 40, text: 'Coal! -1', color: '#ff6b6b', size: 34, t: 0, ring: false });
            updateHud();
            break;
          }
          if (!h.done && inMouth && py < ct + 2 && p.y >= ct) {
            p.state = 'in';
            p.t = 0;
            p.into = h;
            h.done = true;
            h.glow = 1;
            delivered++;
            sound.score();
            sparkle(h.cx, ct - 6, 46, ['#ffd34d', '#ffffff', '#7dff9a', '#ff7a7a', '#6ec6ff']);
            showPop({ x: h.cx, y: ct - 20, text: 'Delivered!', color: '#7dff9a', size: 36, t: 0, ring: true });
            flash = 1;
            pulseHud();
            if (Math.random() < 0.6) say = { text: ['Ho ho ho!', 'Merry Christmas!', 'Nice one!', 'Ho ho!'][Math.floor(Math.random() * 4)], t: 1.2 };
            updateHud();
            break;
          }
          // landed on the roof or hit the chimney side
          const hitChimney = Math.abs(p.x - h.cx) <= h.cw / 2 && p.y >= ct + 8;
          if (hitChimney || p.y + 10 >= roofY(h, p.x, G)) {
            p.state = 'bounce';
            p.t = 0;
            p.vy = -220;
            p.vx = (p.x < h.cx ? -1 : 1) * 70;
            showPop({ x: p.x, y: p.y - 24, text: 'Missed!', color: '#ffb4b4', size: 26, t: 0, ring: false });
            sound.thud();
            break;
          }
        }
        if (p.state === 'fall' && p.y >= G - 8) {
          p.state = 'bounce';
          p.t = 0;
          p.vy = -140;
          p.y = G - 8;
          showPop({ x: p.x, y: G - 40, text: 'Missed!', color: '#ffb4b4', size: 26, t: 0, ring: false });
          sound.thud();
        }
      } else if (p.state === 'bounce') {
        p.vy += GRAV * dt;
        p.y += p.vy * dt;
        p.x += p.vx * dt;
        p.rot += p.vr * dt * 2;
        if (p.y > G - 8) {
          p.y = G - 8;
          p.vy *= -0.3;
        }
      } else {
        p.y += 40 * dt;
      }
    }
    presents = presents.filter((p) => !(p.state === 'bounce' && p.t > 1.1) && !(p.state === 'in' && p.t > 0.4));
    // end of the run
    const last = houses[houses.length - 1];
    const passed = cam > last.x + last.w + 260;
    const stuck = sack === 0 && presents.every((p) => p.state !== 'fall');
    if (passed || stuck) {
      endTimer += dt;
      if (endTimer > (stuck && !passed ? 0.9 : 0.4)) finish();
    }
  }
}

function starsFor(n: number, got: number) {
  if (got >= n) return 3;
  if (got >= Math.ceil(n * 0.8)) return 2;
  if (got >= Math.ceil(n * 0.6)) return 1;
  return 0;
}

function finish() {
  phase = 'done';
  const n = niceCount();
  const s = starsFor(n, delivered);
  if (s > 0) {
    save.stars[level] = Math.max(save.stars[level] ?? 0, s);
    save.level = Math.max(save.level, level + 1);
    persist();
    sound.win();
  } else sound.lose();
  showOverlay();
}

// ---------- page ----------
let last = 0;
function loop(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  step(phase === 'menu' ? 0 : dt);
  render();
  requestAnimationFrame(loop);
}

function hudHtml() {
  return `<div class="pill" id="lv">Level ${level}</div><div class="pill" id="hs">🏠 ${delivered}/${houses.length ? niceCount() : housesFor(level)}</div><div class="pill" id="sk">🎁 ${sack}</div><div class="sp"></div><button class="ibtn" data-act="menu" aria-label="Menu">☰</button>`;
}
let pulse = false;
const pulseHud = () => (pulse = true);
function updateHud() {
  const h = document.querySelector('.hud');
  if (h) h.innerHTML = hudHtml();
  if (pulse) {
    document.querySelector('#hs')?.classList.add('pulse');
    pulse = false;
  }
}

let menuOpen = false;
function showOverlay() {
  const o = document.querySelector<HTMLElement>('#overlay')!;
  const n = houses.length ? niceCount() : housesFor(level);
  if (menuOpen) {
    o.innerHTML = `<div class="veil"><div class="dialog">
      <h2>Menu</h2>
      <button class="btn alt" data-act="sound">${sound.muted ? '🔇 Sound is off' : '🔊 Sound is on'}</button>
      <button class="btn alt" data-act="restart">Start this level again</button>
      <button class="btn alt" data-act="reset">Start over at level 1</button>
      <button class="btn go" data-act="close">Back to the game</button>
    </div></div>`;
  } else if (phase === 'title') {
    o.innerHTML = `<div class="veil"><div class="dialog">
      <div class="big">🎅🛷</div>
      <h2>Santa Run</h2>
      <p>Tap the screen when Santa is right over a chimney to drop a present down it.</p>
      <p>Watch for the green arrow, it shows when to tap! Skip the 😈 naughty houses, they only get coal.</p>
      <button class="btn go" data-act="play">${save.level > 1 ? `Play level ${save.level}` : 'Play'}</button>
    </div></div>`;
  } else if (phase === 'done') {
    const s = starsFor(n, delivered);
    const ok = s > 0;
    o.innerHTML = `<div class="veil"><div class="dialog">
      <div class="stars">${[1, 2, 3].map((i) => `<span class="${i <= s ? '' : 'off'}">⭐</span>`).join('')}</div>
      <h2>${s === 3 ? 'Perfect delivery!' : ok ? 'Nice work, Santa!' : 'So close!'}</h2>
      <p>${delivered} of ${n} good houses got a present.${ok ? '' : ' Try again!'}</p>${naughtyHits ? `<p class="sub">😈 ${naughtyHits} on the naughty list got presents</p>` : ''}
      ${ok ? `<button class="btn go" data-act="next">Next level</button><button class="btn alt" data-act="restart">Play this level again</button>` : `<button class="btn go" data-act="restart">Try again</button>`}
    </div></div>`;
  } else o.innerHTML = '';
}

function build() {
  app.innerHTML = `<div class="hud"></div><div class="tip" id="tip"></div><div id="overlay"></div>`;
  app.prepend(canvas);
  updateHud();
}

app.addEventListener('pointerdown', (e) => {
  const t = e.target as HTMLElement;
  if (t.closest('button') || t.closest('.veil')) return;
  sound.unlock();
  drop();
});
app.addEventListener('click', (e) => {
  const act = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act;
  if (!act) return;
  sound.unlock();
  sound.tap();
  if (act === 'play') startLevel(save.level);
  else if (act === 'next') startLevel(level + 1);
  else if (act === 'restart') {
    menuOpen = false;
    startLevel(level);
  } else if (act === 'menu') {
    menuOpen = true;
    showOverlay();
  } else if (act === 'close') {
    menuOpen = false;
    showOverlay();
  } else if (act === 'sound') {
    sound.toggle();
    showOverlay();
  } else if (act === 'reset') {
    menuOpen = false;
    save = { level: 1, stars: {} };
    startLevel(1);
  }
});
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();
    drop();
  }
});
document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
document.addEventListener('contextmenu', (e) => e.preventDefault());

build();
resize();
houses.length = 0;
showOverlay();
// a few houses drift by behind the title card
(() => {
  const keep = save.level;
  startLevel(keep);
  phase = 'title';
  showOverlay();
})();
requestAnimationFrame(loop);
(window as unknown as { __s: unknown }).__s = {
  get: () => ({ cam, houses, presents, sack, delivered, phase, speed, SX, SY, G }),
  drop,
  start: (n: number) => startLevel(n),
  warp: (x: number) => (cam = x),
};
