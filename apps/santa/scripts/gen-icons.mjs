import { generateIcons } from '../../../packages/shared/scripts/gen-icons-lib.mjs';

// A snowy rooftop at night with a present dropping toward the chimney.
const svg = `<svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
  <defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1330"/><stop offset="1" stop-color="#3b3a7a"/></linearGradient></defs>
  <rect width="512" height="512" rx="96" fill="url(#s)"/>
  <circle cx="392" cy="120" r="46" fill="#fff6c8"/><circle cx="410" cy="108" r="40" fill="#1d2150"/>
  <g fill="#fff"><circle cx="90" cy="90" r="5"/><circle cx="200" cy="60" r="4"/><circle cx="300" cy="130" r="4"/><circle cx="70" cy="200" r="4"/><circle cx="450" cy="230" r="4"/></g>
  <rect x="0" y="420" width="512" height="92" fill="#eef4ff"/>
  <rect x="110" y="330" width="292" height="110" fill="#c9674a"/>
  <path d="M80 340 L256 215 L432 340 Z" fill="#4a3b58"/><path d="M80 340 L256 215 L432 340 L400 340 L256 240 L112 340 Z" fill="#fff"/>
  <rect x="318" y="228" width="44" height="70" fill="#9c3d2e"/><rect x="310" y="218" width="60" height="16" rx="6" fill="#fff"/>
  <rect x="160" y="370" width="50" height="50" fill="#ffd966"/><rect x="300" y="370" width="50" height="50" fill="#ffd966"/>
  <g transform="rotate(-14 340 140)"><rect x="304" y="104" width="64" height="64" rx="8" fill="#e53e3e"/><rect x="330" y="104" width="12" height="64" fill="#ffe27a"/><rect x="304" y="130" width="64" height="12" fill="#ffe27a"/></g>
  <path d="M215 215 q-20 -30 -60 -40 l30 -26 q40 10 55 50z" fill="#e53e3e" opacity="0"/>
</svg>`;
await generateIcons(svg, 'public');
