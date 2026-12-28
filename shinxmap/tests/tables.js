// shared/saves.json and comp.json as the page has them, the Japanese games put in by the page's own code; V: the data file of each game
const {page} = require('./page.js'), p = page('gen1'); p.load('red');
// the whole map file of a game, as the page puts it together
const fs = require('fs'), path = require('path'), SITE = process.env.SITE || path.join(__dirname, '../site');
const whole = g => { const V = module.exports.V, B = {rg: 'rb', bj: 'rb', yj: 'y', gsj: 'gs', cj: 'c'}, d = f => JSON.parse(fs.readFileSync(path.join(SITE, /^(gs|c|gsj|cj)$/.test(f) ? 'gen2' : 'gen1', 'data', f + '.json'))); if (!B[V[g]]) return d(V[g]); p.box({one: d(B[V[g]]), two: d(V[g])}); return JSON.parse(p.run('JSON.stringify(japanese(one, two))')); };
module.exports = {whole, T: JSON.parse(p.run('JSON.stringify(info)')), M: JSON.parse(p.run('JSON.stringify(master)')), V: JSON.parse(p.run('JSON.stringify(FILE)'))};
