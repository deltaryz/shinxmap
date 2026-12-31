// "Show per-ball catch rates" and "Show decimals in catch rates" (site/shared/balls.js).
//   node tests/balls.js node [OLD_SITE]           no browser: the chances against a brute-force run of the games' algorithm and against the code of the ROMs, the levels, the lines of the tooltips. OLD_SITE: with the option off every map is written byte for byte as there
//   node tests/balls.js webkit|chromium phone|desktop      option on and off, columns, one line, row heights, nothing runs out, tooltip; pictures in tests/shots/balls_*.png
//   node tests/balls.js worst webkit|chromium     the longest rows, made up and real, in every size: pictures in tests/shots/balls_worst_*.png, and what is in them
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '../..'), SITE = process.env.SITE || path.join(__dirname, '../site'), read = f => JSON.parse(fs.readFileSync(path.join(SITE, f), 'utf8')), [mode = 'node', arg, only] = process.argv.slice(2);
let fails = 0; const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (x === undefined ? '' : '  [' + (typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 700) + ']')); if (!c) fails++; return c; };
const GAMES = {gen1: ['red', 'blue', 'yellow', 'red-jp', 'green', 'blue-jp', 'yellow-jp'], gen2: ['gold', 'silver', 'crystal', 'gold-jp', 'silver-jp', 'crystal-jp']}, P = 'Pok\u00e9 Ball', G = 'Great Ball', U = 'Ultra Ball', S = 'Safari Ball';

/* ---------- without a browser ---------- */
function inNode() {
  const B = require(path.join(SITE, 'shared/balls.js')), D = read('shared/balls.json'), near = (a, b) => Math.abs(a - b) < 1e-12;
  /* 1. the algorithm step by step, every pair of random bytes. Gen 1: a try whose Rand1 is out of range is thrown away, as the loop does */
  const slow1 = (ball, rate, max, hp, down) => {
    let yes = 0, all = 0;
    for (let r1 = 0; r1 < 256; r1++) {
      if (ball !== P) { if (r1 > 200) continue; if (ball !== G && r1 > 150) continue; }
      for (let r2 = 0; r2 < 256; r2++) {
        all++; let b = r1; if (down) { b -= 25; if (b < 0) { yes++; continue; } }
        let w = Math.floor(max * 255 / (ball === G ? 8 : 12)), q = hp >> 2; if (q === 0) q = 1; w = Math.floor(w / q); if (rate < b) continue; if (w > 255) { yes++; continue; } if (w >= r2) yes++;
      }
    } return yes / all;
  };
  const slow2 = (ball, rate, max, hp, down, heavy) => {
    let b = rate; const add = n => { b = Math.min(255, b + n); }; if (ball === U) add(b); if (ball === G || ball === 'Park Ball') add(b >> 1); if (ball === 'Lure Ball') { const c = b; add(c); add(c); } if (ball === 'Fast Ball') { add(b); add(b); } if (ball === 'Heavy Ball') add(heavy);
    let m = max + max + max, h = hp + hp; if (m >> 8) { m >>= 2; h >>= 2; h &= 255; if (!h) h = 1; } m &= 255; let v = Math.floor(b * (m - h) / m); if (!v) v = 1; if (down) v = Math.min(255, v + 10);
    let yes = 0; for (let r = 0; r < 256; r++) if (r <= v) yes++; return yes / 256;
  };
  let n = 0, bad = []; const F1 = [[16, 3], [16, 27], [48, 24], [113, 25], [129, 5], [143, 30], [150, 70], [74, 8], [113, 60]], RATE1 = {16: 255, 48: 190, 113: 30, 129: 255, 143: 25, 150: 3, 74: 255};
  for (const [dex, level] of F1) for (const ball of [P, G, U, S]) for (const dv of [0, 15]) { const max = B.HP(D.hp[1][dex - 1], dv, level); for (const hp of [1, max >> 2 || 1, max >> 1, max]) for (const down of [false, true]) { n++; const a = B.chance1(ball, RATE1[dex], max, hp, down), b = slow1(ball, RATE1[dex], max, hp, down); if (!near(a, b)) bad.push([dex, level, ball, hp, down, a, b]); } }
  ok(!bad.length, `Gen 1, ${n} cases of ${F1.length} Pokemon, each with all 65536 pairs of random bytes`, bad.slice(0, 3)); n = 0; bad = [];
  for (const [dex, level, rate, heavy] of [[16, 2, 255, 0], [129, 10, 255, 0], [130, 40, 45, 20], [95, 6, 45, 20], [128, 13, 45, 40], [114, 41, 45, 0], [88, 28, 190, 0], [123, 13, 45, 0], [243, 40, 3, 0], [202, 20, 45, 0]]) for (const ball of [P, G, U, 'Park Ball', 'Lure Ball', 'Fast Ball', 'Heavy Ball']) for (let dv = 0; dv < 16; dv++) { const max = B.HP(D.hp[2][dex - 1], dv, level); for (let hp = 1; hp <= max; hp++) for (const down of [false, true]) { n++; const a = B.chance2(ball, rate, max, hp, down, heavy), b = slow2(ball, rate, max, hp, down, heavy); if (!near(a, b)) bad.push([dex, level, ball, hp, down, a, b]); } }
  ok(!bad.length, `Gen 2, ${n} cases of 10 Pokemon, all HP, each with all 256 random bytes`, bad.slice(0, 3));
  onRoms(B, D);
  onRows(B, D, slow1, slow2);
  /* what the lines of the tooltips claim */
  const t1 = read('gen1/data/tips.json'), t2 = read('gen2/data/tips.json'), c = (b, m, h, r = 45) => B.chance1(b, r, m, h, false); let up = 0, low = 0, still = [];
  for (let m = 40; m < 330; m++) for (let h = 1; h <= m; h++) for (const r of [3, 45, 120, 190, 255]) { if (h / m > .47 && h % 4 === 0 && !(c(G, m, h, r) > c(U, m, h, r))) up++; if (h / m < .41 && h % 4 === 0 && r < 150 && !(c(U, m, h, r) > c(G, m, h, r))) low++; if (h < m / 3 && (c(P, m, h, r) !== c(P, m, 1, r) || c(U, m, h, r) !== c(U, m, 1, r)) || h < m / 2 && c(G, m, h, r) !== c(G, m, 1, r)) still.push([m, h, r]); }
  ok(!up && !low && !still.length, 'Gen 1 lines: Great Ball ahead of Ultra Ball above about 44% HP, behind below (HP a multiple of 4: the game drops the rest of HP / 4, which moves the point for the others); nothing gained below 1/2 and 1/3 HP', [up, low, still.length, still.slice(0, 4)]);
  ok(Math.abs(85 / 151 * 201 / 256 - .442) < .002, 'the point where both are equal, without the rounding of the game: 85/151 against 256/201', (85 / 151 * 201 / 256).toFixed(4));
  const need = [...[P, G, U, S].map(b => t1[b]), ...[P, G, U, 'Park Ball', 'Fast Ball', 'Heavy Ball', 'Lure Ball'].map(b => t2[b])]; ok(need.every(t => t && t.length <= 78), 'every ball has one line of at most 78 characters', need.map(t => t && t.length));
}
/* 2. the ROMs' own code with these numbers in its memory */
function onRoms(B, D) {
  const gb = require('./gb.js'); if (!gb.roms()) return console.log('SKIP the ROMs are not here');
  const go = (g, from, regs, stops, bytes) => { const [bank, at] = g.sym[from]; g.bank = bank; g.sp = 0xdfe0; for (const k of ['hLoadedROMBank', 'hROMBank']) if (g.sym[k]) g.put(k, bank); for (const [k, v] of Object.entries(regs)) k === 'a' ? g.r[7] = v : g.s16({bc: 0, de: 1, hl: 2}[k], v); g.pc = at; const rnd = g.sym.Random[1]; for (let i = 0; i < 1e5; i++) { if (stops[g.pc]) return stops[g.pc]; if (g.pc === rnd) { if (!bytes) return 'random'; if (!bytes.length) return g.w(g.sp) === at + 3 ? 'again' : 'more';      /* asked for from the start of the loop once more, or further down */ g.r[7] = bytes.shift(); g.pc = g.pop(); continue; } g.one(); } throw new Error(from); };
  const two = (g, name, v) => { g.put(name, v >> 8); g.put(name, v & 255, 1); };
  for (const game of ['red', 'blue', 'yellow']) {
    const g = new gb.GB(game), s = g.sym, stops = {[s['ItemUseBall.captured'][1]]: 'yes', [s['ItemUseBall.failedToCapture'][1]]: 'no'}, bad = []; let n = 0; g.put('wCurMap', 12);
    for (const [ball, item] of [[P, 4], [G, 3], [U, 2], [S, 8]]) for (const [max, rate] of [[14, 255], [23, 190], [85, 45], [86, 120], [171, 3], [262, 30]]) for (const hp of [1, max >> 1, max]) for (const down of [0, 1]) {
      g.put('wCurItem', item); two(g, 'wEnemyMonHP', hp); two(g, 'wEnemyMonMaxHP', max); g.put('wEnemyMonStatus', down ? 32 : 0); g.put('wEnemyMonActualCatchRate', rate); let yes = 0, all = 0;
      const run = l => go(g, 'ItemUseBall.loop', {}, stops, l);
      for (let r1 = 0; r1 < 256; r1++) { const l = [r1], q = run(l); if (q === 'again') continue;      // Rand1 out of range: another one is drawn
        if (q === 'more') { let a = -1, b = 256; while (b - a > 1) { const m = a + b >> 1; if (run([r1, m]) === 'yes') a = m; else b = m; } all += 256; yes += a + 1; } else { all += 256; yes += q === 'yes' ? 256 : 0; } }
      n++; const want = B.chance1(ball, rate, max, hp, !!down); if (Math.abs(yes / all - want) > 1e-12) bad.push([ball, max, hp, rate, down, yes / all, want]);
    }
    ok(!bad.length, `${game}: ${n} cases in the ROM's ItemUseBall, every Rand1`, bad.slice(0, 3));
  }
  const items = f => Object.fromEntries([...fs.readFileSync(path.join(ROOT, f, 'constants/item_constants.asm'), 'utf8').matchAll(/^\s*const (\w+_BALL)\s*; (\w\w)$/gm)].map(q => [q[1], parseInt(q[2], 16)])), types = f => [...fs.readFileSync(path.join(ROOT, f, 'constants/battle_constants.asm'), 'utf8').matchAll(/^\s*const (BATTLETYPE_\w+)/gm)].map(q => q[1]);
  for (const [game, src, file, rom, sym] of [['gold', 'gsc/pokegold', 'gs'], ['silver', 'gsc/pokegold', 'gs'], ['crystal', 'gsc/pokecrystal', 'c'], ['gold-jp', 'jp_src/pokesilver', 'gsj', 'gold-jp-11', 'pokegold11'], ['silver-jp', 'jp_src/pokesilver', 'gsj', 'silver-jp-11', 'pokesilver11']]) {
    const g = new gb.GB(game.replace('-jp', '')); if (rom) { g.rom = fs.readFileSync(path.join(ROOT, `jp_src/roms/${rom}.gbc`)); g.sym = {}; for (const l of fs.readFileSync(path.join(ROOT, `jp_src/pokesilver-symbols/${sym}.sym`), 'utf8').split('\n')) { const h = l.match(/^([0-9a-f]+):([0-9a-f]{4}) (\S+)/); if (h) g.sym[h[3]] = [parseInt(h[1], 16), parseInt(h[2], 16)]; } }
    const I = items(src), T = types(src), bad = [], odd = []; let n = 0;
    const ask = (ball, rate, max, hp, down, dex, type) => { const item = I[ball.replace('\u00e9', 'e').toUpperCase().replace(' ', '_')]; g.put('wCurItem', item); two(g, 'wEnemyMonHP', hp); two(g, 'wEnemyMonMaxHP', max); g.put('wEnemyMonStatus', down ? 32 : 0); g.put('wEnemyMonSpecies', dex); g.put('wTempEnemyMonSpecies', dex); g.put('wBattleType', T.indexOf(type)); g.put('wBattleMonItem', 0); if (go(g, 'PokeBallEffect.get_multiplier_loop', {bc: rate << 8 | item, hl: g.sym.BallMultiplierFunctionTable[1]}, {}) !== 'random') throw new Error('end'); return (g.r[0] + 1) / 256; };
    for (const [ball, dex, type] of [[P, 16], [G, 16], [U, 16], ['Park Ball', 123, 'BATTLETYPE_CONTEST'], ['Lure Ball', 129, 'BATTLETYPE_FISH'], ['Fast Ball', 81], ['Fast Ball', 88], ['Fast Ball', 114], ['Heavy Ball', 130], ['Heavy Ball', 95]]) for (const rate of [3, 45, 60, 120, 190, 255]) for (const max of [12, 28, 85, 86, 120, 186, 300]) for (const hp of [1, max >> 1, max]) for (const down of [0, 1]) { n++; const a = ask(ball, rate, max, hp, down, dex, type || 'BATTLETYPE_NORMAL'), b = B.chance2(ball, rate, max, hp, !!down, D.heavy[file][dex]); if (a !== b) bad.push([ball, dex, rate, max, hp, down, a, b]); }
    for (let r = 1; r < 256; r++) for (const down of [0, 1]) { n++; if (ask(P, r, 100, 1, down, 16, 'BATTLETYPE_NORMAL') !== B.chance2(P, r, 100, 1, !!down)) bad.push(['every rate', r, down]); }      // GetItemHeldEffect gets the catch rate for an item: no number does anything
    for (let dex = 1; dex < 252; dex++) { if (game === 'crystal' && [64, 192].includes(dex)) continue; const rate = 100, max = 50, got = ask('Heavy Ball', rate, max, 1, 0, dex, 'BATTLETYPE_NORMAL'), plus = D.heavy[file][dex]; if (plus ? got !== B.chance2('Heavy Ball', rate, max, 1, false, plus) : got > B.chance2(P, rate, max, 1, false)) odd.push(dex); const fast = ask('Fast Ball', 45, max, 1, 0, dex, 'BATTLETYPE_NORMAL') > B.chance2(P, 45, max, 1, false); if (fast !== [81, 88, 114].includes(dex)) odd.push(['fast', dex]); }
    ok(!bad.length && !odd.length, `${game}: ${n} cases in the ROM's PokeBallEffect; Heavy Ball and Fast Ball with every Pokemon`, [bad.slice(0, 3), odd.slice(0, 9)]);
  }
  /* the Japanese games without symbols: the same instructions, only the addresses may differ */
  const long = new Set([0x01, 0x11, 0x21, 0x31, 0x08, 0xc2, 0xc3, 0xc4, 0xca, 0xcc, 0xcd, 0xd2, 0xd4, 0xda, 0xdc, 0xea, 0xfa]), short = new Set([0x06, 0x0e, 0x16, 0x1e, 0x26, 0x2e, 0x36, 0x3e, 0x18, 0x20, 0x28, 0x30, 0x38, 0xc6, 0xce, 0xd6, 0xde, 0xe6, 0xee, 0xf6, 0xfe, 0xe0, 0xf0, 0xe8, 0xf8, 0xcb]), RAM = new Set([0xe0, 0xf0]);
  const shape = (g, from, to) => { const [b, a] = g.sym[from], z = g.sym[to][1], hx = v => '\\x' + v.toString(16).padStart(2, '0'); let t = ''; for (let p = a; p < z;) { const at = b * 0x4000 + p - 0x4000, o = g.rom[at]; t += hx(o); if (long.has(o)) { t += '[^]{2}'; p += 3; } else if (short.has(o)) { t += RAM.has(o) ? '[^]' : hx(g.rom[at + 1]); p += 2; } else p++; } return new RegExp(t, 'g'); };
  const dir = path.join(ROOT, 'jp_src/roms'), red = new gb.GB('red'), one = shape(red, 'ItemUseBall.loop', 'ItemUseBall.captured'), l1 = fs.readdirSync(dir).filter(f => f.startsWith('Pocket')), l = l1.map(f => (fs.readFileSync(path.join(dir, f)).toString('latin1').match(one) || []).length);
  ok(l.length === 9 && l.every(q => q === 1), `the ${l.length} Japanese Gen 1 ROMs have the same instructions from the first random number to the catch`, l);
  const cr = new gb.GB('crystal'), cj = fs.readFileSync(path.join(dir, 'crystal-jp.gbc')).toString('latin1'), parts = [['PokeBallEffect.skip_or_return_from_ball_fn', 'PokeBallEffect.catch_without_fail'], ['UltraBallMultiplier', 'HeavyBall_GetDexEntryBank'], ['LureBallMultiplier', 'MoonBallMultiplier'], ['FastBallMultiplier', 'LevelBallMultiplier']].map(q => (cj.match(shape(cr, ...q)) || []).length);
  ok(parts.every(q => q === 1), 'the Japanese Crystal has the same instructions as the US one: formula, Ultra, Great and Park, Lure, Fast', parts);
}
/* 3. every wild row of all games */
function onRows(B, D, slow1, slow2) {
  const {page} = require('./page.js'); let rows = 0, most = 0, weird = [], lone = 0, order = [], total = {};
  for (const [gen, games] of Object.entries(GAMES)) for (const game of games) {
    const p = page(gen); p.load(game); p.box({STORED: JSON.stringify(D), CODE: fs.readFileSync(path.join(SITE, 'shared/balls.js'), 'utf8')}); p.run('(0, eval)(CODE); shinxBalls.start(JSON.parse(STORED), "x")');
    const write = on => JSON.parse(p.run(`(() => { opts = {...opts, balls: ${on}}; balls = shinxBalls; const w = writeParts, out = []; writeParts = (m, l) => { out.push([m.n, l.join('')]); }; try { for (const m of G.list) for (const [rod, tree] of [[0, 0], [1, 1], [2, 2]]) for (const time of GEN2 ? [0, 1, 2] : [0]) { opts = {...opts, v: {rod, time, swarm: rod ? 0 : 1, tree}}; cur = m; renderInfo(m); } } finally { writeParts = w; } return JSON.stringify(out); })()`));
    const on = write(true), seen = new Set();
    for (const [map, h] of on) for (const sec of h.matchAll(/<section data-s="(\w+)">([^]*?)<\/section>/g)) for (const q of sec[2].matchAll(/<div class="mon wp( bl)?">[^]*?<div><div class="nl"><b>([^]*?)<\/b><small>Lv ([^<]*)<\/small><i>([^<]*)<\/i><\/div><div class="balls n(\d)">([^]*?)<\/div><\/div><\/div>/g)) {
      const names = [...q[6].matchAll(/data-tip="([^"]*)"/g)].map(x => x[1]), id = [sec[1], q[2], q[3], q[6]].join(); if (seen.has(id)) continue; seen.add(id); rows++; most = Math.max(most, names.length); const safari = /^Safari Zone (East|West|North|Center)$/.test(map), bare = q[2].replace(/<[^>]*>/g, '');
      const heavy = Object.keys(D.heavy[{gold: 'gs', silver: 'gs', crystal: 'c', 'gold-jp': 'gsj', 'silver-jp': 'gsj', 'crystal-jp': 'cj'}[game]] || {}).includes(String(p.run(`G.dex[${JSON.stringify(bare)}]`)));
      const want = safari ? [S] : sec[1] === 'bug' ? ['Park Ball'] : [P, G, U, ...(gen === 'gen1' ? [] : [['Magnemite', 'Grimer', 'Tangela'].includes(bare) && 'Fast Ball', heavy && 'Heavy Ball', sec[1] === 'fish' && 'Lure Ball'].filter(Boolean))]; if (names.join() !== want.join()) weird.push([game, map, bare, names, want]); if (safari && /\u2013/.test(q[6])) weird.push([game, map, 'two numbers']);
    }
    for (const [map, h] of on) if (/<small>catch/.test(h)) lone++; total[game] = seen.size;
    /* nothing else in the text changes */
    const off = write(false), bare = h => h.replace(/ bl"/g, '"').replace(/<div class="nl"><b>([^]*?)<\/b><small>([^<]*)<\/small><i>([^<]*)<\/i><\/div><div class="balls[^]*?<\/span><\/div><\/div>/g, '<b>$1</b><i>$3</i><br><small>$2</small>'), old = h => h.replace(/<small>catch \d+<\/small>/g, ''); on.forEach((q, i) => { if (bare(q[1]) !== old(off[i][1])) order.push([game, q[0]]); });
    if (arg) { const before = JSON.parse(require('child_process').execFileSync(process.execPath, [__filename, 'old', gen, game], {env: {...process.env, SITE: path.resolve(arg)}, maxBuffer: 1 << 30}).toString()); ok(before.length === off.length && before.every((q, i) => q[1] === off[i][1]), `${game}: with the option off ${off.length} pages are byte for byte those of the older site`, before.findIndex((q, i) => q[1] !== off[i][1])); }
    /* the highest chance is at 1 HP with a status, the lowest at full HP; and the levels are found */
    const all = JSON.parse(p.run(`JSON.stringify(G.list.flatMap(m => { const out = [], walk = (o, k) => { if (!Array.isArray(o)) { if (o && typeof o === 'object') for (const [a, b] of Object.entries(o)) walk(b, k || a); return; } if (Array.isArray(o[0]) && typeof o[0][0] === 'string' && typeof o[0][2] === 'string') out.push(o.map(e => [G.dex[e[0]], ...e])); else o.forEach(x => walk(x, k)); }; walk(m.e, ''); return out; }))`)); const g = gen === 'gen1' ? 1 : 2, met = new Set();
    for (const l of all) for (const [dex, , pct, range, rate] of l) { const levels = B.levelsOf(D.lv[g], dex, range, pct, {red: 'rb', blue: 'rb', yellow: 'y', 'red-jp': 'rb', green: 'rb', 'blue-jp': 'rb', 'yellow-jp': 'y', gold: 'gs', silver: 'gs', 'gold-jp': 'gs', 'silver-jp': 'gs', crystal: 'c', 'crystal-jp': 'c'}[game], l.map(q => q[0])), id = [dex, rate, levels].join(); if (met.has(id)) continue; met.add(id);
      if (levels[0][0] !== +range.split('-')[0] || levels[levels.length - 1][0] !== +range.split('-').pop()) weird.push([game, dex, range, levels]);
      for (const ball of g === 1 ? [P, G, U] : [P, U]) { const lv = levels[0][0], max = B.HP(D.hp[g][dex - 1], 15, lv), f = g === 1 ? B.chance1 : B.chance2, best = f(ball, rate, max, 1, true), least = f(ball, rate, max, max, false); if (g === 2 && max > 341) weird.push([game, dex, 'HP', max]); for (let hp = 1; hp <= max; hp++) for (const d of [false, true]) { const c = f(ball, rate, max, hp, d); if (c > best + 1e-12 || c < least - 1e-12) weird.push([game, dex, ball, hp, 'not between']); } } }
  }
  ok(!weird.length, `${rows} different rows in 13 games: the right balls, the highest chance at 1 HP with a status and the lowest at full HP, none of Gen 2 above 341 HP`, weird.length ? weird.slice(0, 4) : total); ok(!order.length, 'but for the two lines of a wild row the option changes nothing in the text', order.slice(0, 5)); ok(!lone && most === 5, 'no wild row is left with its catch rate; the most balls in a row', [lone, most]);
}
if (mode === 'old') { const {page} = require('./page.js'), p = page(arg); p.load(only); process.stdout.write(p.run(`(() => { const out = []; writeParts = (m, l) => { out.push([m.n, l.join('')]); }; for (const m of G.list) for (const [rod, tree] of [[0, 0], [1, 1], [2, 2]]) for (const time of GEN2 ? [0, 1, 2] : [0]) { opts = {...opts, v: {rod, time, swarm: rod ? 0 : 1, tree}}; cur = m; renderInfo(m); } return JSON.stringify(out); })()`)); }
else if (mode === 'node') { inNode(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exitCode = fails ? 1 : 0; }
else require('./balls_page.js').run(mode, arg, only, ok).then(() => { console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0); }, e => { console.log('FAIL', e); process.exit(1); });
