// Every drawn sign in the app, in one place: no emojis anywhere. In any text, ⟦name⟧ is shown as the sign of that name:
// h() in util.js swaps it in. Where only plain text fits (labels, a <select>, a picture), the sign is left out.
// To change the art, change ART: a 24 by 24 drawing. Lines take the text's colour; class "t" is the tint, which takes the
// colour given beside it, or else the text's own.
const t = (d) => `<path class="t" d="${d}"/>`, l = (d) => `<path d="${d}"/>`;
export const ART = {
  // kinds of media
  anime: [t('M2.5 13C5 7.5 8.3 5.5 12 5.5s7 2 9.5 7.5c-2.6 3.7-5.7 5.5-9.5 5.5S5.1 16.7 2.5 13z') + l('M2.5 13C5 7.5 8.3 5.5 12 5.5s7 2 9.5 7.5M5.5 16.2c1.9 1.5 4 2.3 6.5 2.3s4.6-.8 6.5-2.3M4 7.5 2.8 6M8 5 7.4 3.2M16 5l.6-1.8M20 7.5 21.2 6') + '<ellipse cx="12" cy="12.3" rx="3.6" ry="4.6"/><circle class="d" cx="10.9" cy="10.7" r="1.3"/>', '#ff4fa3'],
  show: [t('M3 8.5h18v11H3z') + '<rect x="3" y="8" width="18" height="12" rx="3"/>' + l('M8.5 3.5 12 8l3.5-4.5M16.5 11.5v5M6.5 16.5c1.5-3.5 3.5-3.5 6.5-4'), '#7c6cff'],
  movie: [t('M3 7h18v3.2a1.9 1.9 0 0 0 0 3.6V17H3v-3.2a1.9 1.9 0 0 0 0-3.6z') + l('M3 7h18v3.2a1.9 1.9 0 0 0 0 3.6V17H3v-3.2a1.9 1.9 0 0 0 0-3.6zM8 7v1.5M8 11.3v1.5M8 15.5V17') + l('m14.5 9.3.9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2-1.45-1.4 2-.3z'), '#ffb000'],
  manga: [t('M12 3.5 14.3 6l3.5-1.2.2 3.6 3.5 1.6-2.5 2.5 1.3 3.5-3.7.2L12 20.5l-1.3-3.9-4.2.6.5-3.6L3 11.5l3.3-2L5.8 5.8l3.7.6z') + l('M12 3.5 14.3 6l3.5-1.2.2 3.6 3.5 1.6-2.5 2.5 1.3 3.5-3.7.2L12 20.5l-1.3-3.9-4.2.6.5-3.6L3 11.5l3.3-2L5.8 5.8l3.7.6z') + l('M12 8.5v3.8M12 14.6v.1'), '#c47bff'],
  book: [t('M12 6.5C9.8 5 6.8 4.5 3 4.8v13.4c3.8-.3 6.8.3 9 1.8 2.2-1.5 5.2-2.1 9-1.8V4.8c-3.8-.3-6.8.2-9 1.7z') + l('M12 6.5C9.8 5 6.8 4.5 3 4.8v13.4c3.8-.3 6.8.3 9 1.8 2.2-1.5 5.2-2.1 9-1.8V4.8c-3.8-.3-6.8.2-9 1.7zM12 6.5V20M15.5 5.4V11l1.6-1.3L18.7 11V4.8'), '#b8f03c'],
  game: [t('M7.5 7h9c3 0 5 3.6 5 7.5 0 2-1 3.5-2.5 3.5-1.9 0-2.6-2.5-4.3-2.5H9.3C7.6 15.5 6.9 18 5 18c-1.5 0-2.5-1.5-2.5-3.5 0-3.9 2-7.5 5-7.5z') + l('M7.5 7h9c3 0 5 3.6 5 7.5 0 2-1 3.5-2.5 3.5-1.9 0-2.6-2.5-4.3-2.5H9.3C7.6 15.5 6.9 18 5 18c-1.5 0-2.5-1.5-2.5-3.5 0-3.9 2-7.5 5-7.5zM8 9.3v3.6M6.2 11.1h3.6M15 12.3v.1M17.3 9.9v.1M12 7V4.5'), '#21d4fd'],
  album: [t('M12 4.5a7.5 7.5 0 1 1 0 15z') + '<rect x="3" y="4.5" width="11" height="15" rx="1.8"/>' + l('M14 4.8a7.5 7.5 0 0 1 0 14.4M14 9.3a2.9 2.9 0 0 1 0 5.4M6.5 15.5v-5.2l3.8-1v5') + '<circle cx="5.9" cy="15.5" r=".7"/><circle cx="9.7" cy="14.3" r=".7"/>', '#ff7a1a'],
  all: [t('M12 3c.8 5.2 3.8 8.2 9 9-5.2.8-8.2 3.8-9 9-.8-5.2-3.8-8.2-9-9 5.2-.8 8.2-3.8 9-9z') + l('M12 3c.8 5.2 3.8 8.2 9 9-5.2.8-8.2 3.8-9 9-.8-5.2-3.8-8.2-9-9 5.2-.8 8.2-3.8 9-9z')],
  // things you do
  play: [t('M7.5 5v14l11-7z') + l('M7.5 5v14l11-7z')], pause: [t('M6 5h4v14H6zM14 5h4v14h-4z') + l('M6 5h4v14H6zM14 5h4v14h-4z')],
  again: [l('M4.5 12a7.5 7.5 0 0 1 13-5l2 2M19.5 4.5V9H15M19.5 12a7.5 7.5 0 0 1-13 5l-2-2M4.5 19.5V15H9')], back: [l('M4 9.5h10a5 5 0 0 1 0 10H9M8 5 3.8 9.5 8 14')],
  heart: [t('M12 20S3.5 15 3.5 9.2A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8.5 2.2C20.5 15 12 20 12 20z') + l('M12 20S3.5 15 3.5 9.2A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8.5 2.2C20.5 15 12 20 12 20zM7 9.3c.2-1 .9-1.7 1.9-1.8'), '#ff4fa3'],
  yes: [t('M8 11h11l-1.5 9H8z') + l('M8 11.5 11.5 4c1.5 0 2.3 1 2 2.6L13 10h5.2c1.2 0 2 1 1.7 2.2l-1.5 6.3c-.2.9-1 1.5-1.9 1.5H8M4 11.5h4V20H4z'), '#b8f03c'],
  no: [t('M8 13h11l-1.5-9H8z') + l('M8 12.5 11.5 20c1.5 0 2.3-1 2-2.6L13 14h5.2c1.2 0 2-1 1.7-2.2l-1.5-6.3c-.2-.9-1-1.5-1.9-1.5H8M4 12.5h4V4H4z'), '#ff4d6d'],
  pen: [t('M5 15 15.5 4.5l4 4L9 19l-5 1z') + l('M5 15 15.5 4.5l4 4L9 19l-5 1zM13 7l4 4')], picture: ['<rect x="3" y="4.5" width="18" height="15" rx="2.5"/>' + t('M3.5 17 9 11l4 4 3-2.5 4.5 4.5v2.5h-17z') + l('m3.5 17 5.5-6 4 4 3-2.5 4.5 4.3') + '<circle cx="15.5" cy="8.7" r="1.4"/>'],
  save: [l('M12 4v11M7.5 11l4.5 4.5 4.5-4.5M4.5 19.5h15')], load: [l('M12 4v11M7.5 11l4.5 4.5 4.5-4.5M4.5 15v3a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-3')],
  dice: [t('M12 2.8 20 7.3v9.4l-8 4.5-8-4.5V7.3z') + l('M12 2.8 20 7.3v9.4l-8 4.5-8-4.5V7.3zM4 7.3l8 4.6 8-4.6M12 11.9v9.3') + '<circle class="d" cx="12" cy="7.3" r="1.1"/><circle class="d" cx="7" cy="12.6" r="1"/><circle class="d" cx="9.2" cy="16.8" r="1"/><circle class="d" cx="16" cy="14.7" r="1.1"/>'],
  pick: ['<rect x="4" y="4" width="16" height="16" rx="4"/>' + l('m8 12.2 2.8 2.8L16.3 9')], tune: [l('M4 7h8M17 7h3M4 17h3M12 17h8') + '<circle class="t" cx="14.5" cy="7" r="2.5"/><circle cx="14.5" cy="7" r="2.5"/><circle class="t" cx="9.5" cy="17" r="2.5"/><circle cx="9.5" cy="17" r="2.5"/>'],
  grid: ['<rect class="t" x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect class="t" x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>'],
  rows: [l('M9.5 6.5H20M9.5 12H20M9.5 17.5H20') + '<circle class="d" cx="5" cy="6.5" r="1.3"/><circle class="d" cx="5" cy="12" r="1.3"/><circle class="d" cx="5" cy="17.5" r="1.3"/>'],
  mic: ['<rect class="t" x="9" y="3" width="6" height="11" rx="3"/><rect x="9" y="3" width="6" height="11" rx="3"/>' + l('M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3')], spark: [t('M12 4c.6 4.3 3 6.8 7.5 7.5-4.5.7-6.9 3.2-7.5 7.5-.6-4.3-3-6.8-7.5-7.5C9 10.8 11.4 8.3 12 4z') + l('M12 4c.6 4.3 3 6.8 7.5 7.5-4.5.7-6.9 3.2-7.5 7.5-.6-4.3-3-6.8-7.5-7.5C9 10.8 11.4 8.3 12 4zM19 3.5v3M17.5 5h3')],
  // things that need you, places
  time: ['<circle class="t" cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="8.5"/>' + l('M12 7v5l3.3 2')], cloud: [t('M7 18.5a4 4 0 0 1-.6-7.95A6 6 0 0 1 18 9.7a4.4 4.4 0 0 1-.5 8.8z') + l('M7 18.5a4 4 0 0 1-.6-7.95A6 6 0 0 1 18 9.7a4.4 4.4 0 0 1-.5 8.8z')],
  basket: [t('M4 10h16l-1.8 9.5H5.8z') + l('M3 10h18M4.5 10l1.5 9.5h12l1.5-9.5M8 10l3-6M16 10l-3-6M9.5 13.5V16M14.5 13.5V16')], check: [l('M5 5h14v14H5zM8.5 12.2l2.5 2.5 4.5-5')],
  repair: [t('M5 19.5 4.5 15l7-6.5 4 4L9 19.5z') + l('M14.5 3.8a5 5 0 0 0-3.8 6.8l-6.4 6.4a1.9 1.9 0 0 0 2.7 2.7l6.4-6.4a5 5 0 0 0 6.8-5.8l-2.9 2.9-2.8-.9-.9-2.8z')], globe: ['<circle class="t" cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="8.5"/>' + l('M3.5 12h17M12 3.5c5 5 5 12 0 17M12 3.5c-5 5-5 12 0 17')],
  days: ['<rect class="t" x="4" y="5" width="16" height="15" rx="2.5"/><rect x="4" y="5" width="16" height="15" rx="2.5"/>' + l('M4 10h16M8.5 3v4M15.5 3v4M8 14h2M14 14h2')], chart: [l('M4 20h16M7 17v-5M12 17V6M17 17V9.5')],
  citrus: ['<circle class="t" cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="9"/>' + l('M12 6.5V17.5M7.2 9.3l9.6 5.4M16.8 9.3l-9.6 5.4'), '#ff8a1a'],
  de: ['<path d="M5 5h15.5l-2.7 4.3L20.5 14H5z" fill="#15151c" stroke="none"/><path d="M5 8h13.6l-.8 1.3.9 1.7H5z" fill="#e0332e" stroke="none"/><path d="M5 11h13.7l1.8 3H5z" fill="#f7c325" stroke="none"/>' + l('M5 3.5V21M5 5h15.5l-2.7 4.5 2.7 4.5H5')],
  // signs for your own lists
  pin: [t('M8.5 4h7l-1 5.5 3 3.5h-11l3-3.5z') + l('M8.5 4h7M9.5 4l.8 5.5L6.5 14h11l-3.8-4.5.8-5.5M12 14v6.5'), '#ff4fa3'], mark: [t('M6.5 4h11v16.5L12 16l-5.5 4.5z') + l('M6.5 4h11v16.5L12 16l-5.5 4.5z'), '#21d4fd'],
  star: [t('m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z') + l('m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z'), '#ffb000'],
  moon: [t('M19.5 14.5A8.3 8.3 0 0 1 9.5 4.5a8.3 8.3 0 1 0 10 10z') + l('M19.5 14.5A8.3 8.3 0 0 1 9.5 4.5a8.3 8.3 0 1 0 10 10zM16 4v3M14.5 5.5h3'), '#7c6cff'], cup: [t('M4 10h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z') + l('M4 10h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 11.5h1.5a2.2 2.2 0 0 1 0 4.5H17M8 7c-1-1.2 1-2 0-3.5M12.5 7c-1-1.2 1-2 0-3.5'), '#ff7a1a'],
  fire: [t('M12 21c-4 0-6.5-2.6-6.5-6.2C5.5 10.5 9.5 9 9.8 3c4 2 5.2 5 5 7.5 1-.5 1.5-1.3 1.7-2.5 1.5 2 2 4.2 2 6.3 0 4-2.5 6.7-6.5 6.7z') + l('M12 21c-4 0-6.5-2.6-6.5-6.2C5.5 10.5 9.5 9 9.8 3c4 2 5.2 5 5 7.5 1-.5 1.5-1.3 1.7-2.5 1.5 2 2 4.2 2 6.3 0 4-2.5 6.7-6.5 6.7zM12 21c-1.8-.4-2.8-1.6-2.8-3.2 0-1.8 1.6-2.6 2.3-4.3 1.8 1.2 3.3 2.6 3.3 4.5 0 1.6-1 2.7-2.8 3z'), '#ff5a36'],
  mind: [t('M11.5 5A3.5 3.5 0 0 0 5.3 7 3.5 3.5 0 0 0 4 12.5 3.6 3.6 0 0 0 6.5 18a3 3 0 0 0 5 1z') + l('M12 5.5A3.3 3.3 0 0 0 5.6 7a3.4 3.4 0 0 0-1.5 5.4A3.5 3.5 0 0 0 6.5 18 3 3 0 0 0 12 18.5zM12 5.5A3.3 3.3 0 0 1 18.4 7a3.4 3.4 0 0 1 1.5 5.4 3.5 3.5 0 0 1-2.4 5.6 3 3 0 0 1-5.5.5M8 10.5c1.2 0 2 .7 2 2M16 10.5c-1.2 0-2 .7-2 2'), '#c47bff'],
  ears: [t('M4 14h3.5v6H6a2 2 0 0 1-2-2zM20 14h-3.5v6H18a2 2 0 0 0 2-2z') + l('M4 18v-5.5a8 8 0 0 1 16 0V18M4 14h3.5v6H6a2 2 0 0 1-2-2zM20 14h-3.5v6H18a2 2 0 0 0 2-2z'), '#21d4fd'], two: [t('M3 19c0-3.5 2.3-5.5 5.5-5.5S14 15.5 14 19z') + '<circle cx="8.5" cy="8.5" r="3.2"/><circle cx="16.5" cy="9.5" r="2.5"/>' + l('M3 19.5c0-3.6 2.3-5.8 5.5-5.8s5.5 2.2 5.5 5.8M16 14.5c3 0 5 1.7 5 4.5'), '#b8f03c'],
  cupwin: [t('M7.5 4h9v5.5a4.5 4.5 0 0 1-9 0z') + l('M7.5 4h9v5.5a4.5 4.5 0 0 1-9 0zM7.5 5.5H4.3c0 3 1.2 4.8 3.5 5M16.5 5.5h3.2c0 3-1.2 4.8-3.5 5M12 14v3.5M8.5 20.5c0-2 1.5-3 3.5-3s3.5 1 3.5 3z'), '#ffb000'], tear: [t('M12 3.5c3.5 4.6 5.5 7.7 5.5 10.7a5.5 5.5 0 0 1-11 0c0-3 2-6.1 5.5-10.7z') + l('M12 3.5c3.5 4.6 5.5 7.7 5.5 10.7a5.5 5.5 0 0 1-11 0c0-3 2-6.1 5.5-10.7zM9.5 14.5a2.6 2.6 0 0 0 2.2 2.5'), '#21d4fd'],
  tree: [t('M12 3 6.5 10H9l-4 6h14l-4-6h2.5z') + l('M12 3 6.5 10H9l-4 6h14l-4-6h2.5zM12 16v5'), '#7bd65a'], plane: [t('M3 11.5 21 4l-5.5 16-4-6.5z') + l('M3 11.5 21 4l-5.5 16-4-6.5zM21 4 11.5 13.5'), '#21d4fd'],
  pulse: [t('M12 20S3.5 15 3.5 9.2A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8.5 2.2C20.5 15 12 20 12 20z') + l('M3 12.5h4.5l2-4 3.5 8 2-4h6'), '#ff4d6d'], house: [t('M5 11 12 4.5 19 11v9H5z') + l('M3.5 12 12 4l8.5 8M5.5 10.5V20h13v-9.5M10 20v-5.5h4V20'), '#ffb000'],
};
export const LIST_SIGNS = ['pin', 'star', 'heart', 'moon', 'cup', 'fire', 'mind', 'ears', 'two', 'cupwin', 'tear', 'tree', 'plane', 'pulse', 'house', 'de'];
const RE = /⟦([a-z]+)⟧\s?/;
/** The drawing itself, as an element. */
export function signEl(name) {
  const a = ART[name], b = document.createElement('span'); b.className = 'sg'; b.setAttribute('aria-hidden', 'true'); if (!a) return b;
  if (a[1]) b.style.setProperty('--sg', a[1]); b.dataset.sg = name; b.innerHTML = `<svg viewBox="0 0 24 24" focusable="false">${a[0]}</svg>`; return b;
}
/** Text with ⟦names⟧ in it, as nodes. */
export function withSigns(text) {
  let rest = String(text); if (!rest.includes('⟦')) return [document.createTextNode(rest)];
  const out = []; for (let m; (m = RE.exec(rest));) { if (m.index) out.push(document.createTextNode(rest.slice(0, m.index))); const e = signEl(m[1]); out.push(e); rest = rest.slice(m.index + m[0].length); if (rest) e.classList.add('gap'); } if (rest) out.push(document.createTextNode(rest)); return out;
}
/** The same text for places that take words only. */
export const wordsOnly = (text) => { const s = String(text); return s.includes('⟦') ? s.replace(/⟦[a-z]+⟧\s?/g, '').trim() : s; };
