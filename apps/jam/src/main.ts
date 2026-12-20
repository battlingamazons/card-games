import './style.css';
import { Board, COLORS, DC, DR, generate, hint, vertical, type Car } from './engine.ts';
import { Sound } from './sound.ts';

const app = document.querySelector<HTMLDivElement>('#app')!;
const sound = new Sound();
const SAVE = 'gridlock-save-v1';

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

let level = save.level;
let board: Board = generate(level);
let honks = 0;
let won = false;
let menu = false;
let cell = 60;
const els = new Map<number, HTMLElement>();

// ---- car pictures: drawn facing right (the front is the right-hand end) ----
const PALETTE: [string, string, string][] = [
  ['#e53e3e', '#9b2c2c', '#fc8181'],
  ['#3182ce', '#2a4365', '#63b3ed'],
  ['#38a169', '#22543d', '#68d391'],
  ['#ecc94b', '#975a16', '#faf089'],
  ['#ed8936', '#9c4221', '#fbd38d'],
  ['#805ad5', '#44337a', '#b794f4'],
  ['#ed64a6', '#97266d', '#fbb6ce'],
  ['#38b2ac', '#234e52', '#81e6d9'],
];

function carSvg(len: number, color: number): string {
  const [body, dark, light] = PALETTE[color % COLORS];
  const W = len * 100;
  const wheels = (xs: number[]) => xs.map((x) => `<rect x="${x}" y="6" width="34" height="14" rx="5" fill="#16191f"/><rect x="${x}" y="80" width="34" height="14" rx="5" fill="#16191f"/>`).join('');
  const lights = `<circle cx="${W - 10}" cy="26" r="7" fill="#fff3a8"/><circle cx="${W - 10}" cy="74" r="7" fill="#fff3a8"/><rect x="4" y="22" width="6" height="14" rx="3" fill="#ff5a5a"/><rect x="4" y="64" width="6" height="14" rx="3" fill="#ff5a5a"/>`;
  const chevron = `<path d="M${W - 52} 36 L${W - 30} 50 L${W - 52} 64" stroke="#fff" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="0.95"/>`;
  if (len === 2) {
    return `<svg viewBox="0 0 ${W} 100" preserveAspectRatio="none">${wheels([30, 138])}
      <rect x="6" y="12" width="${W - 12}" height="76" rx="24" fill="${body}"/>
      <rect x="6" y="12" width="${W - 12}" height="30" rx="20" fill="${light}" opacity="0.35"/>
      <rect x="52" y="22" width="78" height="56" rx="14" fill="${dark}"/>
      <rect x="60" y="28" width="62" height="44" rx="10" fill="${body}"/>
      <path d="M130 24 L150 30 L150 70 L130 76 Z" fill="#bfe3ff" opacity="0.9"/>
      <path d="M52 26 L40 32 L40 68 L52 74 Z" fill="#9ec9ee" opacity="0.8"/>
      ${lights}${chevron}</svg>`;
  }
  // truck: cargo box behind, cab in front
  return `<svg viewBox="0 0 ${W} 100" preserveAspectRatio="none">${wheels([36, 118, 236])}
      <rect x="6" y="12" width="196" height="76" rx="12" fill="#eef2f7"/>
      <rect x="6" y="12" width="196" height="16" rx="8" fill="${body}"/>
      <rect x="6" y="72" width="196" height="16" rx="8" fill="${body}"/>
      <rect x="196" y="16" width="${W - 202}" height="68" rx="20" fill="${body}"/>
      <rect x="196" y="16" width="${W - 202}" height="26" rx="14" fill="${light}" opacity="0.35"/>
      <path d="M${W - 70} 26 L${W - 50} 32 L${W - 50} 68 L${W - 70} 74 Z" fill="#bfe3ff" opacity="0.9"/>
      <circle cx="${W - 10}" cy="26" r="7" fill="#fff3a8"/><circle cx="${W - 10}" cy="74" r="7" fill="#fff3a8"/>
      <rect x="4" y="22" width="6" height="14" rx="3" fill="#ff5a5a"/><rect x="4" y="64" width="6" height="14" rx="3" fill="#ff5a5a"/>
      ${chevron}</svg>`;
}

const ANGLE = { R: 0, D: 90, L: 180, U: -90 } as const;

// ---- sizing ----
function resize() {
  const w = document.documentElement.clientWidth;
  const h = document.documentElement.clientHeight;
  cell = Math.max(30, Math.floor(Math.min((w - 28) / board.cols, (h - 190) / board.rows, 120)));
  const r = document.documentElement.style;
  r.setProperty('--cell', `${cell}px`);
  r.setProperty('--bw', `${cell * board.cols}px`);
  r.setProperty('--bh', `${cell * board.rows}px`);
  placeAll();
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);
document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
document.addEventListener('contextmenu', (e) => e.preventDefault());

function posOf(car: Car, extraR = 0, extraC = 0) {
  // the element is len*cell wide and one cell tall, rotated about its centre
  const cx = (car.c + (vertical(car.dir) ? 0.5 : car.len / 2) + extraC) * cell;
  const cy = (car.r + (vertical(car.dir) ? car.len / 2 : 0.5) + extraR) * cell;
  return `translate(${cx - (car.len * cell) / 2}px, ${cy - cell / 2}px)`;
}

function placeAll() {
  for (const car of board.cars) {
    const e = els.get(car.id);
    if (!e) continue;
    e.style.width = `${car.len * cell}px`;
    e.style.height = `${cell}px`;
    e.style.transition = 'none';
    e.style.transform = posOf(car);
    (e.firstElementChild as HTMLElement).style.transform = `rotate(${ANGLE[car.dir]}deg)`;
  }
}

// ---- the page ----
function shell() {
  const stars = save.stars[level] ?? 0;
  app.innerHTML = `
    <div class="frame">
      <header>
        <div class="lvl"><b>Level ${level}</b><small>${stars ? '⭐'.repeat(stars) : 'Tap a car to drive it out'}</small></div>
        <button class="ibtn" data-act="hint" aria-label="Hint">💡</button>
        <button class="ibtn" data-act="restart" aria-label="Start this level again">↻</button>
        <button class="ibtn" data-act="menu" aria-label="Menu">☰</button>
      </header>
      <div class="board" id="board"></div>
      <div class="foot"><span class="honks">🚨 Honks: <b id="honks">${honks}</b></span><span class="tip" id="tip">${board.cars.length} cars left</span></div>
    </div>
    <div id="overlay"></div>`;
}

function buildBoard() {
  els.clear();
  const host = document.querySelector<HTMLElement>('#board')!;
  host.innerHTML = '';
  for (const car of board.cars) {
    const e = document.createElement('div');
    e.className = 'car';
    e.dataset.id = String(car.id);
    e.innerHTML = `<div class="rot">${carSvg(car.len, car.color)}</div>`;
    host.appendChild(e);
    els.set(car.id, e);
  }
  resize();
}

function overlay() {
  const o = document.querySelector<HTMLElement>('#overlay')!;
  if (won) {
    const s = starsFor(honks);
    o.innerHTML = `<div class="veil"><div class="dialog">
      <div class="stars">${[1, 2, 3].map((i) => `<span class="${i <= s ? '' : 'off'}">⭐</span>`).join('')}</div>
      <h2>Traffic cleared!</h2>
      <p>${honks === 0 ? 'Not a single honk!' : `${honks} honk${honks > 1 ? 's' : ''}`}</p>
      <button class="btn go" data-act="next">Next level</button>
      <button class="btn alt" data-act="again">Play this level again</button>
    </div></div>`;
  } else if (menu) {
    o.innerHTML = `<div class="veil"><div class="dialog">
      <h2>Menu</h2>
      <button class="btn alt" data-act="sound">${sound.muted ? '🔇 Sound is off' : '🔊 Sound is on'}</button>
      <button class="btn alt" data-act="reset">Start over at level 1</button>
      <button class="btn go" data-act="close">Back to the game</button>
    </div></div>`;
  } else o.innerHTML = '';
}

const starsFor = (h: number) => (h === 0 ? 3 : h <= 2 ? 2 : 1);

function startLevel(n: number) {
  level = n;
  save.level = n;
  persist();
  board = generate(n);
  honks = 0;
  won = false;
  shell();
  buildBoard();
  overlay();
}

function setTip() {
  const t = document.querySelector('#tip');
  if (t) t.textContent = board.cars.length === 1 ? '1 car left' : `${board.cars.length} cars left`;
}

function clearHints() {
  for (const e of els.values()) e.classList.remove('hint', 'block');
}

function tapCar(id: number) {
  const car = board.cars.find((c) => c.id === id);
  const e = els.get(id);
  if (!car || !e || won) return;
  sound.unlock();
  clearHints();
  const blocker = board.blocker(car);
  if (blocker) {
    honks++;
    document.querySelector('#honks')!.textContent = String(honks);
    sound.honk();
    e.classList.remove('bump');
    void e.offsetWidth;
    e.classList.add('bump');
    const b = els.get(blocker.id);
    b?.classList.add('block');
    setTimeout(() => b?.classList.remove('block'), 700);
    return;
  }
  const dist = board.exitDistance(car);
  board.remove(car);
  els.delete(id);
  sound.vroom();
  e.style.pointerEvents = 'none';
  e.style.transition = `transform ${0.22 + dist * 0.07}s cubic-bezier(0.5, 0, 0.9, 0.6)`;
  e.style.transform = posOf(car, DR[car.dir] * dist, DC[car.dir] * dist);
  setTimeout(() => e.remove(), (0.22 + dist * 0.07) * 1000 + 80);
  setTip();
  if (board.cars.length === 0) {
    won = true;
    const s = starsFor(honks);
    save.stars[level] = Math.max(save.stars[level] ?? 0, s);
    save.level = level + 1;
    persist();
    setTimeout(() => {
      sound.win();
      overlay();
    }, (0.22 + dist * 0.07) * 1000 + 250);
  }
}

app.addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  const act = t.closest<HTMLElement>('[data-act]')?.dataset.act;
  if (act) {
    sound.unlock();
    if (act === 'hint') {
      clearHints();
      const h = hint(board);
      if (h) els.get(h.id)?.classList.add('hint');
      sound.tap();
    } else if (act === 'restart' || act === 'again') startLevel(level);
    else if (act === 'next') startLevel(level + 1);
    else if (act === 'menu') {
      menu = true;
      overlay();
    } else if (act === 'close') {
      menu = false;
      overlay();
    } else if (act === 'sound') {
      sound.toggle();
      overlay();
    } else if (act === 'reset') {
      menu = false;
      save = { level: 1, stars: {} };
      startLevel(1);
    }
    return;
  }
  const carEl = t.closest<HTMLElement>('.car');
  if (carEl) tapCar(Number(carEl.dataset.id));
});

startLevel(level);
(window as unknown as { __jam: () => Board }).__jam = () => board;
