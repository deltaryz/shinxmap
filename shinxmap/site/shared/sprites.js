/* shinxmap, 6 of 15: the front pictures of the Pokemon (sprites_build.py), beside their names in the text and in an exported image. In the colors picked on top, as the battle screen of the game shows them.
   One pixel of a picture is always a whole number of real pixels, and starts on one. FireRed has no pictures yet: there nothing of this happens */
'use strict';
const PICS = {red: 'rb', blue: 'rb', 'blue-jp': 'rb', 'red-jp': 'rg', green: 'rg', yellow: 'y', 'yellow-jp': 'y', gold: 'g', 'gold-jp': 'g', silver: 's', 'silver-jp': 's', crystal: 'c', 'crystal-jp': 'c'}, FRAME = 56;      // the file of each game; the side of the largest picture
const picFiles = {}, picSets = {}, drawnPics = new Map(); let picsLost = false;      // the last: the file did not come, so the text does without, until the game is picked again or the network is back
/* the pictures of a game, asked for when they are first needed: null for a game without any */
const askPics = game => {
  const f = PICS[game]; if (!f) return Promise.resolve(null); if (picSets[game]) return Promise.resolve(picSets[game]);
  if (!picFiles[f]) { picFiles[f] = readJson(`data/spr-${f}.json`); picFiles[f].catch(() => { picFiles[f] = null; }); }
  return picFiles[f].then(d => picSets[game] || (picSets[game] = {at: new Map(d.n.map((n, i) => [n, i])), first: Object.values(d.p)[0], ...Object.values(d.g)[0], ...d.g[game], sets: d.p}));
};
const picKey = n => plain(species(n)).replace(' (male)', 'm').replace(' (female)', 'f').toLowerCase().replace(/[^a-z0-9]/g, '').replace('oddegg', 'egg');
/* the four colors: a palette for each species, else the one that Gray, GB and a Game Boy Color with an old cartridge have for everything */
function picInk(set, i) { const c = set.c[scheme] || scheme !== 'gray' && scheme !== 'green' && set.c.all; return c ? c[set.i[i]] : G.palettes[scheme][scheme === 'gbc' ? isRed() ? 'RED' : G.list[0].gbc : 'ALL']; }
/* the picture as a canvas, cut to what can be seen, the ground around it clear. null: none of that name, or not there yet */
function monPic(name) {
  const set = picSets[G.game], i = set && set.at.get(picKey(name)); if (i === undefined || !set) return null;
  const ink = picInk(set, i), id = `${G.game}|${i}|${ink.join()}`; let c = drawnPics.get(id); if (c) return c;
  const own = set.sets[set.p]; c = drawPic(own[i] || set.first[i], ink); if (picKey(name) === 'unown') c = rim(c); if (drawnPics.size > 600) drawnPics.clear(); drawnPics.set(id, c); return c;
}
function drawPic([w, h, t, gaps = [], keep = []], ink) {
  const d = bytes(t), px = new Uint8Array(w * h), out = new Uint32Array(w * h), todo = [];
  for (let k = 0; k < px.length; k++) px[k] = d[k >> 2] >> 6 - (k & 3) * 2 & 3;
  const clear = k => { if (!px[k] && !keep.includes(k)) { px[k] = 4; todo.push(k); } }; for (let x = 0; x < w; x++) { clear(x); clear((h - 1) * w + x); } for (let y = 0; y < h; y++) { clear(y * w); clear(y * w + w - 1); } gaps.forEach(clear);      // gaps: white closed in by the outline that is ground all the same. keep: where the outline is open, so the white behind it stays
  while (todo.length) { const k = todo.pop(), x = k % w; if (x) clear(k - 1); if (x < w - 1) clear(k + 1); if (k >= w) clear(k - w); if (k < px.length - w) clear(k + w); }
  const col = ink.map(q => 0xff000000 | parseInt(q.slice(4), 16) << 16 | parseInt(q.slice(2, 4), 16) << 8 | parseInt(q.slice(0, 2), 16)); for (let k = 0; k < px.length; k++) out[k] = px[k] > 3 ? 0 : col[px[k]];
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), m = g.createImageData(w, h); m.data.set(new Uint8Array(out.buffer)); g.putImageData(m, 0, 0); return c;
}
/* a light line around a picture: Unown is black, and so is the ground */
function rim(c) {
  const o = document.createElement('canvas'); o.width = c.width + 2; o.height = c.height + 2; const g = o.getContext('2d');
  for (const [x, y] of [[0, 1], [2, 1], [1, 0], [1, 2]]) g.drawImage(c, x, y); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#968eac'; g.fillRect(0, 0, o.width, o.height);
  g.globalCompositeOperation = 'source-over'; g.drawImage(c, 1, 1); return o;
}

/* ---------- in the text ----------
   info.js writes an empty slot, all of one size, so nothing moves when the pictures come. What stands in a slot is put there here */
const picsOn = () => opts.spr && !picsLost && !!PICS[G.game];
const slot = name => picsOn() ? `<span class="sp" data-p="${esc(picKey(name))}"></span>` : '';
const withSlot = () => picsOn() ? ' wp' : '';               // the class of what has a slot at its left
/* how many real pixels one of a picture takes: a row stays about as high as without (52 px). Between two steps the one nearer to that, 2 a little before the others (delta) */
const picStep = r => { const q = 52 * r / FRAME; return q < 1.35 ? 1 : q < 2.6 ? 2 : Math.round(q); };
let picSize = '', picsSeen = null;
function placePics() {
  const box = $('info'), l = box.getElementsByClassName ? box.getElementsByClassName('sp') : []; if (!l.length || !G) { if (G && balls) balls.place(); return; }
  const r = realRatio(), k = picStep(r), size = `${FRAME * k / r}px`, set = picSets[G.game], css = document.documentElement.style; if (size !== picSize) css.setProperty('--sp', picSize = size);
  const pad = getComputedStyle(box); box.classList.toggle('tight', box.clientWidth - parseFloat(pad.paddingLeft) - parseFloat(pad.paddingRight) < 400);      // no room for name, Seen and Caught side by side
  if (balls) balls.place();                                 // sets how high the rows are, so before the pictures are placed
  if (set) {
    const all = [...l];
    for (const e of all) {
      const c = monPic(e.dataset.p); if (!c) continue; let i = e.firstChild; if (!i) { i = new Image(); i.alt = ''; i.decoding = 'sync'; i.draggable = false; e.append(i); }
      if (i.pic !== c) { i.pic = c; i.src = c.url || (c.url = c.toDataURL()); } i.style.width = c.width * k / r + 'px'; i.style.height = c.height * k / r + 'px';
    }
    /* in the middle of its slot, from there to the nearest real pixel. First all are measured, then all are moved. The text rests on whole pixels when it is scrolled */
    const top = scroller().scrollTop, at = all.map(e => e.getBoundingClientRect()), to = (from, room, n) => (Math.round((from + room / 2) * r - n * k / 2) / r - from) + 'px';
    all.forEach((e, n) => { const i = e.firstChild, q = at[n]; if (!i || !q.width) return; i.style.left = to(q.left, q.width, i.pic.width); i.style.top = to(q.top + top, q.height, i.pic.height); });
  }
  if (picsSeen && picsSeen.takeRecords) picsSeen.takeRecords();      // what this has changed itself
}
/* the pictures of the game on screen, for the text: from setVersion() and when the option is switched on */
function wantPics(anew) {
  if (anew) picsLost = false; if (!picsOn()) return; const game = G.game;
  askPics(game).then(() => { if (G.game === game) placePics(); }, () => { if (G.game !== game) return; picsLost = true; if (cur) redraw(); });
}
{ /* whatever changes the text, or shows a part of it, comes past here before it is drawn */
  const box = $('info'); picsSeen = new MutationObserver(placePics); picsSeen.observe(box, {childList: true, subtree: true, attributes: true, attributeFilter: ['hidden']});
  new ResizeObserver(placePics).observe(box); addEventListener('resize', placePics); addEventListener('online', () => { if (picsLost && G) { wantPics(true); if (cur) redraw(); } });
  const dpr = () => { const q = matchMedia(`(resolution:${devicePixelRatio}dppx)`), f = () => { q.removeEventListener('change', f); placePics(); dpr(); }; q.addEventListener('change', f); }; dpr();      // the zoom of a browser, or another screen
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', placePics);
}
