// ok() and done() of lib.js for tests without a browser: lib.js needs Playwright
let fails = 0;
exports.ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (x === undefined ? '' : '  [' + (typeof x === 'string' ? x : JSON.stringify(x)) + ']')); if (!c) fails++; };
/* in the page: the slots of the open map whose shadow (putShade() in sprites.js) does not lie under the picture they hold, or is missing */
exports.shadesOff = () => [...document.querySelectorAll('#info .sp')].filter(e => { const i = e.firstChild; if (!i || !i.pic || !e.getBoundingClientRect().width) return false; const u = (e.picStep || picStep(realRatio())) / realRatio(), q = shadeOf(i.pic, u), px = k => parseFloat(e.style.getPropertyValue(k)), at = k => parseFloat(i.style[k]) + shadeOff(e) - q.m * u; return !(Math.abs(px('--sx') - at('left')) < .01 && Math.abs(px('--sy') - at('top')) < .01 && Math.abs(px('--sw') - q.c.width * u) < .01 && Math.abs(px('--sh') - q.c.height * u) < .01) || !/url/.test(e.style.getPropertyValue('--shade')); }).map(e => e.dataset.p);
exports.done = () => { console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0); };
