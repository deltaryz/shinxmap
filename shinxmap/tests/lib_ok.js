// ok() and done() of lib.js for tests without a browser: lib.js needs Playwright
let fails = 0;
exports.ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (x === undefined ? '' : '  [' + (typeof x === 'string' ? x : JSON.stringify(x)) + ']')); if (!c) fails++; };
exports.done = () => { console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0); };
