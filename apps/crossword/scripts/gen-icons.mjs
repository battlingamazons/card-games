import { generateIcons } from '../../../packages/shared/scripts/gen-icons-lib.mjs';

// A little crossword: a few lettered tiles on a deep blue background.
const L = [
  ['C', 0, 0, '#fbf6e9'], ['A', 1, 0, '#fbf6e9'], ['T', 2, 0, '#fbf6e9'],
  ['', 0, 1, '#ffd24a'], ['R', 1, 1, '#bfe8c4'], ['', 2, 1, '#26384d'],
  ['', 0, 2, '#26384d'], ['E', 1, 2, '#cfe8ff'], ['D', 2, 2, '#fbf6e9'],
];
let tiles = '';
for (const [ch, c, r, fill] of L) {
  const x = 96 + c * 106;
  const y = 96 + r * 106;
  tiles += `<rect x="${x}" y="${y}" width="98" height="98" rx="14" fill="${fill}"/>`;
  if (ch) tiles += `<text x="${x + 49}" y="${y + 52}" font-family="Helvetica, Arial, sans-serif" font-weight="800" font-size="62" fill="#1b2430" text-anchor="middle" dominant-baseline="central">${ch}</text>`;
}
const svg = `<svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
  <rect width="512" height="512" rx="96" fill="#1f3b57"/>
  ${tiles}
  <text x="256" y="462" font-family="Helvetica, Arial, sans-serif" font-weight="800" font-size="48" fill="#ffd24a" text-anchor="middle">CROSSWORD</text>
</svg>`;
await generateIcons(svg, 'public');
