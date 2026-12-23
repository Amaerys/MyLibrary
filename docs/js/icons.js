// Every drawn sign in the app: no emojis anywhere. In any text, ⟦name⟧ is shown as the sign of that name:
// h() in util.js swaps it in. Where only plain text fits (labels, a <select>, a picture), the sign is left out.
// The pictures are the owner's "Seventies print" (seventies.js, made by the art script and shared with the family: replace that file, don't
// edit it). ART holds the few plain controls it leaves out: a 24 by 24 line drawing in the text's colour, class "t" is the tint.
import { PRINT, drawing } from './seventies.js';
const t = (d) => `<path class="t" d="${d}"/>`, l = (d) => `<path d="${d}"/>`;
export const ART = {
  back: [l('M4 9.5h10a5 5 0 0 1 0 10H9M8 5 3.8 9.5 8 14')],
  pick: ['<rect x="4" y="4" width="16" height="16" rx="4"/>' + l('m8 12.2 2.8 2.8L16.3 9')],
  tune: [l('M4 7h8M17 7h3M4 17h3M12 17h8') + '<circle class="t" cx="14.5" cy="7" r="2.5"/><circle cx="14.5" cy="7" r="2.5"/><circle class="t" cx="9.5" cy="17" r="2.5"/><circle cx="9.5" cy="17" r="2.5"/>'],
  grid: ['<rect class="t" x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect class="t" x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>'],
  rows: [l('M9.5 6.5H20M9.5 12H20M9.5 17.5H20') + '<circle class="d" cx="5" cy="6.5" r="1.3"/><circle class="d" cx="5" cy="12" r="1.3"/><circle class="d" cx="5" cy="17.5" r="1.3"/>'],
};
export const LIST_SIGNS = ['pin', 'star', 'heart', 'moon', 'cup', 'fire', 'mind', 'ears', 'two', 'cupwin', 'tear', 'tree', 'plane', 'pulse', 'house', 'de', 'dragon', 'castle', 'mystery', 'candle', 'rocket', 'music', 'quill', 'leaf'];
const RE = /⟦([a-z-]+)⟧\s?/;
/** The drawing itself, as an element. */
export function signEl(name) {
  const a = ART[name], b = document.createElement('span'); b.className = 'sg'; b.setAttribute('aria-hidden', 'true'); if (Object.hasOwn(PRINT, name)) { b.classList.add('pr'); b.dataset.sg = name; b.innerHTML = `<svg viewBox="0 0 48 48" focusable="false">${drawing(name)}</svg>`; return b; }
  if (!a) return b;
  if (a[1]) b.style.setProperty('--sg', a[1]); b.dataset.sg = name; b.innerHTML = `<svg viewBox="0 0 24 24" focusable="false">${a[0]}</svg>`; return b;
}
/** Text with ⟦names⟧ in it, as nodes. */
export function withSigns(text) {
  let rest = String(text); if (!rest.includes('⟦')) return [document.createTextNode(rest)];
  const out = []; for (let m; (m = RE.exec(rest));) { if (m.index) out.push(document.createTextNode(rest.slice(0, m.index))); const e = signEl(m[1]); out.push(e); rest = rest.slice(m.index + m[0].length); if (rest) e.classList.add('gap'); } if (rest) out.push(document.createTextNode(rest)); return out;
}
/** The same text for places that take words only. */
export const wordsOnly = (text) => { const s = String(text); return s.includes('⟦') ? s.replace(/⟦[a-z-]+⟧\s?/g, '').trim() : s; };
