// Real touch input on a phone viewport: taps on the picture, the name and the checkboxes of a row, cooldown, scrolling. node tests/moves_touch.js [chromium|webkit]
const {start, ok, done} = require('./lib.js');
(async () => {
  const s = await start(process.argv[2] || 'chromium', true, 3, 'gen2/index.html'), p = s.page;
  await p.evaluate(() => setVersion('crystal'));
  await p.waitForFunction(() => kanto.game.game === 'crystal' && kanto.idle);
  await p.evaluate(() => { setOpt({on: true, spr: true}); refresh(); openMap(G.list.find(m => m.n === 'Route 38').id, null, true); });
  const slot = p.locator('#info .mon .sp:visible').first();
  await p.waitForFunction(() => !!document.querySelector('#info .mon .sp img'));
  await slot.scrollIntoViewIfNeeded();
  ok(await p.evaluate(() => !movesAsked), 'phone does not fetch animation code before a tap');
  await slot.tap();
  await p.waitForFunction(() => moves && moves.plays.length === 1);
  ok(true, 'real touchscreen tap lazy-loads and plays');
  const from = await p.evaluate(() => moves.plays[0].from);
  await slot.tap();
  ok(await p.evaluate(t => moves.plays.length === 1 && moves.plays[0].from === t, from), 'second tap during playback does not restart');
  await p.waitForFunction(() => moves.plays.length === 0);
  await slot.tap();
  ok(await p.evaluate(() => moves.plays.length === 0), 'tap before cooldown ends is ignored');
  await p.sleep(600); await slot.tap();
  await p.waitForFunction(() => moves.plays.length === 1);
  ok(true, 'tap after cooldown starts another single play');
  await p.waitForFunction(() => moves.plays.length === 0); await p.sleep(600);
  const over = async () => { await p.waitForFunction(() => moves.plays.length === 0); await p.sleep(600); };
  for (const [what, q] of [['Caught box', 'input[data-k^=own]'], ['Seen box', 'input[data-k^=seen]'], ['word Caught', '.ck:has(input[data-k^=own]) span'], ['word Seen', '.ck:has(input[data-k^=seen]) span']]) {
    const box = p.locator(`#info .mon:visible input[data-k^=${/Caught/.test(what) ? 'own' : 'seen'}]`).first(), was = await box.isChecked();
    await p.locator(`#info .mon:visible ${q}`).first().tap(); ok(await box.isChecked() !== was, `${what}: one tap still toggles it once`);
    await p.waitForFunction(() => moves.plays.length === 1, null, {timeout: 3000}).then(() => ok(true, '  and plays its row'), () => ok(false, '  and plays its row')); await over();
  }
  { /* a box that is disabled (another choice was taken): it stays as it is, and the row plays */
    const box = p.locator('#info .mon:visible input[data-k^=own]').first(), was = await box.isChecked(); await box.evaluate(i => { i.disabled = true; }); const r = await box.boundingBox();
    await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); await p.waitForFunction(() => moves.plays.length === 1, null, {timeout: 3000}).then(() => ok(true, 'a disabled box: its row plays'), () => ok(false, 'a disabled box: its row plays'));
    ok(await box.isChecked() === was, '  and it is not ticked'); await box.evaluate(i => { i.disabled = false; }); await over(); }
  await p.locator('#info .mon:visible b').first().tap(); await p.waitForFunction(() => moves.plays.length === 1, null, {timeout: 3000}).then(() => ok(true, 'the name plays its row'), () => ok(false, 'the name plays its row')); await over();
  await slot.dispatchEvent('pointerover', {pointerType: 'touch'});
  await slot.dispatchEvent('pointerdown', {pointerType: 'touch'});
  await slot.dispatchEvent('pointercancel', {pointerType: 'touch'});
  ok(await p.evaluate(() => moves.plays.length === 0), 'touch hover or a cancelled scroll gesture does not animate');
  ok(s.errors.length === 0, 'no script errors', s.errors);
  await s.end(); done();
})().catch(e => { console.error(e); process.exit(1); });
