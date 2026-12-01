/* Capo, transposition, chord spelling, diagrams, and pentatonic box math.
   The page keeps transport, melody, and the scale lab. This file is the
   part those features ask about the sounding key. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.PJT = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  var FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  var FLAT_MAJOR = {5: 1, 10: 1, 3: 1, 8: 1, 1: 1, 6: 1};
  var NOTE_TO_PC = {};
  SHARP_NAMES.forEach(function (name, pc) { NOTE_TO_PC[name] = pc; });
  FLAT_NAMES.forEach(function (name, pc) { NOTE_TO_PC[name] = pc; });

  var TUNING_HIGH_FIRST = [4, 11, 7, 2, 9, 4];
  var TUNING_LOW_FIRST = [4, 9, 2, 7, 11, 4];
  var BOX_SHAPES = [
    [[12, 15], [12, 15], [12, 14], [12, 14], [12, 14], [12, 15]],
    [[15, 17], [15, 17], [14, 16], [14, 17], [14, 17], [15, 17]],
    [[17, 19], [17, 20], [16, 19], [17, 19], [17, 19], [17, 19]],
    [[19, 22], [20, 22], [19, 21], [19, 21], [19, 22], [19, 22]],
    [[22, 24], [22, 24], [21, 24], [21, 24], [22, 24], [22, 24]]
  ];
  var OPEN_DIAGRAMS = {
    C: [null, 3, 2, 0, 1, 0],
    D: [null, null, 0, 2, 3, 2],
    E: [0, 2, 2, 1, 0, 0],
    G: [3, 2, 0, 0, 0, 3],
    A: [null, 0, 2, 2, 2, 0],
    Am: [null, 0, 2, 2, 1, 0],
    Dm: [null, null, 0, 2, 3, 1],
    Em: [0, 2, 2, 0, 0, 0],
    E7: [0, 2, 0, 1, 0, 0],
    A7: [null, 0, 2, 0, 2, 0],
    D7: [null, null, 0, 2, 1, 2],
    G7: [3, 2, 0, 0, 0, 1],
    C7: [null, 3, 2, 3, 1, 0],
    B7: [null, 2, 1, 2, 0, 2],
    F: [1, 3, 3, 2, 1, 1]
  };
  var EASY = {C: 1, D: 1, E: 1, G: 1, A: 1, Am: 1, Dm: 1, Em: 1, E7: 1, A7: 1, D7: 1, G7: 1, C7: 1, B7: 1};
  var MEDIUM = {F: 1};
  var OFFSET_LIMIT = 36;
  var STORAGE_KEY = 'pentatonic-jam-trainer:vocal-arrangement:v1';

  function mod(n) { return (n % 12 + 12) % 12; }

  function notePc(name) {
    if (!Object.prototype.hasOwnProperty.call(NOTE_TO_PC, name)) throw new Error('Unsupported note ' + name);
    return NOTE_TO_PC[name];
  }

  function chordParts(symbol) {
    var match = /^([A-G](?:#|b)?)(m|7)?$/.exec(symbol);
    if (!match || !Object.prototype.hasOwnProperty.call(NOTE_TO_PC, match[1])) {
      throw new Error('Unsupported chord ' + symbol);
    }
    return {
      pc: NOTE_TO_PC[match[1]],
      quality: match[2] === 'm' ? 'm' : match[2] === '7' ? '7' : 'maj'
    };
  }

  function chordName(pc, quality) {
    var suffix = quality === true || quality === 'm' ? 'm' : quality === '7' ? '7' : '';
    return SHARP_NAMES[mod(pc)] + suffix;
  }

  function canonical(symbol) {
    var part = chordParts(symbol);
    return chordName(part.pc, part.quality);
  }

  function transposeChord(symbol, semitones) {
    var part = chordParts(symbol);
    return chordName(part.pc + semitones, part.quality);
  }

  function chordTones(symbol) {
    var part = chordParts(symbol);
    var third = part.quality === 'm' ? 3 : 4;
    var tones = [part.pc, mod(part.pc + third), mod(part.pc + 7)];
    if (part.quality === '7') tones.push(mod(part.pc + 10));
    return tones;
  }

  function prefersFlats(tonicPc, mode) {
    var majorPc = mode === 'minor' ? mod(tonicPc + 3) : mod(tonicPc);
    return !!FLAT_MAJOR[majorPc];
  }

  function spellPc(pc, flats) {
    return (flats ? FLAT_NAMES : SHARP_NAMES)[mod(pc)];
  }

  function displayChord(symbol, tonicPc, mode) {
    var part = chordParts(symbol);
    var suffix = part.quality === 'm' ? 'm' : part.quality === '7' ? '7' : '';
    return spellPc(part.pc, prefersFlats(tonicPc, mode)) + suffix;
  }

  function keyLabel(tonicPc, mode) {
    return spellPc(tonicPc, prefersFlats(tonicPc, mode)) + (mode === 'minor' ? ' minor' : ' major');
  }

  function relativeLabel(tonicPc, mode) {
    if (mode === 'minor') return 'relative ' + keyLabel(mod(tonicPc + 3), 'major');
    return 'relative ' + keyLabel(mod(tonicPc + 9), 'minor');
  }

  function keyShiftFor(relativeMajorPc, offset) {
    return mod(relativeMajorPc - 7 + offset);
  }

  function pentatonic(keyShift) {
    return [4, 7, 9, 11, 2].map(function (n) { return mod(n + keyShift); });
  }

  function originalState() {
    return {capo: 0, offset: 0, mode: 'fixed-shape', preset: 'original'};
  }

  function normalizeState(value) {
    if (!value || typeof value !== 'object') return null;
    if (!Number.isInteger(value.capo) || value.capo < 0 || value.capo > 12) return null;
    if (!Number.isInteger(value.offset) || Math.abs(value.offset) > OFFSET_LIMIT) return null;
    if (value.mode !== 'fixed-shape' && value.mode !== 'fixed-sounding') return null;
    var preset = value.preset === 'easy' || value.preset === 'original' || value.preset === 'custom' ? value.preset : 'custom';
    return {capo: value.capo, offset: value.offset, mode: value.mode, preset: preset};
  }

  function applyCapo(state, capo) {
    if (!Number.isInteger(capo) || capo < 0 || capo > 12) {
      return {state: state, error: 'Capo must be a whole number from 0 to 12.'};
    }
    if (capo === state.capo) return {state: copyState(state)};
    if (state.mode === 'fixed-sounding') {
      return {state: {capo: capo, offset: state.offset, mode: state.mode, preset: 'custom'}};
    }
    return {
      state: {
        capo: capo,
        offset: state.offset + (capo - state.capo),
        mode: state.mode,
        preset: 'custom'
      }
    };
  }

  function applyOffset(state, offset) {
    if (!Number.isInteger(offset)) {
      return {state: state, error: 'Transpose must be a whole number of semitones.'};
    }
    if (Math.abs(offset) > OFFSET_LIMIT) {
      return {
        state: state,
        error: 'Offset stays at ' + state.offset + '. It is not folded into one octave. The limit is ' + OFFSET_LIMIT + ' semitones from the original key.'
      };
    }
    if (offset === state.offset) return {state: copyState(state)};
    return {state: {capo: state.capo, offset: offset, mode: state.mode, preset: 'custom'}};
  }

  function applyMode(state, mode) {
    if (mode !== 'fixed-shape' && mode !== 'fixed-sounding') {
      return {state: state, error: 'Unknown capo mode.'};
    }
    return {state: {capo: state.capo, offset: state.offset, mode: mode, preset: state.preset}};
  }

  function nudgeVocal(state, direction) {
    if (direction !== 1 && direction !== -1) {
      return {state: state, error: 'Vocal nudge must be one semitone.'};
    }
    var offset = state.offset + direction;
    if (Math.abs(offset) > OFFSET_LIMIT) {
      return {
        state: state,
        error: 'Offset stays at ' + state.offset + '. It is not folded into one octave.'
      };
    }
    var capoTry = state.capo + direction;
    if (capoTry >= 0 && capoTry <= 12) {
      return {
        state: {capo: capoTry, offset: offset, mode: state.mode, preset: 'custom'},
        boundary: ''
      };
    }
    var capo = capoTry < 0 ? 0 : 12;
    var boundary = direction > 0
      ? 'Capo stays at 12. The shapes move up one semitone so the song can go higher without a capo past the fingerboard.'
      : 'Capo stays at 0. The shapes move down one semitone so the song can go lower without a negative capo.';
    return {
      state: {capo: capo, offset: offset, mode: state.mode, preset: 'custom'},
      boundary: boundary
    };
  }

  function shapeDifficulty(symbol) {
    var name = canonical(symbol);
    if (EASY[name]) return 0;
    if (MEDIUM[name]) return 2;
    if (diagramFor(name)) return 4;
    return 9;
  }

  function bestEasyCapo(chords) {
    var best = 0;
    var bestScore = Infinity;
    for (var capo = 0; capo <= 12; capo++) {
      var score = capo * 0.3;
      for (var i = 0; i < chords.length; i++) score += shapeDifficulty(transposeChord(chords[i], -capo));
      if (score < bestScore) {
        bestScore = score;
        best = capo;
      }
    }
    return best;
  }

  function applyPreset(song, preset) {
    if (preset === 'original') return originalState();
    if (preset !== 'easy') return {state: originalState(), error: 'Unknown arrangement.'};
    var capo = song.easyCapo == null ? bestEasyCapo(song.chords) : song.easyCapo;
    if (!Number.isInteger(capo) || capo < 0 || capo > 12) capo = bestEasyCapo(song.chords);
    return {capo: capo, offset: 0, mode: 'fixed-shape', preset: 'easy'};
  }

  function copyState(state) {
    return {capo: state.capo, offset: state.offset, mode: state.mode, preset: state.preset};
  }

  function realize(chords, state) {
    var shapeShift = state.offset - state.capo;
    var shapes = chords.map(function (chord) { return transposeChord(chord, shapeShift); });
    var sounding = shapes.map(function (chord) { return transposeChord(chord, state.capo); });
    var direct = chords.map(function (chord) { return transposeChord(chord, state.offset); });
    return {shapeShift: shapeShift, shapes: shapes, sounding: sounding, direct: direct};
  }

  function describeArrangement(song, state) {
    var realized = realize(song.chords, state);
    var shapeTonic = mod(song.tonicPc + state.offset - state.capo);
    var soundTonic = mod(song.tonicPc + state.offset);
    return {
      shapeShift: realized.shapeShift,
      shapeKey: keyLabel(shapeTonic, song.mode),
      soundingKey: keyLabel(soundTonic, song.mode),
      relative: relativeLabel(soundTonic, song.mode),
      shapeNames: realized.shapes.map(function (chord) { return displayChord(chord, shapeTonic, song.mode); }),
      soundingNames: realized.sounding.map(function (chord) { return displayChord(chord, soundTonic, song.mode); }),
      canonicalShapes: realized.shapes,
      canonicalSounding: realized.sounding,
      offset: state.offset,
      capo: state.capo
    };
  }

  function diagramLabels(frets) {
    return frets.map(function (fret) {
      if (fret == null) return 'x';
      if (fret === 0) return 'o';
      return String(fret);
    });
  }

  function diagramPitches(frets) {
    return frets.map(function (fret, index) {
      if (fret == null) return null;
      return mod(TUNING_LOW_FIRST[index] + fret);
    });
  }

  function diagramValid(frets, symbol) {
    if (!frets || frets.length !== 6) return false;
    var tones = {};
    chordTones(symbol).forEach(function (pc) { tones[pc] = 1; });
    var part = chordParts(symbol);
    var sounded = [];
    for (var i = 0; i < 6; i++) {
      var fret = frets[i];
      if (fret == null) continue;
      if (!Number.isInteger(fret) || fret < 0 || fret > 18) return false;
      var pc = mod(TUNING_LOW_FIRST[i] + fret);
      if (!tones[pc]) return false;
      sounded.push(pc);
    }
    if (sounded.indexOf(part.pc) < 0) return false;
    var third = mod(part.pc + (part.quality === 'm' ? 3 : 4));
    if (sounded.indexOf(third) < 0) return false;
    if (part.quality === '7' && sounded.indexOf(mod(part.pc + 10)) < 0) return false;
    return true;
  }

  function movableCandidates(symbol) {
    var part = chordParts(symbol);
    var eFret = mod(part.pc - 4);
    var aFret = mod(part.pc - 9);
    var candidates = [];
    function push(frets) {
      if (diagramValid(frets, symbol)) candidates.push(frets);
    }
    if (part.quality === 'maj') {
      if (eFret >= 1) push([eFret, eFret + 2, eFret + 2, eFret + 1, eFret, eFret]);
      if (aFret >= 1) push([null, aFret, aFret + 2, aFret + 2, aFret + 2, aFret]);
    } else if (part.quality === 'm') {
      if (eFret >= 1) push([eFret, eFret + 2, eFret + 2, eFret, eFret, eFret]);
      if (aFret >= 1) push([null, aFret, aFret + 2, aFret + 2, aFret + 1, aFret]);
    } else if (part.quality === '7') {
      if (eFret >= 1) push([eFret, eFret + 2, eFret, eFret + 1, eFret, eFret]);
      if (aFret >= 1) push([null, aFret, aFret + 2, aFret, aFret + 2, aFret]);
    }
    return candidates;
  }

  function diagramScore(frets) {
    var max = 0;
    var muted = 0;
    frets.forEach(function (fret) {
      if (fret == null) muted += 1;
      else if (fret > max) max = fret;
    });
    return max * 10 + muted;
  }

  function diagramFor(symbol) {
    var name = canonical(symbol);
    var frets = OPEN_DIAGRAMS[name] ? OPEN_DIAGRAMS[name].slice() : null;
    var source = 'open';
    if (!frets || !diagramValid(frets, name)) {
      var candidates = movableCandidates(name);
      if (!candidates.length) return null;
      candidates.sort(function (a, b) { return diagramScore(a) - diagramScore(b); });
      frets = candidates[0].slice();
      source = 'barre';
    }
    return {
      symbol: name,
      frets: frets,
      labels: diagramLabels(frets),
      pitches: diagramPitches(frets),
      muted: frets.map(function (fret) { return fret == null; }),
      open: frets.map(function (fret) { return fret === 0; }),
      source: source
    };
  }

  function guitarMidi(symbol, power) {
    var part = chordParts(symbol);
    var rootMidi = 48 + part.pc;
    while (rootMidi < 52) rootMidi += 12;
    while (rootMidi > 63) rootMidi -= 12;
    if (power) return [rootMidi, rootMidi + 7, rootMidi + 12];
    var third = part.quality === 'm' ? 3 : 4;
    if (part.quality === '7') return [rootMidi, rootMidi + 7, rootMidi + 10, rootMidi + 12 + third, rootMidi + 19];
    return [rootMidi, rootMidi + 7, rootMidi + 12, rootMidi + 12 + third, rootMidi + 19];
  }

  function pitchClasses(midis) {
    var seen = {};
    var out = [];
    midis.forEach(function (midi) {
      var pc = mod(midi);
      if (!seen[pc]) {
        seen[pc] = 1;
        out.push(pc);
      }
    });
    out.sort(function (a, b) { return a - b; });
    return out;
  }

  function boxPositions(selectedBox, keyShift, options) {
    var octave = String(options && options.octave != null ? options.octave : '0');
    var range = String(options && options.range != null ? options.range : '12');
    var shift = mod(keyShift);
    var shape = BOX_SHAPES[selectedBox].map(function (pair) {
      return pair.map(function (fret) { return fret + shift; });
    });
    if (selectedBox === 0 && octave === '12') return shape;
    var min = Math.min.apply(null, shape.flat());
    while (min >= 12) {
      shape = shape.map(function (pair) { return pair.map(function (fret) { return fret - 12; }); });
      min -= 12;
    }
    while (min < 0) {
      shape = shape.map(function (pair) { return pair.map(function (fret) { return fret + 12; }); });
      min += 12;
    }
    if (range === '24' && selectedBox !== 0) {
      shape = shape.map(function (pair) { return pair.map(function (fret) { return fret + 12; }); });
    }
    return shape;
  }

  function boxNoteReport(box, keyShift, options) {
    var pos = boxPositions(box, keyShift, options || {});
    var notes = [];
    pos.forEach(function (pair, stringIndex) {
      pair.forEach(function (fret) {
        notes.push({
          string: stringIndex,
          fret: fret,
          pc: mod(TUNING_HIGH_FIRST[stringIndex] + fret)
        });
      });
    });
    var frets = notes.map(function (note) { return note.fret; });
    var pcs = pitchClasses(notes.map(function (note) { return note.pc; }));
    return {pos: pos, notes: notes, pcs: pcs, low: Math.min.apply(null, frets), high: Math.max.apply(null, frets)};
  }

  function allBoxes(keyShift, options) {
    return [0, 1, 2, 3, 4].map(function (box) { return boxNoteReport(box, keyShift, options); });
  }

  function leadFretMap(fret, capo, capoOn) {
    var physical = fret;
    if (!capoOn || !capo) {
      return {physical: physical, relative: physical, available: true, openByCapo: false};
    }
    if (fret < capo) return {physical: physical, relative: null, available: false, openByCapo: false};
    return {physical: physical, relative: fret - capo, available: true, openByCapo: fret === capo};
  }

  function fretPitch(stringIndex, fret, lowFirst) {
    var tuning = lowFirst ? TUNING_LOW_FIRST : TUNING_HIGH_FIRST;
    return mod(tuning[stringIndex] + fret);
  }

  function stepTransport(clock, tempo, progressionLength) {
    var sec = 60 / tempo;
    var at = clock.nextTime;
    var beat = clock.beat;
    var bar = clock.bar;
    var beat2 = beat + 1;
    var bar2 = bar;
    if (beat2 >= 4) {
      beat2 = 0;
      bar2 = (bar + 1) % progressionLength;
    }
    return {
      at: at,
      beat: beat,
      bar: bar,
      sec: sec,
      next: {beat: beat2, bar: bar2, nextTime: at + sec}
    };
  }

  function afterArrangementChange(wasPlaying) {
    return {
      stopFirst: true,
      clearChordLock: true,
      clearLeadTimers: true,
      beat: 0,
      bar: 0,
      selectedChord: null,
      resume: !!wasPlaying
    };
  }

  function memoryStorage(initial) {
    var data = Object.assign({}, initial || {});
    return {
      getItem: function (key) { return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null; },
      setItem: function (key, value) { data[key] = String(value); },
      removeItem: function (key) { delete data[key]; }
    };
  }

  function readAll(storage) {
    try {
      var raw = storage.getItem(STORAGE_KEY);
      if (!raw) return {};
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (error) {
      return {};
    }
  }

  function saveArrangement(storage, songId, state) {
    var all = readAll(storage);
    var clean = normalizeState(state);
    if (!clean) throw new Error('Refusing to store an invalid arrangement');
    all[songId] = clean;
    storage.setItem(STORAGE_KEY, JSON.stringify(all));
    return clean;
  }

  function loadArrangement(storage, songId) {
    return normalizeState(readAll(storage)[songId]);
  }

  function chordAt(sounding, bar, selectedChord) {
    if (selectedChord) return selectedChord;
    return sounding[bar % sounding.length];
  }

  return {
    SHARP_NAMES: SHARP_NAMES,
    FLAT_NAMES: FLAT_NAMES,
    TUNING_HIGH_FIRST: TUNING_HIGH_FIRST,
    TUNING_LOW_FIRST: TUNING_LOW_FIRST,
    BOX_SHAPES: BOX_SHAPES,
    OFFSET_LIMIT: OFFSET_LIMIT,
    STORAGE_KEY: STORAGE_KEY,
    mod: mod,
    notePc: notePc,
    chordParts: chordParts,
    chordName: chordName,
    canonical: canonical,
    transposeChord: transposeChord,
    chordTones: chordTones,
    prefersFlats: prefersFlats,
    spellPc: spellPc,
    displayChord: displayChord,
    keyLabel: keyLabel,
    relativeLabel: relativeLabel,
    keyShiftFor: keyShiftFor,
    pentatonic: pentatonic,
    originalState: originalState,
    normalizeState: normalizeState,
    applyCapo: applyCapo,
    applyOffset: applyOffset,
    applyMode: applyMode,
    nudgeVocal: nudgeVocal,
    bestEasyCapo: bestEasyCapo,
    applyPreset: applyPreset,
    realize: realize,
    describeArrangement: describeArrangement,
    diagramFor: diagramFor,
    diagramValid: diagramValid,
    diagramPitches: diagramPitches,
    guitarMidi: guitarMidi,
    pitchClasses: pitchClasses,
    boxPositions: boxPositions,
    boxNoteReport: boxNoteReport,
    allBoxes: allBoxes,
    leadFretMap: leadFretMap,
    fretPitch: fretPitch,
    stepTransport: stepTransport,
    afterArrangementChange: afterArrangementChange,
    memoryStorage: memoryStorage,
    saveArrangement: saveArrangement,
    loadArrangement: loadArrangement,
    chordAt: chordAt
  };
});
