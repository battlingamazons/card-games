import { generateIcons } from '../../../packages/shared/scripts/gen-icons-lib.mjs';

const stripes = Array.from({ length: 14 }, (_, i) =>
  `<path d="M160 ${-40 + i * 64}L352 ${56 + i * 64}v32L160 ${-8 + i * 64}Z" fill="${i % 2 ? '#2a68d0' : '#e0304c'}"/>`).join('');

const svg = `
<svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges">
  <rect width="512" height="512" fill="#2f6b66"/>
  <clipPath id="p"><rect x="184" y="112" width="144" height="288"/></clipPath>
  <rect x="168" y="96" width="176" height="320" fill="#160f22"/>
  <rect x="184" y="112" width="144" height="288" fill="#fff8f0"/>
  <g clip-path="url(#p)">${stripes}</g>
  <rect x="200" y="112" width="16" height="288" fill="#ffffff" opacity="0.4"/>
  <g stroke="#160f22" stroke-width="12" fill="#c8c8da">
    <rect x="144" y="64" width="224" height="48"/><rect x="144" y="400" width="224" height="48"/>
    <rect x="232" y="32" width="48" height="32"/>
  </g>
</svg>
`;

await generateIcons(svg, 'public');
