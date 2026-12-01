const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const theory = require('../theory/scale-mastery.js');

const SCALES = ['minorPent', 'naturalMinor', 'harmonicMinor', 'relativeMajorPent'];
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

function memoryStorage(seed) {
  const data = Object.assign({}, seed);
  return {
    getItem(key) { return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null; },
    setItem(key, value) { data[key] = String(value); },
    dump: data
  };
}

test('twelve tonics use the published interval set and a unique letter for each degree', () => {
  theory.TONIC_NAMES.forEach(name => {
    const frame = theory.parseNote(name);
    assert.equal(frame.pc, theory.SHARP.indexOf(theory.SHARP[frame.pc]));
    theory.scalesForMinor(name).forEach(scale => {
      const degreeId = scale.degreeId;
      const expected = theory.INTERVALS[degreeId].map(interval => theory.mod(scale.tonic.pc + interval)).sort((a, b) => a - b);
      assert.deepEqual(scale.pcs.slice().sort((a, b) => a - b), expected, name + ' ' + scale.id);
      const letters = scale.notes.map(note => note.letter);
      assert.equal(new Set(letters).size, letters.length, name + ' ' + scale.id + ' letters');
      scale.notes.forEach(note => {
        assert.equal(theory.parseNote(note.name).pc, note.pc);
      });
    });
    const minorPent = theory.scalesForMinor(name).find(scale => scale.id === 'minorPent');
    const relative = theory.scalesForMinor(name).find(scale => scale.id === 'relativeMajorPent');
    assert.deepEqual(relative.pcs.slice().sort(), minorPent.pcs.slice().sort());
    assert.notEqual(relative.tonic.pc, minorPent.tonic.pc);
  });
});

test('B minor scales spell the requested notes, with A# in harmonic minor', () => {
  const byId = Object.fromEntries(theory.scalesForMinor('B').map(scale => [scale.id, scale.notes.map(note => note.name)]));
  assert.deepEqual(byId.minorPent, ['B', 'D', 'E', 'F#', 'A']);
  assert.deepEqual(byId.naturalMinor, ['B', 'C#', 'D', 'E', 'F#', 'G', 'A']);
  assert.deepEqual(byId.harmonicMinor, ['B', 'C#', 'D', 'E', 'F#', 'G', 'A#']);
  assert.deepEqual(byId.relativeMajorPent, ['D', 'E', 'F#', 'A', 'B']);
  assert.equal(byId.harmonicMinor.includes('Bb'), false);
  assert.equal(byId.harmonicMinor.includes('A#'), true);
});

test('transposing the tonic transposes every scale tone', () => {
  theory.TONIC_NAMES.forEach((name, pc) => {
    const up = theory.TONIC_NAMES[(pc + 1) % 12];
    SCALES.forEach(id => {
      const a = theory.scalesForMinor(name).find(scale => scale.id === id);
      const b = theory.scalesForMinor(up).find(scale => scale.id === id);
      assert.deepEqual(b.pcs.map(tone => theory.mod(tone - 1)), a.pcs);
    });
  });
});

test('Bm, F#, and E chord tones use the chord spelling', () => {
  assert.deepEqual(theory.spellChord('Bm').map(note => note.name), ['B', 'D', 'F#']);
  assert.deepEqual(theory.spellChord('F#').map(note => note.name), ['F#', 'A#', 'C#']);
  assert.deepEqual(theory.spellChord('E').map(note => note.name), ['E', 'G#', 'B']);
  assert.deepEqual(theory.spellChord('Em').map(note => note.name), ['E', 'G', 'B']);
  assert.equal(theory.spellChord('F#').some(note => note.name === 'Bb'), false);
});

test('F# major A# and E major G# are outside B natural minor, and harmonic minor does not cover E', () => {
  const natural = theory.explainChord('B', 'naturalMinor', 'F#');
  const harmonic = theory.explainChord('B', 'harmonicMinor', 'F#');
  const eNatural = theory.explainChord('B', 'naturalMinor', 'E');
  const eHarmonic = theory.explainChord('B', 'harmonicMinor', 'E');
  assert.match(natural, /A# is outside B natural minor/);
  assert.match(natural, /raised 7th/);
  assert.match(natural, /Harmonic minor is not a scale for every chord/);
  assert.equal(natural.includes('Bb'), false);
  assert.match(harmonic, /A# \(in this scale\)/);
  assert.match(harmonic, /outside B natural minor/);
  assert.match(eNatural, /G# is outside B natural minor and outside B harmonic minor/);
  assert.match(eHarmonic, /G# is outside B natural minor and outside B harmonic minor/);
  assert.match(theory.naturalMinorCaveat('B'), /F# major includes A#/);
  assert.match(theory.naturalMinorCaveat('B'), /E major includes G#/);
  assert.match(theory.naturalMinorCaveat('B'), /not a scale for every chord/);
  assert.equal(theory.naturalMinorCaveat('B').includes('fits all'), false);
  assert.equal(theory.naturalMinorCaveat('B').includes('fits every'), false);
  theory.TONIC_NAMES.forEach(name => {
    const caveat = theory.naturalMinorCaveat(name);
    const harmonic = theory.buildScale(name, 'harmonicMinor');
    const raised = harmonic.notes[6].name;
    assert.equal(caveat.includes(raised), true, name + ' caveat missing ' + raised);
    assert.match(caveat, /not a scale for every chord/);
  });
});

test('B root box is frets 7–10 and the five boxes stay inside the neck at every valid octave', () => {
  const root = theory.position({frameTonic: 'B', scaleId: 'minorPent', boxIndex: 0, octave: 0});
  assert.equal(root.coreLow, 7);
  assert.equal(root.coreHigh, 10);
  assert.equal(root.notes.length, 12);
  const lowE = root.notes.find(note => note.string === 5 && note.fret === 7);
  assert.equal(lowE.name, 'B');
  assert.equal(lowE.pc, 11);
  assert.equal(lowE.midi, 47);
  assert.equal(lowE.isScaleTonic, true);
  const octaves = theory.availableOctaves('B', 0).map(item => item.octave);
  assert.deepEqual(octaves, [0, 1]);
  const upper = theory.position({frameTonic: 'B', scaleId: 'minorPent', boxIndex: 0, octave: 1});
  assert.equal(upper.coreLow, 19);
  assert.equal(upper.coreHigh, 22);
  assert.equal(theory.position({frameTonic: 'B', scaleId: 'minorPent', boxIndex: 0, octave: 2}), null);
  theory.TONIC_NAMES.forEach(name => {
    for (let box = 0; box < 5; box++) {
      const choices = theory.availableOctaves(name, box);
      assert.ok(choices.length >= 1, name + ' box ' + box + ' has no on-neck octave');
      choices.forEach(choice => {
        assert.ok(choice.low >= 0 && choice.high <= 24);
        const place = theory.position({frameTonic: name, scaleId: 'minorPent', boxIndex: box, octave: choice.octave});
        assert.equal(place.notes.length, 12);
        assert.equal(place.complete, true);
        const frets = place.notes.map(note => note.fret);
        assert.equal(Math.min.apply(null, frets), choice.low);
        assert.equal(Math.max.apply(null, frets), choice.high);
      });
    }
  });
});

test('every displayed string and fret matches its pitch, MIDI, and scale, with no missing notes', () => {
  theory.TONIC_NAMES.forEach(name => {
    SCALES.forEach(scaleId => {
      for (let box = 0; box < 5; box++) {
        theory.availableOctaves(name, box).forEach(choice => {
          const place = theory.position({frameTonic: name, scaleId, boxIndex: box, octave: choice.octave});
          assert.equal(place.complete, true, name + ' ' + scaleId + ' box ' + box + ' octave ' + choice.octave);
          const seen = new Set();
          place.notes.forEach(note => {
            assert.ok(note.fret >= 0 && note.fret <= 24);
            assert.equal(theory.mod(theory.TUNING[note.string] + note.fret), note.pc);
            assert.equal(theory.OPEN_MIDI[note.string] + note.fret, note.midi);
            assert.equal(note.midi % 12, note.pc);
            assert.equal(theory.parseNote(note.name).pc, note.pc);
            assert.equal(place.scalePcs.includes(note.pc), true);
            assert.equal(seen.has(note.string + ':' + note.fret), false);
            seen.add(note.string + ':' + note.fret);
            assert.ok(note.midi >= 40 && note.midi <= 64 + 24);
          });
          place.scalePcs.forEach(pc => assert.equal(place.notes.some(note => note.pc === pc), true));
          const shown = theory.withChordTargets(place, 'E');
          shown.forEach(note => {
            assert.equal(theory.OPEN_MIDI[note.string] + note.fret, note.midi);
            assert.equal(theory.mod(theory.TUNING[note.string] + note.fret), note.pc);
            const allowed = place.scalePcs.includes(note.pc) || theory.spellChord('E').some(tone => tone.pc === note.pc);
            assert.equal(allowed, true);
          });
        });
      }
    });
  });
});

test('scale tonic is the highlighted root, including the relative major option', () => {
  const minor = theory.position({frameTonic: 'B', scaleId: 'minorPent', boxIndex: 0, octave: 0});
  assert.ok(minor.notes.some(note => note.isScaleTonic && note.pc === 11));
  assert.equal(minor.notes.some(note => note.isScaleTonic && note.pc !== 11), false);
  assert.equal(minor.notes.some(note => note.pc === 2 && note.isScaleTonic), false);
  const relative = theory.position({frameTonic: 'B', scaleId: 'relativeMajorPent', boxIndex: 0, octave: 0});
  assert.ok(relative.notes.some(note => note.isScaleTonic && note.name === 'D'));
  assert.equal(relative.notes.some(note => note.name === 'B' && note.isScaleTonic), false);
  theory.TONIC_NAMES.forEach(name => {
    const tonic = theory.parseNote(name);
    SCALES.forEach(scaleId => {
      const place = theory.position({frameTonic: name, scaleId, boxIndex: 0, octave: 0});
      if (!place) return;
      const roots = place.notes.filter(note => note.isScaleTonic);
      assert.ok(roots.length >= 1, name + ' ' + scaleId);
      roots.forEach(note => assert.equal(note.pc, place.scale.tonic.pc));
    });
    assert.equal(tonic.name, name);
  });
});

test('Bm, F#, and E targets stay distinct from scale membership on the B root box', () => {
  const place = theory.position({frameTonic: 'B', scaleId: 'naturalMinor', boxIndex: 0, octave: 0});
  const bm = theory.withChordTargets(place, 'Bm');
  ['B', 'D', 'F#'].forEach(name => {
    const note = bm.find(item => item.name === name && item.chordRole);
    assert.ok(note, 'missing ' + name);
    assert.equal(note.outsideScale, false);
  });
  const fSharp = theory.withChordTargets(place, 'F#');
  const aSharp = fSharp.find(note => note.name === 'A#');
  assert.ok(aSharp);
  assert.equal(aSharp.outsideScale, true);
  assert.equal(aSharp.chordRole, 'third');
  assert.equal(fSharp.some(note => note.name === 'Bb'), false);
  const e = theory.withChordTargets(place, 'E');
  const gSharp = e.find(note => note.name === 'G#');
  assert.ok(gSharp);
  assert.equal(gSharp.outsideScale, true);
  const harmonic = theory.position({frameTonic: 'B', scaleId: 'harmonicMinor', boxIndex: 0, octave: 0});
  const fSharpIn = theory.withChordTargets(harmonic, 'F#').find(note => note.name === 'A#');
  assert.equal(fSharpIn.outsideScale, false);
  const gStillOut = theory.withChordTargets(harmonic, 'E').find(note => note.name === 'G#');
  assert.ok(gStillOut);
  assert.equal(gStillOut.outsideScale, true);
});

test('the locked box does not move when the chord or the scale changes', () => {
  const frames = [];
  theory.HOTEL_CALIFORNIA.chords.forEach(chord => {
    SCALES.forEach(scaleId => {
      const place = theory.position({frameTonic: 'B', scaleId, boxIndex: 2, octave: 0});
      frames.push([place.coreLow, place.coreHigh, place.rootFret, place.boxIndex].join(':'));
      const shown = theory.withChordTargets(place, chord);
      const scaleFrets = shown.filter(note => !note.outsideScale).map(note => note.string + ':' + note.fret).sort();
      const again = theory.withChordTargets(place, 'Bm').filter(note => !note.outsideScale).map(note => note.string + ':' + note.fret).sort();
      assert.deepEqual(scaleFrets, again);
    });
  });
  assert.equal(new Set(frames).size, 1);
});

test('Hotel California loop order, 4/4 timing, and transport wrap', () => {
  const song = theory.HOTEL_CALIFORNIA;
  assert.deepEqual(song.chords, ['Bm', 'F#', 'A', 'E', 'G', 'D', 'Em', 'F#']);
  assert.equal(song.beatsPerChord, 4);
  assert.equal(song.meter, '4/4');
  assert.equal(song.mode, 'minor');
  assert.equal(song.tonic, 'B');
  [60, 80, 120].forEach(bpm => {
    const bars = theory.loopSchedule(song.chords, bpm, 4);
    assert.equal(bars.length, 8);
    bars.forEach((bar, index) => {
      assert.equal(bar.chord, song.chords[index]);
      assert.equal(bar.startBeat, index * 4);
      assert.equal(bar.startTime, index * 4 * (60 / bpm));
      assert.equal(bar.beats, 4);
    });
  });
  song.chords.forEach((chord, index) => {
    const at = theory.transportChord(index * 4, song.chords);
    assert.equal(at.chord, chord);
    assert.equal(at.beat, 0);
    assert.equal(at.bar, index);
  });
  assert.deepEqual(theory.transportChord(31, song.chords), {bar: 7, beat: 3, chord: 'F#'});
  assert.deepEqual(theory.transportChord(32, song.chords), {bar: 0, beat: 0, chord: 'Bm'});
  assert.equal(theory.stepMs(80), 750);
  assert.equal(theory.stepMs(120), 500);
});

test('guided scale playback stops and restarts at the first note', () => {
  const place = theory.position({frameTonic: 'B', scaleId: 'naturalMinor', boxIndex: 0, octave: 0});
  const ascending = theory.guidedNotes(place.notes, 'up');
  const descending = theory.guidedNotes(place.notes, 'down');
  assert.deepEqual(descending.map(note => note.midi), ascending.map(note => note.midi).reverse());
  assert.equal(ascending.some(note => note.outsideScale), false);
  for (let i = 1; i < ascending.length; i++) assert.ok(ascending[i].midi >= ascending[i - 1].midi);
  const guide = theory.createGuide(ascending, {repeat: false});
  assert.equal(guide.advance(), null);
  guide.start();
  const first = guide.advance();
  assert.equal(first.midi, ascending[0].midi);
  guide.advance();
  guide.stop();
  assert.equal(guide.running, false);
  assert.equal(guide.index, 0);
  guide.start();
  assert.deepEqual(guide.advance().midi, first.midi);
  guide.restart();
  assert.equal(guide.running, true);
  assert.equal(guide.advance().name, first.name);
  const once = theory.createGuide(ascending.slice(0, 3), {repeat: false});
  once.start();
  assert.equal(once.advance().midi, ascending[0].midi);
  once.advance();
  assert.equal(once.advance().midi, ascending[2].midi);
  assert.equal(once.running, false);
  assert.equal(once.advance(), null);
  once.start();
  assert.equal(once.advance().midi, ascending[0].midi);
  const looping = theory.createGuide(ascending.slice(0, 2), {repeat: true});
  looping.start();
  const heard = [looping.advance().midi, looping.advance().midi, looping.advance().midi];
  assert.deepEqual(heard, [ascending[0].midi, ascending[1].midi, ascending[0].midi]);
});

test('song setup and lesson progress do not touch Academy progress', () => {
  const original = JSON.stringify({'G:2:0': {steps: [0, 1], practiced: true}, 'E:7:3': {steps: [], practiced: false}});
  const storage = memoryStorage({[theory.STORAGE.academy]: original});
  theory.saveSongSetup(storage, {song: 'hotel-california', scale: 'harmonicMinor', box: 0, octave: 1, tempo: 72});
  theory.saveSongLesson(storage, {'hotel-california:0:1:harmonicMinor:2': {steps: [0], practiced: true}});
  assert.equal(storage.getItem(theory.STORAGE.academy), original);
  assert.equal(theory.STORAGE.songSetup === theory.STORAGE.academy, false);
  assert.equal(theory.STORAGE.songLesson === theory.STORAGE.academy, false);
  assert.equal(JSON.parse(storage.getItem(theory.STORAGE.songSetup)).scale, 'harmonicMinor');
  assert.equal(JSON.parse(storage.getItem(theory.STORAGE.songLesson))['hotel-california:0:1:harmonicMinor:2'].practiced, true);
  assert.equal(Object.keys(storage.dump).includes(theory.STORAGE.academy), true);
});

test('existing major presets keep the major-pentatonic formula', () => {
  assert.deepEqual(theory.legacyMajorPreset('G').pentNames, ['E', 'G', 'A', 'B', 'D']);
  assert.equal(theory.legacyMajorPreset('G').major, 'G');
  assert.equal(theory.legacyMajorPreset('G').relativeMinor, 'E');
  ['G', 'E', 'D', 'C', 'B'].forEach(key => {
    const preset = theory.legacyMajorPreset(key);
    assert.equal(preset.major, key);
    assert.equal(preset.pent.length, 5);
    assert.equal(theory.SHARP.indexOf(preset.relativeMinor), theory.mod(theory.SHARP.indexOf(key) - 3));
    assert.equal(new Set(preset.pent).size, 5);
  });
});

test('the page keeps major presets, adds the practice loop, and leaves Academy storage alone', () => {
  [
    'value="G,D,Em,C" data-key="G"',
    'value="Em,C,G,D" data-key="G"',
    'value="G,Em,C,D" data-key="G"',
    'value="E,B,C#m,A" data-key="E"',
    'value="D,A,Bm,G" data-key="D"',
    'value="Em,C,D,Em" data-key="G"',
    'value="G,D,C,G" data-key="G"',
    'value="D,C,G,D" data-key="G"',
    'value="C,G,Am,F" data-key="C"',
    'value="B,G#m,E,F#" data-key="B"',
    'value="G,C,D,G" data-key="G"',
    'value="Em,D,C,D" data-key="G"',
    'value="G,Em,Am,D" data-key="G"'
  ].forEach(snippet => assert.equal(html.includes(snippet), true, snippet));
  assert.match(html, /value="Bm,F#,A,E,G,D,Em,F#"/);
  assert.match(html, /data-tonic="B"/);
  assert.match(html, /data-mode="minor"/);
  assert.match(html, /data-song="hotel-california"/);
  assert.match(html, /practice arrangement/i);
  assert.match(html, /guitarJammerAcademyV1/);
  assert.match(html, /songScaleMasteryV1/);
  assert.match(html, /songScaleLessonV1/);
  assert.match(html, /src="theory\/scale-mastery\.js"/);
  assert.match(html, /pent\.splice\(0, pent\.length, \.\.\.\[4, 7, 9, 11, 2\]\.map\(n => mod\(n \+ keyShift\)\)\)/);
  assert.match(html, /Math\.floor\(b \/ 4\) % progression\(\)\.length/);
  assert.equal(html.includes('ultimate-guitar.com'), false);
  assert.equal(html.includes('.mp3'), false);
  assert.equal(html.includes('Hotel California melody'), false);
});

test('MIDI 69 is A440 and every B root-box note agrees with that pitch', () => {
  assert.equal(theory.midiHz(69), 440);
  const place = theory.position({frameTonic: 'B', scaleId: 'harmonicMinor', boxIndex: 0, octave: 0});
  place.notes.forEach(note => {
    const hz = theory.midiHz(note.midi);
    assert.ok(hz > 40 && hz < 2000);
    assert.equal(Math.round(69 + 12 * Math.log2(hz / 440)), note.midi);
  });
});
