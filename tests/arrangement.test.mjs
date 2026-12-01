import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const PJT = require('../lib/arrangement.js');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

const HOTEL = {
  id: 'hotel-california',
  chords: ['Bm', 'F#7', 'A', 'E', 'G', 'D', 'Em', 'F#7'],
  tonicPc: PJT.notePc('B'),
  mode: 'minor',
  relativeMajorPc: PJT.notePc('D'),
  easyCapo: 2
};

function pcsOf(symbol) {
  return PJT.pitchClasses(PJT.chordTones(symbol));
}

function sameMultiset(actual, expected) {
  assert.deepEqual([...actual].sort((a, b) => a - b), [...expected].sort((a, b) => a - b));
}

test('all 12 pitch classes transpose for major, minor, and dominant 7', () => {
  for (let pc = 0; pc < 12; pc++) {
    for (const quality of ['maj', 'm', '7']) {
      const name = PJT.chordName(pc, quality);
      const part = PJT.chordParts(name);
      assert.equal(part.pc, pc);
      assert.equal(part.quality, quality);
      for (const step of [-13, -1, 0, 1, 12, 13]) {
        const moved = PJT.chordParts(PJT.transposeChord(name, step));
        assert.equal(moved.pc, PJT.mod(pc + step));
        assert.equal(moved.quality, quality);
      }
    }
  }
  assert.equal(PJT.chordParts('Bb').pc, 10);
  assert.equal(PJT.chordParts('Bbm').quality, 'm');
  assert.equal(PJT.chordParts('Db7').pc, 1);
  assert.equal(PJT.canonical('Bbm'), 'A#m');
  assert.throws(() => PJT.chordParts('H'), /Unsupported chord/);
  assert.throws(() => PJT.chordParts('Cm7'), /Unsupported chord/);
});

test('signed offsets stay unwrapped and still move the sounding pitch class', () => {
  let state = PJT.originalState();
  for (let i = 0; i < 13; i++) state = PJT.nudgeVocal(state, -1).state;
  assert.equal(state.offset, -13);
  assert.notEqual(state.offset, PJT.mod(state.offset));
  let up = PJT.originalState();
  for (let i = 0; i < 13; i++) up = PJT.nudgeVocal(up, 1).state;
  assert.equal(up.offset, 13);
  const typed = PJT.applyOffset(PJT.originalState(), -13).state;
  assert.equal(typed.offset, -13);
  assert.equal(PJT.keyShiftFor(HOTEL.relativeMajorPc, -13), PJT.keyShiftFor(HOTEL.relativeMajorPc, -1));
  assert.deepEqual(PJT.pentatonic(PJT.keyShiftFor(HOTEL.relativeMajorPc, -13)), PJT.pentatonic(PJT.keyShiftFor(HOTEL.relativeMajorPc, -1)));
  const described = PJT.describeArrangement(HOTEL, typed);
  assert.equal(described.offset, -13);
  assert.equal(described.soundingKey, 'Bb minor');
  const rejected = PJT.applyOffset(typed, 1.5);
  assert.equal(rejected.state.offset, -13);
  assert.match(rejected.error, /whole number/);
  const limited = PJT.applyOffset(PJT.originalState(), 37);
  assert.equal(limited.state.offset, 0);
  assert.match(limited.error, /not folded into one octave/);
});

test('capo accepts 0 through 12 and rejects anything outside', () => {
  for (let capo = 0; capo <= 12; capo++) {
    const next = PJT.applyCapo(PJT.originalState(), capo);
    assert.equal(next.error, undefined);
    assert.equal(next.state.capo, capo);
  }
  for (const capo of [-1, 13, 1.5, 2.2]) {
    const next = PJT.applyCapo(PJT.originalState(), capo);
    assert.equal(next.state.capo, 0);
    assert.match(next.error, /0 to 12/);
  }
});

test('major, minor, and 7 suffixes have the right pitch sets', () => {
  sameMultiset(pcsOf('F#'), [6, 10, 1]);
  sameMultiset(pcsOf('F#m'), [6, 9, 1]);
  sameMultiset(pcsOf('F#7'), [6, 10, 1, 4]);
  assert.deepEqual(PJT.chordTones('F#7').map(pc => PJT.SHARP_NAMES[pc]).sort(), ['A#', 'C#', 'E', 'F#']);
  for (let pc = 0; pc < 12; pc++) {
    const seventh = PJT.chordTones(PJT.chordName(pc, '7'));
    assert.equal(seventh.length, 4);
    assert.ok(seventh.includes(PJT.mod(pc + 4)));
    assert.ok(seventh.includes(PJT.mod(pc + 10)));
    const minor = PJT.chordTones(PJT.chordName(pc, 'm'));
    assert.ok(minor.includes(PJT.mod(pc + 3)));
    assert.equal(minor.includes(PJT.mod(pc + 10)), false);
  }
});

test('guitar voicing includes the minor seventh and power chords omit the third and seventh', () => {
  const full = PJT.guitarMidi('F#7', false);
  assert.ok(full.includes(54 + 10));
  sameMultiset(PJT.pitchClasses(full), [6, 10, 1, 4]);
  const power = PJT.guitarMidi('F#7', true);
  sameMultiset(PJT.pitchClasses(power), [6, 1]);
  assert.equal(power.some(midi => PJT.mod(midi - 54) === 10), false);
  assert.equal(power.some(midi => PJT.mod(midi - 54) === 4), false);
  sameMultiset(PJT.pitchClasses(PJT.guitarMidi('G', true)), [7, 2]);
});

test('shape transposed by the capo equals the sounding chord', () => {
  for (let capo = 0; capo <= 12; capo++) {
    for (let offset = -12; offset <= 12; offset++) {
      const state = {capo, offset, mode: 'fixed-shape', preset: 'custom'};
      const realized = PJT.realize(HOTEL.chords, state);
      assert.deepEqual(realized.sounding, realized.direct);
      realized.shapes.forEach((shape, index) => {
        assert.equal(PJT.transposeChord(shape, capo), realized.sounding[index]);
      });
    }
  }
});

test('Hotel California easy shapes, capo movement, and flat spelling', () => {
  const easy = PJT.applyPreset(HOTEL, 'easy');
  assert.deepEqual(easy, {capo: 2, offset: 0, mode: 'fixed-shape', preset: 'easy'});
  const atTwo = PJT.describeArrangement(HOTEL, easy);
  assert.equal(atTwo.shapeKey, 'A minor');
  assert.deepEqual(atTwo.shapeNames, ['Am', 'E7', 'G', 'D', 'F', 'C', 'Dm', 'E7']);
  assert.equal(atTwo.soundingKey, 'B minor');
  assert.deepEqual(atTwo.soundingNames, ['Bm', 'F#7', 'A', 'E', 'G', 'D', 'Em', 'F#7']);
  assert.equal(atTwo.offset, 0);

  const capoZero = PJT.applyCapo(easy, 0).state;
  const atZero = PJT.describeArrangement(HOTEL, capoZero);
  assert.equal(atZero.soundingKey, 'A minor');
  assert.deepEqual(atZero.shapeNames, atTwo.shapeNames);
  assert.equal(atZero.offset, -2);

  const capoOne = PJT.applyCapo(easy, 1).state;
  const atOne = PJT.describeArrangement(HOTEL, capoOne);
  assert.equal(atOne.soundingKey, 'Bb minor');
  assert.equal(atOne.soundingNames[0], 'Bbm');
  assert.equal(atOne.offset, -1);

  const capoThree = PJT.applyCapo(easy, 3).state;
  const atThree = PJT.describeArrangement(HOTEL, capoThree);
  assert.equal(atThree.soundingKey, 'C minor');
  assert.equal(atThree.soundingNames[0], 'Cm');
  assert.equal(atThree.offset, 1);
});

test('fixed-shape capo changes pitch and fixed-sounding capo does not', () => {
  const easy = PJT.applyPreset(HOTEL, 'easy');
  const raised = PJT.applyCapo(easy, 4).state;
  assert.equal(raised.offset - easy.offset, 2);
  assert.deepEqual(PJT.realize(HOTEL.chords, raised).shapes, PJT.realize(HOTEL.chords, easy).shapes);
  const before = PJT.pitchClasses(PJT.guitarMidi(PJT.realize(HOTEL.chords, easy).sounding[1], false));
  const after = PJT.pitchClasses(PJT.guitarMidi(PJT.realize(HOTEL.chords, raised).sounding[1], false));
  assert.deepEqual(after, before.map(pc => PJT.mod(pc + 2)).sort((a, b) => a - b));

  let fixed = PJT.applyMode(PJT.originalState(), 'fixed-sounding').state;
  const originalMidi = PJT.guitarMidi(HOTEL.chords[1], false);
  fixed = PJT.applyCapo(fixed, 5).state;
  assert.equal(fixed.offset, 0);
  const sounding = PJT.realize(HOTEL.chords, fixed).sounding;
  assert.deepEqual(sounding, HOTEL.chords.map(PJT.canonical));
  assert.deepEqual(PJT.guitarMidi(sounding[1], false), originalMidi);
  assert.notDeepEqual(PJT.realize(HOTEL.chords, fixed).shapes, HOTEL.chords);
});

test('diagrams use verified pitches and label mute and open strings', () => {
  const am = PJT.diagramFor('Am');
  assert.deepEqual(am.labels, ['x', 'o', '2', '2', '1', 'o']);
  assert.deepEqual(am.muted, [true, false, false, false, false, false]);
  assert.deepEqual(am.open, [false, true, false, false, false, true]);
  sameMultiset(am.pitches.filter(pc => pc != null), [9, 4, 9, 0, 4]);
  assert.equal(PJT.diagramValid(am.frets, 'Am'), true);

  const fSharp7 = PJT.diagramFor('F#7');
  assert.deepEqual(fSharp7.frets, [2, 4, 2, 3, 2, 2]);
  sameMultiset(fSharp7.pitches, [6, 1, 4, 10, 1, 6]);
  assert.equal(fSharp7.labels.includes('x'), false);
  assert.equal(fSharp7.labels.includes('o'), false);

  for (let pc = 0; pc < 12; pc++) {
    for (const quality of ['maj', 'm', '7']) {
      const name = PJT.chordName(pc, quality);
      const diagram = PJT.diagramFor(name);
      assert.ok(diagram, name);
      assert.equal(PJT.diagramValid(diagram.frets, name), true);
      assert.equal(diagram.labels.length, 6);
      diagram.frets.forEach((fret, index) => {
        if (fret == null) assert.equal(diagram.labels[index], 'x');
        else if (fret === 0) assert.equal(diagram.labels[index], 'o');
        else assert.equal(diagram.labels[index], String(fret));
        if (fret != null) assert.equal(diagram.pitches[index], PJT.fretPitch(index, fret, true));
      });
    }
  }
  assert.equal(PJT.diagramValid([0, 0, 0, 0, 0, 0], 'C'), false);
});

test('physical fret pitches and Hotel California box positions', () => {
  assert.equal(PJT.fretPitch(0, 0, false), 4);
  assert.equal(PJT.fretPitch(5, 7, false), PJT.mod(4 + 7));

  const bmShift = PJT.keyShiftFor(HOTEL.relativeMajorPc, 0);
  const bm = PJT.boxNoteReport(0, bmShift, {octave: '0', range: '12'});
  assert.equal(bm.low, 7);
  assert.equal(bm.high, 10);
  sameMultiset(bm.pcs, [11, 2, 4, 6, 9]);
  bm.notes.forEach(note => assert.equal(note.pc, PJT.fretPitch(note.string, note.fret, false)));

  const amShift = PJT.keyShiftFor(PJT.notePc('C'), 0);
  const am = PJT.boxNoteReport(0, amShift, {octave: '0', range: '12'});
  assert.deepEqual([am.low, am.high], [5, 8]);
  sameMultiset(am.pcs, [9, 0, 2, 4, 7]);

  const cmShift = PJT.keyShiftFor(PJT.notePc('D#'), 0);
  const cm = PJT.boxNoteReport(0, cmShift, {octave: '0', range: '12'});
  assert.deepEqual([cm.low, cm.high], [8, 11]);
  sameMultiset(cm.pcs, [0, 3, 5, 7, 10]);

  const easy = PJT.applyPreset(HOTEL, 'easy');
  assert.equal(PJT.keyShiftFor(HOTEL.relativeMajorPc, easy.offset), bmShift);
  assert.equal(PJT.keyShiftFor(HOTEL.relativeMajorPc, PJT.applyCapo(easy, 0).state.offset), amShift);
  assert.equal(PJT.keyShiftFor(HOTEL.relativeMajorPc, PJT.applyCapo(easy, 3).state.offset), cmShift);
});

test('all five boxes stay inside the sounding pentatonic', () => {
  for (const shift of [0, 5, 7, 8, 11]) {
    const scale = new Set(PJT.pentatonic(shift));
    const boxes = PJT.allBoxes(shift, {octave: '0', range: '12'});
    assert.equal(boxes.length, 5);
    boxes.forEach(box => {
      assert.equal(box.notes.length, 12);
      box.notes.forEach(note => {
        assert.equal(scale.has(note.pc), true);
        assert.equal(note.pc, PJT.fretPitch(note.string, note.fret, false));
      });
    });
  }
  const openBox = PJT.boxPositions(0, 0, {octave: '0', range: '12'});
  assert.deepEqual(openBox, [[0, 3], [0, 3], [0, 2], [0, 2], [0, 2], [0, 3]]);
  const twelfth = PJT.boxPositions(0, 0, {octave: '12', range: '24'});
  assert.deepEqual(twelfth, PJT.BOX_SHAPES[0]);
  const higher = PJT.boxPositions(1, 0, {octave: '0', range: '24'});
  assert.equal(Math.min(...higher.flat()) >= 12, true);
});

test('capo-on lead view marks frets behind the capo and keeps physical numbers', () => {
  assert.deepEqual(PJT.leadFretMap(7, 2, false), {physical: 7, relative: 7, available: true, openByCapo: false});
  assert.deepEqual(PJT.leadFretMap(1, 2, true), {physical: 1, relative: null, available: false, openByCapo: false});
  assert.deepEqual(PJT.leadFretMap(2, 2, true), {physical: 2, relative: 0, available: true, openByCapo: true});
  assert.deepEqual(PJT.leadFretMap(7, 2, true), {physical: 7, relative: 5, available: true, openByCapo: false});
  const bm = PJT.boxNoteReport(0, PJT.keyShiftFor(HOTEL.relativeMajorPc, 0), {});
  bm.notes.forEach(note => {
    const mapped = PJT.leadFretMap(note.fret, 2, true);
    assert.equal(mapped.available, true);
    assert.equal(mapped.physical, note.fret);
    assert.equal(mapped.relative, note.fret - 2);
  });
});

test('vocal nudges offer alternate shapes only at the capo boundary', () => {
  const up = PJT.nudgeVocal({capo: 5, offset: 0, mode: 'fixed-shape', preset: 'original'}, 1);
  assert.equal(up.boundary, '');
  assert.equal(up.state.capo, 6);
  assert.equal(up.state.offset, 1);
  assert.equal(up.state.offset - up.state.capo, -5);

  const top = PJT.nudgeVocal({capo: 12, offset: 2, mode: 'fixed-shape', preset: 'custom'}, 1);
  assert.match(top.boundary, /Capo stays at 12/);
  assert.equal(top.state.capo, 12);
  assert.equal(top.state.offset, 3);
  assert.equal(top.state.offset - top.state.capo, 2 - 12 + 1);

  const bottom = PJT.nudgeVocal(PJT.originalState(), -1);
  assert.match(bottom.boundary, /Capo stays at 0/);
  assert.equal(bottom.state.capo, 0);
  assert.equal(bottom.state.offset, -1);
});

test('persistence saves per song and reset does not erase the restore point', () => {
  const storage = PJT.memoryStorage();
  const saved = {capo: 2, offset: -1, mode: 'fixed-sounding', preset: 'custom'};
  PJT.saveArrangement(storage, 'hotel-california', saved);
  PJT.saveArrangement(storage, 'classic-rock', PJT.originalState());
  assert.deepEqual(PJT.loadArrangement(storage, 'hotel-california'), saved);
  assert.deepEqual(PJT.loadArrangement(storage, 'classic-rock'), PJT.originalState());
  assert.equal(PJT.loadArrangement(storage, 'missing'), null);
  const reset = PJT.originalState();
  assert.equal(reset.capo, 0);
  assert.equal(reset.offset, 0);
  assert.deepEqual(PJT.loadArrangement(storage, 'hotel-california'), saved);
  storage.setItem(PJT.STORAGE_KEY, '{');
  assert.equal(PJT.loadArrangement(storage, 'hotel-california'), null);
  assert.equal(PJT.normalizeState({capo: 2, offset: -13, mode: 'fixed-shape', preset: 'custom'}).offset, -13);
  assert.equal(PJT.normalizeState({capo: 14, offset: 0, mode: 'fixed-shape'}), null);
});

test('playback clock matches the loop and arrangement changes clear the lock', () => {
  let clock = {beat: 0, bar: 0, nextTime: 10};
  const tempo = 74;
  const length = HOTEL.chords.length;
  let previous = 10;
  for (let step = 0; step < length * 4; step++) {
    const tick = PJT.stepTransport(clock, tempo, length);
    assert.ok(Math.abs(tick.sec - 60 / tempo) < 1e-12);
    assert.ok(Math.abs(tick.next.nextTime - previous - 60 / tempo) < 1e-9);
    assert.equal(tick.bar, Math.floor(step / 4) % length);
    assert.equal(tick.beat, step % 4);
    clock = tick.next;
    previous = clock.nextTime;
  }
  assert.equal(clock.bar, 0);
  assert.equal(clock.beat, 0);
  const plan = PJT.afterArrangementChange(true);
  assert.equal(plan.stopFirst, true);
  assert.equal(plan.clearChordLock, true);
  assert.equal(plan.clearLeadTimers, true);
  assert.equal(plan.selectedChord, null);
  assert.equal(plan.beat, 0);
  assert.equal(plan.bar, 0);
  assert.equal(plan.resume, true);
  assert.equal(PJT.afterArrangementChange(false).resume, false);
  const sounding = PJT.realize(HOTEL.chords, PJT.applyPreset(HOTEL, 'easy')).sounding;
  assert.equal(PJT.chordAt(sounding, 0, null), 'Bm');
  assert.equal(PJT.chordAt(sounding, 1, 'G'), 'G');
  assert.equal(PJT.chordAt(sounding, 0, null), sounding[0]);
});

test('the page keeps every existing song, control, and the Hotel California seventh', () => {
  const expected = [
    ['classic-rock', 'G,D,Em,C', 'G', 'G', 'major', null, 'Classic rock · G – D – Em – C'],
    ['minor-rock', 'Em,C,G,D', 'G', 'E', 'minor', null, 'Minor rock · Em – C – G – D'],
    ['acoustic', 'G,Em,C,D', 'G', 'G', 'major', null, 'Acoustic · G – Em – C – D'],
    ['dont-stop-believin', 'E,B,C#m,A', 'E', 'E', 'major', null, "Journey · Don't Stop Believin' — E major"],
    ['with-or-without-you', 'D,A,Bm,G', 'D', 'D', 'major', null, 'U2 · With or Without You — D major'],
    ['summer-of-69', 'D,A,Bm,G', 'D', 'D', 'major', null, "Bryan Adams · Summer of '69 — D major (practice loop)"],
    ['livin-on-a-prayer', 'Em,C,D,Em', 'G', 'E', 'minor', null, "Bon Jovi · Livin' on a Prayer — E minor (practice loop)"],
    ['take-it-easy', 'G,D,C,G', 'G', 'G', 'major', null, 'Eagles · Take It Easy — G major (practice loop)'],
    ['hotel-california', 'Bm,F#7,A,E,G,D,Em,F#7', 'D', 'B', 'minor', '2', 'Eagles · Hotel California — B minor (practice loop)'],
    ['more-than-a-feeling', 'D,C,G,D', 'G', 'G', 'major', null, 'Boston · More Than a Feeling — G major (practice loop)'],
    ['have-you-ever-seen-the-rain', 'C,G,Am,F', 'C', 'C', 'major', null, 'CCR · Have You Ever Seen the Rain — C major (practice loop)'],
    ['faithfully', 'B,G#m,E,F#', 'B', 'B', 'major', null, 'Journey · Faithfully — B major (practice loop)'],
    ['country-folk', 'G,C,D,G', 'G', 'G', 'major', null, 'Country / folk · I–IV–V–I — G major'],
    ['arena-rock', 'Em,D,C,D', 'G', 'E', 'minor', null, 'Arena rock · descending minor — E minor'],
    ['ballad', 'G,Em,Am,D', 'G', 'G', 'major', null, 'Ballad · I–vi–ii–V — G major']
  ];
  const songSelect = html.slice(html.indexOf('id="progression"'), html.indexOf('</select>', html.indexOf('id="progression"')));
  const options = [...songSelect.matchAll(/<option value="([^"]*)"([^>]*)>([^<]*)<\/option>/g)].map(match => {
    const attrs = match[2];
    const attr = name => {
      const found = new RegExp('data-' + name + '="([^"]*)"').exec(attrs);
      return found ? found[1] : null;
    };
    return {
      value: match[1],
      song: attr('song'),
      key: attr('key'),
      tonic: attr('tonic'),
      mode: attr('mode'),
      easy: attr('easy-capo'),
      tempo: attr('tempo'),
      label: match[3]
    };
  });
  assert.equal(options.length, expected.length);
  expected.forEach((row, index) => {
    const option = options[index];
    assert.equal(option.song, row[0]);
    assert.equal(option.value, row[1]);
    assert.equal(option.key, row[2]);
    assert.equal(option.tonic, row[3]);
    assert.equal(option.mode, row[4]);
    assert.equal(option.easy, row[5]);
    assert.equal(option.label, row[6]);
    option.value.split(',').forEach(chord => {
      const part = PJT.chordParts(chord);
      assert.equal(PJT.canonical(chord), chord);
      assert.ok(['maj', 'm', '7'].includes(part.quality));
    });
    const song = {
      chords: option.value.split(','),
      tonicPc: PJT.notePc(option.tonic),
      mode: option.mode,
      relativeMajorPc: PJT.notePc(option.key),
      easyCapo: option.easy == null ? null : Number(option.easy)
    };
    const original = PJT.describeArrangement(song, PJT.originalState());
    assert.equal(original.capo, 0);
    assert.equal(original.offset, 0);
    assert.deepEqual(original.canonicalSounding, song.chords);
    assert.deepEqual(original.canonicalShapes, song.chords);
    assert.equal(PJT.keyShiftFor(song.relativeMajorPc, 0), PJT.mod(song.relativeMajorPc - 7));
    if (option.mode === 'minor') assert.equal(PJT.mod(song.tonicPc + 3), song.relativeMajorPc);
    else assert.equal(song.tonicPc, song.relativeMajorPc);
  });
  assert.equal(options.find(option => option.song === 'hotel-california').tempo, '74');
  assert.equal(options.find(option => option.song === 'hotel-california').value.split(',').includes('F#'), false);
  assert.equal(options.find(option => option.song === 'faithfully').value.split(',').includes('F#'), true);
  assert.match(html, /lib\/arrangement\.js/);
  for (const id of ['play', 'stop', 'tempo', 'countIn', 'click', 'progression', 'style', 'guitarTone', 'drumGroove', 'guitarVolume', 'bassVolume', 'drumVolume', 'kickOn', 'snareOn', 'hatOn', 'crashOn', 'fillsOn', 'resume', 'bm', 'range', 'names', 'fingerDisplay', 'boxOctave', 'boxOnly', 'handCoach', 'handMode', 'handTempo', 'labNotes', 'labDirection', 'labPlay', 'labStop', 'labNext', 'labAudio', 'melodyStyle', 'demo', 'pauseDemo', 'nextNote', 'leadSound', 'autoLead', 'arrangePreset', 'capo', 'pitchOffset', 'capoMode', 'tooHigh', 'tooLow', 'justRight', 'restoreArrangement', 'resetArrangement', 'capoOnLead']) {
    assert.match(html, new RegExp('id="' + id + '"'));
  }
  assert.match(html, /Sing the highest and the lowest passages/);
  assert.match(html, /key name alone does not mean the song fits your voice/);
  assert.match(html, /not folded back into a single octave/);
  assert.doesNotMatch(html, /getUserMedia|microphone/i);
});
