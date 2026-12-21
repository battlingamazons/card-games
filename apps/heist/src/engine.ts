// Heist Night engine: no drawing in here, so it can be tested on its own.
// Turn based. Each turn you step one tile (or wait), then every guard steps along its patrol.
// A guard's flashlight lights the tile it stands on plus up to RANGE tiles straight ahead (walls stop it).
// A tile is unsafe to step onto if it is lit now OR will be lit after the guards move, so the whole
// puzzle is visible: nothing is a guess.

export const W = 7;
export const H = 11;
export const PERIOD = 24; // every patrol length (2..5 tiles) divides this
export const RANGE = 3;

export type Pt = [number, number];

export interface Guard {
  path: Pt[]; // straight line of floor tiles; the guard walks it there and back
  phase: number;
}

export interface Level {
  n: number;
  walls: boolean[]; // index y*W+x
  start: Pt; // the van: you begin and finish here
  gems: Pt[];
  guards: Guard[];
  par: number; // fewest turns to steal everything and get back
  lit: Uint8Array[]; // lit[t][idx] for t in 0..PERIOD-1: tiles lit while the clock is at t
}

export const idx = (x: number, y: number) => y * W + x;
export const DIRS: Pt[] = [
  [0, 0], // wait
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** where a guard stands (and which way it will step next) at clock t */
export function guardAt(g: Guard, t: number): { x: number; y: number; dx: number; dy: number } {
  const n = g.path.length;
  const P = 2 * (n - 1);
  const at = (u: number) => {
    const k = ((u % P) + P) % P;
    return g.path[k < n ? k : P - k];
  };
  const a = at(t + g.phase);
  const b = at(t + g.phase + 1);
  return { x: a[0], y: a[1], dx: Math.sign(b[0] - a[0]), dy: Math.sign(b[1] - a[1]) };
}

function computeLit(walls: boolean[], guards: Guard[]): Uint8Array[] {
  const out: Uint8Array[] = [];
  for (let t = 0; t < PERIOD; t++) {
    const m = new Uint8Array(W * H);
    for (const g of guards) {
      const s = guardAt(g, t);
      m[idx(s.x, s.y)] = 1;
      let x = s.x;
      let y = s.y;
      for (let r = 0; r < RANGE; r++) {
        x += s.dx;
        y += s.dy;
        if (x < 0 || y < 0 || x >= W || y >= H || walls[idx(x, y)]) break;
        m[idx(x, y)] = 1;
      }
    }
    out.push(m);
  }
  return out;
}

/** is stepping onto (x,y) at clock t (ending at t+1) safe? */
export function safeStep(lv: Pick<Level, 'lit'>, x: number, y: number, t: number): boolean {
  const i = idx(x, y);
  return !lv.lit[t % PERIOD][i] && !lv.lit[(t + 1) % PERIOD][i];
}

/** breadth-first search over (clock, position, gems taken): the fewest turns, or -1 if impossible */
export function solve(lv: Pick<Level, 'walls' | 'start' | 'gems' | 'lit'>): number {
  const G = lv.gems.length;
  const full = (1 << G) - 1;
  const gemAt = new Map<number, number>();
  lv.gems.forEach((g, i) => gemAt.set(idx(g[0], g[1]), i));
  const M = 1 << G;
  const key = (t: number, i: number, m: number) => (t * W * H + i) * M + m;
  const seen = new Uint8Array(PERIOD * W * H * M);
  const s0 = idx(lv.start[0], lv.start[1]);
  if (lv.lit[0][s0]) return -1;
  let frontier: number[] = [key(0, s0, 0)];
  seen[frontier[0]] = 1;
  for (let steps = 0; frontier.length && steps < 400; steps++) {
    const next: number[] = [];
    for (const k of frontier) {
      const m = k % M;
      const rest = (k - m) / M;
      const i = rest % (W * H);
      const t = (rest - i) / (W * H);
      const x = i % W;
      const y = (i - x) / W;
      for (const d of DIRS) {
        const nx = x + d[0];
        const ny = y + d[1];
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const ni = idx(nx, ny);
        if (lv.walls[ni]) continue;
        if (lv.lit[t][ni] || lv.lit[(t + 1) % PERIOD][ni]) continue;
        let nm = m;
        const gi = gemAt.get(ni);
        if (gi !== undefined) nm |= 1 << gi;
        if (nm === full && ni === s0) return steps + 1;
        const nk = key((t + 1) % PERIOD, ni, nm);
        if (!seen[nk]) {
          seen[nk] = 1;
          next.push(nk);
        }
      }
    }
    frontier = next;
  }
  return -1;
}

export const guardCount = (n: number) => Math.min(1 + Math.floor(n / 2), 6);
export const gemCount = (n: number) => (n <= 2 ? 1 : n <= 5 ? 2 : 3);

function floorDistances(walls: boolean[], from: Pt): number[] {
  const dist = new Array<number>(W * H).fill(-1);
  const q: Pt[] = [from];
  dist[idx(from[0], from[1])] = 0;
  for (let h = 0; h < q.length; h++) {
    const [x, y] = q[h];
    for (const d of DIRS.slice(1)) {
      const nx = x + d[0];
      const ny = y + d[1];
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const i = idx(nx, ny);
      if (walls[i] || dist[i] >= 0) continue;
      dist[i] = dist[idx(x, y)] + 1;
      q.push([nx, ny]);
    }
  }
  return dist;
}

function attempt(n: number, seed: number, guardsWanted: number): Omit<Level, 'par' | 'lit'> | null {
  const rnd = mulberry32(n * 9973 + seed * 7919 + 17);
  const ri = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1)); // inclusive
  const start: Pt = [3, H - 1];
  const walls = new Array<boolean>(W * H).fill(false);
  const nearStart = (x: number, y: number) => Math.abs(x - start[0]) <= 1 && Math.abs(y - start[1]) <= 1;
  // scatter wall blocks (single, 2 wide or 2 tall)
  const blocks = ri(7, 10);
  for (let b = 0; b < blocks; b++) {
    const x = ri(0, W - 1);
    const y = ri(0, H - 2);
    const horiz = rnd() < 0.5;
    const len = rnd() < 0.35 ? 1 : 2;
    for (let k = 0; k < len; k++) {
      const wx = x + (horiz ? k : 0);
      const wy = y + (horiz ? 0 : k);
      if (wx >= W || wy >= H || nearStart(wx, wy)) continue;
      walls[idx(wx, wy)] = true;
    }
  }
  const dist = floorDistances(walls, start);
  // reject if the open floor is cut into pieces or too cramped
  let open = 0;
  let reach = 0;
  for (let i = 0; i < W * H; i++) {
    if (!walls[i]) open++;
    if (dist[i] >= 0) reach++;
  }
  if (open !== reach || open < 48) return null;

  // diamonds: far from the van and from each other
  const gems: Pt[] = [];
  const gc = gemCount(n);
  for (let tries = 0; tries < 60 && gems.length < gc; tries++) {
    const x = ri(0, W - 1);
    const y = ri(0, H - 1);
    const i = idx(x, y);
    if (walls[i] || dist[i] < 5) continue;
    if (gems.some((g) => Math.abs(g[0] - x) + Math.abs(g[1] - y) < 4)) continue;
    gems.push([x, y]);
  }
  if (gems.length < gc) return null;

  // guards: straight patrols of 2..5 floor tiles
  const guards: Guard[] = [];
  for (let tries = 0; tries < 80 && guards.length < guardsWanted; tries++) {
    const horiz = rnd() < 0.5;
    const len = ri(2, 5);
    const x0 = ri(0, W - 1);
    const y0 = ri(0, H - 2);
    const path: Pt[] = [];
    for (let k = 0; k < len; k++) {
      const x = x0 + (horiz ? k : 0);
      const y = y0 + (horiz ? 0 : k);
      if (x >= W || y >= H || walls[idx(x, y)] || nearStart(x, y)) break;
      path.push([x, y]);
    }
    if (path.length < 2) continue;
    if (path.some(([x, y]) => gems.some((g) => g[0] === x && g[1] === y))) continue;
    if (rnd() < 0.5) path.reverse();
    // guards on the same line would look like one: skip near-duplicates
    if (guards.some((g) => g.path.some((p) => path.some((q) => p[0] === q[0] && p[1] === q[1])))) continue;
    guards.push({ path, phase: ri(0, PERIOD - 1) });
  }
  if (guards.length < guardsWanted - (n > 3 ? 1 : 0)) return null;
  return { n, walls, start, gems, guards };
}

const cache = new Map<number, Level>();

/** the same level number always gives the same level (and it can always be beaten) */
export function levelFor(n: number): Level {
  const hit = cache.get(n);
  if (hit) return hit;
  let best: Level | null = null;
  for (let seed = 0; seed < 600; seed++) {
    const want = guardCount(n) - (seed > 300 ? 1 : 0);
    const base = attempt(n, seed, want);
    if (!base) continue;
    const lit = computeLit(base.walls, base.guards);
    const par = solve({ ...base, lit });
    if (par < 0) continue;
    // does the guard patrol actually matter? compare to the same level with no guards
    const calm = solve({ ...base, lit: computeLit(base.walls, []) });
    const lv: Level = { ...base, par, lit };
    if (n <= 4 && par > 14 + 6 * n && seed < 400) continue; // keep the early levels short
    best = lv;
    if (n === 1 || par > calm + 1 || seed > 150) break;
  }
  if (!best) throw new Error('no level for ' + n);
  cache.set(n, best);
  return best;
}

export function starsFor(par: number, moves: number): number {
  if (moves <= par + 2) return 3;
  if (moves <= par + 7) return 2;
  return 1;
}
