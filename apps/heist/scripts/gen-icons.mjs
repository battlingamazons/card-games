import { generateIcons } from '../../../packages/shared/scripts/gen-icons-lib.mjs';

// A dark night with a guard's flashlight beam, a sparkling diamond and a masked thief's eyes.
const svg = `<svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b0d22"/><stop offset="1" stop-color="#2a2f5c"/></linearGradient>
    <linearGradient id="b" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff5a5a" stop-opacity="0.75"/><stop offset="1" stop-color="#ff5a5a" stop-opacity="0.05"/></linearGradient>
  </defs>
  <rect width="512" height="512" rx="96" fill="url(#s)"/>
  <g fill="#3a4072"><rect x="40" y="330" width="90" height="182"/><rect x="380" y="290" width="92" height="222"/></g>
  <path d="M110 110 L470 40 L470 260 Z" fill="url(#b)"/>
  <circle cx="106" cy="112" r="22" fill="#ffd2d2"/>
  <path d="M256 250 L330 250 L360 290 L256 400 L152 290 L182 250 Z" transform="translate(0 -10)" fill="#5fe3ff"/>
  <path d="M182 240 L330 240 M152 280 L360 280 M222 240 L256 390 M290 240 L256 390" stroke="#c9f7ff" stroke-width="7" fill="none" transform="translate(0 0)" opacity="0.8"/>
  <rect x="120" y="412" width="272" height="64" rx="32" fill="#0b0d22"/>
  <ellipse cx="200" cy="444" rx="28" ry="14" fill="#fff"/><ellipse cx="312" cy="444" rx="28" ry="14" fill="#fff"/>
  <circle cx="206" cy="444" r="8" fill="#0b0d22"/><circle cx="318" cy="444" r="8" fill="#0b0d22"/>
</svg>`;
await generateIcons(svg, 'public');
