import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const FS = require('../lib/fingerstyle.js');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

const EXISTING_OPTIONS = [
  ['Practice progressions — G major / E minor', 'G,D,Em,C', 'G', '', 'Classic rock · G – D – Em – C'],
  ['Practice progressions — G major / E minor', 'Em,C,G,D', 'G', '', 'Minor rock · Em – C – G – D'],
  ['Practice progressions — G major / E minor', 'G,Em,C,D', 'G', '', 'Acoustic · G – Em – C – D'],
  ['Song-inspired loops — original keys', 'E,B,C#m,A', 'E', '', "Journey · Don't Stop Believin' — E major"],
  ['Song-inspired loops — original keys', 'D,A,Bm,G', 'D', '', 'U2 · With or Without You — D major'],
  ['Song-inspired loops — original keys', 'D,A,Bm,G', 'D', '', "Bryan Adams · Summer of '69 — D major (practice loop)"],
  ['Song-inspired loops — original keys', 'Em,C,D,Em', 'G', '', "Bon Jovi · Livin' on a Prayer — E minor (practice loop)"],
  ['Song-inspired loops — original keys', 'G,D,C,G', 'G', '', 'Eagles · Take It Easy — G major (practice loop)'],
  ['Song-inspired loops — original keys', 'Bm,F#,A,E,G,D,Em,F#', 'D', '74', 'Eagles · Hotel California — B minor (practice loop)'],
  ['Song-inspired loops — original keys', 'D,C,G,D', 'G', '', 'Boston · More Than a Feeling — G major (practice loop)'],
  ['Song-inspired loops — original keys', 'C,G,Am,F', 'C', '', 'CCR · Have You Ever Seen the Rain — C major (practice loop)'],
  ['Song-inspired loops — original keys', 'B,G#m,E,F#', 'B', '', 'Journey · Faithfully — B major (practice loop)'],
  ['Song-inspired loops — original keys', 'G,C,D,G', 'G', '', 'Country / folk · I–IV–V–I — G major'],
  ['Song-inspired loops — original keys', 'Em,D,C,D', 'G', '', 'Arena rock · descending minor — E minor'],
  ['Song-inspired loops — original keys', 'G,Em,Am,D', 'G', '', 'Ballad · I–vi–ii–V — G major']
];

function attrs(source) {
  const out = {};
  for (const match of source.matchAll(/([\w:-]+)="([^"]*)"/g)) out[match[1]] = match[2];
  return out;
}

function progressionOptions() {
  const select = html.match(/<select id="progression">([\s\S]*?)<\/select>/);
  assert.ok(select, 'progression select exists');
  const groups = [];
  for (const group of select[1].matchAll(/<optgroup label="([^"]+)">([\s\S]*?)<\/optgroup>/g)) {
    const options = [];
    for (const option of group[2].matchAll(/<option\b([^>]*)>([^<]*)<\/option>/g)) {
      options.push({ ...attrs(option[1]), label: option[2] });
    }
    groups.push({ label: group[1], options });
  }
  return groups;
}

function contextFor(chord, tonicPc) {
  return {
    root: FS.chordParts(chord).pc,
    chordTones: FS.chordTonePcs(chord),
    pent: FS.pentatonicFromMajor(tonicPc),
    major: FS.majorScale(tonicPc)
  };
}

test('existing dropdown options stay in place with their keys and tempos', () => {
  const groups = progressionOptions();
  const flat = groups.flatMap(group => group.options.map(option => [group.label, option.value, option['data-key'], option['data-tempo'] || '', option.label]));
  assert.deepEqual(flat.slice(0, EXISTING_OPTIONS.length), EXISTING_OPTIONS);
  const takeItEasy = flat.filter(row => row[4].includes('Take It Easy'));
  assert.deepEqual(takeItEasy.map(row => row[1]), ['G,D,C,G', 'C,G,F,C']);
  const hotel = flat.find(row => row[4].includes('Hotel California'));
  assert.equal(hotel[1], 'Bm,F#,A,E,G,D,Em,F#');
  assert.equal(hotel[2], 'D');
  assert.equal(hotel[3], '74');
});

test('C major fingerstyle loops are a separate group of six triad exercises', () => {
  const group = progressionOptions().find(item => item.label === 'C major — acoustic & fingerstyle practice');
  assert.ok(group, 'optgroup exists');
  assert.equal(group.options.length, FS.PRACTICE_LOOPS.length);
  group.options.forEach((option, index) => {
    const loop = FS.PRACTICE_LOOPS[index];
    assert.equal(option.label, loop.label);
    assert.equal(option.value, loop.chords.join(','));
    assert.equal(option['data-key'], 'C');
    assert.equal(option['data-tonic'], 'C');
    assert.equal(option['data-mode'], 'major');
    assert.equal(option['data-tempo'], String(loop.tempo));
    assert.equal(option['data-song'], loop.song);
    assert.equal(option['data-practice'], 'c-major-fingerstyle');
    assert.equal(loop.chords.includes('G7'), false);
    assert.ok(loop.tempo >= 64 && loop.tempo <= 84);
  });
  const songs = group.options.map(option => option['data-song']);
  assert.equal(new Set(songs).size, songs.length);
  assert.ok(songs.includes('take-it-easy-c'));
  assert.equal(songs.includes('take-it-easy-g'), false);
});

test('CCR keeps its C progression and is marked for the open-position preset', () => {
  const ccr = progressionOptions().flatMap(group => group.options).find(option => option.label.startsWith('CCR ·'));
  assert.equal(ccr.value, 'C,G,Am,F');
  assert.equal(ccr['data-key'], 'C');
  assert.equal(ccr['data-song'], 'ccr-have-you-ever-seen-the-rain');
  assert.equal(ccr['data-tempo'], undefined);
  assert.ok(FS.OPEN_POSITION_SONGS.includes(ccr['data-song']));
  for (const loop of FS.PRACTICE_LOOPS) assert.ok(FS.OPEN_POSITION_SONGS.includes(loop.song));
});

test('range presets keep 0–12 and 0–24 and add an inclusive 0–5 option', () => {
  const range = html.match(/<select id="range">([\s\S]*?)<\/select>/)[1];
  assert.match(range, /<option value="5">0–5 \(open position\)<\/option>/);
  assert.match(range, /<option value="12" selected>0–12 \(default\)<\/option>/);
  assert.match(range, /<option value="24">0–24<\/option>/);
  assert.match(html, /data-filter="major"/);
  assert.match(html, /Full major scale/);
  assert.match(html, /id="openPosition"/);
  assert.match(html, /src="lib\/fingerstyle\.js"/);
  assert.match(html, /Fingerstyle\.toneRole/);
  assert.match(html, /Fingerstyle\.colorForRole/);
  assert.match(html, /function schedule\(/);
  assert.match(html, /arpeggio: \[\[0,\.68\]/);
});

test('C major scale contains F and B; C pentatonic does not', () => {
  assert.deepEqual(FS.spellFromTonic(0, FS.MAJOR_INTERVALS), ['C', 'D', 'E', 'F', 'G', 'A', 'B']);
  assert.deepEqual(FS.pentatonicFromMajor(0).slice().sort((a, b) => a - b), [0, 2, 4, 7, 9]);
  const pentNames = FS.pentatonicFromMajor(0).map(pc => FS.CHROM[pc]).sort();
  assert.deepEqual(pentNames, ['A', 'C', 'D', 'E', 'G']);
  assert.equal(FS.pentatonicFromMajor(0).includes(5), false);
  assert.equal(FS.pentatonicFromMajor(0).includes(11), false);
});

test('pentatonic formula matches the original G-relative shift for every tonic', () => {
  for (let tonic = 0; tonic < 12; tonic++) {
    const keyShift = FS.mod(tonic - 7);
    const legacy = [4, 7, 9, 11, 2].map(n => FS.mod(n + keyShift));
    assert.deepEqual(FS.pentatonicFromMajor(tonic), legacy);
    assert.equal(FS.majorScale(tonic).length, 7);
    assert.deepEqual(FS.majorScale(tonic), FS.MAJOR_INTERVALS.map(interval => FS.mod(tonic + interval)));
  }
  assert.deepEqual(FS.pentatonicFromMajor(2).slice().sort((a, b) => a - b), [2, 4, 6, 9, 11]);
});

test('triad tones and colors share one role for the C practice chords', () => {
  assert.deepEqual(FS.chordToneNames('C'), ['C', 'E', 'G']);
  assert.deepEqual(FS.chordToneNames('F'), ['F', 'A', 'C']);
  assert.deepEqual(FS.chordToneNames('G'), ['G', 'B', 'D']);
  assert.deepEqual(FS.chordToneNames('Am'), ['A', 'C', 'E']);
  assert.deepEqual(FS.chordToneNames('Em'), ['E', 'G', 'B']);
  assert.deepEqual(FS.chordToneNames('Dm'), ['D', 'F', 'A']);
  assert.throws(() => FS.chordParts('G7'), /Unsupported chord G7/);

  const c = contextFor('C', 0);
  assert.equal(FS.toneRole(5, 'pent', c), null);
  assert.equal(FS.toneRole(11, 'pent', c), null);
  assert.equal(FS.toneRole(5, 'major', c), 'scale');
  assert.equal(FS.toneRole(11, 'major', c), 'scale');
  assert.equal(FS.toneRole(0, 'major', c), 'root');
  assert.equal(FS.toneRole(4, 'major', c), 'chord');
  assert.equal(FS.colorForRole('root'), '#15a56e');
  assert.equal(FS.colorForRole('chord'), '#d99a31');
  assert.equal(FS.colorForRole('scale'), '#347cdb');

  const g = contextFor('G', 0);
  assert.equal(FS.toneRole(11, 'pent', g), null);
  assert.equal(FS.toneRole(11, 'major', g), 'chord');
  assert.equal(FS.toneRole(5, 'pent', contextFor('F', 0)), 'root');

  const outside = { root: 0, chordTones: [0, 1, 7], pent: c.pent, major: c.major };
  assert.equal(FS.toneRole(1, 'major', outside), 'chord');
  assert.equal(FS.toneRole(1, 'major', outside) === 'scale', false);
  assert.equal(FS.colorForRole(FS.toneRole(1, 'major', outside)), '#d99a31');

  for (const filter of ['pent', 'roots', 'extras', 'arp', 'all', 'major']) {
    for (let note = 0; note < 12; note++) {
      const role = FS.toneRole(note, filter, c);
      assert.equal(FS.colorForRole(role) !== null, role !== null);
    }
  }
});

test('open-position lab stays on frets 0–5 with standard tuning and no fifth finger', () => {
  const allowed = FS.majorScale(0);
  const steps = FS.openLabSteps({ allowed, maxFret: 5, direction: 'up' });
  assert.equal(steps.length, 24);
  for (const step of steps) {
    assert.ok(step.f >= 0 && step.f <= 5);
    assert.ok(allowed.includes(step.n));
    assert.equal(step.midi, FS.OPEN_MIDI[step.s] + step.f);
    assert.ok(step.finger >= 0 && step.finger <= 4);
    assert.notEqual(step.finger, 5);
    assert.equal(step.finger, FS.openFinger(step.f));
  }
  assert.equal(steps.some(step => step.n === 1), false);

  const named = string => FS.notesOnString(string, allowed, 5).map(step => [step.f, FS.CHROM[step.n], step.finger, step.midi]);
  assert.deepEqual(named(0), [[0, 'E', 0, 64], [1, 'F', 1, 65], [3, 'G', 3, 67], [5, 'A', 4, 69]]);
  assert.deepEqual(named(1), [[0, 'B', 0, 59], [1, 'C', 1, 60], [3, 'D', 3, 62], [5, 'E', 4, 64]]);
  assert.deepEqual(named(2), [[0, 'G', 0, 55], [2, 'A', 2, 57], [4, 'B', 4, 59], [5, 'C', 4, 60]]);
  assert.equal(FS.openFinger(0), 0);
  assert.equal(FS.openFinger(5), 4);

  const down = FS.openLabSteps({ allowed, maxFret: 5, direction: 'down' });
  assert.deepEqual(down[0], steps[steps.length - 1]);
  const both = FS.openLabSteps({ allowed, maxFret: 5, direction: 'updown' });
  assert.equal(both.length, 47);
  assert.deepEqual(both[0], steps[0]);
  assert.deepEqual(both[23], steps[23]);
  assert.deepEqual(both[24], steps[22]);
});

test('fret shift matches the legacy octave wrap on 0–12 and 0–24 and stops on 0–5', () => {
  function legacy(fret, max) {
    let f = fret;
    let guard = 0;
    while (f > max && guard < 20) { f -= 12; guard++; }
    guard = 0;
    while (f < 0 && guard < 20) { f += 12; guard++; }
    return f;
  }
  for (const max of [12, 24]) {
    for (let fret = -12; fret <= 36; fret++) {
      const shifted = FS.shiftFretIntoRange(fret, max);
      assert.equal(shifted.fret, legacy(fret, max));
      assert.equal(shifted.fits, true);
    }
  }
  const stuck = FS.shiftFretIntoRange(7, 5);
  assert.equal(stuck.fits, false);
  assert.ok(stuck.fret > 5);

  const cPattern = [[2, 5], [2, 7], [2, 9], [1, 8], [1, 10], [1, 8], [2, 7], [2, 5]];
  const open = FS.transposePattern(cPattern, FS.mod(0 - 7), 5);
  const full = FS.transposePattern(cPattern, FS.mod(0 - 7), 12);
  assert.equal(FS.patternFits(open, 5), false);
  assert.equal(FS.patternFits(full, 12), true);
  for (const pos of full) assert.ok(pos[1] >= 0 && pos[1] <= 12);
});

test('practice tip, grips, and four-beat timeline stay deterministic', () => {
  const tip = FS.practiceTip('F');
  assert.match(tip, /Hold a F chord, pick its bass note with your thumb/);
  assert.match(tip, /Green and amber are stable chord tones; blue notes connect them\. Start slowly\./);
  assert.match(tip, /xx3211/);
  assert.match(tip, /no full barre/);
  assert.match(FS.practiceTip('C'), /x32010/);
  assert.match(FS.practiceTip('G'), /320003/);
  assert.match(FS.practiceTip('Am'), /x02210/);
  assert.match(FS.practiceTip('Em'), /022000/);
  assert.match(FS.practiceTip('Dm'), /xx0231/);
  assert.match(FS.majorFilterHelp(0, ''), /Full C major scale: C · D · E · F · G · A · B/);
  assert.match(FS.majorFilterHelp(2, 'B minor'), /relative major of B minor/);
  assert.match(FS.openCoach({ f: 5, finger: 4 }, 'A'), /fifth finger/);
  assert.match(FS.openCoach({ f: 0, finger: 0 }, 'E'), /Finger 0/);

  for (const loop of FS.PRACTICE_LOOPS) {
    const events = FS.loopTimeline(loop.chords, loop.tempo, 2);
    assert.equal(events.length, loop.chords.length * 8);
    events.forEach((event, index) => {
      assert.equal(event.beat, index % 4);
      assert.equal(event.chord, loop.chords[Math.floor(index / 4) % loop.chords.length]);
      if (index) assert.ok(Math.abs((event.time - events[index - 1].time) - (60 / loop.tempo)) < 1e-9);
    });
    assert.equal(events[0].chord, loop.chords[0]);
    assert.equal(events[loop.chords.length * 4].chord, loop.chords[0]);
    assert.equal(new Set(events.map(event => event.time)).size, events.length);
  }
});
