import { WORDS, type Word } from './words.ts';

export const COLS = 8;
export const ROWS = 9;

export type Dir = 'A' | 'D';

/** One word in the puzzle. Its clue tile is at (cr, cc); the letters follow to the right (A) or down (D). */
export interface Entry {
  id: number;
  word: string;
  clue: string;
  pic: string;
  dir: Dir;
  cr: number;
  cc: number;
}

export function entryCells(e: Entry): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < e.word.length; i++) out.push(e.dir === 'A' ? [e.cr, e.cc + 1 + i] : [e.cr + 1 + i, e.cc]);
  return out;
}

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface GCell {
  kind: 'empty' | 'clue' | 'letter';
  ch: string;
  a: number; // entry id running across through this letter (-1 none)
  d: number;
  clueA: boolean; // this clue tile starts an across word
  clueD: boolean;
}

function blank(): GCell[][] {
  return Array.from({ length: ROWS }, () => Array.from({ length: COLS }, () => ({ kind: 'empty', ch: '', a: -1, d: -1, clueA: false, clueD: false }) as GCell));
}

interface Cand {
  w: Word;
  dir: Dir;
  cr: number;
  cc: number;
  score: number;
  cross: number;
}

function tryFit(g: GCell[][], w: Word, dir: Dir, cr: number, cc: number): number {
  // returns the number of crossings, or -1 if the word does not fit
  const n = w.word.length;
  const dr = dir === 'A' ? 0 : 1;
  const dc = dir === 'A' ? 1 : 0;
  const er = cr + dr * n;
  const ec = cc + dc * n;
  if (er >= ROWS || ec >= COLS) return -1;
  const clue = g[cr][cc];
  if (clue.kind === 'letter') return -1;
  if (dir === 'A' ? clue.clueA : clue.clueD) return -1;
  let cross = 0;
  for (let i = 1; i <= n; i++) {
    const r = cr + dr * i;
    const c = cc + dc * i;
    const cell = g[r][c];
    const ch = w.word[i - 1];
    if (cell.kind === 'clue') return -1;
    if (cell.kind === 'letter') {
      if (cell.ch !== ch) return -1;
      if ((dir === 'A' ? cell.a : cell.d) >= 0) return -1; // already running this way
      cross++;
    } else {
      // a brand new letter must not touch other letters sideways
      const pr = dir === 'A' ? 1 : 0;
      const pc = dir === 'A' ? 0 : 1;
      for (const s of [-1, 1]) {
        const rr = r + pr * s;
        const cc2 = c + pc * s;
        if (rr >= 0 && rr < ROWS && cc2 >= 0 && cc2 < COLS && g[rr][cc2].kind === 'letter') return -1;
      }
    }
  }
  // the cell after the last letter must not be a letter (it would extend the word)
  if (er < ROWS && ec < COLS && g[er][ec].kind === 'letter') {
    // (er, ec) is the cell right after the last letter: last letter is at index n
  }
  const ar = cr + dr * (n + 1);
  const ac = cc + dc * (n + 1);
  if (ar < ROWS && ac < COLS && g[ar][ac].kind === 'letter') return -1;
  return cross;
}

function place(g: GCell[][], entries: Entry[], c: Cand) {
  const id = entries.length;
  const e: Entry = { id, word: c.w.word, clue: c.w.clue, pic: c.w.pic, dir: c.dir, cr: c.cr, cc: c.cc };
  entries.push(e);
  const clue = g[c.cr][c.cc];
  clue.kind = 'clue';
  if (c.dir === 'A') clue.clueA = true;
  else clue.clueD = true;
  entryCells(e).forEach(([r, col], i) => {
    const cell = g[r][col];
    cell.kind = 'letter';
    cell.ch = e.word[i];
    if (c.dir === 'A') cell.a = id;
    else cell.d = id;
  });
}

function build(rand: () => number): { entries: Entry[]; letters: number } {
  const g = blank();
  const entries: Entry[] = [];
  const used = new Set<string>();
  for (let step = 0; step < 24; step++) {
    const cands: Cand[] = [];
    // sample words so each step stays quick
    const pool = WORDS.filter((w) => !used.has(w.word) && rand() < 0.45);
    for (const w of pool) {
      for (const dir of ['A', 'D'] as Dir[]) {
        for (let cr = 0; cr < ROWS; cr++) {
          for (let cc = 0; cc < COLS; cc++) {
            const cross = tryFit(g, w, dir, cr, cc);
            if (cross < 0) continue;
            if (entries.length > 0 && cross === 0) continue;
            let score = cross * 12 + w.word.length * 1.5 + rand() * 5;
            if (dir === 'A' && cc === 0) score += 6; // clue tiles down the left edge
            if (dir === 'D' && cr === 0) score += 6; // and along the top
            if (g[cr][cc].kind === 'clue') score += 3; // share a clue tile
            if (w.pic) score += 2;
            cands.push({ w, dir, cr, cc, score, cross });
          }
        }
      }
    }
    if (!cands.length) break;
    cands.sort((a, b) => b.score - a.score);
    const pick = cands[Math.floor(rand() * Math.min(3, cands.length))];
    place(g, entries, pick);
    used.add(pick.w.word);
  }
  let letters = 0;
  for (const row of g) for (const c of row) if (c.kind === 'letter') letters++;
  return { entries, letters };
}

/** Make a puzzle: try a number of random builds and keep the fullest one. */
export function generate(seed: number): Entry[] {
  const rand = mulberry32(seed);
  let best: { entries: Entry[]; letters: number } | null = null;
  for (let i = 0; i < 40; i++) {
    const r = build(rand);
    if (!best || r.letters > best.letters) best = r;
    if (best.letters >= 36 && best.entries.length >= 11) break;
  }
  return best!.entries;
}
