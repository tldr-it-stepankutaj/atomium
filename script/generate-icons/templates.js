'use strict';

// SVG templates for the Atomium logo: an "A" built from nodes and bonds
// (a molecule), drawn on a 100x100 grid.

const CHANNELS = {
  stable: { from: '#7C5CFF', to: '#4338CA', accent: '#5B4FE9' },
  beta: { from: '#FBBF24', to: '#EA580C', accent: '#F97316' },
  dev: { from: '#22D3EE', to: '#0E7490', accent: '#0891B2' },
  nightly: { from: '#64748B', to: '#0F172A', accent: '#334155' }
};

// Geometry of the mark (100x100 box).
const APEX = [50, 11];
const LEFT = [18, 89];
const RIGHT = [82, 89];
const BAR_Y = 60;
const barX = side => {
  const t = (BAR_Y - APEX[1]) / (LEFT[1] - APEX[1]);
  return side === 'left'
    ? APEX[0] + (LEFT[0] - APEX[0]) * t
    : APEX[0] + (RIGHT[0] - APEX[0]) * t;
};

// The mark as SVG elements in 100x100 units; `color` fills bonds and nodes.
function mark(color, extra = '') {
  const [lx, rx] = [barX('left'), barX('right')];
  return `<g ${extra} stroke="${color}" stroke-width="7" stroke-linecap="round" fill="${color}">
    <path d="M${LEFT[0]} ${LEFT[1]} L${APEX[0]} ${APEX[1]} L${RIGHT[0]} ${RIGHT[1]} M${lx.toFixed(2)} ${BAR_Y} L${rx.toFixed(2)} ${BAR_Y}" fill="none"/>
    <circle cx="${APEX[0]}" cy="${APEX[1]}" r="9" stroke="none"/>
    <circle cx="${LEFT[0]}" cy="${LEFT[1]}" r="8" stroke="none"/>
    <circle cx="${RIGHT[0]}" cy="${RIGHT[1]}" r="8" stroke="none"/>
    <circle cx="${lx.toFixed(2)}" cy="${BAR_Y}" r="5.5" stroke="none"/>
    <circle cx="${rx.toFixed(2)}" cy="${BAR_Y}" r="5.5" stroke="none"/>
  </g>`;
}

// Rounded square with the mark, as used for the app icon (1024 box).
function appIcon(channel, { fullBleed = false } = {}) {
  const c = CHANNELS[channel];
  const rect = fullBleed
    ? '<rect x="0" y="0" width="1024" height="1024" rx="230" fill="url(#bg)"/>'
    : '<rect x="100" y="100" width="824" height="824" rx="185" fill="url(#bg)" filter="url(#shadow)"/>';
  const box = fullBleed ? 1024 : 824;
  const off = fullBleed ? 0 : 100;
  const size = box * 0.6;
  const pos = off + (box - size) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0.35" y2="1">
      <stop offset="0" stop-color="${c.from}"/><stop offset="1" stop-color="${c.to}"/>
    </linearGradient>
    <linearGradient id="gloss" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity="0.22"/><stop offset="0.5" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <filter id="shadow" x="-10%" y="-10%" width="120%" height="125%">
      <feDropShadow dx="0" dy="14" stdDeviation="16" flood-color="#000" flood-opacity="0.28"/>
    </filter>
  </defs>
  ${rect}
  <rect x="${off}" y="${off}" width="${box}" height="${box * 0.55}" rx="${fullBleed ? 230 : 185}" fill="url(#gloss)"/>
  <svg x="${pos}" y="${pos}" width="${size}" height="${size}" viewBox="0 0 100 100">${mark('#FFFFFF')}</svg>
</svg>`;
}

// Mark only, white on transparent (Windows tiles).
function tile() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <svg x="192" y="192" width="640" height="640" viewBox="0 0 100 100">${mark('#FFFFFF')}</svg>
</svg>`;
}

const pageBody = c => `
    <linearGradient id="bg" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="${c.from}"/><stop offset="1" stop-color="${c.to}"/></linearGradient>
    <linearGradient id="page" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F1F2F6"/><stop offset="1" stop-color="#FFFFFF"/></linearGradient>
    <filter id="shadow" x="-15%" y="-10%" width="130%" height="130%"><feDropShadow dx="0" dy="12" stdDeviation="14" flood-color="#000" flood-opacity="0.25"/></filter>`;

// Document icon: page with folded corner and the badge.
function fileIcon() {
  const c = CHANNELS.stable;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>${pageBody(c)}</defs>
  <path d="M190 80 H650 L850 280 V930 a40 40 0 0 1 -40 40 H190 a40 40 0 0 1 -40 -40 V120 a40 40 0 0 1 40 -40 Z" fill="url(#page)" filter="url(#shadow)"/>
  <path d="M650 80 V240 a40 40 0 0 0 40 40 H850 Z" fill="#DADCE6"/>
  <rect x="312" y="400" width="400" height="400" rx="92" fill="url(#bg)"/>
  <svg x="372" y="460" width="280" height="280" viewBox="0 0 100 100">${mark('#FFFFFF')}</svg>
</svg>`;
}

// Folder icon with the badge.
function folderIcon() {
  const c = CHANNELS.stable;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>${pageBody(c)}</defs>
  <path d="M110 240 a50 50 0 0 1 50 -50 H400 L480 270 H864 a50 50 0 0 1 50 50 V800 a50 50 0 0 1 -50 50 H160 a50 50 0 0 1 -50 -50 Z" fill="#8F94B8" filter="url(#shadow)"/>
  <rect x="110" y="330" width="804" height="520" rx="50" fill="url(#page)"/>
  <rect x="362" y="420" width="300" height="300" rx="70" fill="url(#bg)"/>
  <svg x="407" y="465" width="210" height="210" viewBox="0 0 100 100">${mark('#FFFFFF')}</svg>
</svg>`;
}

module.exports = { CHANNELS, mark, appIcon, tile, fileIcon, folderIcon };
