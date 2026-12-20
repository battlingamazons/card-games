import { generateIcons } from '../../../packages/shared/scripts/gen-icons-lib.mjs';

// Three cars jammed on a grey road.
const car = (x, y, w, h, c, dark) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="26" fill="${c}"/><rect x="${x + w * 0.3}" y="${y + 12}" width="${w * 0.42}" height="${h - 24}" rx="14" fill="${dark}"/><circle cx="${x + w - 16}" cy="${y + 22}" r="8" fill="#ffe27a"/><circle cx="${x + w - 16}" cy="${y + h - 22}" r="8" fill="#ffe27a"/>`;
const svg = `<svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
  <rect width="512" height="512" rx="96" fill="#2d3748"/>
  <rect x="40" y="40" width="432" height="432" rx="40" fill="#4a5568"/>
  ${car(70, 70, 230, 100, '#e53e3e', '#9b2c2c')}
  ${car(250, 210, 200, 96, '#3182ce', '#2a4365')}
  ${car(70, 210, 150, 96, '#38a169', '#22543d')}
  ${car(110, 350, 260, 100, '#ecc94b', '#975a16')}
  <path d="M420 100 l40 0 l-18 -20 m18 20 l-18 20" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
await generateIcons(svg, 'public');
