import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Theory = require('../lib/theory.js');
const Positions = require('../lib/positions.js');

test('C major pentatonic is C D E G A and full C major adds F B', () => {
  assert.deepEqual(Theory.pentatonicNoteNames('C', 'major'), ['C', 'D', 'E', 'G', 'A']);
  assert.deepEqual(Theory.scaleNoteNames('C', 'major'), ['C', 'D', 'E', 'F', 'G', 'A', 'B']);
  assert.deepEqual(Theory.addedNoteNames('C', 'major'), ['F', 'B']);
  assert.deepEqual(Theory.pentatonicPitchClasses(0, 'major').slice().sort((a, b) => a - b), [0, 2, 4, 7, 9]);
  assert.deepEqual(Theory.addedPitchClasses(0, 'major').slice().sort((a, b) => a - b), [5, 11]);
});

test('all 12 tonics have five pentatonic and seven scale pitch classes with correct spelling', () => {
  const expectedMajor = {
    C: ['C', 'D', 'E', 'F', 'G', 'A', 'B'],
    Db: ['Db', 'Eb', 'F', 'Gb', 'Ab', 'Bb', 'C'],
    D: ['D', 'E', 'F#', 'G', 'A', 'B', 'C#'],
    Eb: ['Eb', 'F', 'G', 'Ab', 'Bb', 'C', 'D'],
    E: ['E', 'F#', 'G#', 'A', 'B', 'C#', 'D#'],
    F: ['F', 'G', 'A', 'Bb', 'C', 'D', 'E'],
    'F#': ['F#', 'G#', 'A#', 'B', 'C#', 'D#', 'E#'],
    G: ['G', 'A', 'B', 'C', 'D', 'E', 'F#'],
    Ab: ['Ab', 'Bb', 'C', 'Db', 'Eb', 'F', 'G'],
    A: ['A', 'B', 'C#', 'D', 'E', 'F#', 'G#'],
    Bb: ['Bb', 'C', 'D', 'Eb', 'F', 'G', 'A'],
    B: ['B', 'C#', 'D#', 'E', 'F#', 'G#', 'A#']
  };
  for (let pc = 0; pc < 12; pc++) {
    const majorName = Theory.tonicName(pc, 'major');
    const minorName = Theory.tonicName(pc, 'minor');
    const major = Theory.scalePitchClasses(pc, 'major');
    const pent = Theory.pentatonicPitchClasses(pc, 'major');
    const added = Theory.addedPitchClasses(pc, 'major');
    assert.equal(major.length, 7);
    assert.equal(new Set(major).size, 7);
    assert.equal(pent.length, 5);
    assert.equal(added.length, 2);
    assert.deepEqual(Theory.scaleNoteNames(majorName, 'major'), expectedMajor[majorName]);
    const minor = Theory.scalePitchClasses(pc, 'minor');
    const minorPent = Theory.pentatonicPitchClasses(pc, 'minor');
    const minorAdded = Theory.addedPitchClasses(pc, 'minor');
    assert.equal(minor.length, 7);
    assert.equal(minorPent.length, 5);
    assert.equal(minorAdded.length, 2);
    assert.deepEqual(minorAdded, Theory.scalePitchClasses(pc, 'minor').filter(note => !minorPent.includes(note)));
    assert.equal(Theory.scaleNoteNames(minorName, 'minor')[0], minorName);
    for (let fret = 0; fret <= 15; fret++) {
      for (let s = 0; s < 6; s++) {
        const pitch = Theory.pitchAt(s, fret);
        assert.equal(pitch.pc, Theory.mod(Theory.TUNING[s] + fret));
        assert.equal(pitch.midi, Theory.OPEN_MIDI[s] + fret);
      }
    }
  }
  assert.deepEqual(Theory.scaleNoteNames('E', 'major').includes('D#'), true);
  assert.deepEqual(Theory.scaleNoteNames('F', 'major').includes('Bb'), true);
  assert.deepEqual(Theory.pentatonicNoteNames('A', 'minor'), ['A', 'C', 'D', 'E', 'G']);
  assert.deepEqual(Theory.addedNoteNames('A', 'minor'), ['B', 'F']);
});

test('seventh and slash chords keep root, bass, and exact tones', () => {
  const gb = Theory.parseChord('G/B');
  assert.equal(gb.rootName, 'G');
  assert.equal(gb.bassName, 'B');
  assert.deepEqual(gb.toneNames, ['G', 'B', 'D']);
  assert.equal(gb.slash, true);
  assert.equal(gb.inversion, 1);
  assert.equal(gb.internalAudio, false);
  assert.notEqual(gb.rootName, gb.bassName);

  assert.deepEqual(Theory.parseChord('Fmaj7').toneNames, ['F', 'A', 'C', 'E']);
  assert.deepEqual(Theory.parseChord('Am7').toneNames, ['A', 'C', 'E', 'G']);
  assert.deepEqual(Theory.parseChord('Dm7').toneNames, ['D', 'F', 'A', 'C']);
  assert.deepEqual(Theory.parseChord('G7').toneNames, ['G', 'B', 'D', 'F']);
  assert.deepEqual(Theory.parseChord('Cmaj7').toneNames, ['C', 'E', 'G', 'B']);
  assert.deepEqual(Theory.parseChord('C').toneNames, ['C', 'E', 'G']);
  assert.deepEqual(Theory.parseChord('Am').toneNames, ['A', 'C', 'E']);
  assert.equal(Theory.parseChord('C').internalAudio, true);
  assert.equal(Theory.parseChord('Fmaj7').internalAudio, false);
});

test('chord-tone targets follow the active C chords', () => {
  assert.deepEqual(Theory.chordTargets('C').toneNames, ['C', 'E', 'G']);
  assert.deepEqual(Theory.chordTargets('G').toneNames, ['G', 'B', 'D']);
  assert.deepEqual(Theory.chordTargets('Am').toneNames, ['A', 'C', 'E']);
  assert.deepEqual(Theory.chordTargets('F').toneNames, ['F', 'A', 'C']);
  assert.equal(Theory.membershipRole(0, 0, 'major'), 'tonic');
  assert.equal(Theory.membershipRole(2, 0, 'major'), 'pent');
  assert.equal(Theory.membershipRole(5, 0, 'major'), 'added');
  assert.equal(Theory.membershipRole(11, 0, 'major'), 'added');
  assert.equal(Theory.membershipColor('tonic'), '#f59e0b');
  assert.equal(Theory.membershipColor('pent'), '#347cdb');
  assert.equal(Theory.membershipColor('added'), '#15a56e');
  assert.equal(Theory.membershipColor('outside'), '#8b5cf6');
});

test('degree templates transpose qualities and bass relation', () => {
  assert.deepEqual(Theory.realizeTemplate('I-V-vi-IV', 'C', 'major'), ['C', 'G', 'Am', 'F']);
  assert.deepEqual(Theory.realizeTemplate('I-V-vi-IV', 'G', 'major'), ['G', 'D', 'Em', 'C']);
  assert.deepEqual(Theory.realizeTemplate('I-V-vi-IV', 'A', 'major'), ['A', 'E', 'F#m', 'D']);
  assert.deepEqual(Theory.realizeTemplate('I-V6-vi-V', 'C', 'major'), ['C', 'G/B', 'Am', 'G']);
  const gSlash = Theory.parseChord(Theory.realizeTemplate('I-V6-vi-V', 'G', 'major')[1]);
  assert.equal(gSlash.rootName, 'D');
  assert.equal(gSlash.bassName, 'F#');
  assert.deepEqual(Theory.realizeTemplate('I-vi7-ii7-V7', 'C', 'major'), ['C', 'Am7', 'Dm7', 'G7']);
});

test('C PDF windows match the Loop Trainer fret ranges', () => {
  assert.deepEqual(Positions.fretsInWindow('p1'), [0, 1, 2, 3]);
  assert.deepEqual(Positions.fretsInWindow('p2'), [2, 3, 4, 5]);
  assert.deepEqual(Positions.fretsInWindow('p3'), [5, 6, 7, 8]);
  assert.deepEqual(Positions.fretsInWindow('p4'), [7, 8, 9, 10]);
  assert.deepEqual(Positions.fretsInWindow('p5'), [9, 10, 11, 12, 13]);
  assert.deepEqual(Positions.fretsInWindow('full'), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
  assert.deepEqual(Positions.fretsInWindow('5'), [0, 1, 2, 3, 4, 5]);
  assert.equal(Positions.containsFret('p2', 0), false);
  assert.equal(Positions.containsFret('p1', 0), true);
  const p1 = Positions.enumerateWindow('p1', Theory.scalePitchClasses(0, 'major'));
  assert.ok(p1.every(note => note.f >= 0 && note.f <= 3));
  assert.ok(p1.some(note => note.f === 0 && note.n === 4));
  assert.match(Positions.BOX_TO_PDF[0], /not PDF P1/);
});
