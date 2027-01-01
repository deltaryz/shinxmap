// Safari's page zoom on an iPad: devicePixelRatio stays 2 and the screen 820 x 1180, only the page gets wider, and a window beside another one is narrower without any zoom. Numbers of delta's iPad (iPadOS 17.5); the narrow ones of 590 are worked out. At each of them, one page after the other without a reload: the zoom, and that both canvases have as many pixels as the window really has.
// node tests/ipadzoom.js ENGINE     ENGINE: node | webkit | chromium
const {ok, done} = require('./lib_ok.js'), [eng = 'node'] = process.argv.slice(2), NODE = eng === 'node';
/* outerWidth, client width and height, zoom */
const CASES = [[1180, 1180, 713, 1], [1180, 1388, 839, .85], [1180, 1573, 950, .75], [375, 500, 906, .75], [375, 375, 680, 1], [590, 590, 713, 1], [590, 787, 950, .75], [1180, 1180, 820, 1], [1180, 1300, 800, 1], [1180, 944, 570, 1.25], [1180, 1180, 713, 1]];
(async () => {
  const argv = process.argv; process.argv = [argv[0], 'prof.js', eng, 'ipad', 'crystal', 'zoom', 'plain', '1']; const P = require('./prof.js'), B = await (NODE ? P.node() : P.browser()), p = await B.open(async () => {}); process.argv = argv;
  const room = await p.evaluate(() => Math.min(28e6, Math.max(14e6, 5 * screen.width * screen.height * 4)));      // of the screen the page was opened on: setViewportSize() below changes `screen` too, a real one stays
  await p.evaluate(() => { kanto.hold(0); openMap(H.towns()[0].id, null, true); });
  for (const hd of [false, true]) { await p.evaluate(hd => { setOpt({hd}); relayout(); }, hd); for (const [outer, w, h, zoom] of CASES) {
    /* the page first and the window later, or the other way round: it may not matter */
    if (NODE) await p.evaluate(([outer, w, h]) => { Object.defineProperty(window, 'outerWidth', {value: outer, configurable: true}); for (const [k, v] of [['innerWidth', w], ['innerHeight', h]]) Object.defineProperty(window, k, {value: v, configurable: true}); Object.defineProperty(Element.prototype, 'clientWidth', {configurable: true, get: () => w}); dispatchEvent(new Event('resize')); relayout(); }, [outer, w, h]);
    else { await p.evaluate(o => { window.outerWidth = o; }, outer); await p.page.setViewportSize({width: w, height: h}); await p.page.waitForTimeout(400); }
    const r = await p.evaluate(async () => { await H.calm(200); return {zoom: pageZoom(), real: realRatio(), region: [region.w, region.c.width, region.d], local: [local.w, local.c.width, local.d], cache: CACHE_PX, css: [document.documentElement.clientWidth, outerWidth], box: document.documentElement.style.getPropertyValue('--box')}; });
    const wide = n => Math.round(n * 2 * zoom), near = (a, b) => Math.abs(a - b) <= 1; ok(r.zoom === zoom && near(r.real, 2 * zoom) && Math.abs(r.real - 2 * zoom) < 1e-9 && near(r.local[1], wide(r.local[0])) && near(r.region[1], wide(r.region[0]) / (hd ? 1 : 2)) && r.box === Math.max(16, Math.ceil(16 / zoom)) + 'px', `window ${outer}, page ${w}${hd ? ', retina' : ''}: zoom ${r.zoom}, ${r.real} real pixels to a CSS pixel, overworld ${r.region[1]} and open map ${r.local[1]} canvas pixels wide`, r);
  } }
  const caches = [await p.evaluate(() => CACHE_PX), room]; ok(caches[0] === caches[1], 'the store follows the real pixels, whatever the zoom', caches);
  /* the same questions on a Mac, whose zoom is in its devicePixelRatio: nothing may change there */
  const src = require('fs').readFileSync(require('path').join(process.env.SITE || require('path').join(__dirname, '../site'), 'shared/view.js'), 'utf8'), part = src.slice(src.indexOf('const IPAD'), src.indexOf('const fullRatio'));
  const ask = (userAgent, touches, outer, w, h, screen) => new Function('navigator', 'outerWidth', 'screen', 'document', 'addEventListener', part + '; return pageZoom();')({userAgent, maxTouchPoints: touches}, outer, screen, {documentElement: {clientWidth: w, clientHeight: h}}, () => {});
  const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15', PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5_1 like Mac OS X)', mac = {width: 1440, height: 900}, small = {width: 375, height: 812};
  for (const [what, l, want] of [['a Mac, its window narrower than the page would be', [MAC, 0, 1200, 1600, 800, mac], 1], ['a Mac at 100%', [MAC, 0, 1200, 1200, 800, mac], 1], ['an iPad', [MAC, 5, 1180, 1388, 839, {width: 820, height: 1180}], .85], ['an iPhone at 75%', [PHONE, 5, 375, 500, 839, small], .75], ['an iPhone at 100%, on its side', [PHONE, 5, 812, 812, 340, small], 1]]) { const z = ask(...l); ok(z === want, `${what}: ${z}`); }
  ok(!B.errors.length, 'no script errors', B.errors.slice(0, 3)); await Promise.race([B.end(), new Promise(f => setTimeout(f, 3000))]); done();
})().catch(e => { console.log('FAIL', e); process.exit(1); });
