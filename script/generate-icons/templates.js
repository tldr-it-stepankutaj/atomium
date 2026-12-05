'use strict';

// SVG templates for the Atomium logo: an atom (a nucleus ring and two crossing
// orbits, one of them open at both ends) drawn from the 512x512 source
// resources/app-icons/src/atomium-mark.svg.

const CHANNELS = {
  stable: { from: '#7C5CFF', to: '#4338CA', accent: '#5B4FE9' },
  beta: { from: '#FBBF24', to: '#EA580C', accent: '#F97316' },
  dev: { from: '#22D3EE', to: '#0E7490', accent: '#0891B2' },
  nightly: { from: '#64748B', to: '#0F172A', accent: '#334155' }
};

// Orbit path in 512x512 units (two ellipses 294x159, rotated -45 and 45 degrees).
const ORBITS = 'M347.79 23.49A294 159 -45 1 1 230.49 73.33M179.42 401.2A294 159 45 1 1 266.64 459.41';

// The mark as SVG elements in a 100x100 box (the 512 drawing is scaled to 80
// units and centred); `color` is the stroke colour.
function mark(color, extra = '') {
  return `<g ${extra} transform="translate(10 10) scale(0.15625)" fill="none" stroke="${color}" stroke-width="40" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="256" cy="256" r="60"/>
    <path d="${ORBITS}"/>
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

// Background of the macOS .dmg window (660x400 points). The icon of the app
// sits at (180, 205) and the Applications shortcut at (480, 205); Finder draws
// black labels, so the background stays light.
function dmgBackground(width = 660, height = 400) {
  const accent = CHANNELS.stable.accent;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 660 400">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#F6F3FF"/><stop offset="1" stop-color="#DCD3FF"/>
    </linearGradient>
  </defs>
  <rect width="660" height="400" fill="url(#bg)"/>
  <g transform="translate(150 20) scale(3.6)" opacity="0.10">${mark(accent)}</g>
  <text x="330" y="62" text-anchor="middle" fill="${accent}" font-family="-apple-system, 'Helvetica Neue', Arial, sans-serif" font-size="30" font-weight="700" letter-spacing="1">Atomium</text>
  <g stroke="${accent}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="none" opacity="0.85">
    <path d="M262 205 H398"/><path d="M372 179 L398 205 L372 231"/>
  </g>
  <text x="330" y="356" text-anchor="middle" fill="${accent}" opacity="0.8" font-family="-apple-system, 'Helvetica Neue', Arial, sans-serif" font-size="15">Drag Atomium to the Applications folder to install</text>
</svg>`;
}

module.exports = { CHANNELS, mark, appIcon, tile, fileIcon, folderIcon, dmgBackground };
