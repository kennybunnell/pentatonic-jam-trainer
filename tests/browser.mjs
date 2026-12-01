// Browser pass: node tests/browser.mjs
// Requires Google Chrome and puppeteer-core (this run used /tmp/pjt-ui).
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const require = createRequire(import.meta.url);
const puppeteer = require('/tmp/pjt-ui/node_modules/puppeteer-core');
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const failures = [];

function check(name, fn) {
  try {
    fn();
    console.log('ok - ' + name);
  } catch (error) {
    failures.push(name + ': ' + error.message);
    console.error('not ok - ' + name + '\n  ' + error.message);
  }
}

const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  const file = join(root, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
  try {
    const body = readFileSync(file);
    const type = file.endsWith('.js') ? 'text/javascript' : 'text/html; charset=utf-8';
    res.writeHead(200, {'content-type': type});
    res.end(body);
  } catch (error) {
    res.writeHead(404);
    res.end(String(error));
  }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required']
});
const page = await browser.newPage();
const pageErrors = [];
page.on('pageerror', error => pageErrors.push(error.message));
page.on('console', message => {
  if (message.type() === 'error' && !message.text().includes('404')) pageErrors.push(message.text());
});

async function boot(width, height) {
  await page.setViewport({width, height, deviceScaleFactor: 1});
  await page.goto('http://127.0.0.1:' + port + '/', {waitUntil: 'load'});
  await page.evaluate(() => localStorage.clear());
  await page.reload({waitUntil: 'load'});
  await page.waitForFunction(() => window.jamTrainer && document.getElementById('shapeKey').textContent.includes('Shape key'));
}

function text(id) {
  return page.$eval('#' + id, el => el.textContent.trim());
}

try {
  await boot(1280, 900);
  check('page loads without errors', () => assert.deepEqual(pageErrors, []));

  const songs = await page.$$eval('#progression option', options => options.map(option => ({
    value: option.value,
    song: option.dataset.song,
    tempo: option.dataset.tempo || ''
  })));
  check('all 15 songs are still in one dropdown', () => assert.equal(songs.length, 15));
  for (let index = 0; index < songs.length; index++) {
    await page.evaluate(i => {
      const select = document.getElementById('progression');
      select.selectedIndex = i;
      select.dispatchEvent(new Event('change'));
    }, index);
    const state = await page.evaluate(() => window.jamTrainer.getState());
    const sounding = await page.evaluate(() => window.jamTrainer.soundingChords().join(','));
    check(songs[index].song + ' defaults to the original chords', () => {
      assert.equal(state.capo, 0);
      assert.equal(state.offset, 0);
      assert.equal(state.preset, 'original');
      assert.equal(sounding, songs[index].value);
    });
  }

  await page.select('#progression', 'Bm,F#7,A,E,G,D,Em,F#7');
  assert.equal(await page.$eval('#tempo', el => el.value), '74');
  console.log('ok - Hotel California tempo is 74');

  const hotelBox = await page.$eval('#fretLabel', el => ({low: el.dataset.box1Low, high: el.dataset.box1High, pcs: el.dataset.pcs, text: el.textContent}));
  check('Hotel California capo 0 is B minor pentatonic at frets 7–10', () => {
    assert.equal(hotelBox.low, '7');
    assert.equal(hotelBox.high, '10');
    assert.equal(hotelBox.pcs, '11,2,4,6,9');
    assert.match(hotelBox.text, /B D E F# A/);
    assert.match(hotelBox.text, /assumes the capo is off/);
  });

  await page.select('#arrangePreset', 'easy');
  const easy = await page.evaluate(() => {
    const label = document.getElementById('fretLabel');
    return {
      state: window.jamTrainer.getState(),
      shapes: document.getElementById('shapeChordList').textContent,
      sounds: document.getElementById('soundingChordList').textContent,
      low: label.dataset.box1Low,
      high: label.dataset.box1High,
      text: label.textContent
    };
  });
  check('easy shapes are Am at capo 2 and still sound in B minor', () => {
    assert.deepEqual(easy.state, {capo: 2, offset: 0, mode: 'fixed-shape', preset: 'easy'});
    assert.match(easy.shapes, /Am E7 G D F C Dm E7/);
    assert.match(easy.sounds, /Bm F#7 A E G D Em F#7/);
    assert.equal(easy.low, '7');
    assert.equal(easy.high, '10');
    assert.match(easy.text, /physical frets 7–10/);
  });
  const diagram = await page.$eval('#diagrams svg', el => el.getAttribute('aria-label'));
  check('Am diagram labels mute and open strings and the sounding chord', () => {
    assert.match(diagram, /Am shape, sounds Bm/);
    assert.match(diagram, /mute/);
    assert.match(diagram, /open/);
  });

  await page.select('#capo', '0');
  const capo0 = await page.evaluate(() => {
    const label = document.getElementById('fretLabel');
    return {
      state: window.jamTrainer.getState(),
      sounds: document.getElementById('soundingChordList').textContent,
      pcs: label.dataset.pcs,
      low: label.dataset.box1Low,
      high: label.dataset.box1High,
      names: label.textContent
    };
  });
  check('capo 0 with those shapes sounds A minor at frets 5–8', () => {
    assert.equal(capo0.state.capo, 0);
    assert.equal(capo0.state.offset, -2);
    assert.match(capo0.sounds, /Sounds Am E7 G D F C Dm E7/);
    assert.equal(capo0.pcs, '9,0,2,4,7');
    assert.equal(capo0.low, '5');
    assert.equal(capo0.high, '8');
    assert.match(capo0.names, /A C D E G/);
  });

  await page.select('#arrangePreset', 'easy');
  await page.select('#capo', '1');
  const capo1 = await page.evaluate(() => ({
    key: document.getElementById('soundingKey').textContent,
    sounds: document.getElementById('soundingChordList').textContent,
    offset: window.jamTrainer.getState().offset
  }));
  check('capo 1 sounds B flat minor and does not wrap the offset', () => {
    assert.equal(capo1.offset, -1);
    assert.match(capo1.key, /Bb minor/);
    assert.match(capo1.sounds, /Bbm/);
  });

  await page.select('#capo', '3');
  const capo3 = await page.evaluate(() => {
    const label = document.getElementById('fretLabel');
    return {
      key: document.getElementById('soundingKey').textContent,
      low: label.dataset.box1Low,
      high: label.dataset.box1High,
      pcs: label.dataset.pcs,
      offset: window.jamTrainer.getState().offset
    };
  });
  check('capo 3 sounds C minor at frets 8–11', () => {
    assert.equal(capo3.offset, 1);
    assert.match(capo3.key, /C minor/);
    assert.equal(capo3.low, '8');
    assert.equal(capo3.high, '11');
    assert.equal(capo3.pcs, '0,3,5,7,10');
  });

  await page.click('#resetArrangement');
  const reset = await page.evaluate(() => window.jamTrainer.getState());
  check('reset returns to the original key and keeps storage for restore', () => {
    assert.equal(reset.capo, 0);
    assert.equal(reset.offset, 0);
    assert.equal(reset.preset, 'original');
  });

  await page.click('#tooHigh');
  const lowered = await page.evaluate(() => ({
    offset: window.jamTrainer.getState().offset,
    boundary: document.getElementById('boundaryHint').textContent,
    hint: document.getElementById('vocalHint').textContent
  }));
  check('Too high lowers one semitone at the capo boundary', () => {
    assert.equal(lowered.offset, -1);
    assert.match(lowered.boundary, /Capo stays at 0/);
    assert.match(lowered.boundary, /Alternate shapes/);
    assert.match(lowered.hint, /highest and the lowest passages/);
    assert.match(lowered.hint, /key name alone does not mean the song fits your voice/);
  });

  await page.click('#justRight');
  await page.reload({waitUntil: 'load'});
  await page.select('#progression', 'Bm,F#7,A,E,G,D,Em,F#7');
  const restoredOnSelect = await page.evaluate(() => ({
    state: window.jamTrainer.getState(),
    note: document.getElementById('saveState').textContent
  }));
  check('a saved vocal fit comes back with the song', () => {
    assert.equal(restoredOnSelect.state.offset, -1);
    assert.match(restoredOnSelect.note, /Restored the saved vocal fit/);
  });
  await page.click('#resetArrangement');
  await page.click('#restoreArrangement');
  const restored = await page.evaluate(() => window.jamTrainer.getState().offset);
  check('Restore saved puts the stored offset back', () => assert.equal(restored, -1));

  await page.click('#resetArrangement');
  await page.select('#capoMode', 'fixed-sounding');
  await page.click('#bm');
  const locked = await page.evaluate(() => window.jamTrainer.transport().selectedChord);
  check('chord lock still selects the iii chord', () => assert.equal(locked, 'F#m'));
  await page.click('#play');
  await page.waitForFunction(() => window.jamTrainer.transport().playing && window.jamTrainer.transport().hasTimer);
  const before = await page.evaluate(() => ({
    gen: window.jamTrainer.transport().gen,
    midi: window.jamTrainer.guitarMidi(window.jamTrainer.soundingChords()[1], false),
    tempo: window.jamTrainer.transport().tempo,
    nextTime: window.jamTrainer.transport().nextTime
  }));
  await new Promise(resolve => setTimeout(resolve, 900));
  const moved = await page.evaluate(() => window.jamTrainer.transport());
  check('playback advances in whole beats at the song tempo', () => {
    const sec = 60 / before.tempo;
    assert.equal(before.tempo, 74);
    assert.ok(Math.abs(moved.beatSeconds - sec) < 1e-9);
    assert.equal(moved.hasTimer, true);
    if (moved.nextTime > before.nextTime) {
      const steps = (moved.nextTime - before.nextTime) / sec;
      assert.ok(Math.abs(steps - Math.round(steps)) < 0.02);
    }
  });
  await page.select('#capo', '5');
  await page.waitForFunction(gen => {
    const transport = window.jamTrainer.transport();
    return transport.gen > gen && transport.playing && transport.bar === 0 && transport.selectedChord == null;
  }, {}, before.gen);
  const afterFixed = await page.evaluate(() => ({
    midi: window.jamTrainer.guitarMidi(window.jamTrainer.soundingChords()[1], false),
    shapes: window.jamTrainer.shapeChords(),
    transport: window.jamTrainer.transport()
  }));
  check('fixed sounding-key capo change does not transpose audio and clears the lock', () => {
    assert.deepEqual(afterFixed.midi, before.midi);
    assert.notDeepEqual(afterFixed.shapes[0], 'Bm');
    assert.equal(afterFixed.transport.selectedChord, null);
    assert.equal(afterFixed.transport.leadTimers, 0);
    assert.equal(afterFixed.transport.bar, 0);
    assert.equal(afterFixed.transport.hasTimer, true);
  });

  await page.select('#capoMode', 'fixed-shape');
  await page.waitForFunction(() => window.jamTrainer.transport().playing);
  const shapedBefore = await page.evaluate(() => window.jamTrainer.pitchClasses
    ? null
    : window.jamTrainer.guitarMidi(window.jamTrainer.soundingChords()[0], false).map(midi => (midi % 12 + 12) % 12).sort((a, b) => a - b));
  await page.select('#capo', '7');
  await page.waitForFunction(() => window.jamTrainer.getState().capo === 7 && window.jamTrainer.transport().playing);
  const shapedAfter = await page.evaluate(() => ({
    offset: window.jamTrainer.getState().offset,
    pcs: window.jamTrainer.guitarMidi(window.jamTrainer.soundingChords()[0], false).map(midi => (midi % 12 + 12) % 12).sort((a, b) => a - b)
  }));
  check('fixed-shape capo change raises the sounding pitch', () => {
    assert.equal(shapedAfter.offset, 2);
    assert.deepEqual(shapedAfter.pcs, shapedBefore.map(pc => (pc + 2) % 12).sort((a, b) => a - b));
  });

  await page.click('#stop');
  const stopped = await page.evaluate(() => window.jamTrainer.transport());
  check('stop clears the scheduler', () => {
    assert.equal(stopped.playing, false);
    assert.equal(stopped.hasTimer, false);
    assert.equal(stopped.leadTimers, 0);
  });

  await page.click('#capoOnLead');
  const capoLead = await text('fretLabel');
  check('capo-on lead view names physical frets and unavailable notes', () => {
    assert.match(capoLead, /Capo stays on fret 7/);
    assert.match(capoLead, /physical frets/);
    assert.match(capoLead, /relative to the capo/);
    assert.match(capoLead, /unavailable/);
  });

  await page.click('[aria-controls="helpFrets"]');
  const helpOpen = await page.$eval('#helpFrets', el => el.hidden);
  const expanded = await page.$eval('[aria-controls="helpFrets"]', el => el.getAttribute('aria-expanded'));
  check('lead-fret help is a button with an expandable description', () => {
    assert.equal(helpOpen, false);
    assert.equal(expanded, 'true');
  });

  for (const box of [0, 1, 2, 3, 4]) {
    await page.click('[data-box="' + box + '"]');
    const guide = await page.$eval('#boxGuide', el => ({low: Number(el.dataset.low), high: Number(el.dataset.high), count: el.dataset.pcs.split(',').filter(Boolean).length, text: el.textContent}));
    check('box ' + (box + 1) + ' reports physical frets', () => {
      assert.ok(guide.high >= guide.low);
      assert.match(guide.text, /physical frets/);
    });
  }

  const desktop = await page.evaluate(() => {
    const box = el => {
      const rect = el.getBoundingClientRect();
      return {left: rect.left, right: rect.right, width: rect.width, top: rect.top, height: rect.height};
    };
    return {
      width: window.innerWidth,
      arrangement: box(document.getElementById('arrangement')),
      song: box(document.getElementById('progression')),
      play: box(document.getElementById('play'))
    };
  });
  check('desktop layout keeps the new controls on screen', () => {
    assert.ok(desktop.arrangement.width > 200);
    assert.ok(desktop.arrangement.left >= 0);
    assert.ok(desktop.arrangement.right <= desktop.width + 1);
    assert.ok(desktop.song.width > 80);
    assert.ok(desktop.play.width > 40);
  });
  await page.screenshot({path: '/tmp/pjt-desktop.png', fullPage: true});

  await page.setViewport({width: 390, height: 844, deviceScaleFactor: 1});
  await page.evaluate(() => window.scrollTo(0, 0));
  const mobile = await page.evaluate(() => {
    const box = el => {
      const rect = el.getBoundingClientRect();
      return {left: rect.left, right: rect.right, width: rect.width, top: rect.top, height: rect.height};
    };
    return {
      width: window.innerWidth,
      arrangement: box(document.getElementById('arrangement')),
      song: box(document.getElementById('progression')),
      tooHigh: box(document.getElementById('tooHigh'))
    };
  });
  check('mobile layout keeps the song, capo, and vocal controls on screen', () => {
    assert.ok(mobile.arrangement.left >= 0);
    assert.ok(mobile.arrangement.right <= mobile.width + 1);
    assert.ok(mobile.song.right <= mobile.width + 1);
    assert.ok(mobile.tooHigh.width >= 32);
    assert.ok(mobile.tooHigh.height >= 32);
  });
  await page.screenshot({path: '/tmp/pjt-mobile.png', fullPage: true});
  check('no page errors after the flow', () => assert.deepEqual(pageErrors, []));
} finally {
  await browser.close();
  server.close();
}

if (failures.length) {
  console.error('\n' + failures.length + ' browser check(s) failed');
  process.exit(1);
}
console.log('\nAll browser checks passed');
