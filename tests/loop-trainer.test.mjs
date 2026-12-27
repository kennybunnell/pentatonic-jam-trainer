import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const FS = require('../lib/fingerstyle.js');
const Theory = require('../lib/theory.js');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

const EXPECTED = [
  ['loop-c-01', 1, ['C', 'G', 'Am', 'F'], 80, 'I–V–vi–IV', true],
  ['loop-c-02', 2, ['C', 'Am', 'F', 'G'], 75, 'I–vi–IV–V', true],
  ['loop-c-03', 3, ['C', 'F', 'G', 'C'], 85, 'I–IV–V–I', true],
  ['loop-c-04', 4, ['Am', 'F', 'C', 'G'], 80, 'vi–IV–I–V', true],
  ['loop-c-05', 5, ['C', 'Em', 'F', 'G'], 70, 'I–iii–IV–V', true],
  ['loop-c-06', 6, ['C', 'G/B', 'Am', 'G'], 75, 'I–V6–vi–V', false],
  ['loop-c-07', 7, ['C', 'Fmaj7', 'Am7', 'G'], 70, 'I–IVmaj7–vi7–V', false],
  ['loop-c-08', 8, ['C', 'Am7', 'Dm7', 'G7'], 80, 'I–vi7–ii7–V7', false],
  ['loop-c-09', 9, ['C', 'Cmaj7', 'F', 'Fmaj7'], 65, 'I–Imaj7–IV–IVmaj7', false],
  ['loop-c-10', 10, ['C', 'G', 'F', 'C'], 95, 'I–V–IV–I', true]
];

test('the original 29 catalog entries stay distinct and Loop Trainer adds C-01 through C-10', () => {
  const original = FS.CATALOG.filter(entry => entry.collection !== 'loop-trainer');
  assert.equal(original.length, 29);
  assert.equal(new Set(FS.CATALOG.map(entry => entry.id)).size, FS.CATALOG.length);
  const loops = FS.CATALOG.filter(entry => entry.collection === 'loop-trainer');
  assert.equal(loops.length, 10);
  EXPECTED.forEach((row, index) => {
    const entry = loops[index];
    assert.equal(entry.id, row[0]);
    assert.equal(entry.memory, row[1]);
    assert.deepEqual(entry.chords, row[2]);
    assert.equal(entry.tempo, row[3]);
    assert.equal(entry.roman, row[4]);
    assert.equal(entry.internalAudio, row[5]);
    assert.equal(entry.tonic, 'C');
    assert.equal(entry.mode, 'major');
    assert.equal(entry.key, 'C');
    assert.equal(entry.meter, '4/4');
    assert.equal(entry.fingerstyle, false);
    assert.equal(entry.kind, 'loop-trainer');
    entry.chords.forEach(symbol => {
      const parsed = Theory.parseChord(symbol);
      assert.ok(parsed.tonePcs.length >= 3);
    });
  });
  const c04 = FS.CATALOG.find(entry => entry.id === 'loop-c-04');
  assert.equal(c04.chords[0], 'Am');
  assert.equal(c04.tonic, 'C');
  assert.equal(FS.libraryVisible(c04, 'loop-trainer', ''), true);
  assert.equal(FS.libraryVisible(c04, 'progression', ''), false);
  assert.equal(FS.libraryVisible(FS.CATALOG[0], 'loop-trainer', ''), false);
  assert.match(html, /data-library-filter="loop-trainer"/);
  assert.match(html, /lib\/theory\.js/);
  assert.match(html, /lib\/timeline\.js/);
  assert.match(html, /lib\/positions\.js/);
  assert.match(html, /External Looper/);
  assert.match(html, /Start Visual Loop/);
});

test('unsupported Loop Trainer audio is gated and never silently reduced', () => {
  for (const id of ['loop-c-06', 'loop-c-07', 'loop-c-08', 'loop-c-09']) {
    const entry = FS.CATALOG.find(item => item.id === id);
    assert.equal(entry.internalAudio, false);
    assert.ok(entry.chords.some(symbol => !Theory.parseChord(symbol).internalAudio));
  }
  const slash = Theory.parseChord('G/B');
  assert.equal(slash.rootPc, 7);
  assert.equal(slash.bassPc, 11);
});
