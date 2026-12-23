// Leaves the app standing at a screen worth looking at: run=show&view=<name below>. For screenshots, no checks.
import { tap, type, go, sleep, $, $$ } from './kit.js';
const at = {
  panel: async () => { await go('library'); await tap('.lib-more'); },
  menu: async () => { await go('library'); await type('.lib-search', 'salt station'); await tap('.pc-more', 'menu for Salt Station'); await tap('.qm .kc', 'New list'); await type('.sheet input[type=text]', 'Rainy days'); await tap('.sheet .btn', 'Make it'); },
  order: async () => { await go('library'); await tap('.lh-acts .btn', 'Select'); for (let i = 0; i < 7; i++) await tap($$('.wall .pc-hit')[i], '', 40); await tap('.sel-bar .btn', 'Do'); await tap('.sheet .kc', 'New list'); await type('.sheet:last-child input[type=text]', 'Top of the year'); await tap('.sheet .flag', 'Numbered'); await tap('.sheet .btn', 'Make it'); $$('.sheet-bg').pop()?.remove(); await sleep(350); await tap('.sel-bar .btn', 'Stop'); await tap('.lib-cols .kc', 'Top of the year'); if (!LAB.view.includes('wall')) await tap('.list-bar .btn', 'Order'); },
  many: async () => { await go('library'); await tap('.lh-acts .btn', 'Select'); for (let i = 0; i < 3; i++) await tap($$('.wall .pc-hit')[i], '', 40); },
  groups: async () => { await go('library'); await tap('.lib-more'); const e = $('.lib-panel select[aria-label=Groups]'); e.value = 'month'; e.dispatchEvent(new Event('change', { bubbles: true })); await tap('.lib-more'); await tap('.seg[aria-label=View] button[aria-label=List]'); },
  arrange: async () => { await go('today'); await tap('.arrange'); },
  mood: async () => { await go('today'); await tap('.pk-feel'); },
  signs: async () => { const { ART, signEl } = await import('../../docs/js/icons.js'); const b = document.createElement('div'); b.style.cssText = 'position:fixed;inset:0;z-index:999;background:#12121e;color:#fff;display:grid;grid-template-columns:repeat(8,1fr);gap:6px;padding:10px;align-content:start;font-size:32px;text-align:center'; for (const k of Object.keys(ART)) { const c = document.createElement('div'); c.append(signEl(k)); c.insertAdjacentHTML('beforeend', `<div style="font-size:9px">${k}</div>`); b.append(c); } document.body.append(b); },
  find: async () => { await tap('#btnSearch'); await type('.search input', 'winter'); },
  add: async () => { await tap('#btnLog'); await tap('.pm-opt', 'Add a title'); await type('.search input', 'planet earth'); },
};
export default async (say) => { const k = (LAB.view || '').split('-')[0]; if (!at[k]) return say(`one of: ${Object.keys(at).join(', ')}`); await at[k](); say('ready'); };
