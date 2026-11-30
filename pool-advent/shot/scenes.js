// Story scenes for the doors, drawn in code as one SVG (320 x 180).
// Most scenes are the Blue Chalk in Point Pleasant at night: snowy window, neon sign, table 6 under its lamp, the bar on the right.
// A spec picks who is there, which props are out, and the light: { who: [...], props: [...], mood: 'warm' | 'cool' | 'dark', note }.
// spec.place picks one of the outdoor scenes instead: 'road' (the detour), 'bunkers' (the old TNT plant), 'mirror' (the chase), 'bedroom'.
(function (root) {
  'use strict';
  let uid = 0;
  const SKIN = '#e9b48f', SKIN2 = '#c98d68';

  // Two layers of flakes; each flake is drawn twice, 80 apart, so the layer can slide down 80 and loop without a gap.
  function snow(id, n, x0, y0, w, h) {
    let layers = '';
    for (const [k, cls] of [[0, 'snow a'], [1, 'snow b']]) {
      let s = '';
      for (let i = k; i < n; i += 2) {
        const rnd = j => { const v = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453; return v - Math.floor(v); };
        const x = x0 + rnd(1) * w, y = y0 + rnd(2) * h, r = (k ? .6 : 1) + (i % 3) * .3;
        s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}"/><circle cx="${x.toFixed(1)}" cy="${(y - h).toFixed(1)}" r="${r}"/>`;
      }
      layers += `<g class="${cls}" fill="#fff" opacity="${k ? .6 : .9}">${s}</g>`;
    }
    return `<g clip-path="url(#${id}w)">${layers}</g>`;
  }

  // People. Each takes a foot point (x, y) and draws upward.
  const PEOPLE = {
    flannel: (x, y, id) => `<g>
      <path d="M${x - 24} ${y} q2 -46 24 -50 q22 4 24 50 z" fill="url(#${id}plaid)"/>
      <path d="M${x - 24} ${y - 34} l-8 26 l7 3 l9 -22 z M${x + 24} ${y - 34} l8 26 l-7 3 l-9 -22 z" fill="url(#${id}plaid)"/>
      <circle cx="${x}" cy="${y - 60}" r="12" fill="${SKIN}"/>
      <path d="M${x - 12} ${y - 60} q0 22 12 26 q12 -4 12 -26 q-4 8 -12 8 q-8 0 -12 -8 z" fill="#f4f1ea"/>
      <path d="M${x - 6} ${y - 55} q6 4 12 0" stroke="#d9d3c7" stroke-width="2" fill="none"/>
      <path d="M${x - 12.5} ${y - 63} q1 -12 12.5 -12 q11.5 0 12.5 12 q-6 -5 -12.5 -5 q-6.5 0 -12.5 5 z" fill="#eeeae2"/>
      <circle cx="${x - 4.5}" cy="${y - 62}" r="1.3" fill="#2a1d14"/><circle cx="${x + 4.5}" cy="${y - 62}" r="1.3" fill="#2a1d14"/>
      <circle cx="${x}" cy="${y - 58.5}" r="2" fill="#e08f7a"/>
    </g>`,
    dot: (x, y) => `<g>
      <path d="M${x - 15} ${y} q1 -34 15 -36 q14 2 15 36 z" fill="#6d4d8a"/>
      <path d="M${x - 9} ${y} v-28 h18 v28 z" fill="#f1e6d3"/>
      <circle cx="${x}" cy="${y - 45}" r="9.5" fill="${SKIN}"/>
      <path d="M${x - 10} ${y - 46} q0 -11 10 -11 q10 0 10 11 q-3 -6 -10 -6 q-7 0 -10 6 z" fill="#b9b6b0"/>
      <circle cx="${x}" cy="${y - 58}" r="5" fill="#b9b6b0"/>
      <circle cx="${x - 3.6}" cy="${y - 45}" r="2.6" fill="none" stroke="#3a2a22" stroke-width=".9"/><circle cx="${x + 3.6}" cy="${y - 45}" r="2.6" fill="none" stroke="#3a2a22" stroke-width=".9"/>
      <path d="M${x - 3} ${y - 40} q3 2 6 0" stroke="#8a4a3a" stroke-width="1" fill="none"/>
    </g>`,
    lulu: (x, y) => `<g>
      <path d="M${x - 9} ${y} q1 -22 9 -24 q8 2 9 24 z" fill="#1f8a55"/>
      <path d="M${x - 7} ${y - 16} h14 v3 h-14 z" fill="#f2c14e"/>
      <circle cx="${x}" cy="${y - 31}" r="7.5" fill="${SKIN}"/>
      <path d="M${x - 8} ${y - 32} q0 -9 8 -9 q8 0 8 9 q-3 -4 -8 -4 q-5 0 -8 4 z" fill="#7a3d1e"/>
      <circle cx="${x - 10}" cy="${y - 31}" r="3.2" fill="#7a3d1e"/><circle cx="${x + 10}" cy="${y - 31}" r="3.2" fill="#7a3d1e"/>
      <circle cx="${x - 2.5}" cy="${y - 31}" r="1" fill="#2a1d14"/><circle cx="${x + 2.5}" cy="${y - 31}" r="1" fill="#2a1d14"/>
      <path d="M${x - 2.5} ${y - 27.5} q2.5 2 5 0" stroke="#8a4a3a" stroke-width=".9" fill="none"/>
    </g>`,
    kane: (x, y) => `<g>
      <path d="M${x - 14} ${y} l3 -52 q11 -6 22 0 l3 52 z" fill="#5d6470"/>
      <path d="M${x - 1} ${y - 52} l-4 30 l5 4 l5 -4 l-4 -30 z" fill="#1d2230"/>
      <path d="M${x - 9} ${y - 53} q9 6 18 0 l-1 5 q-8 5 -16 0 z" fill="#b52a3a"/>
      <circle cx="${x}" cy="${y - 63}" r="9" fill="${SKIN2}"/>
      <path d="M${x - 9.5} ${y - 64} q1 -11 11 -10 q9 1 8 9 q-6 -6 -19 1 z" fill="#14161c"/>
      <path d="M${x - 5} ${y - 63} h3 M${x + 2} ${y - 63} h3" stroke="#14161c" stroke-width="1.3"/>
      <path d="M${x - 3} ${y - 58} q3 1.5 6 -1" stroke="#5a3226" stroke-width="1" fill="none"/>
    </g>`,
    rook: (x, y) => `<g>
      <path d="M${x - 13} ${y} q0 -30 13 -32 q13 2 13 32 z" fill="#2b3242"/>
      <path d="M${x - 11} ${y - 30} q0 -24 11 -24 q11 0 11 24 q-5 -4 -11 -4 q-6 0 -11 4 z" fill="#2b3242"/>
      <ellipse cx="${x}" cy="${y - 41}" rx="6.5" ry="7.5" fill="${SKIN2}"/>
      <path d="M${x - 6} ${y - 46} h12 v3 h-12 z" fill="#1a1f2a"/>
      <path d="M${x - 3} ${y - 39} h2 M${x + 1} ${y - 39} h2" stroke="#14161c" stroke-width="1.2"/>
    </g>`,
    chris: (x, y) => `<g>
      <path d="M${x - 15} ${y} l2 -40 q13 -7 26 0 l2 40 z" fill="#9a6a34"/>
      <path d="M${x - 1} ${y - 46} l-2 46 M${x - 13} ${y - 22} h8 M${x + 5} ${y - 22} h8" stroke="#6e4a22" stroke-width="1.4"/>
      <path d="M${x - 15} ${y - 38} l-6 24 l6 2 l5 -20 z M${x + 15} ${y - 38} l6 24 l-6 2 l-5 -20 z" fill="#8a5d2c"/>
      <circle cx="${x}" cy="${y - 54}" r="9.5" fill="${SKIN}"/>
      <path d="M${x - 10} ${y - 56} q0 -13 10 -13 q10 0 10 13 z" fill="#1f2b47"/><path d="M${x - 11} ${y - 56} q11 -3 22 0 q-2 4 -11 4 q-9 0 -11 -4 z" fill="#18223a"/><circle cx="${x + 4}" cy="${y - 61}" r="2" fill="#e9e4d8"/>
      <circle cx="${x - 3.5}" cy="${y - 52}" r="1.2" fill="#2a1d14"/><circle cx="${x + 3.5}" cy="${y - 52}" r="1.2" fill="#2a1d14"/>
      <path d="M${x - 3} ${y - 48} q3 1.5 6 0" stroke="#8a4a3a" stroke-width="1" fill="none"/>
    </g>`,
    crowd: () => [[150, 104], [170, 108], [196, 103], [128, 109], [214, 108]].map(([x, y], i) =>
      `<g opacity=".8"><circle cx="${x}" cy="${y - 16}" r="6" fill="#3b2a24"/><path d="M${x - 10} ${y + 6} q0 -16 10 -16 q10 0 10 16 z" fill="${['#4d3a5f', '#5a2f2a', '#2f4a5a', '#5a4a2a', '#3a5a3e'][i]}"/></g>`).join('')
  };
  // where each person stands
  const SPOT = { flannel: [64, 168], dot: [272, 112], lulu: [190, 166], kane: [116, 124], rook: [238, 166], chris: [112, 178] };

  const PROPS = {
    token: () => `<g class="glint"><circle cx="160" cy="150" r="7" fill="#f2c14e" stroke="#b8862a" stroke-width="1.5"/><path d="M156 150 l4 -4 l4 4 l-4 4 z" fill="#b8862a"/></g>`,
    feather: () => `<g class="glint" transform="rotate(-24 160 150)"><path d="M146 150 q12 -7 28 -1 q-14 6 -28 1 z" fill="#15131a"/><path d="M166 147.5 q5 1 8 1.5 q-4 2 -8 1.8 z" fill="#d1262b"/><path d="M144 150 h30" stroke="#3a3a44" stroke-width=".6"/></g>`,
    eyes: () => `<g><circle cx="41" cy="47" r="4" fill="#ff2a2a" opacity=".35"/><circle cx="51" cy="47" r="4" fill="#ff2a2a" opacity=".35"/><circle cx="41" cy="47" r="1.6" fill="#ff5b4d"/><circle cx="51" cy="47" r="1.6" fill="#ff5b4d"/></g>`,
    wings: () => `<g fill="#0b1324"><path d="M0 0 q-8 -6 -16 -3 q6 1 8 4 q-6 0 -10 3 q8 -1 12 1 z M0 0 q8 -6 16 -3 q-6 1 -8 4 q6 0 10 3 q-8 -1 -12 1 z"/><circle cx="-1.4" cy="-1" r=".7" fill="#ff3b30"/><circle cx="1.4" cy="-1" r=".7" fill="#ff3b30"/></g>`,
    jar: (o) => `<g><rect x="246" y="${92}" width="16" height="20" rx="3" fill="rgba(220,240,255,.25)" stroke="rgba(220,240,255,.6)"/><rect x="247.5" y="${112 - Math.min(18, 3 + o.tokens)}" width="13" height="${Math.min(18, 3 + o.tokens)}" fill="#f2c14e" opacity=".85"/><rect x="244" y="88" width="20" height="4" rx="1" fill="#8a8f99"/><text x="254" y="86" font-size="4.6" text-anchor="middle" fill="#f6f1e4" font-family="system-ui,sans-serif" font-weight="800">SAVE THE BLUE CHALK</text></g>`,
    board: (o) => `<g><rect x="226" y="17" width="62" height="34" rx="2" fill="#1d2a22" stroke="#6b4a2a" stroke-width="2.5"/><text x="232" y="27" font-size="6.5" fill="#e9eee9" font-family="Georgia,serif">CHRIS vs <tspan fill="#ff7a7a">???</tspan></text><text x="232" y="37" font-size="8" fill="#f2c14e" font-family="system-ui,sans-serif">${'★'.repeat(Math.min(8, o.tokens)) || '☃'}</text>${o.eve ? '<text x="232" y="47" font-size="5.5" fill="#ff9a9a" font-family="system-ui,sans-serif" font-weight="800">XMAS EVE 8PM</text>' : ''}</g>`,
    photos: () => [[230, 18, 16, 12], [250, 16, 14, 16], [268, 20, 16, 11], [238, 35, 14, 12], [256, 36, 18, 12]].map(([x, y, w, h]) =>
      `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#c9a77c" stroke="#5a3a1e" stroke-width="1.5"/><circle cx="${x + w / 2}" cy="${y + h / 2}" r="${h / 4}" fill="#c0392b"/><circle cx="${x + w / 2}" cy="${y + h / 2 - 1}" r="${h / 9}" fill="#f4f1ea"/></g>`).join(''),
    candles: () => [[96, 140], [148, 136], [204, 140], [250, 106]].map(([x, y]) =>
      `<g><circle cx="${x}" cy="${y - 7}" r="12" fill="url(#CANDLE)"/><rect x="${x - 2}" y="${y - 6}" width="4" height="7" fill="#f4efe2"/><path class="flame" d="M${x} ${y - 12} q2.5 3 0 5.5 q-2.5 -2.5 0 -5.5 z" fill="#ffcf5a"/></g>`).join(''),
    note: (o) => `<g transform="rotate(-6 170 150)"><rect x="150" y="141" width="40" height="20" fill="#fffaf0"/>${noteText(o.note, 170, 152, 40)}</g>`,
    chalk: () => `<g><rect x="168" y="146" width="7" height="6" fill="#3a78d8"/><rect x="168" y="146" width="7" height="2" fill="#7fb0ff"/></g>`,
    cocoa: () => `<g><rect x="232" y="102" width="9" height="10" rx="1.5" fill="#f4efe2"/><path d="M241 104 q4 0 4 3 q0 3 -4 3" stroke="#f4efe2" stroke-width="1.5" fill="none"/><path class="steam" d="M235 100 q-2 -4 0 -7 M238 100 q2 -4 0 -7" stroke="rgba(255,255,255,.5)" stroke-width="1" fill="none"/></g>`,
    cuecase: () => `<g><rect x="118" y="141" width="80" height="8" rx="4" fill="#5a2412" stroke="#2a1008" stroke-width="1"/><path d="M186 145 q4 -3 8 0 q-4 3 -8 0 z" fill="#d1262b"/></g>`,
    notice: () => `<g transform="rotate(4 58 60)"><rect x="40" y="48" width="36" height="26" fill="#fffaf0"/><text x="58" y="57" font-size="5" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="800" fill="#1c1a17">KNIGHT</text><text x="58" y="63" font-size="4" text-anchor="middle" font-family="system-ui,sans-serif" fill="#1c1a17">vs ROOK</text><text x="58" y="70" font-size="5" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="800" fill="#d62828">DEC 24 · 8PM</text></g>`,
    sleigh: () => `<g><path d="M0 0 q6 4 14 0 l-2 -4 h-9 z M-3 -1 l-12 -3 M-15 -4 l-5 -1 M-21 -5 l-5 -1" stroke="#0b1324" stroke-width="1.6" fill="#0b1324"/><circle cx="-16" cy="-6" r="1.8" fill="#0b1324"/><circle cx="-24" cy="-7" r="1.8" fill="#0b1324"/></g>`,
    door: () => `<g><rect x="100" y="34" width="34" height="78" fill="#120c09" stroke="#5a3a1e" stroke-width="2"/><rect x="104" y="40" width="26" height="28" fill="#0d1b33"/><circle cx="128" cy="78" r="1.6" fill="#c9a77c"/></g>`,
    papers: () => `<g transform="rotate(5 168 148)"><rect x="150" y="140" width="30" height="20" fill="#f4efe2"/><path d="M154 146 h20 M154 150 h22 M154 154 h16" stroke="#8a8f99" stroke-width=".9"/><text x="172" y="158" font-size="4" fill="#1d4fd8" font-family="Georgia,serif" font-style="italic">S. Kane</text></g>`,
    torn: () => `<g transform="translate(-48 2)"><path d="M146 146 l10 -3 l2 5 l-3 6 l-10 2 z" fill="#f4efe2"/><path d="M162 142 l12 1 l-1 7 l-9 4 l-3 -5 z" fill="#f4efe2"/><path d="M178 148 l9 2 l-2 8 l-9 -1 z" fill="#f4efe2"/></g>`
  };


  // A note in red block capitals (the challenge's handwriting), wrapped to two lines and sized to fit.
  function noteText(text, cx, y, w) {
    if (!text) return `<path d="M${cx - 14} ${y - 4} h22 M${cx - 14} ${y} h26 M${cx - 14} ${y + 4} h14" stroke="#b3121b" stroke-width="1.1"/>`;
    const words = String(text).split(' '), lines = [''];
    for (const wd of words) { const l = lines[lines.length - 1]; if ((l + ' ' + wd).trim().length > 12 && l) lines.push(wd); else lines[lines.length - 1] = (l + ' ' + wd).trim(); }
    const fs = Math.min(5.4, w / (Math.max(...lines.map(l => l.length)) * .62));
    return lines.slice(0, 3).map((l, i) => `<text x="${cx}" y="${y + (i - (lines.length - 1) / 2) * fs * 1.15 + fs * .35}" font-size="${fs.toFixed(2)}" text-anchor="middle" font-family="Impact,'Arial Black',sans-serif" fill="#b3121b" letter-spacing=".2">${l.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`).join('');
  }

  // The outdoor scenes: the snowy detour, the old TNT plant's bunkers, the rear-view mirror on the chase, Chris's bedroom.
  function placeSVG(spec, opts) {
    const id = 'sc' + (++uid), props = spec.props || [], day = spec.mood === 'day', eyes = props.includes('eyes');
    const sky = day ? ['#8d9aac', '#c9d1db'] : ['#060b18', '#1b2b4a'];
    const glowEyes = (x, y, k = 1) => `<g><circle cx="${x}" cy="${y}" r="${7 * k}" fill="#ff2020" opacity=".25"/><circle cx="${x + 12 * k}" cy="${y}" r="${7 * k}" fill="#ff2020" opacity=".25"/><circle cx="${x}" cy="${y}" r="${2.4 * k}" fill="#ff5040"/><circle cx="${x + 12 * k}" cy="${y}" r="${2.4 * k}" fill="#ff5040"/></g>`;
    const defs = `<defs><clipPath id="${id}w"><rect width="320" height="180"/></clipPath>
      <linearGradient id="${id}sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient>
      <radialGradient id="${id}warm" cx="50%" cy="20%" r="90%"><stop offset="0" stop-color="#f4d58a"/><stop offset="1" stop-color="#3a2818"/></radialGradient>
      <radialGradient id="${id}beam" cx="50%" cy="100%" r="90%"><stop offset="0" stop-color="#fff3c4" stop-opacity=".55"/><stop offset="1" stop-color="#fff3c4" stop-opacity="0"/></radialGradient></defs>`;
    let body = '';
    if (spec.place === 'road') body = `
      <rect width="320" height="180" fill="url(#${id}sky)"/><circle cx="262" cy="34" r="10" fill="#e9ecf2" opacity=".85"/>
      <path d="M0 104 q60 -26 120 -10 q60 14 110 -8 q50 -18 90 -4 v98 h-320 z" fill="#101a2c"/>
      ${[...Array(9)].map((_, k) => `<path d="M${18 + k * 36} 100 l6 -22 l6 22 z" fill="#0a1220"/>`).join('')}
      <path d="M0 180 L140 112 L180 112 L320 180 z" fill="#d9e1ec"/><path d="M158 114 l-4 66 M162 114 l4 66" stroke="#b8c2d0" stroke-width="1" stroke-dasharray="5 6"/>
      <path d="M126 180 L150 112 L170 112 L194 180 z" fill="url(#${id}beam)"/>
      <g transform="translate(196 92)"><rect x="0" y="12" width="70" height="9" fill="#f08a24"/><path d="M6 12 l10 9 M22 12 l10 9 M38 12 l10 9 M54 12 l10 9" stroke="#fff" stroke-width="4"/><rect x="4" y="21" width="3" height="14" fill="#555"/><rect x="63" y="21" width="3" height="14" fill="#555"/><rect x="14" y="-6" width="42" height="16" rx="2" fill="#fff"/><text x="35" y="5.5" font-size="8" text-anchor="middle" font-family="Impact,'Arial Black',sans-serif" fill="#111">ROAD CLOSED</text></g>
      <g transform="translate(60 98)"><rect x="0" y="0" width="34" height="13" rx="1.5" fill="#f2c14e"/><text x="15" y="9.5" font-size="7" text-anchor="middle" font-family="Impact,'Arial Black',sans-serif" fill="#111">DETOUR</text><path d="M28 3 l5 3.5 l-5 3.5 z" fill="#111"/><rect x="15" y="13" width="3" height="16" fill="#555"/></g>
      <g transform="translate(160 160)"><path d="M-40 18 q2 -16 10 -20 h60 q8 4 10 20 z" fill="#2b3038"/><path d="M-30 -2 q30 -14 60 0 z" fill="#1a1e24"/><rect x="-38" y="6" width="9" height="5" rx="1" fill="#ff2a1a"/><rect x="29" y="6" width="9" height="5" rx="1" fill="#ff2a1a"/><circle cx="-33" cy="8.5" r="7" fill="#ff2a1a" opacity=".25"/><circle cx="33" cy="8.5" r="7" fill="#ff2a1a" opacity=".25"/></g>`;
    if (spec.place === 'bunkers') body = `
      <rect width="320" height="180" fill="url(#${id}sky)"/>${day ? '' : '<circle cx="64" cy="30" r="9" fill="#e9ecf2" opacity=".8"/>'}
      ${[[40, 120, 46], [130, 124, 56], [232, 118, 50]].map(([x, y, r]) => `<g><path d="M${x - r} ${y} q${r} ${-r * 1.15} ${r * 2} 0 z" fill="${day ? '#dfe5ec' : '#cfd8e4'}"/><path d="M${x - r} ${y} q${r} ${-r * 1.15} ${r * 2} 0" fill="none" stroke="${day ? '#a9b3c0' : '#7d8899'}" stroke-width="1.5"/><path d="M${x - 9} ${y} v-14 h18 v14 z" fill="#6b6f76"/><rect x="${x - 6}" y="${y - 12}" width="12" height="12" fill="#3a3e44"/></g>`).join('')}
      <rect x="0" y="118" width="320" height="62" fill="${day ? '#eef2f6' : '#d9e1ec'}"/>
      <path d="M0 132 h320" stroke="#5d646e" stroke-width="1"/>${[...Array(17)].map((_, k) => `<path d="M${k * 20 + 4} 120 v14" stroke="#5d646e" stroke-width="1.4"/>`).join('')}
      <path d="M0 124 l320 -2 M0 128 l320 -2" stroke="#7a828c" stroke-width=".5" stroke-dasharray="2 2"/>
      ${[[290, 118], [12, 120]].map(([x, y]) => `<path d="M${x} ${y} v-40 M${x} ${y - 26} l-8 -9 M${x} ${y - 32} l7 -8" stroke="#2a2f38" stroke-width="2" fill="none"/>`).join('')}
      ${props.includes('note') ? `<g transform="rotate(-4 130 106)"><rect x="118" y="98" width="24" height="16" fill="#fffaf0"/>${noteText(spec.note, 130, 106, 22)}</g>` : ''}
      ${eyes ? `<g><path d="M232 82 q-26 -22 -44 -8 q16 2 24 10 q-14 0 -22 8 q22 -4 30 2 z M240 82 q26 -22 44 -8 q-16 2 -24 10 q14 0 22 8 q-22 -4 -30 2 z" fill="#05070c"/><path d="M228 98 q8 -22 16 0 z" fill="#05070c"/>${glowEyes(230, 80, .5)}</g>` : ''}`;
    if (spec.place === 'mirror') body = `
      <rect width="320" height="180" fill="#05070c"/>
      <path d="M0 40 q160 -30 320 0 v80 q-160 18 -320 0 z" fill="url(#${id}sky)"/>
      <path d="M0 120 q160 18 320 0 v60 h-320 z" fill="#14171d"/><path d="M110 180 q50 -64 100 0" fill="none" stroke="#2a2e36" stroke-width="16"/>
      <g transform="translate(160 26)"><rect x="-62" y="-2" width="124" height="36" rx="9" fill="#1c1f26" stroke="#3a3f48" stroke-width="2"/><rect x="-56" y="3" width="112" height="26" rx="6" fill="#0a1222"/><path d="M-56 29 L-6 10 L6 10 L56 29 z" fill="#b9c3d1" opacity=".6"/>${glowEyes(-6, 14, .55)}<path d="M-9 14 q-14 -10 -24 -4 q10 2 14 6 z M15 14 q14 -10 24 -4 q-10 2 -14 6 z" fill="#020306"/></g>
      ${[...Array(30)].map((_, k) => { const x = (k * 53) % 320, y = 44 + (k * 37) % 74; return `<path d="M${x} ${y} l${(x - 160) / 18} 4" stroke="#fff" stroke-width=".9" opacity=".6"/>`; }).join('')}`;
    if (spec.place === 'bedroom') body = `
      <rect width="320" height="180" fill="#1d2233"/>${[...Array(11)].map((_, k) => `<rect x="${k * 30}" y="0" width="1" height="120" fill="#000" opacity=".2"/>`).join('')}
      <rect x="196" y="22" width="74" height="62" fill="#3a2a22"/><rect x="200" y="26" width="66" height="54" fill="url(#${id}sky)"/><rect x="232" y="26" width="2" height="54" fill="#3a2a22"/><rect x="200" y="52" width="66" height="2" fill="#3a2a22"/>
      ${eyes ? glowEyes(243, 40, .35) : ''}
      <rect x="0" y="120" width="320" height="60" fill="#2a2016"/>
      <rect x="26" y="54" width="10" height="90" fill="#4a3020"/><rect x="34" y="96" width="176" height="40" rx="4" fill="#41557a"/><rect x="34" y="96" width="176" height="10" rx="4" fill="#5b709a"/><rect x="44" y="84" width="44" height="16" rx="7" fill="#e9e4d8"/><rect x="206" y="80" width="10" height="64" fill="#4a3020"/>
      <path d="M40 112 h160 M40 124 h160" stroke="#34466a" stroke-width="1.4"/>
      <g transform="rotate(-8 140 96)"><rect x="96" y="90" width="98" height="10" rx="5" fill="#15131a" stroke="#000" stroke-width="1"/><path d="M182 92.5 q5 -2.5 9 0 q-4 2.5 -9 0 z" fill="#d1262b"/></g>
      <g transform="rotate(4 126 114)"><rect x="104" y="104" width="46" height="22" fill="#fffaf0"/>${noteText(spec.note || 'CHALLENGE ACCEPTED', 127, 115, 44)}</g>
      <rect x="250" y="110" width="22" height="34" fill="#3a2a20"/><rect x="254" y="100" width="14" height="12" fill="#f2d98a" opacity=".85"/>`;
    if (spec.place === 'grocery') body = `
      <rect width="320" height="180" fill="#222c3b"/><rect width="320" height="18" fill="#161d29"/>
      ${[30, 130, 230].map((x, k) => `<rect x="${x}" y="7" width="60" height="4" rx="2" fill="#eef6ff"${k === 1 ? ' class="neon"' : ''}/><rect x="${x - 10}" y="11" width="80" height="20" fill="#eef6ff" opacity=".05"/>`).join('')}
      <rect x="0" y="128" width="320" height="52" fill="#3b4352"/>${[...Array(16)].map((_, k) => `<rect x="${k * 20}" y="128" width="10" height="52" fill="#4a5466" opacity=".55"/>`).join('')}
      <rect x="6" y="34" width="112" height="94" fill="#2b3242"/>
      ${[40, 62, 84, 106].map((y, r) => `<rect x="6" y="${y + 18}" width="112" height="3" fill="#8a93a3"/>` + [...Array(11)].map((_, k) => `<rect x="${9 + k * 10}" y="${y + 18 - (8 + ((k * 7 + r * 3) % 6))}" width="8" height="${8 + ((k * 7 + r * 3) % 6)}" fill="${['#d64545', '#f2c14e', '#3f8f5a', '#e9e4d8', '#4a78c2', '#e07b2a'][(k + r * 2) % 6]}" opacity=".9"/>`).join('')).join('')}
      <rect x="238" y="30" width="80" height="98" fill="#0f151e"/>${[0, 1, 2].map(k => `<rect x="${241 + k * 26}" y="34" width="23" height="90" fill="#cfe8ff" opacity=".16"/>` + [52, 78, 104].map(y => [...Array(4)].map((_, j) => `<rect x="${244 + k * 26 + j * 5}" y="${y - 10}" width="3.4" height="10" rx="1" fill="${['#3f8f5a', '#d64545', '#e9e4d8'][(j + k) % 3]}" opacity=".7"/>`).join('')).join('')).join('')}
      <rect x="136" y="26" width="60" height="9" fill="#b3262b"/><text x="166" y="33" font-size="6.2" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="800" fill="#fff">EMPLOYEES ONLY</text>
      <rect x="134" y="37" width="64" height="93" fill="#0a0d12"/>
      <rect x="138" y="41" width="56" height="89" fill="url(#${id}warm)"/>
      <path d="M160 41 v10" stroke="#111" stroke-width="1"/><path d="M151 56 q15 -9 30 0 z" fill="#1f528f"/><path d="M151 56 L140 104 L192 104 L181 56 z" fill="#ffe7a3" opacity=".22"/>
      <path d="M138 104 L194 98 L194 130 L138 130 z" fill="#3274c4"/><path d="M138 100 L194 94 L194 98 L138 104 z" fill="#5a3219"/>
      <circle cx="158" cy="112" r="3.2" fill="#f8f5ec"/><circle cx="176" cy="108" r="3.2" fill="#f2c000"/><circle cx="150" cy="121" r="3.2" fill="#d62828"/>
      <path d="M198 37 L234 31 L234 138 L198 130 z" fill="#5d6675"/><circle cx="229" cy="86" r="1.8" fill="#c9a77c"/>
      <g transform="rotate(-3 216 76)"><rect x="202" y="64" width="28" height="24" fill="#fffaf0"/>${noteText(spec.note, 216, 76, 26)}</g>
      <rect x="0" y="118" width="74" height="62" fill="#5b4636"/><rect x="0" y="114" width="78" height="6" fill="#6f5643"/><rect x="38" y="98" width="24" height="16" rx="2" fill="#1c1f26"/><rect x="41" y="101" width="18" height="7" fill="#2f6b4a" opacity=".8"/>
      ${eyes ? glowEyes(270, 60, .35) : ''}`;
    if (spec.place === 'post') body = `
      <rect width="320" height="180" fill="#2b2a33"/><rect width="320" height="16" fill="#1b1a21"/>
      ${[40, 250].map(x => `<rect x="${x}" y="6" width="44" height="4" rx="2" fill="#f4ecd6"/><rect x="${x - 8}" y="10" width="60" height="18" fill="#f4ecd6" opacity=".05"/>`).join('')}
      <rect x="0" y="128" width="320" height="52" fill="#3e3a36"/>${[...Array(11)].map((_, k) => `<rect x="${k * 30}" y="128" width="15" height="52" fill="#4a4540" opacity=".6"/>`).join('')}
      <rect x="8" y="20" width="108" height="10" fill="#1d3557"/><text x="62" y="27.6" font-size="6.4" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="800" letter-spacing=".6" fill="#f4ecd6">POST OFFICE</text>
      <rect x="8" y="32" width="108" height="86" fill="#5c4325"/>
      ${[...Array(7)].map((_, r) => [...Array(7)].map((_, k) => `<rect x="${11 + k * 15}" y="${35 + r * 11.8}" width="13" height="9.8" rx="1" fill="#a07b3b"/><circle cx="${21 + k * 15}" cy="${40 + r * 11.8}" r="1" fill="#e2c275"/>`).join('')).join('')}
      <rect x="134" y="26" width="64" height="9" fill="#b3262b"/><text x="166" y="33" font-size="6.2" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="800" fill="#fff">SORTING ROOM</text>
      <rect x="134" y="37" width="64" height="93" fill="#0a0d12"/>
      <rect x="138" y="41" width="56" height="89" fill="url(#${id}warm)"/>
      <path d="M160 41 v10" stroke="#111" stroke-width="1"/><path d="M151 56 q15 -9 30 0 z" fill="#1d6b45"/><path d="M151 56 L140 104 L192 104 L181 56 z" fill="#ffe7a3" opacity=".22"/>
      <path d="M138 104 L194 98 L194 130 L138 130 z" fill="#16935a"/><path d="M138 100 L194 94 L194 98 L138 104 z" fill="#5a3219"/>
      <circle cx="152" cy="122" r="3.2" fill="#f8f5ec"/><circle cx="166" cy="114" r="3.2" fill="#111"/><circle cx="173" cy="114.5" r="3.2" fill="#f47b20"/><circle cx="184" cy="108" r="3.2" fill="#d62828"/>
      <path d="M154 119 q4 -12 26 -10" fill="none" stroke="#fff" stroke-width="1" stroke-dasharray="2 2" opacity=".75"/>
      <path d="M198 37 L234 31 L234 138 L198 130 z" fill="#5d6675"/><circle cx="229" cy="86" r="1.8" fill="#c9a77c"/>
      <g transform="rotate(-3 216 76)"><rect x="202" y="64" width="28" height="24" fill="#fffaf0"/>${noteText(spec.note, 216, 76, 26)}</g>
      <rect x="244" y="34" width="72" height="62" fill="#3a2f24"/>${[...Array(3)].map((_, r) => [...Array(4)].map((_, k) => `<rect x="${247 + k * 17}" y="${37 + r * 19.5}" width="15" height="17" fill="#1f1914"/>` + ((k + r) % 3 ? `<rect x="${249 + k * 17}" y="${45 + r * 19.5}" width="11" height="9" fill="${['#efe6d2', '#d9c9a3', '#f4ecd6'][(k + r) % 3]}" transform="rotate(${(k * 7 + r * 5) % 9 - 4} ${254 + k * 17} ${49 + r * 19.5})"/>` : '')).join('')).join('')}
      <path d="M248 150 q-6 -28 14 -34 q8 -6 18 0 q18 6 12 34 z" fill="#b8a47a"/><path d="M262 116 q6 -6 18 0" fill="none" stroke="#7d6c4a" stroke-width="2"/><path d="M286 152 q-2 -22 14 -26 q14 2 14 26 z" fill="#a8946a"/>
      <rect x="252" y="128" width="18" height="11" fill="#efe6d2" transform="rotate(-8 261 133)"/><path d="M252 128 l9 6 l9 -6" fill="none" stroke="#b3262b" stroke-width=".8" transform="rotate(-8 261 133)"/>
      <rect x="0" y="118" width="122" height="62" fill="#4b3a2a"/><rect x="0" y="114" width="126" height="6" fill="#6b5440"/><rect x="70" y="102" width="30" height="12" rx="2" fill="#2a2620"/><rect x="74" y="98" width="22" height="5" fill="#8a8a8a"/>
      ${eyes ? glowEyes(282, 62, .35) : ''}`;
    if (spec.place === 'bowl') { // the back wall of lanes with pins, scoreboards, then the pool table by the snack bar and three bowlers
      const bowler = (x, shirt, h, ball) => `<g transform="translate(${x} 0)"><rect x="-7" y="${126 - h}" width="14" height="${h - 28}" rx="4" fill="${shirt}"/><rect x="-7" y="${126 - h + 8}" width="14" height="2.4" fill="#fff" opacity=".7"/><circle cx="0" cy="${126 - h - 6}" r="6" fill="#c99a74"/><rect x="-6" y="98" width="5" height="28" fill="#2a2a35"/><rect x="1" y="98" width="5" height="28" fill="#2a2a35"/>${ball ? `<circle cx="${ball}" cy="${126 - h + 22}" r="5" fill="#2a1d5a"/>` : ''}</g>`;
      body = `
      <rect width="320" height="180" fill="#1c1630"/><rect width="320" height="14" fill="#120e22"/>
      ${[...Array(5)].map((_, k) => `<rect x="${12 + k * 62}" y="18" width="50" height="16" rx="2" fill="#0b0a14" stroke="#3a2f66"/><text x="${37 + k * 62}" y="29.5" font-size="8" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="800" fill="${k % 2 ? '#f2c14e' : '#7fd3ff'}">${['X', '9 /', 'X', '7 2', 'X'][k]}</text>`).join('')}
      <rect x="0" y="40" width="320" height="34" fill="#2a2244"/>
      ${[...Array(5)].map((_, k) => `<rect x="${8 + k * 62}" y="44" width="56" height="30" fill="#d9b98a"/><rect x="${8 + k * 62}" y="44" width="56" height="6" fill="#100c1c"/>` + [[0, 0], [-4, -2], [4, -2], [-8, -4], [0, -4], [8, -4]].map(([dx, dy]) => `<rect x="${35 + k * 62 + dx}" y="${60 + dy}" width="3" height="8" rx="1.5" fill="#f8f5ec"/><rect x="${35 + k * 62 + dx}" y="${62 + dy}" width="3" height="1" fill="#d62828"/>`).join('')).join('')}
      <rect x="0" y="74" width="320" height="54" fill="#2b2140"/><path d="M0 92 h320" stroke="#3d2f5c" stroke-width="2"/>
      <rect x="236" y="54" width="84" height="12" fill="#b3262b"/><text x="278" y="62.8" font-size="6.6" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="800" fill="#fff" letter-spacing=".6">SNACK BAR</text>
      <rect x="240" y="96" width="80" height="32" fill="#5b4636"/><rect x="236" y="92" width="84" height="5" fill="#7a5e47"/>
      <rect x="0" y="128" width="320" height="52" fill="#3a2a22"/>${[...Array(12)].map((_, k) => `<rect x="${k * 28}" y="128" width="14" height="52" fill="#46332a" opacity=".6"/>`).join('')}
      <path d="M40 98 q75 -10 150 0" fill="none" stroke="#ffe7a3" stroke-width="2" opacity=".35"/><rect x="104" y="80" width="24" height="5" rx="2" fill="#2a2a2a"/><path d="M90 85 L142 85 L170 120 L62 120 z" fill="#ffe7a3" opacity=".14"/>
      <path d="M52 132 L180 132 L170 118 L62 118 z" fill="#16935a"/><path d="M48 136 L184 136 L180 132 L52 132 z" fill="#5a3219"/><rect x="54" y="136" width="6" height="16" fill="#3a2010"/><rect x="172" y="136" width="6" height="16" fill="#3a2010"/>
      <circle cx="96" cy="126" r="2.6" fill="#f8f5ec"/><circle cx="128" cy="122" r="2.6" fill="#f2c000"/><circle cx="134" cy="125" r="2.6" fill="#1d4fd8"/><circle cx="148" cy="121" r="2.6" fill="#d62828"/>
      ${bowler(200, '#d64545', 56, 0)}${bowler(222, '#3f8fd6', 52, 9)}${bowler(26, '#f2c14e', 62, 0)}
      <g transform="rotate(-4 290 116)"><rect x="276" y="104" width="28" height="22" fill="#fffaf0"/>${noteText(spec.note, 290, 115, 26)}</g>
      ${eyes ? glowEyes(160, 56, .35) : ''}`;
    }
    const snowy = ['mirror', 'bedroom', 'grocery', 'post', 'bowl'].includes(spec.place) ? '' : snow(id, 40, 0, 0, 320, 180);
    return `<svg viewBox="0 0 320 180" class="scene" role="img" aria-label="${(spec.alt || 'Point Pleasant on a snowy night').replace(/"/g, '&quot;')}">${defs}${body}${snowy}${spec.mood === 'cool' ? '<rect width="320" height="180" fill="#10224a" opacity=".25"/>' : ''}</svg>`;
  }

  function sceneSVG(spec = {}, opts = {}) {
    const id = 'sc' + (++uid), who = spec.who || [], props = spec.props || [], mood = spec.mood || 'warm';
    if (spec.place) return placeSVG(spec, opts);
    const o = { tokens: opts.tokens || 0, eve: props.includes('eve'), note: spec.note };
    const lamp = mood === 'dark' ? 0 : mood === 'cool' ? .35 : .85;
    let s = `<svg viewBox="0 0 320 180" class="scene" role="img" aria-label="${(spec.alt || 'The Blue Chalk bar at night').replace(/"/g, '&quot;')}">
<defs>
  <clipPath id="${id}w"><rect x="16" y="20" width="76" height="80"/></clipPath>
  <linearGradient id="${id}wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b1b14"/><stop offset="1" stop-color="#160e0a"/></linearGradient>
  <linearGradient id="${id}sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1730"/><stop offset="1" stop-color="#22385e"/></linearGradient>
  <radialGradient id="${id}cone" cx="50%" cy="0" r="100%"><stop offset="0" stop-color="#ffe7a3" stop-opacity="${lamp}"/><stop offset="1" stop-color="#ffe7a3" stop-opacity="0"/></radialGradient>
  <radialGradient id="CANDLE"><stop offset="0" stop-color="#ffcf5a" stop-opacity=".55"/><stop offset="1" stop-color="#ffcf5a" stop-opacity="0"/></radialGradient>
  <pattern id="${id}plaid" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#b3202b"/><rect width="8" height="3" y="2.5" fill="#7a1018" opacity=".7"/><rect width="3" height="8" x="2.5" fill="#7a1018" opacity=".7"/><rect width="8" height=".8" y="6.5" fill="#1a0a0a" opacity=".5"/></pattern>
  <filter id="${id}glow" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="1.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
</defs>
<rect width="320" height="180" fill="url(#${id}wall)"/>
${[...Array(11)].map((_, k) => `<rect x="${k * 30}" y="0" width="1" height="180" fill="#000" opacity=".25"/>`).join('')}
<rect x="0" y="112" width="320" height="68" fill="#120b08"/>
<rect x="14" y="18" width="80" height="84" fill="#3a2418"/><rect x="16" y="20" width="76" height="80" fill="url(#${id}sky)"/>
<circle cx="74" cy="36" r="7" fill="#f4f1e0" opacity=".9"/>
${props.includes('sleigh') ? `<g clip-path="url(#${id}w)"><g transform="translate(0 40)"><g class="sleigh">${PROPS.sleigh()}</g></g></g>` : ''}
${props.includes('wings') ? `<g clip-path="url(#${id}w)"><g transform="translate(0 38)"><g class="sleigh">${PROPS.wings()}</g></g></g>` : ''}
<path d="M16 92 q20 -6 38 -2 q20 4 38 -1 v11 h-76 z" fill="#e8eef7"/>
${snow(id, 26, 16, 20, 76, 80)}
${props.includes('eyes') ? `<g clip-path="url(#${id}w)">${PROPS.eyes()}</g>` : ''}
<rect x="53" y="20" width="2" height="80" fill="#3a2418"/><rect x="16" y="58" width="76" height="2" fill="#3a2418"/>
<rect x="10" y="100" width="88" height="4" fill="#4a2e1e"/>
${props.includes('notice') ? PROPS.notice() : ''}
<text x="160" y="40" text-anchor="middle" font-family="Georgia,serif" font-size="19" font-style="italic" fill="#7cc4ff" filter="url(#${id}glow)" class="neon">Blue Chalk</text>
${[...Array(16)].map((_, k) => `<circle cx="${8 + k * 20}" cy="${8 + (k % 2) * 3}" r="2.2" fill="${['#ff5a5a', '#4ddc8a', '#ffd84d', '#5aa8ff'][k % 4]}" opacity="${mood === 'dark' ? .25 : .95}"/>`).join('')}
<path d="M0 8 ${[...Array(16)].map((_, k) => `Q${k * 20 + 18} ${14 + (k % 2) * 3} ${k * 20 + 28} ${8 + ((k + 1) % 2) * 3}`).join(' ')}" stroke="#1a120c" stroke-width=".8" fill="none"/>
${props.includes('door') ? PROPS.door() : ''}
${props.includes('photos') ? PROPS.photos() : ''}
${props.includes('board') || props.includes('eve') ? PROPS.board(o) : ''}
<rect x="214" y="70" width="106" height="4" fill="#4a2e1e"/>
${['#2f7a4a', '#7a1f1f', '#c9a77c', '#2f4a7a', '#7a5a1f', '#4a2f7a'].map((c, k) => `<rect x="${222 + k * 15}" y="${56 + (k % 2) * 3}" width="6" height="${14 - (k % 2) * 3}" rx="1.5" fill="${c}" opacity=".85"/>`).join('')}
${who.includes('crowd') ? PEOPLE.crowd() : ''}
${who.includes('kane') ? PEOPLE.kane(...SPOT.kane) : ''}
${who.includes('dot') ? PEOPLE.dot(...SPOT.dot) : ''}
<rect x="214" y="112" width="106" height="68" fill="#4a2a16"/><rect x="210" y="108" width="110" height="6" rx="2" fill="#6b3e20"/>
${props.includes('jar') ? PROPS.jar(o) : ''}${props.includes('cocoa') ? PROPS.cocoa() : ''}
<path d="M160 52 v12" stroke="#1a120c" stroke-width="1.2"/><path d="M140 72 q20 -12 40 0 z" fill="#0e5a34"/><rect x="140" y="71" width="40" height="2" fill="#f2c14e" opacity=".7"/>
<path d="M140 73 L92 150 L228 150 L180 73 z" fill="url(#${id}cone)"/>
<path d="M78 138 L242 138 L256 172 L64 172 z" fill="#5a3219"/><path d="M86 140 L234 140 L246 166 L74 166 z" fill="#137a45"/>
<path d="M86 140 L234 140 L246 166 L74 166 z" fill="url(#${id}cone)" opacity=".6"/>
<circle cx="88" cy="141" r="2.6" fill="#050505"/><circle cx="232" cy="141" r="2.6" fill="#050505"/><circle cx="76" cy="165" r="3.2" fill="#050505"/><circle cx="244" cy="165" r="3.2" fill="#050505"/>
<circle cx="132" cy="156" r="3.4" fill="#f8f5ec"/><circle cx="196" cy="148" r="3.2" fill="${opts.ball || '#f2c000'}"/>
${props.filter(p => ['token', 'feather', 'note', 'chalk', 'cuecase', 'papers', 'torn'].includes(p)).map(p => PROPS[p](o)).join('')}
<rect x="70" y="172" width="180" height="8" fill="#3a2010"/>
${who.includes('flannel') ? PEOPLE.flannel(...SPOT.flannel, id) : ''}
${who.includes('chris') ? PEOPLE.chris(...SPOT.chris) : ''}
${who.includes('lulu') ? PEOPLE.lulu(...SPOT.lulu) : ''}
${who.includes('rook') ? PEOPLE.rook(...SPOT.rook) : ''}
${props.includes('candles') ? PROPS.candles() : ''}
${mood === 'cool' ? '<rect width="320" height="180" fill="#10224a" opacity=".32"/>' : ''}
${mood === 'dark' ? '<rect width="320" height="180" fill="#05070f" opacity=".55"/>' + PROPS.candles() : ''}
</svg>`;
    return s;
  }

  // Animations live in the page's CSS: .scene .snow (a and b), .neon, .glint, .flame, .steam, .sleigh.
  const api = { sceneSVG, PEOPLE: Object.keys(PEOPLE), PROPS: Object.keys(PROPS) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Scenes = api;
})(this);
