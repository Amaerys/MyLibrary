// The lab's start (docs/lab.html): made-up titles in, the app up, then a script if one was asked for.
const o = window.LAB;
if (o.ui) localStorage.setItem('sudachi.ui', JSON.stringify({ ui: o.ui }));
if (o.seed) { const { seed, shifts } = await import('./seed.js'); const s = seed(o.seed, new Date()); if (s) localStorage.setItem('sudachi.state.v1', JSON.stringify(s)); localStorage.setItem('sudachi.shifts', JSON.stringify(shifts(new Date()))); }
if (o.view) location.hash = '#' + o.view;
await import('../../docs/js/app.js');
if (o.run) { await new Promise(r => setTimeout(r, 1200)); try { const m = await import(`./${o.run.replace(/[^\w-]/g, '')}.js`); await m.default(o.say); } catch (e) { o.say('✗ stopped: ' + (e.stack || e.message)); } }
