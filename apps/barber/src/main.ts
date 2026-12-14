import './style.css';
import { BarberGame, BENCH, CHAIRS, DAY_LENGTH, H, HEARTS, SINK, TOWELS, UPGRADES, W } from './game/engine';
import type { Customer, Save, Service, Station } from './game/engine';
import { F } from './font';
import { Sound } from './sound';

// The shop is drawn on a 180x320 canvas, then scaled by a whole number with smoothing off.

const SAVE_KEY = 'barber-save';
function load(): Save | null {
  try {
    return JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null') as Save | null;
  } catch {
    return null;
  }
}

const app = document.querySelector<HTMLDivElement>('#app')!;
const game = new BarberGame(load());
const sound = new Sound();
game.onEvent = (e) => sound.play(e);
game.onSave = (s) => {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
};

app.innerHTML = `
  <div class="table fl">
    <div class="bar">
      <span>CLIPPER <b>RUSH</b></span>
      <span class="btns"><button class="icon-btn" id="pause" aria-label="Pause">II</button><button class="icon-btn" id="mute" aria-label="Toggle sound"></button></span>
    </div>
    <div class="screen" id="screen"><canvas id="game"></canvas></div>
  </div>`;

const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
const out = canvas.getContext('2d')!;
const px = document.createElement('canvas');
px.width = W;
px.height = H;
const ctx = px.getContext('2d')!;
const el = (id: string) => document.querySelector<HTMLElement>(`#${id}`)!;

let k = 1;
function resize() {
  const dpr = window.devicePixelRatio || 1;
  const availW = Math.min(document.documentElement.clientWidth - 16, 520);
  const bar = document.querySelector<HTMLElement>('.bar')!.offsetHeight;
  const availH = app.clientHeight - bar - 40;
  k = Math.max(1, Math.floor(Math.min((availW * dpr) / W, (availH * dpr) / H)));
  canvas.width = W * k;
  canvas.height = H * k;
  canvas.style.width = `${(W * k) / dpr}px`;
  canvas.style.height = `${(H * k) / dpr}px`;
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);
document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
resize();

// ---- palette ----

type Ramp = [string, string, string]; // shadow, base, light
const INK = '#160f22';
const WHITE = '#fff8f0';
const YEL = '#ffd840';
const GREEN = '#7af0a0';
const PINK = '#ff7ab0';
const BLUE = '#8fd4ff';
const SKIN: Ramp[] = [['#c88a68', '#f0b890', '#ffdcc0'], ['#a86c3c', '#d09a62', '#ecc090'], ['#7a4a2a', '#a86a40', '#c89060'], ['#4a2a1c', '#6e4028', '#94603e']];
const HAIR: Ramp[] = [['#14101c', '#2a2438', '#4a4460'], ['#4a2616', '#7a4024', '#a8643a'], ['#a07010', '#e0a830', '#ffd870'], ['#8a2a10', '#d0501c', '#ff8a48'], ['#6a6a7a', '#a8a8b8', '#e0e0ea'], ['#3a1a6a', '#7a48c8', '#b890ff']];
const SHIRT: Ramp[] = [['#7a0f2e', '#c3153f', '#ff5a74'], ['#0a3a7a', '#1a78c8', '#58b8ff'], ['#04502e', '#0a8a48', '#34d074'], ['#a04010', '#e07020', '#ffa448'], ['#3a1a5a', '#6a3a9a', '#a070d0'], ['#0a5a5a', '#14a0a0', '#48d8cc'], ['#4a4a5e', '#7a7a92', '#b0b0c8']];

// ---- drawing helpers ----

function R(x: number, y: number, w: number, h: number, c: string) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}
/** Outlined box with a light top edge and a shaded bottom. */
function box(x: number, y: number, w: number, h: number, r: Ramp) {
  R(x - 1, y - 1, w + 2, h + 2, INK);
  R(x, y, w, h, r[1]);
  R(x, y, w, 1, r[2]);
  R(x, y, 1, h, r[2]);
  R(x, y + h - Math.max(1, Math.round(h / 5)), w, Math.max(1, Math.round(h / 5)), r[0]);
}
/** Box with its corners knocked off. */
function blob(x: number, y: number, w: number, h: number, r: Ramp) {
  R(x + 1, y - 1, w - 2, h + 2, INK);
  R(x - 1, y + 1, w + 2, h - 2, INK);
  R(x, y, w, h, INK);
  R(x + 1, y, w - 2, h, r[1]);
  R(x, y + 1, w, h - 2, r[1]);
  R(x + 2, y, w - 4, 1, r[2]);
  R(x, y + 2, 1, h - 4, r[2]);
  R(x + 2, y + h - 2, w - 4, 2, r[0]);
}
const GLYPH: Record<string, boolean[]> = {};
for (const [ch, rows] of Object.entries(F)) GLYPH[ch] = rows.replace(/\//g, '').split('').map((c) => c === '#');
/** align: 0 left, 1 centre, 2 right. */
function txt(s: string, x: number, y: number, c: string, sc = 1, align = 1, shadow = true) {
  const w = s.length * 6 * sc - sc;
  let cx = Math.round(align === 1 ? x - w / 2 : align === 2 ? x - w : x);
  const cy = Math.round(y);
  for (const ch of s.toUpperCase()) {
    const g = GLYPH[ch] ?? GLYPH['?'];
    for (let pass = shadow ? 0 : 1; pass < 2; pass++) {
      ctx.fillStyle = pass ? c : INK;
      const o = pass ? 0 : sc;
      for (let i = 0; i < 35; i++) if (g[i]) ctx.fillRect(cx + (i % 5) * sc + o, cy + Math.floor(i / 5) * sc + o, sc, sc);
    }
    cx += 6 * sc;
  }
}
const blink = () => Math.floor(game.t * 2.5) % 2 === 0;

// ---- scenery ----

function pole(x: number, y: number, h: number) {
  box(x - 1, y - 4, 10, 4, ['#8a8aa0', '#c8c8da', '#ffffff']);
  R(x - 1, y, 10, h, INK);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < 8; i++) {
      const band = Math.floor((i + j + game.t * 12) / 4) % 4;
      R(x + i, y + j, 1, 1, band === 0 ? '#e0304c' : band === 2 ? '#2a68d0' : WHITE);
    }
  }
  box(x - 1, y + h, 10, 4, ['#8a8aa0', '#c8c8da', '#ffffff']);
}

function room() {
  // wallpaper and wainscot
  R(0, 0, W, 112, '#2f6b66');
  for (let x = 4; x < W; x += 12) R(x, 0, 4, 112, '#35766f');
  R(0, 90, W, 22, '#7a4024');
  R(0, 90, W, 2, '#d99a62');
  for (let x = 0; x < W; x += 20) R(x + 2, 96, 16, 12, '#8e4e2c');
  // checkerboard floor
  for (let y = 112; y < H; y += 14) {
    for (let x = 0; x < W; x += 18) R(x, y, 18, 14, (x / 18 + (y - 112) / 14) % 2 ? '#cfc8b8' : '#8a8496');
  }
  R(0, 112, W, 3, 'rgba(0,0,0,0.35)');
  // waiting rug and bench
  R(0, 238, W, 56, '#5a1a34');
  R(3, 241, W - 6, 50, '#7a2444');
  box(8, 262, 164, 10, ['#4a2616', '#7a4024', '#a8643a']);
  R(14, 272, 4, 12, INK);
  R(162, 272, 4, 12, INK);
}

function mirror(i: number) {
  const x = CHAIRS[i].x;
  box(x - 19, 34, 38, 52, ['#a07010', '#e8b020', '#ffe880']);
  R(x - 16, 37, 32, 46, '#9fd0e0');
  for (let j = 0; j < 30; j++) R(x - 12 + j / 2, 70 - j, 4, 1, '#d8f0f8');
  box(x - 20, 89, 40, 3, ['#8a8aa0', '#c8c8da', '#ffffff']);
  R(x - 15, 83, 4, 6, '#40b0ff');
  R(x - 8, 85, 3, 4, '#ff7ab0');
  R(x + 9, 82, 3, 7, '#7af0a0');
}

function chair(i: number) {
  const { x, y } = CHAIRS[i];
  if (i >= game.chairCount) {
    R(x - 15, y - 12, 30, 26, 'rgba(22,15,34,0.25)');
    txt('FOR', x, y - 8, WHITE);
    txt('SALE', x, y + 2, YEL);
    return;
  }
  box(x - 13, y - 24, 26, 28, ['#7a0f2e', '#c3153f', '#ff5a74']); // back
  box(x - 6, y - 30, 12, 5, ['#7a0f2e', '#c3153f', '#ff5a74']);
  box(x - 4, y + 12, 8, 10, ['#4a4a5e', '#9a9ab0', '#e0e0ea']); // post
  box(x - 12, y + 22, 24, 4, ['#4a4a5e', '#9a9ab0', '#e0e0ea']);
}
function chairFront(i: number) {
  if (i >= game.chairCount) return;
  const { x, y } = CHAIRS[i];
  box(x - 15, y + 4, 30, 8, ['#7a0f2e', '#c3153f', '#ff5a74']); // seat
  box(x - 17, y - 4, 5, 9, ['#4a4a5e', '#9a9ab0', '#e0e0ea']); // arms
  box(x + 12, y - 4, 5, 9, ['#4a4a5e', '#9a9ab0', '#e0e0ea']);
}

function mess(i: number) {
  const { x, y } = CHAIRS[i];
  for (let j = 0; j < 22; j++) {
    const a = (j * 47) % 29;
    const b = (j * 31) % 9;
    R(x - 14 + a, y + 20 + b, 2 + (j % 2), 1 + (j % 3 === 0 ? 1 : 0), HAIR[(i * 2 + (j % 2)) % 4][j % 2]);
  }
  if (blink()) txt('SWEEP', x, y - 6, YEL);
}

function sink() {
  const { x, y } = SINK;
  box(x - 18, y - 2, 30, 20, ['#a9a6c0', '#e8e6f4', '#ffffff']);
  R(x - 15, y + 1, 24, 6, '#40b0ff');
  box(x - 18, y - 12, 3, 10, ['#4a4a5e', '#9a9ab0', '#e0e0ea']);
  R(x - 16, y - 12, 8, 3, '#e0e0ea');
  txt('SINK', x - 3, y + 22, WHITE);
}

function towelStation() {
  const { x, y } = TOWELS;
  box(x - 14, y - 16, 28, 34, ['#4a4a5e', '#9a9ab0', '#e0e0ea']);
  R(x - 10, y - 12, 20, 22, '#2a2030');
  for (let j = 0; j < 3; j++) box(x - 8, y - 9 + j * 7, 16, 4, ['#a9a6c0', '#f4f2ff', '#ffffff']);
  for (let j = 0; j < 3; j++) {
    const p = (game.t * 0.9 + j / 3) % 1;
    R(x - 7 + j * 7 + Math.sin(p * 6) * 2, y - 18 - p * 10, 2, 2, `rgba(255,255,255,${0.7 * (1 - p)})`);
  }
  txt('TOWELS', x, y + 22, WHITE);
}

// ---- people ----

/** Head centred on x, with its top at y. `neat` = already had the haircut. */
function head(c: Customer, x: number, y: number) {
  const s = SKIN[c.look.skin];
  const h = HAIR[c.look.hair];
  const wantsCut = c.services.includes('cut');
  const neat = !wantsCut || c.services.indexOf('cut') < c.done;
  if (!neat) {
    blob(x - 11, y - 5, 22, 17, h); // shaggy mop
    R(x - 13, y + 6, 3, 9, h[1]);
    R(x + 10, y + 6, 3, 9, h[1]);
  }
  blob(x - 8, y, 16, 17, s);
  R(x - 10, y + 7, 2, 4, s[1]);
  R(x + 8, y + 7, 2, 4, s[1]);
  if (neat) {
    if (c.look.style === 0) { R(x - 8, y - 3, 16, 5, h[1]); R(x - 6, y - 6, 13, 4, h[1]); R(x - 4, y - 6, 8, 1, h[2]); } // pompadour
    else if (c.look.style === 1) { R(x - 8, y - 4, 16, 6, h[1]); R(x - 8, y - 4, 16, 1, h[2]); R(x - 8, y + 2, 2, 5, h[0]); R(x + 6, y + 2, 2, 5, h[0]); } // flat top
    else { R(x - 7, y - 1, 14, 4, h[1]); R(x - 3, y - 1, 1, 3, h[2]); R(x - 8, y + 2, 3, 3, h[1]); R(x + 5, y + 2, 3, 3, h[1]); } // side part
  } else {
    R(x - 8, y, 16, 4, h[1]);
    R(x - 6, y + 4, 4, 3, h[1]);
    R(x + 1, y + 4, 3, 2, h[1]);
    R(x - 5, y - 3, 3, 1, h[2]);
  }
  const happy = c.at === 'gone' ? !c.angry : c.done >= c.services.length;
  const cross = c.angry || c.patience < 0.3;
  R(x - 4, y + 8, 2, 2, INK);
  R(x + 2, y + 8, 2, 2, INK);
  if (cross) { R(x - 5, y + 6, 3, 1, INK); R(x + 2, y + 6, 3, 1, INK); }
  if (c.look.glasses) { R(x - 6, y + 7, 5, 1, INK); R(x + 1, y + 7, 5, 1, INK); R(x - 1, y + 8, 2, 1, INK); }
  R(x - 1, y + 9, 2, 3, s[0]);
  if (c.look.beard) {
    R(x - 8, y + 11, 3, 6, h[1]);
    R(x + 5, y + 11, 3, 6, h[1]);
    R(x - 6, y + 13, 12, 8, h[1]);
    R(x - 4, y + 21, 8, 2, h[0]);
    R(x - 4, y + 12, 8, 2, h[2]);
    R(x - 2, y + 15, 4, 1, INK);
  } else if (happy) {
    R(x - 3, y + 13, 6, 2, WHITE);
    R(x - 4, y + 12, 1, 1, INK);
    R(x + 3, y + 12, 1, 1, INK);
  } else if (cross) {
    R(x - 2, y + 13, 4, 1, INK);
    R(x - 3, y + 14, 1, 1, INK);
    R(x + 2, y + 14, 1, 1, INK);
  } else {
    R(x - 2, y + 13, 4, 1, INK);
  }
  // grubby until washed
  const wash = c.services.indexOf('wash');
  if (wash >= 0 && wash >= c.done) {
    R(x - 6, y + 10, 2, 2, '#6a5a30');
    R(x + 4, y + 3, 3, 2, '#6a5a30');
    for (let j = 0; j < 2; j++) {
      const p = (game.t * 0.7 + j / 2 + c.id * 0.3) % 1;
      R(x + (j ? 13 : -15) + Math.sin(p * 9) * 2, y + 8 - p * 14, 2, 3, `rgba(150,190,60,${1 - p})`);
    }
  }
}

function customer(c: Customer) {
  const x = Math.round(c.x);
  const y = Math.round(c.y);
  const moving = c.x !== c.tx || c.y !== c.ty;
  const sh = SHIRT[c.look.shirt];
  const seated = !moving && (c.at === 'chair' || c.at === 'sink');
  const bob = moving ? Math.floor(game.t * 10) % 2 : 0;
  const top = y - 26 - bob;
  if (!seated) {
    R(x - 7, y + 4, 5, 10, '#2a2a48');
    R(x + 2, y + 4, 5, 10, '#2a2a48');
    R(x - 8, y + 13 - bob, 7, 3, INK);
    R(x + 1, y + 13 - (moving ? 1 - bob : 0), 7, 3, INK);
  }
  if (seated) {
    // barber's cape
    blob(x - 13, y - 10, 26, 22, ['#a9a6c0', '#e8e6f4', '#ffffff']);
    for (let i = -10; i < 12; i += 6) R(x + i, y - 8, 2, 18, sh[1]);
  } else {
    blob(x - 10, y - 10, 20, 16, sh);
    R(x - 2, y - 10, 4, 3, SKIN[c.look.skin][1]);
  }
  head(c, x, top);
}

function barber() {
  const b = game.barber;
  const x = Math.round(b.x);
  const y = Math.round(b.y);
  const step = b.walking ? Math.floor(game.t * 10) % 2 : 0;
  const w = game.work;
  const dir = b.left ? -1 : 1;
  R(x - 8, y + 18, 17, 3, 'rgba(0,0,0,0.3)');
  R(x - 6, y + 8, 5, 10 - step * 2, '#2a2a38');
  R(x + 1, y + 8, 5, 10 - (b.walking ? (1 - step) * 2 : 0), '#2a2a38');
  blob(x - 9, y - 8, 18, 18, ['#a9a6c0', '#f4f2ff', '#ffffff']);
  box(x - 6, y - 2, 12, 13, ['#7a0f2e', '#c3153f', '#ff5a74']);
  R(x - 2, y - 8, 4, 2, INK); // bow tie
  blob(x - 7, y - 24, 14, 15, SKIN[0]);
  R(x - 7, y - 26, 14, 5, '#2a2438');
  R(x - 4, y - 28, 9, 3, '#2a2438');
  R(x - 3 + dir, y - 19, 2, 2, INK);
  R(x + 2 + dir, y - 19, 2, 2, INK);
  R(x - 5 + dir, y - 15, 11, 2, '#4a2616');
  R(x - 6 + dir, y - 16, 2, 2, '#4a2616');
  R(x + 5 + dir, y - 16, 2, 2, '#4a2616');
  // arm and tool
  const jig = w ? Math.floor(game.t * 12) % 2 : 0;
  const hx = x + dir * (w ? 12 : 9);
  const hy = y + (w ? -8 + jig * 3 : 2);
  box(hx - 2, hy, 5, 5, SKIN[0]);
  if (w?.kind === 'cut') { R(hx + dir * 4, hy - 4, 2, 6 - jig * 2, '#e0e0ea'); R(hx + dir * 4, hy + 3, 2, 4, '#e8b020'); R(hx + dir * 7, hy + jig, 3, 2, '#e0e0ea'); }
  else if (w?.kind === 'shave') { box(hx + dir * 4, hy - 2, 6, 2, ['#8a8aa0', '#e0e0ea', '#ffffff']); R(hx + dir * 4, hy + 1, 4, 3, '#4a2616'); }
  else if (w?.kind === 'wash') { for (let i = 0; i < 6; i++) R(hx + dir * (3 + (i * 5) % 11), hy - 6 + ((i * 7 + jig * 3) % 11), 3, 3, i % 2 ? WHITE : BLUE); }
  else if (w?.kind === 'sweep') { R(hx + dir * (3 + jig * 3), hy, 2, 20, '#a8643a'); box(hx + dir * (3 + jig * 3) - 4, hy + 20, 10, 5, ['#a07010', '#e8b020', '#ffd840']); }
  for (let i = 0; i < game.towels; i++) box(x - dir * (10 + i * 2) - 3, y - 4 + i * 6, 7, 4, ['#a9a6c0', '#f4f2ff', '#ffffff']);
}

// ---- overlays ----

function icon(s: Service | 'pay', x: number, y: number) {
  if (s === 'cut') { // scissors
    for (let i = 0; i < 6; i++) { R(x + 1 + i, y + 1 + i, 2, 1, INK); R(x + 7 - i, y + 1 + i, 2, 1, INK); }
    box(x, y + 7, 3, 3, ['#a02a62', '#e0508a', '#ff7ab0']);
    box(x + 7, y + 7, 3, 3, ['#a02a62', '#e0508a', '#ff7ab0']);
  } else if (s === 'shave') { // razor
    R(x, y + 2, 10, 4, INK);
    R(x + 1, y + 3, 8, 2, '#7a7a92');
    R(x + 5, y + 6, 3, 4, '#7a4024');
  } else if (s === 'wash') { // drop
    for (let j = 0; j < 9; j++) {
      const w = j < 5 ? j + 1 : j < 7 ? 6 : j < 8 ? 5 : 3;
      R(x + 5 - Math.ceil(w / 2), y + 1 + j, w, 1, '#1a78c8');
    }
    R(x + 3, y + 6, 1, 2, WHITE);
  } else {
    txt('$', x + 5, y + 1, '#0a8a48', 1, 1, false);
  }
}

function patienceBar(c: Customer, x: number, y: number) {
  R(x - 10, y, 20, 4, INK);
  R(x - 9, y + 1, Math.max(1, Math.round(18 * c.patience)), 2, c.patience > 0.55 ? GREEN : c.patience > 0.3 ? YEL : '#ff3a5c');
}

function bubble(c: Customer) {
  if (c.at === 'gone' || c.x !== c.tx || c.y !== c.ty) return;
  const x = c.tx;
  const bench = c.at === 'bench';
  const left = c.services.slice(c.done);
  const list: (Service | 'pay')[] = left.length ? left : ['pay'];
  const w = list.length * 12 + 3;
  const y = bench ? c.ty - 46 : c.at === 'sink' ? c.ty - 46 : c.ty - 56;
  const paying = !left.length;
  const lift = paying && blink() ? 1 : 0;
  R(x - w / 2 - 1, y - 1 - lift, w + 2, 16, INK);
  R(x - w / 2, y - lift, w, 14, paying ? YEL : WHITE);
  R(x - 1, y + 14 - lift, 3, 2, paying ? YEL : WHITE);
  list.forEach((s, i) => {
    icon(s, x - w / 2 + 2 + i * 12, y + 2 - lift);
    if (i > 0) R(x - w / 2 + 1 + i * 12, y + 3 - lift, 1, 8, '#b0b0c8');
  });
  patienceBar(c, x, bench ? c.ty + 18 : y - 6);
}

function markers() {
  const targets: Station[] = [];
  if (game.work) targets.push(game.work.at);
  const working = targets.length;
  targets.push(...game.queue);
  const seen = new Map<string, number>();
  targets.forEach((s, n) => {
    if (n < working) return;
    const p = s.kind === 'chair' ? CHAIRS[s.i] : s.kind === 'sink' ? SINK : TOWELS;
    const key = `${s.kind}${s.i}`;
    const j = seen.get(key) ?? 0;
    seen.set(key, j + 1);
    const x = p.x - 18 + j * 10;
    const y = p.y + (s.kind === 'chair' ? 27 : -28);
    R(x - 1, y - 1, 11, 11, INK);
    R(x, y, 9, 9, YEL);
    txt(String(n - working + 1), x + 5, y + 1, INK, 1, 1, false);
  });
  const w = game.work;
  if (w) {
    const p = w.at.kind === 'chair' ? CHAIRS[w.at.i] : w.at.kind === 'sink' ? SINK : TOWELS;
    const y = p.y + (w.at.kind === 'chair' ? 27 : -30);
    R(p.x - 15, y, 30, 6, INK);
    R(p.x - 14, y + 1, Math.round(28 * Math.min(1, w.t / w.dur)), 4, BLUE);
  }
}

function hud() {
  R(0, 0, W, 29, INK);
  txt(`DAY ${game.day}`, 4, 3, WHITE, 1, 0);
  txt(`$${game.earned}/$${game.goal}`, W / 2, 3, game.earned >= game.goal ? GREEN : YEL);
  for (let i = 0; i < HEARTS; i++) {
    const x = W - 30 + i * 9;
    const c = i < game.hearts ? '#ff3a5c' : '#4a4460';
    R(x, 4, 3, 2, c); R(x + 4, 4, 3, 2, c); R(x, 6, 7, 2, c); R(x + 1, 8, 5, 1, c); R(x + 2, 9, 3, 1, c); R(x + 3, 10, 1, 1, c);
  }
  // goal meter and time of day
  R(4, 14, W - 8, 4, '#3a2f52');
  R(4, 14, Math.round((W - 8) * Math.min(1, game.earned / game.goal)), 4, GREEN);
  const left = Math.max(0, DAY_LENGTH - game.clock);
  txt(game.closed ? 'CLOSED - FINISH UP!' : 'OPEN', 4, 20, game.closed ? PINK : BLUE, 1, 0);
  if (!game.closed) {
    R(34, 22, W - 38, 3, '#3a2f52');
    R(34, 22, Math.round((W - 38) * (left / DAY_LENGTH)), 3, left < 15 ? PINK : BLUE);
  }
}

function hint() {
  let s = '';
  const waiting = game.customers.some((c) => c.at === 'bench');
  const busy = game.customers.some((c) => c.at === 'chair' || c.at === 'sink');
  if (game.day === 1) {
    if (waiting && !busy && !game.served) s = 'TAP A WAITING CUSTOMER';
    else if (!game.served && game.customers.some((c) => c.done >= c.services.length)) s = 'TAP THE CHAIR TO GET PAID';
    else if (!game.served && !game.work && !game.queue.length && busy) s = 'TAP THEIR CHAIR TO CUT';
  } else if (game.day === 2 && !game.towels && game.customers.some((c) => c.at === 'chair' && c.services[c.done] === 'shave')) {
    s = 'GRAB A TOWEL, THEN SHAVE';
  }
  if (s) {
    R(0, 300, W, 17, INK);
    txt(s, W / 2, 305, blink() ? YEL : WHITE);
  }
}

// ---- full-screen cards ----

function panel(y: number, h: number) {
  R(8, y - 2, W - 16, h + 4, INK);
  R(10, y, W - 20, h, '#e8b020');
  R(12, y + 2, W - 24, h - 4, '#241a3c');
}

const CARDS: Record<number, [string, string[]]> = {
  1: ['GRAND OPENING', ['TAP A CUSTOMER TO SEAT', 'THEM. TAP THEIR CHAIR', 'TO CUT, THEN AGAIN', 'TO GET PAID.', '', 'SWEEP UP BEFORE THE', 'NEXT ONE SITS DOWN.']],
  2: ['HOT SHAVES', ['A SHAVE NEEDS A HOT', 'TOWEL. TAP THE TOWELS,', 'THEN TAP THE CHAIR.', '', 'TAPS LINE UP, SO PLAN', 'AHEAD!']],
  3: ['SUDS DAY', ['SOME FOLKS NEED A WASH', 'FIRST. THEY USE THE', 'SINK, THEN TAP IT AGAIN', 'TO MOVE THEM BACK.', '', 'SAME JOB TWICE IN A', 'ROW EARNS A COMBO.']],
};

const SHOP_Y = 66;
const SHOP_H = 36;

function screens() {
  if (game.phase === 'play') return;
  R(0, 0, W, H, 'rgba(18,10,36,0.82)');
  const tapText = (s: string, y: number) => { if (game.phaseT > 0.5 && blink()) txt(s, W / 2, y, YEL); };
  if (game.phase === 'title') {
    pole(18, 62, 84);
    pole(W - 26, 62, 84);
    txt('CLIPPER', W / 2, 70, WHITE, 3);
    txt('RUSH', W / 2, 98, YEL, 5);
    txt('A BARBERSHOP', W / 2, 146, PINK);
    txt('IN A HURRY', W / 2, 157, PINK);
    txt('CUT. SHAVE. WASH.', W / 2, 190, WHITE);
    txt('SWEEP. REPEAT.', W / 2, 202, WHITE);
    tapText(game.day > 1 ? `TAP FOR DAY ${game.day}` : 'TAP TO OPEN UP', 240);
  } else if (game.phase === 'card') {
    const [title, lines] = CARDS[game.day] ?? ['ANOTHER BUSY DAY', ['THE LINE IS GETTING', 'LONGER AND THE FOLKS', 'ARE LESS PATIENT.']];
    panel(48, 204);
    txt(`DAY ${game.day}`, W / 2, 60, YEL, 2);
    txt(title, W / 2, 82, PINK);
    lines.forEach((l, i) => txt(l, W / 2, 102 + i * 12, WHITE));
    txt(`GOAL $${game.goal}`, W / 2, 202, GREEN, 2);
    tapText('TAP TO OPEN', 232);
  } else if (game.phase === 'result') {
    panel(70, 170);
    txt(game.won ? 'GREAT DAY!' : game.hearts <= 0 ? 'WALKOUTS!' : 'SHORT TODAY', W / 2, 86, game.won ? GREEN : PINK, 2);
    txt(`EARNED $${game.earned}`, W / 2, 120, WHITE);
    txt(`GOAL $${game.goal}`, W / 2, 134, WHITE);
    txt(`HAPPY CUSTOMERS ${game.served}`, W / 2, 148, WHITE);
    if (game.won) txt(`BANK $${game.bank}`, W / 2, 174, YEL, 2);
    else { txt('THE BANK KEEPS YOUR', W / 2, 172, BLUE); txt('SAVINGS. TRY AGAIN!', W / 2, 184, BLUE); }
    tapText(game.won ? 'TAP TO GO SHOPPING' : 'TAP TO RETRY', 218);
  } else {
    txt('UPGRADES', W / 2, 26, YEL, 2);
    txt(`BANK $${game.bank}`, W / 2, 48, GREEN);
    UPGRADES.forEach((u, i) => {
      const y = SHOP_Y + i * SHOP_H;
      const owned = game.ups.has(u.id);
      const can = game.bank >= u.cost;
      box(12, y, W - 24, SHOP_H - 6, owned ? ['#04502e', '#0a6a3a', '#22c466'] : can ? ['#3a1a5a', '#6a3a9a', '#c8a0f0'] : ['#2a2a38', '#3f3f52', '#7a7a92']);
      txt(u.name, 18, y + 5, WHITE, 1, 0);
      txt(u.desc, 18, y + 17, BLUE, 1, 0);
      txt(owned ? 'OWNED' : `$${u.cost}`, W - 18, y + 17, owned ? GREEN : YEL, 1, 2);
    });
    box(40, 260, 100, 22, ['#a07010', '#e8b020', '#ffe880']);
    txt(`START DAY ${game.day}`, W / 2, 268, INK, 1, 1, false);
  }
}

let paused = false;

function draw() {
  ctx.imageSmoothingEnabled = false;
  room();
  pole(2, 34, 44);
  for (let i = 0; i < 3; i++) {
    if (i < game.chairCount) mirror(i);
    chair(i);
  }
  sink();
  towelStation();

  // Paint back-to-front by height on the floor.
  const layers: [number, () => void][] = game.customers.map((c) => [c.y, () => customer(c)]);
  for (let i = 0; i < game.chairCount; i++) {
    layers.push([CHAIRS[i].y + 0.5, () => chairFront(i)]);
    if (game.mess[i]) layers.push([CHAIRS[i].y + 1, () => mess(i)]);
  }
  layers.push([game.barber.y, barber]);
  layers.sort((a, b) => a[0] - b[0]);
  for (const [, f] of layers) f();

  for (const c of game.customers) bubble(c);
  markers();
  for (const f of game.floats) {
    const half = f.text.length * 3;
    txt(f.text, Math.max(half + 2, Math.min(W - half - 2, f.x)), f.y - f.t * 14, f.color === 'money' ? GREEN : f.color === 'bad' ? PINK : YEL);
  }
  hud();
  hint();
  screens();
  if (paused) {
    R(0, 0, W, H, 'rgba(18,10,36,0.9)');
    txt('PAUSED', W / 2, 130, YEL, 3);
    txt('TAP TO CARRY ON', W / 2, 170, WHITE);
  }
  out.imageSmoothingEnabled = false;
  out.drawImage(px, 0, 0, W * k, H * k);
}

// ---- input ----

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  sound.unlock();
  const r = canvas.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * W;
  const y = ((e.clientY - r.top) / r.height) * H;
  if (paused) {
    paused = false;
    return;
  }
  if (game.phase === 'shop') {
    const i = Math.floor((y - SHOP_Y) / SHOP_H);
    if (i >= 0 && i < UPGRADES.length) game.buy(UPGRADES[i].id);
    else if (y >= 252 && y <= 292) game.next();
    return;
  }
  if (game.phase !== 'play') {
    game.next();
    return;
  }
  if (y >= 222) {
    const i = BENCH.findIndex((b) => Math.abs(b.x - x) <= 21);
    if (i >= 0) game.tapBench(i);
  } else if (y >= 164) {
    if (x < 66) game.tapStation('sink');
    else if (x > 114) game.tapStation('towels');
  } else if (y >= 40) {
    const i = CHAIRS.findIndex((c) => Math.abs(c.x - x) <= 28);
    if (i >= 0) game.tapStation('chair', i);
  }
});
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.phase === 'play') paused = true;
});

el('pause').addEventListener('click', () => {
  if (game.phase === 'play') paused = !paused;
});
el('mute').addEventListener('click', () => {
  sound.unlock();
  sound.toggle();
  renderBar();
});
function renderBar() {
  el('mute').textContent = sound.muted ? '🔇' : '🔊';
}
renderBar();

let prev = performance.now();
function frame(now: number) {
  const dt = (now - prev) / 1000;
  prev = now;
  if (!paused) game.update(dt);
  sound.music(game.phase === 'play' && !paused);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

if (import.meta.env.DEV) (window as unknown as { __game: BarberGame }).__game = game;
