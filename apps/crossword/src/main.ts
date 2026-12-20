import './style.css';
import { COLS, ROWS, entryCells, type Entry } from './gen.ts';
import { Game, key, RACK } from './engine.ts';
import { Sound } from './sound.ts';

const app = document.querySelector<HTMLDivElement>('#app')!;
const game = new Game();
const sound = new Sound();

// ---- screen state (not saved) ----
let selEntries: Entry[] = []; // words whose clue is showing
let selCell: string | null = null; // a board square picked, waiting for a tile
let selSlot: number | null = null; // a rack tile picked, waiting for a square
let busy = false; // while a check is being shown
let menu = false;
let confirmNew = false;
let bubble = game.message;
let showing = new Map<string, { cls: string; ch?: string }>(); // temporary looks for squares (flashes)

// ---- sizing: every size is worked out from the screen so it fits any iPad ----
function resize() {
  const w = window.innerWidth;
  const h = document.documentElement.clientHeight;
  const landscape = w > h * 1.05;
  let cell: number;
  let tile: number;
  if (landscape) {
    cell = Math.min((h - 44) / ROWS, (w - 460) / COLS);
    const panelW = w - cell * COLS - 72;
    tile = Math.min(cell * 0.98, (panelW - 4 * 10) / RACK);
  } else {
    cell = Math.min((w - 20) / COLS, (h - 276) / (ROWS + 0.95));
    tile = Math.min(cell * 0.95, (w - 40 - 4 * 10) / RACK);
  }
  const r = document.documentElement.style;
  r.setProperty('--cell', `${Math.floor(cell)}px`);
  r.setProperty('--tile', `${Math.floor(tile)}px`);
  app.classList.toggle('land', landscape);
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);
document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
document.addEventListener('contextmenu', (e) => e.preventDefault());
resize();

// ---- drawing ----

function arrow(dir: 'A' | 'D') {
  return `<i class="arr ${dir === 'A' ? 'right' : 'down'}">${dir === 'A' ? '▶' : '▼'}</i>`;
}

function clueFace(es: Entry[]): string {
  const part = (e: Entry) => {
    const long = !e.pic && Math.max(...e.clue.split(' ').map((w) => w.length)) >= 8;
    return `<span class="cl ${e.pic ? 'pic' : ''} ${long ? 'long' : ''}" data-e="${e.id}">${e.pic ? e.pic : e.clue}${arrow(e.dir)}</span>`;
  };
  return `<div class="clue ${es.length > 1 ? 'two' : ''}">${es.map(part).join('')}</div>`;
}

function render() {
  const hl = new Set<string>();
  for (const e of selEntries) for (const [r, c] of entryCells(e)) hl.add(`${r},${c}`);

  let cells = '';
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const k = key(r, c);
      const clue = game.clueAt.get(k);
      if (clue) {
        const on = clue.some((e) => selEntries.includes(e)) ? ' on' : '';
        cells += `<div class="cell tile${on}" data-clue="${k}">${clueFace(clue)}</div>`;
      } else if (game.sol.has(k)) {
        const fillKind = game.fill.get(k);
        const pend = game.pending.get(k);
        const temp = showing.get(k);
        let ch = '';
        let cls = 'letter';
        if (fillKind) {
          ch = game.sol.get(k)!;
          cls += ` ${fillKind}`;
        } else if (temp?.ch) {
          ch = temp.ch;
        } else if (pend !== undefined) {
          ch = game.rack[pend]!;
          cls += ' pending';
        }
        if (temp) cls += ` ${temp.cls}`;
        if (hl.has(k)) cls += ' hl';
        if (selCell === k) cls += ' sel';
        cells += `<button class="cell ${cls}" data-cell="${k}" aria-label="square">${ch}</button>`;
      } else {
        cells += `<div class="cell block"></div>`;
      }
    }
  }

  const rack = game.rack
    .map((ch, i) => {
      const placed = game.slotPlaced(i);
      if (!ch) return `<div class="slot empty"></div>`;
      return `<div class="slot"><button class="rt ${selSlot === i ? 'sel' : ''} ${placed ? 'used' : ''}" data-slot="${i}">${placed ? '' : ch}</button></div>`;
    })
    .join('');

  const clueLines = selEntries.length
    ? selEntries
        .map((e) => {
          const len = e.word.length;
          const dir = e.dir === 'A' ? '→ across' : '↓ down';
          return e.pic
            ? `<div class="cline"><span class="big">${e.pic}</span><span>Picture clue · ${len} letters · ${dir}</span></div>`
            : `<div class="cline"><span>${e.clue}</span><small>${len} letters · ${dir}</small></div>`;
        })
        .join('')
    : `<div class="cline hint">Tap a square or a clue to read it here.</div>`;

  const anyPending = game.pending.size > 0;
  app.innerHTML = `
    <div class="frame">
      <header>
        <div class="score">Score <b>${game.score}</b><small>Puzzle ${game.puzzleNo}</small></div>
        <div class="comp"><span class="bot">🤖</span><span class="say">${bubble}</span></div>
        <button class="menu-btn" data-act="menu" aria-label="Menu">☰</button>
      </header>
      <main class="board" style="--cols:${COLS}">${cells}</main>
      <section class="panel">
        <div class="clues ${selEntries.length > 1 ? 'two' : ''}">${clueLines}</div>
        <div class="rack">${rack}</div>
        <div class="buttons">
          <button class="btn check" data-act="check" ${anyPending && !busy ? '' : 'disabled'}>Check My Letters</button>
          <button class="btn alt" data-act="shuffle" ${anyPending || busy ? 'disabled' : ''}>Shuffle</button>
        </div>
      </section>
    </div>
    ${
      menu
        ? `<div class="veil"><div class="dialog">
            <h2>Menu</h2>
            <button class="btn alt" data-act="sound">${sound.muted ? '🔇 Sound is off' : '🔊 Sound is on'}</button>
            <button class="btn alt" data-act="newask">New puzzle</button>
            <button class="btn check" data-act="close">Back to the game</button>
          </div></div>`
        : ''
    }
    ${
      confirmNew
        ? `<div class="veil"><div class="dialog">
            <h2>Start a new puzzle?</h2>
            <p>Your score is kept.</p>
            <button class="btn alt" data-act="newno">No, keep going</button>
            <button class="btn check" data-act="newyes">Yes, new puzzle</button>
          </div></div>`
        : ''
    }
    ${
      game.complete && !busy
        ? `<div class="veil"><div class="dialog win">
            <div class="party">🎉</div>
            <h2>Puzzle solved!</h2>
            <p>Your score: <b>${game.score}</b></p>
            <button class="btn check" data-act="next">Next puzzle</button>
          </div></div>`
        : ''
    }`;
}

function say(t: string) {
  bubble = t;
}

// ---- actions ----

function selectWords(es: Entry[]) {
  selEntries = es;
}

function putTile(slot: number, k: string) {
  if (game.place(slot, k)) {
    sound.put();
    selSlot = null;
    selCell = null;
    selectWords(game.wordsAt.get(k) ?? []);
    say('Good. Add more, then tap Check.');
    return true;
  }
  return false;
}

function onCellTap(k: string) {
  if (busy) return;
  sound.unlock();
  if (game.pending.has(k)) {
    game.pickUp(k); // tap a tile you placed to take it back
    sound.tap();
    selSlot = null;
  } else if (selSlot !== null && !game.isFilled(k)) {
    putTile(selSlot, k);
  } else {
    selCell = game.isFilled(k) ? null : k;
    selSlot = null;
    selectWords(game.wordsAt.get(k) ?? []);
    sound.tap();
  }
  render();
}

function onSlotTap(slot: number) {
  if (busy) return;
  sound.unlock();
  if (game.slotPlaced(slot) || !game.rack[slot]) return;
  if (selCell && !game.isFilled(selCell)) {
    putTile(slot, selCell);
  } else {
    selSlot = selSlot === slot ? null : slot;
    sound.tap();
  }
  render();
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function doCheck() {
  if (busy || !game.pending.size) return;
  sound.unlock();
  const letters = new Map<string, string>();
  for (const [k, slot] of game.pending) letters.set(k, game.rack[slot]!);
  const res = game.check();
  busy = true;
  selEntries = [];
  selCell = null;
  selSlot = null;
  showing = new Map();
  for (const k of res.right) showing.set(k, { cls: 'pop' });
  for (const k of res.wrong) showing.set(k, { cls: 'bad', ch: letters.get(k) });
  if (res.right.length) {
    sound.right();
    say(res.wrong.length ? `${res.right.length} right! The others go back.` : `Yes! ${res.right.length} right. +${res.points}`);
  } else {
    sound.wrong();
    say('Not quite. Those go back to your letters.');
  }
  render();
  await sleep(1500);
  showing = new Map();
  if (game.complete) {
    busy = false;
    sound.fanfare();
    say('You did it!');
    render();
    return;
  }
  const filled = game.computerMove();
  if (filled.length) {
    sound.computer();
    say(`I filled in ${filled.length} letter${filled.length > 1 ? 's' : ''} for you!`);
    for (const k of filled) showing.set(k, { cls: 'pop' });
  } else {
    say('Your turn!');
  }
  render();
  await sleep(1100);
  showing = new Map();
  busy = false;
  render();
}

app.addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  const act = t.closest<HTMLElement>('[data-act]')?.dataset.act;
  if (act) {
    sound.unlock();
    if (act === 'check') void doCheck();
    else if (act === 'shuffle') {
      game.shuffleRack();
      selSlot = null;
      sound.tap();
      render();
    } else if (act === 'menu') {
      menu = true;
      render();
    } else if (act === 'close') {
      menu = false;
      render();
    } else if (act === 'sound') {
      sound.toggle();
      render();
    } else if (act === 'newask') {
      menu = false;
      confirmNew = true;
      render();
    } else if (act === 'newno') {
      confirmNew = false;
      render();
    } else if (act === 'newyes') {
      confirmNew = false;
      selEntries = [];
      game.newPuzzle(Math.floor(Math.random() * 1e9));
      bubble = game.message;
      render();
    } else if (act === 'next') {
      selEntries = [];
      game.nextPuzzle();
      bubble = 'A new puzzle. Good luck!';
      render();
    }
    return;
  }
  if (busy) return;
  const cell = t.closest<HTMLElement>('[data-cell]');
  if (cell) return onCellTap(cell.dataset.cell!);
  const slotEl = t.closest<HTMLElement>('[data-slot]');
  if (slotEl) return onSlotTap(Number(slotEl.dataset.slot));
  const clue = t.closest<HTMLElement>('[data-clue]');
  if (clue) {
    sound.unlock();
    sound.tap();
    selCell = null;
    selectWords(game.clueAt.get(clue.dataset.clue!) ?? []);
    render();
    zoomClue(selEntries);
    return;
  }
  const line = t.closest<HTMLElement>('.cline:not(.hint)');
  if (line && selEntries.length) zoomClue(selEntries);
});

/** Show the clue(s) very large; tap anywhere to put it away. */
function zoomClue(es: Entry[]) {
  document.querySelector('.zoom')?.remove();
  if (!es.length) return;
  const el = document.createElement('div');
  el.className = 'veil zoom';
  el.innerHTML = `<div class="zoomcard">${es
    .map((e) => {
      const dir = e.dir === 'A' ? '→ across' : '↓ down';
      const small = `${e.word.length} letters · ${dir}`;
      return e.pic
        ? `<div class="zc"><div class="zpic">${e.pic}</div><div class="zsmall">${small}</div></div>`
        : `<div class="zc"><div class="ztxt">${e.clue}</div><div class="zsmall">${small}</div></div>`;
    })
    .join('')}<div class="zclose">Tap anywhere to close</div></div>`;
  el.addEventListener('click', () => el.remove());
  document.body.appendChild(el);
}

// ---- dragging a tile from the rack onto the board (tapping works too) ----
let drag: { slot: number; ghost: HTMLElement; x0: number; y0: number; moved: boolean; id: number } | null = null;

app.addEventListener('pointerdown', (e) => {
  const tile = (e.target as HTMLElement).closest<HTMLElement>('[data-slot]');
  if (!tile || busy) return;
  const slot = Number(tile.dataset.slot);
  if (game.slotPlaced(slot) || !game.rack[slot]) return;
  drag = { slot, ghost: document.createElement('div'), x0: e.clientX, y0: e.clientY, moved: false, id: e.pointerId };
  drag.ghost.className = 'ghost';
  drag.ghost.textContent = game.rack[slot]!;
});

window.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 12) {
    drag.moved = true;
    document.body.appendChild(drag.ghost);
  }
  if (drag.moved) {
    drag.ghost.style.left = `${e.clientX}px`;
    drag.ghost.style.top = `${e.clientY - 50}px`;
  }
});

function endDrag(e: PointerEvent, drop: boolean) {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag;
  drag = null;
  d.ghost.remove();
  if (!d.moved) return; // it was a tap: the click handler deals with it
  suppressClick = true;
  setTimeout(() => (suppressClick = false), 60);
  if (!drop) return;
  d.ghost.style.display = 'none';
  const under = document.elementFromPoint(e.clientX, e.clientY - 50) ?? document.elementFromPoint(e.clientX, e.clientY);
  const k = under?.closest<HTMLElement>('[data-cell]')?.dataset.cell;
  if (k && !game.isFilled(k)) {
    sound.unlock();
    putTile(d.slot, k);
    render();
  }
}
let suppressClick = false;
window.addEventListener('pointerup', (e) => endDrag(e, true));
window.addEventListener('pointercancel', (e) => endDrag(e, false));
document.addEventListener(
  'click',
  (e) => {
    if (suppressClick) {
      e.stopPropagation();
      e.preventDefault();
    }
  },
  true,
);

render();
(window as unknown as { __game: Game }).__game = game;
