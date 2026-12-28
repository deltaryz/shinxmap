// jp.py check: what site/shared/data.js and options.js make of the Japanese files against what the generator meant. node tests/jp_same.js FILE
const fs = require('fs'), {isDeepStrictEqual: same} = require('util'), {whole, T, M} = require('./tables.js'), w = JSON.parse(fs.readFileSync(process.argv[2])), G = {rg: ['red-jp', 'green'], bj: ['blue-jp'], yj: ['yellow-jp'], gsj: ['gold-jp', 'silver-jp']}; let bad = 0;
const sorted = d => JSON.parse(JSON.stringify(d), (k, v) => Array.isArray(v) && v.every(q => typeof q === 'string') ? [...v].sort() : v);      // lists of keys: their order means nothing
const eq = (what, a, b) => { if (same(a, b)) return; bad++; const k = a && b && typeof a === 'object' ? [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => !same(a[k], b[k])) : []; console.log(what, k.slice(0, 5), JSON.stringify(k.length ? a[k[0]] : a)?.slice(0, 120), JSON.stringify(k.length ? b[k[0]] : b)?.slice(0, 120)); };
for (const [f, l] of Object.entries(G)) { eq(f, whole(l[0]), w.maps[f]); eq('saves ' + f, sorted(T[f]), sorted(w.saves[f])); }
for (const [k, v] of Object.entries(w.comp)) if (k === 'f') for (const f in G) eq('comp f ' + f, M.f[f], v[f]); else if (v && typeof v === 'object') for (const g of Object.values(G).flat()) if (g in v) eq(`comp ${k} ${g}`, M[k][g], v[g]);
process.exit(bad ? 1 : 0);
