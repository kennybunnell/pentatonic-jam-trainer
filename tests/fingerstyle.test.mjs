import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const FS = require('../lib/fingerstyle.js');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

const MIGRATED = [
  ['classic-rock', 'G,D,Em,C', 'G', 'G', 'major', '', 'Classic rock · G – D – Em – C'],
  ['minor-rock', 'Em,C,G,D', 'G', 'E', 'minor', '', 'Minor rock · Em – C – G – D'],
  ['acoustic-g', 'G,Em,C,D', 'G', 'G', 'major', '', 'Acoustic · G – Em – C – D'],
  ['dont-stop-believin', 'E,B,C#m,A', 'E', 'E', 'major', '', "Journey · Don't Stop Believin' — E major"],
  ['with-or-without-you', 'D,A,Bm,G', 'D', 'D', 'major', '', 'U2 · With or Without You — D major'],
  ['summer-of-69', 'D,A,Bm,G', 'D', 'D', 'major', '', "Bryan Adams · Summer of '69 — D major (practice loop)"],
  ['livin-on-a-prayer', 'Em,C,D,Em', 'G', 'E', 'minor', '', "Bon Jovi · Livin' on a Prayer — E minor (practice loop)"],
  ['take-it-easy-g', 'G,D,C,G', 'G', 'G', 'major', '', 'Eagles · Take It Easy — G major (practice loop)'],
  ['hotel-california', 'Bm,F#,A,E,G,D,Em,F#', 'D', 'B', 'minor', '74', 'Eagles · Hotel California — B minor (practice loop)'],
  ['more-than-a-feeling', 'D,C,G,D', 'G', 'G', 'major', '', 'Boston · More Than a Feeling — G major (practice loop)'],
  ['ccr-have-you-ever-seen-the-rain', 'C,G,Am,F', 'C', 'C', 'major', '', 'CCR · Have You Ever Seen the Rain — C major (practice loop)'],
  ['faithfully', 'B,G#m,E,F#', 'B', 'B', 'major', '', 'Journey · Faithfully — B major (practice loop)'],
  ['country-folk-g', 'G,C,D,G', 'G', 'G', 'major', '', 'Country / folk · I–IV–V–I — G major'],
  ['arena-rock', 'Em,D,C,D', 'G', 'E', 'minor', '', 'Arena rock · descending minor — E minor'],
  ['ballad-g', 'G,Em,Am,D', 'G', 'G', 'major', '', 'Ballad · I–vi–ii–V — G major']
];

function catalogRow(entry) {
  return [entry.id, entry.chords.join(','), entry.key, entry.tonic, entry.mode, entry.tempo ? String(entry.tempo) : '', entry.label];
}

function contextFor(chord, tonicPc) {
  return {
    root: FS.chordParts(chord).pc,
    chordTones: FS.chordTonePcs(chord),
    pent: FS.pentatonicFromMajor(tonicPc),
    major: FS.majorScale(tonicPc)
  };
}

test('migrated entries keep their chords, relative-major keys, and tempos', () => {
  const rows = FS.CATALOG.map(catalogRow);
  assert.deepEqual(rows.slice(0, MIGRATED.length), MIGRATED);
  const takeItEasy = FS.CATALOG.filter(entry => entry.label.includes('Take It Easy'));
  assert.deepEqual(takeItEasy.map(entry => entry.chords.join(',')), ['G,D,C,G', 'C,G,F,C']);
  assert.deepEqual(takeItEasy.map(entry => entry.id), ['take-it-easy-g', 'take-it-easy-c']);
  assert.equal(takeItEasy[0].fingerstyle, false);
  assert.equal(takeItEasy[1].fingerstyle, true);
  const hotel = FS.CATALOG.find(entry => entry.label.includes('Hotel California'));
  assert.equal(hotel.chords.join(','), 'Bm,F#,A,E,G,D,Em,F#');
  assert.equal(hotel.key, 'D');
  assert.equal(hotel.tonic, 'B');
  assert.equal(hotel.mode, 'minor');
  assert.equal(hotel.tempo, 74);
  const ids = FS.CATALOG.map(entry => entry.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(html.includes('<optgroup'), false);
  assert.match(html, /<select id="progression"/);
  assert.match(html, /fillProgressionSelect/);
  assert.match(html, /Fingerstyle\.CATALOG/);
  assert.match(html, /option\.selected = true/);
  assert.equal(html.includes("$('progression').value ="), false);
});

test('original C fingerstyle loops stay intact and the new loops join C major', () => {
  assert.equal(FS.PRACTICE_LOOPS.length, 6);
  FS.PRACTICE_LOOPS.forEach(loop => {
    const entry = FS.CATALOG.find(item => item.id === loop.song);
    assert.equal(entry.label, loop.label);
    assert.deepEqual(entry.chords, loop.chords);
    assert.equal(entry.key, 'C');
    assert.equal(entry.tonic, 'C');
    assert.equal(entry.mode, 'major');
    assert.equal(entry.tempo, loop.tempo);
    assert.equal(entry.practice, 'c-major-fingerstyle');
    assert.equal(entry.fingerstyle, true);
    assert.equal(loop.chords.includes('G7'), false);
    assert.ok(loop.tempo >= 64 && loop.tempo <= 84);
  });
  const added = [
    ['dust-in-the-wind-c', 'Kansas · Dust in the Wind — C practice', ['C', 'G', 'Am', 'Dm'], 68, 'steady alternating thumb, C/Am transitions'],
    ['landslide-c', 'Fleetwood Mac · Landslide — C practice', ['C', 'G', 'Am', 'G'], 70, 'even Travis picking and descending bass preparation'],
    ['the-boxer-c', 'Simon & Garfunkel · The Boxer — C practice', ['C', 'Am', 'G', 'F'], 76, 'independent thumb and changing open grips'],
    ['sunshine-on-my-shoulders-c', 'John Denver · Sunshine on My Shoulders — C practice', ['C', 'Dm', 'Em', 'F'], 68, 'gentle ascending harmony'],
    ['fire-and-rain-c', 'James Taylor · Fire and Rain — C practice', ['F', 'Dm', 'G', 'C'], 68, 'gentle fingerpicked cadence'],
    ['ill-have-to-say-c', "Jim Croce · I'll Have to Say I Love You in a Song — C practice", ['C', 'Em', 'Dm', 'G'], 74, 'melodic chord-tone targeting']
  ];
  for (const [id, label, chords, tempo, focus] of added) {
    const entry = FS.CATALOG.find(item => item.id === id);
    assert.equal(entry.label, label);
    assert.deepEqual(entry.chords, chords);
    assert.equal(entry.tempo, tempo);
    assert.equal(entry.focus, focus);
    assert.equal(entry.tonic, 'C');
    assert.equal(entry.mode, 'major');
    assert.equal(entry.key, 'C');
    assert.equal(entry.fingerstyle, true);
    assert.equal(entry.practice, 'c-major-fingerstyle');
    assert.equal(entry.kind, 'fingerstyle');
  }
  const songs = FS.CATALOG.filter(entry => entry.practice === 'c-major-fingerstyle').map(entry => entry.id);
  assert.equal(new Set(songs).size, songs.length);
  assert.ok(songs.includes('take-it-easy-c'));
  assert.equal(songs.includes('take-it-easy-g'), false);
});

test('key groups follow sounding tonic and mode, and new keys appear from data', () => {
  const groups = FS.groupCatalog(FS.CATALOG);
  assert.deepEqual(groups.map(group => group.label + ':' + group.entries.length), [
    'C major:23', 'D major:2', 'E major:1', 'G major:6', 'A major:1', 'B major:1', 'E minor:3', 'A minor:1', 'B minor:1'
  ]);
  assert.equal(FS.CATALOG.filter(entry => entry.collection !== 'loop-trainer').length, 29);
  assert.equal(FS.CATALOG.length, 39);
  const byLabel = Object.fromEntries(groups.map(group => [group.label, group.entries.map(entry => entry.id)]));
  assert.deepEqual(byLabel['C major'], [
    'ccr-have-you-ever-seen-the-rain',
    'leaving-on-a-jet-plane-c',
    'peaceful-easy-feeling-c',
    'take-it-easy-c',
    'folk-ballad-c',
    'melodic-ballad-c',
    'turnaround-c',
    'dust-in-the-wind-c',
    'landslide-c',
    'the-boxer-c',
    'sunshine-on-my-shoulders-c',
    'fire-and-rain-c',
    'ill-have-to-say-c',
    'loop-c-01',
    'loop-c-02',
    'loop-c-03',
    'loop-c-04',
    'loop-c-05',
    'loop-c-06',
    'loop-c-07',
    'loop-c-08',
    'loop-c-09',
    'loop-c-10'
  ]);
  assert.deepEqual(byLabel['E minor'], ['minor-rock', 'livin-on-a-prayer', 'arena-rock']);
  assert.deepEqual(byLabel['B minor'], ['hotel-california']);
  assert.deepEqual(byLabel['D major'], ['with-or-without-you', 'summer-of-69']);
  assert.equal(byLabel['D major'].includes('hotel-california'), false);
  const aMajor = FS.CATALOG.find(entry => entry.id === 'a-major-acoustic');
  const aMinor = FS.CATALOG.find(entry => entry.id === 'a-minor-mellow');
  assert.deepEqual(aMajor.chords, ['A', 'D', 'E', 'A']);
  assert.equal(aMajor.tempo, 76);
  assert.equal(aMajor.key, 'A');
  assert.equal(aMajor.mode, 'major');
  assert.equal(aMajor.fingerstyle, false);
  assert.equal(aMajor.kind, 'progression');
  assert.deepEqual(aMinor.chords, ['Am', 'F', 'C', 'G']);
  assert.equal(aMinor.tempo, 72);
  assert.equal(aMinor.key, 'C');
  assert.equal(aMinor.tonic, 'A');
  assert.equal(aMinor.mode, 'minor');
  assert.equal(aMinor.fingerstyle, false);
  const withProbe = FS.CATALOG.concat([{
    id: 'f-major-probe',
    label: 'F major probe',
    title: 'F major probe',
    artist: '',
    kind: 'progression',
    tonic: 'F',
    mode: 'major',
    key: 'F',
    chords: ['F', 'C', 'G', 'F'],
    tempo: 80,
    fingerstyle: false,
    practice: '',
    focus: ''
  }]);
  const labels = FS.groupCatalog(withProbe).map(group => group.label);
  assert.ok(labels.includes('F major'));
  assert.equal(labels.filter(label => label === 'F major').length, 1);
  assert.equal(groups.some(group => group.label === 'F major'), false);
  assert.equal(groups.some(group => group.entries.length === 0), false);
});

test('search and filters do not depend on chord text, and duplicate progressions stay distinct', () => {
  const u2 = FS.CATALOG.find(entry => entry.id === 'with-or-without-you');
  const bryan = FS.CATALOG.find(entry => entry.id === 'summer-of-69');
  assert.deepEqual(u2.chords, bryan.chords);
  assert.notEqual(u2.id, bryan.id);
  assert.equal(FS.libraryVisible(bryan, 'all', 'bryan adams'), true);
  assert.equal(FS.libraryVisible(u2, 'all', 'bryan adams'), false);
  assert.equal(FS.libraryVisible(u2, 'song', ''), true);
  assert.equal(FS.libraryVisible(u2, 'fingerstyle', ''), false);
  assert.equal(FS.libraryVisible(u2, 'progression', ''), false);
  const dust = FS.CATALOG.find(entry => entry.id === 'dust-in-the-wind-c');
  assert.equal(FS.libraryVisible(dust, 'fingerstyle', 'kansas'), true);
  assert.equal(FS.libraryVisible(dust, 'song', 'kansas'), false);
  assert.equal(FS.libraryVisible(dust, 'all', 'dust'), true);
  const aMajor = FS.CATALOG.find(entry => entry.id === 'a-major-acoustic');
  assert.equal(FS.libraryVisible(aMajor, 'progression', 'a major'), true);
  assert.equal(FS.libraryVisible(aMajor, 'fingerstyle', ''), false);
  const visible = FS.CATALOG.filter(entry => FS.libraryVisible(entry, 'all', 'hotel'));
  assert.deepEqual(visible.map(entry => entry.id), ['hotel-california']);
});

test('CCR keeps its C progression and the open-position preset comes from catalog flags', () => {
  const ccr = FS.CATALOG.find(entry => entry.id === 'ccr-have-you-ever-seen-the-rain');
  assert.deepEqual(ccr.chords, ['C', 'G', 'Am', 'F']);
  assert.equal(ccr.key, 'C');
  assert.equal(ccr.tempo, null);
  assert.equal(ccr.fingerstyle, true);
  assert.deepEqual(FS.OPEN_POSITION_SONGS, FS.CATALOG.filter(entry => entry.fingerstyle).map(entry => entry.id));
  assert.equal(FS.OPEN_POSITION_SONGS.length, 13);
  assert.ok(FS.OPEN_POSITION_SONGS.includes(ccr.id));
  for (const loop of FS.PRACTICE_LOOPS) assert.ok(FS.OPEN_POSITION_SONGS.includes(loop.song));
  for (const id of ['dust-in-the-wind-c', 'landslide-c', 'the-boxer-c', 'sunshine-on-my-shoulders-c', 'fire-and-rain-c', 'ill-have-to-say-c']) {
    assert.ok(FS.OPEN_POSITION_SONGS.includes(id));
  }
  assert.equal(FS.OPEN_POSITION_SONGS.includes('a-major-acoustic'), false);
  assert.equal(FS.OPEN_POSITION_SONGS.includes('a-minor-mellow'), false);
  assert.equal(FS.OPEN_POSITION_SONGS.includes('hotel-california'), false);
  assert.equal(FS.OPEN_POSITION_SONGS.includes('take-it-easy-g'), false);
  const blurb = FS.fingerstylePresetBlurb();
  assert.match(blurb, /13 fingerstyle loops in the library/);
  assert.equal(blurb.includes('six'), false);
  assert.match(html, /Fingerstyle\.fingerstylePresetBlurb/);
  assert.match(html, /dataset\.mode !== 'minor'/);
  assert.equal(/minor\/i\.test\(opt\.textContent\)/.test(html), false);
  assert.match(html, /id="songLibrary"/);
  assert.match(html, /id="librarySearch"/);
  assert.match(html, /aria-expanded/);
  assert.match(html, /aria-current/);
  assert.match(html, /data-library-filter="fingerstyle"/);
  assert.match(FS.FINGERSTYLE_CONTEXT_TIP, /alternating bass/);
  assert.match(FS.FINGERSTYLE_CONTEXT_TIP, /generic backing pattern/);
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
  assert.equal(html.includes('The six C major fingerstyle loops'), false);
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
