// What the site reads in a file, as JSON, for sav_check.py: node tests/sav_dump.js FILE...
const fs = require('fs'), path = require('path'), S = path.join(__dirname, '../site/shared/'); globalThis.fzstd = require(S + 'fzstd.js'); require(S + 'sav.js');
const T = JSON.parse(fs.readFileSync(S + 'saves.json')), V = {red: 'rb', blue: 'rb', yellow: 'y', gold: 'gs', silver: 'gs', crystal: 'c'};
console.log(JSON.stringify(process.argv.slice(2).map(f => { const r = shinxSave.read(new Uint8Array(fs.readFileSync(f)), path.basename(f)); return {error: r.error, saves: r.saves.map(s => ({...s, view: V[s.games[0]], keys: shinxSave.keys(s, T[V[s.games[0]]]).sort()}))}; })));
