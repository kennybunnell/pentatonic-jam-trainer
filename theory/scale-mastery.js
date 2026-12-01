/* Song-scale theory for the jam trainer.
   Pure functions: no DOM, no audio, no copyrighted melody.
   Works in the browser (global ScaleMastery) and in Node tests. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.ScaleMastery = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  const LETTER_PC = {C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11};
  /* Index 0 is the high E string, matching the fretboard already on the page. */
  const TUNING = [4, 11, 7, 2, 9, 4];
  const OPEN_MIDI = [64, 59, 55, 50, 45, 40];
  const STRING_NAMES = ['high E', 'B', 'G', 'D', 'A', 'low E'];
  const TONIC_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
  const STORAGE = {
    academy: 'guitarJammerAcademyV1',
    songSetup: 'songScaleMasteryV1',
    songLesson: 'songScaleLessonV1'
  };
  const INTERVALS = {
    minorPent: [0, 3, 5, 7, 10],
    naturalMinor: [0, 2, 3, 5, 7, 8, 10],
    harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
    majorPent: [0, 2, 4, 7, 9],
    major: [0, 2, 4, 5, 7, 9, 11]
  };
  const DEGREES = {
    minorPent: [[0, 0], [3, 2], [5, 3], [7, 4], [10, 6]],
    naturalMinor: [[0, 0], [2, 1], [3, 2], [5, 3], [7, 4], [8, 5], [10, 6]],
    harmonicMinor: [[0, 0], [2, 1], [3, 2], [5, 3], [7, 4], [8, 5], [11, 6]],
    majorPent: [[0, 0], [2, 1], [4, 2], [7, 4], [9, 5]],
    major: [[0, 0], [2, 1], [4, 2], [5, 3], [7, 4], [9, 5], [11, 6]]
  };
  /* Offsets from the minor-pentatonic root fret on the low E string.
     Canonical five boxes. Box 1 for B is frets 7–10. */
  const BOXES = [
    {name: 'Box 1 · root shape', offsets: [[0, 3], [0, 3], [0, 2], [0, 2], [0, 2], [0, 3]]},
    {name: 'Box 2', offsets: [[3, 5], [3, 5], [2, 4], [2, 5], [2, 5], [3, 5]]},
    {name: 'Box 3', offsets: [[5, 7], [5, 8], [4, 7], [5, 7], [5, 7], [5, 7]]},
    {name: 'Box 4', offsets: [[7, 10], [8, 10], [7, 9], [7, 9], [7, 10], [7, 10]]},
    {name: 'Box 5', offsets: [[10, 12], [10, 12], [9, 12], [9, 12], [10, 12], [10, 12]]}
  ];
  const HOTEL_CALIFORNIA = {
    id: 'hotel-california',
    title: 'Hotel California',
    arrangement: 'practice',
    disclaimer: 'Simplified verse practice arrangement in B minor. One bar of each chord in 4/4. This is not the recording, not the melody, and not a transcription.',
    tonic: 'B',
    mode: 'minor',
    meter: '4/4',
    beatsPerChord: 4,
    chords: ['Bm', 'F#', 'A', 'E', 'G', 'D', 'Em', 'F#'],
    relativeMajorKey: 'D'
  };

  function mod(n) { return ((n % 12) + 12) % 12; }

  function parseNote(name) {
    const m = /^([A-G])(#{1,2}|b{1,2})?$/.exec(name);
    if (!m) throw new Error('Bad note name ' + name);
    let pc = LETTER_PC[m[1]];
    const acc = m[2] || '';
    if (acc === '#') pc += 1;
    else if (acc === '##') pc += 2;
    else if (acc === 'b') pc -= 1;
    else if (acc === 'bb') pc -= 2;
    return {name: m[1] + acc, letter: m[1], pc: mod(pc)};
  }

  function spellFrom(tonic, interval, letterSteps) {
    const letter = LETTERS[(LETTERS.indexOf(tonic.letter) + letterSteps) % 7];
    const natural = LETTER_PC[letter];
    const pc = mod(tonic.pc + interval);
    let delta = mod(pc - natural);
    if (delta > 6) delta -= 12;
    const acc = delta === 0 ? '' : delta === 1 ? '#' : delta === 2 ? '##' : delta === -1 ? 'b' : delta === -2 ? 'bb' : null;
    if (acc === null) throw new Error('Cannot spell ' + tonic.name + ' +' + interval + ' on ' + letter);
    return {name: letter + acc, letter, pc, interval};
  }

  function buildScale(tonicInput, degreeId) {
    const tonic = typeof tonicInput === 'string' ? parseNote(tonicInput) : tonicInput;
    const degrees = DEGREES[degreeId];
    if (!degrees) throw new Error('Unknown scale ' + degreeId);
    const notes = degrees.map(([interval, letterSteps]) => spellFrom(tonic, interval, letterSteps));
    return {id: degreeId, tonic, notes, pcs: notes.map(n => n.pc)};
  }

  function scalesForMinor(tonicInput) {
    const tonic = typeof tonicInput === 'string' ? parseNote(tonicInput) : tonicInput;
    const relative = spellFrom(tonic, 3, 2);
    const rows = [
      ['minorPent', tonic, tonic.name + ' minor pentatonic', 'minorPent'],
      ['naturalMinor', tonic, tonic.name + ' natural minor', 'naturalMinor'],
      ['harmonicMinor', tonic, tonic.name + ' harmonic minor', 'harmonicMinor'],
      ['relativeMajorPent', relative, relative.name + ' major pentatonic (relative)', 'majorPent']
    ];
    return rows.map(([id, scaleTonic, title, degreeId]) => {
      const built = buildScale(scaleTonic, degreeId);
      return {
        id,
        degreeId,
        shortLabel: title,
        label: title + ' · ' + built.notes.map(n => n.name).join(' '),
        tonic: built.tonic,
        notes: built.notes,
        pcs: built.pcs.slice()
      };
    });
  }

  function spellChord(chord) {
    const m = /^([A-G](?:#|b)?)(m?)$/.exec(chord);
    if (!m) throw new Error('Unsupported chord ' + chord);
    const tonic = parseNote(m[1]);
    const minor = m[2] === 'm';
    const degrees = minor
      ? [[0, 0, 'root'], [3, 2, 'third'], [7, 4, 'fifth']]
      : [[0, 0, 'root'], [4, 2, 'third'], [7, 4, 'fifth']];
    return degrees.map(([interval, letterSteps, role]) => Object.assign({role, minor}, spellFrom(tonic, interval, letterSteps)));
  }

  function rootOnLowE(tonicPc) { return mod(tonicPc - TUNING[5]); }

  function availableOctaves(tonicInput, boxIndex) {
    const tonic = typeof tonicInput === 'string' ? parseNote(tonicInput) : tonicInput;
    const box = BOXES[boxIndex];
    if (!box) throw new Error('Bad box ' + boxIndex);
    const base = rootOnLowE(tonic.pc);
    const offsets = box.offsets.flat();
    const minOff = Math.min.apply(null, offsets);
    const maxOff = Math.max.apply(null, offsets);
    const found = [];
    for (let octave = 0; octave <= 3; octave++) {
      const root = base + octave * 12;
      const low = root + minOff;
      const high = root + maxOff;
      if (low >= 0 && high <= 24) found.push({octave, root, low, high});
    }
    return found;
  }

  function handHome(offsets, root) {
    const lows = offsets.map(pair => root + pair[0]);
    const counts = new Map();
    lows.forEach(fret => counts.set(fret, (counts.get(fret) || 0) + 1));
    let home = lows[0];
    let best = -1;
    counts.forEach((count, fret) => {
      if (count > best || (count === best && fret < home)) {
        best = count;
        home = fret;
      }
    });
    return home;
  }

  function assignFinger(fret, home) {
    if (fret === 0) return {finger: 0, stretch: false, advice: 'Open string. No fret finger.'};
    const indexFret = Math.max(1, home);
    const rel = fret - indexFret;
    if (rel >= 0 && rel <= 3) {
      const finger = rel + 1;
      return {finger, stretch: false, advice: 'Finger ' + finger + ' stays in the hand position at fret ' + indexFret + '.'};
    }
    if (rel < 0) return {finger: 1, stretch: true, advice: 'Stretch: index reaches back to fret ' + fret + '.'};
    return {finger: 4, stretch: true, advice: 'Stretch: pinky reaches forward to fret ' + fret + '. Do not force a wide reach.'};
  }

  function makeNote(string, fret, pc, name, scaleTonicPc, home) {
    const hand = assignFinger(fret, home);
    return {
      string,
      stringName: STRING_NAMES[string],
      fret,
      pc,
      midi: OPEN_MIDI[string] + fret,
      name,
      isScaleTonic: pc === scaleTonicPc,
      outsideScale: false,
      chordRole: null,
      finger: hand.finger,
      stretch: hand.stretch,
      advice: hand.advice
    };
  }

  function position(spec) {
    const frame = typeof spec.frameTonic === 'string' ? parseNote(spec.frameTonic) : spec.frameTonic;
    const boxIndex = spec.boxIndex;
    const box = BOXES[boxIndex];
    if (!box) throw new Error('Bad box ' + boxIndex);
    const octave = spec.octave || 0;
    const bounds = availableOctaves(frame, boxIndex).find(item => item.octave === octave);
    if (!bounds) return null;
    const scale = spec.scale || scalesForMinor(frame).find(item => item.id === (spec.scaleId || 'minorPent'));
    if (!scale) throw new Error('Bad scale ' + spec.scaleId);
    const home = handHome(box.offsets, bounds.root);
    const nameByPc = new Map(scale.notes.map(note => [note.pc, note.name]));
    const notes = [];
    const seen = new Set();
    function add(string, fret) {
      if (fret < 0 || fret > 24) return;
      const key = string + ':' + fret;
      if (seen.has(key)) return;
      const pc = mod(TUNING[string] + fret);
      if (!nameByPc.has(pc)) return;
      seen.add(key);
      notes.push(makeNote(string, fret, pc, nameByPc.get(pc), scale.tonic.pc, home));
    }
    if (scale.pcs.length === 5) {
      box.offsets.forEach((pair, string) => pair.forEach(off => add(string, bounds.root + off)));
    } else {
      let stretch = 1;
      let pcs = new Set();
      while (stretch <= 4) {
        notes.length = 0;
        seen.clear();
        const low = Math.max(0, bounds.low - stretch);
        const high = Math.min(24, bounds.high + stretch);
        for (let string = 0; string < 6; string++) {
          for (let fret = low; fret <= high; fret++) add(string, fret);
        }
        pcs = new Set(notes.map(note => note.pc));
        if (pcs.size === scale.pcs.length) break;
        stretch += 1;
      }
    }
    const pcs = new Set(notes.map(note => note.pc));
    return {
      boxIndex,
      boxName: box.name,
      octave,
      rootFret: bounds.root,
      coreLow: bounds.low,
      coreHigh: bounds.high,
      home,
      frameTonic: frame,
      scale,
      scalePcs: scale.pcs.slice(),
      notes,
      complete: scale.pcs.every(pc => pcs.has(pc)),
      windowLow: notes.reduce((min, note) => Math.min(min, note.fret), bounds.low),
      windowHigh: notes.reduce((max, note) => Math.max(max, note.fret), bounds.high)
    };
  }

  function withChordTargets(place, chordName) {
    if (!place) return [];
    const tones = spellChord(chordName);
    const toneByPc = new Map(tones.map(tone => [tone.pc, tone]));
    const scalePcs = new Set(place.scalePcs);
    const notes = place.notes.map(note => {
      const tone = toneByPc.get(note.pc);
      return Object.assign({}, note, {chordRole: tone ? tone.role : null, outsideScale: false});
    });
    for (let string = 0; string < 6; string++) {
      for (let fret = place.windowLow; fret <= place.windowHigh; fret++) {
        const pc = mod(TUNING[string] + fret);
        const tone = toneByPc.get(pc);
        if (!tone || scalePcs.has(pc)) continue;
        if (notes.some(note => note.string === string && note.fret === fret)) continue;
        const hand = assignFinger(fret, place.home);
        notes.push({
          string,
          stringName: STRING_NAMES[string],
          fret,
          pc,
          midi: OPEN_MIDI[string] + fret,
          name: tone.name,
          isScaleTonic: false,
          outsideScale: true,
          chordRole: tone.role,
          finger: hand.finger,
          stretch: hand.stretch || fret < place.coreLow || fret > place.coreHigh,
          advice: hand.advice
        });
      }
    }
    return notes;
  }

  function guidedNotes(notes, direction) {
    const scaleNotes = notes.filter(note => !note.outsideScale);
    const sorted = scaleNotes.slice().sort((a, b) => a.midi - b.midi || b.string - a.string);
    return direction === 'down' ? sorted.reverse() : sorted;
  }

  function createGuide(notes, options) {
    const list = (notes || []).slice();
    const repeat = !options || options.repeat !== false;
    let index = 0;
    let running = false;
    return {
      start() {
        if (!running && index >= list.length) index = 0;
        running = list.length > 0;
      },
      stop() {
        running = false;
        index = 0;
      },
      restart() {
        this.stop();
        this.start();
      },
      advance() {
        if (!running || !list.length) return null;
        const note = list[index % list.length];
        index += 1;
        if (!repeat && index >= list.length) running = false;
        return note;
      },
      get index() { return index; },
      get running() { return running; },
      get length() { return list.length; }
    };
  }

  function stepMs(bpm) {
    const n = Number(bpm);
    if (!Number.isFinite(n) || n <= 0) throw new Error('Bad tempo');
    return 60000 / n;
  }

  function loopSchedule(chords, bpm, beatsPerChord) {
    const beats = beatsPerChord || 4;
    const beat = 60 / Number(bpm);
    return chords.map((chord, bar) => ({
      chord,
      bar,
      beats,
      startBeat: bar * beats,
      startTime: bar * beats * beat,
      beatDuration: beat
    }));
  }

  /* Same bar mapping the backing transport uses: 4 beats per chord, then wrap. */
  function transportChord(beatIndex, chords) {
    const bar = Math.floor(beatIndex / 4) % chords.length;
    return {bar, beat: ((beatIndex % 4) + 4) % 4, chord: chords[bar]};
  }

  function explainChord(tonicName, scaleId, chordName) {
    const frame = parseNote(tonicName);
    const choice = scalesForMinor(frame).find(item => item.id === scaleId);
    if (!choice) throw new Error('Bad scale ' + scaleId);
    const tones = spellChord(chordName);
    const inThis = new Set(choice.pcs);
    const natural = new Set(buildScale(frame, 'naturalMinor').pcs);
    const harmonic = new Set(buildScale(frame, 'harmonicMinor').pcs);
    const parts = tones.map(tone => tone.name + ' (' + (inThis.has(tone.pc) ? 'in this scale' : 'outside this scale') + ')');
    const sentences = [chordName + ' targets ' + parts.join(', ') + '.'];
    let outsideNatural = false;
    tones.forEach(tone => {
      if (natural.has(tone.pc)) return;
      outsideNatural = true;
      if (harmonic.has(tone.pc)) {
        sentences.push(tone.name + ' is outside ' + frame.name + ' natural minor. It is the raised 7th, so it belongs to ' + frame.name + ' harmonic minor. The chord target stays marked on its own.');
      } else {
        sentences.push(tone.name + ' is outside ' + frame.name + ' natural minor and outside ' + frame.name + ' harmonic minor.');
      }
    });
    if (outsideNatural) sentences.push('Harmonic minor is not a scale for every chord in the loop.');
    return sentences.join(' ');
  }

  function naturalMinorCaveat(tonicName) {
    const tonic = parseNote(tonicName);
    const fifth = spellFrom(tonic, 7, 4);
    const fifthThird = spellFrom(fifth, 4, 2);
    const fourth = spellFrom(tonic, 5, 3);
    const fourthThird = spellFrom(fourth, 4, 2);
    return fifth.name + ' major includes ' + fifthThird.name + ', which is outside ' + tonic.name + ' natural minor. ' +
      fourth.name + ' major includes ' + fourthThird.name + ', which is outside ' + tonic.name + ' natural minor and outside ' + tonic.name + ' harmonic minor. ' +
      'Those chord targets are marked on their own. Harmonic minor is not a scale for every chord in the loop.';
  }

  function legacyMajorPreset(keyName) {
    const keyShift = mod(SHARP.indexOf(keyName) - 7);
    const pent = [4, 7, 9, 11, 2].map(n => mod(n + keyShift));
    return {
      keyShift,
      pent,
      pentNames: pent.map(pc => SHARP[pc]),
      major: SHARP[mod(7 + keyShift)],
      relativeMinor: SHARP[mod(4 + keyShift)]
    };
  }

  function saveSongSetup(storage, value) {
    storage.setItem(STORAGE.songSetup, JSON.stringify(value));
  }

  function saveSongLesson(storage, value) {
    storage.setItem(STORAGE.songLesson, JSON.stringify(value));
  }

  function midiHz(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  return {
    SHARP, TUNING, OPEN_MIDI, STRING_NAMES, TONIC_NAMES, STORAGE, INTERVALS, BOXES, HOTEL_CALIFORNIA,
    mod, parseNote, spellFrom, buildScale, scalesForMinor, spellChord, rootOnLowE, availableOctaves,
    position, withChordTargets, guidedNotes, createGuide, stepMs, loopSchedule, transportChord,
    explainChord, naturalMinorCaveat, legacyMajorPreset, saveSongSetup, saveSongLesson, midiHz
  };
});
