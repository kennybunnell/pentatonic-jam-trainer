(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Theory = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const CHROM = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  const LETTER_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const TUNING = [4, 11, 7, 2, 9, 4];
  const OPEN_MIDI = [64, 59, 55, 50, 45, 40];
  const STRING_NAMES = ['e', 'B', 'G', 'D', 'A', 'E'];
  const MAJOR_INTERVALS = [0, 2, 4, 5, 7, 9, 11];
  const MAJOR_PENT_INTERVALS = [0, 2, 4, 7, 9];
  const NATURAL_MINOR_INTERVALS = [0, 2, 3, 5, 7, 8, 10];
  const MINOR_PENT_INTERVALS = [0, 3, 5, 7, 10];
  const MAJOR_TONICS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const MINOR_TONICS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
  const MEMBERSHIP_COLOR = {
    tonic: '#f59e0b',
    pent: '#347cdb',
    added: '#15a56e',
    outside: '#8b5cf6'
  };
  const DEGREE_TEMPLATES = {
    'I-V-vi-IV': [
      { degree: 1, quality: 'maj' },
      { degree: 5, quality: 'maj' },
      { degree: 6, quality: 'min' },
      { degree: 4, quality: 'maj' }
    ],
    'I-vi-IV-V': [
      { degree: 1, quality: 'maj' },
      { degree: 6, quality: 'min' },
      { degree: 4, quality: 'maj' },
      { degree: 5, quality: 'maj' }
    ],
    'I-IV-V-I': [
      { degree: 1, quality: 'maj' },
      { degree: 4, quality: 'maj' },
      { degree: 5, quality: 'maj' },
      { degree: 1, quality: 'maj' }
    ],
    'vi-IV-I-V': [
      { degree: 6, quality: 'min' },
      { degree: 4, quality: 'maj' },
      { degree: 1, quality: 'maj' },
      { degree: 5, quality: 'maj' }
    ],
    'I-iii-IV-V': [
      { degree: 1, quality: 'maj' },
      { degree: 3, quality: 'min' },
      { degree: 4, quality: 'maj' },
      { degree: 5, quality: 'maj' }
    ],
    'I-V6-vi-V': [
      { degree: 1, quality: 'maj' },
      { degree: 5, quality: 'maj', inversion: 1 },
      { degree: 6, quality: 'min' },
      { degree: 5, quality: 'maj' }
    ],
    'I-IVmaj7-vi7-V': [
      { degree: 1, quality: 'maj' },
      { degree: 4, quality: 'maj7' },
      { degree: 6, quality: 'min7' },
      { degree: 5, quality: 'maj' }
    ],
    'I-vi7-ii7-V7': [
      { degree: 1, quality: 'maj' },
      { degree: 6, quality: 'min7' },
      { degree: 2, quality: 'min7' },
      { degree: 5, quality: 'dom7' }
    ],
    'I-Imaj7-IV-IVmaj7': [
      { degree: 1, quality: 'maj' },
      { degree: 1, quality: 'maj7' },
      { degree: 4, quality: 'maj' },
      { degree: 4, quality: 'maj7' }
    ],
    'I-V-IV-I': [
      { degree: 1, quality: 'maj' },
      { degree: 5, quality: 'maj' },
      { degree: 4, quality: 'maj' },
      { degree: 1, quality: 'maj' }
    ]
  };

  function mod(n) {
    return (n % 12 + 12) % 12;
  }

  function parseNote(name) {
    const m = /^([A-G])(#{1,2}|b{1,2})?$/.exec(name);
    if (!m) throw Error('Bad note name ' + name);
    let pc = LETTER_PC[m[1]];
    const acc = m[2] || '';
    if (acc === '#') pc += 1;
    else if (acc === '##') pc += 2;
    else if (acc === 'b') pc -= 1;
    else if (acc === 'bb') pc -= 2;
    return { name: m[1] + acc, letter: m[1], pc: mod(pc) };
  }

  function tonicName(pc, mode) {
    const names = mode === 'minor' ? MINOR_TONICS : MAJOR_TONICS;
    return names[mod(pc)];
  }

  function spellFrom(tonic, interval, letterSteps) {
    const letter = LETTERS[(LETTERS.indexOf(tonic.letter) + letterSteps) % 7];
    const natural = LETTER_PC[letter];
    const pc = mod(tonic.pc + interval);
    let delta = mod(pc - natural);
    if (delta > 6) delta -= 12;
    const acc = delta === 0 ? '' : delta === 1 ? '#' : delta === 2 ? '##' : delta === -1 ? 'b' : delta === -2 ? 'bb' : null;
    if (acc === null) throw Error('Cannot spell ' + tonic.name + ' +' + interval + ' on ' + letter);
    return { name: letter + acc, letter, pc, interval };
  }

  function scaleDegrees(tonicName, mode) {
    const tonic = parseNote(tonicName);
    const intervals = mode === 'minor' ? NATURAL_MINOR_INTERVALS : MAJOR_INTERVALS;
    return intervals.map((interval, index) => spellFrom(tonic, interval, index));
  }

  function scalePitchClasses(tonicPc, mode) {
    const intervals = mode === 'minor' ? NATURAL_MINOR_INTERVALS : MAJOR_INTERVALS;
    return intervals.map(interval => mod(tonicPc + interval));
  }

  function pentatonicPitchClasses(tonicPc, mode) {
    const intervals = mode === 'minor' ? MINOR_PENT_INTERVALS : MAJOR_PENT_INTERVALS;
    return intervals.map(interval => mod(tonicPc + interval));
  }

  function addedPitchClasses(tonicPc, mode) {
    const pent = pentatonicPitchClasses(tonicPc, mode);
    return scalePitchClasses(tonicPc, mode).filter(pc => !pent.includes(pc));
  }

  function scaleNoteNames(tonicName, mode) {
    return scaleDegrees(tonicName, mode).map(note => note.name);
  }

  function pentatonicNoteNames(tonicName, mode) {
    const degrees = scaleDegrees(tonicName, mode);
    const keep = mode === 'minor' ? [0, 2, 3, 4, 6] : [0, 1, 2, 4, 5];
    return keep.map(index => degrees[index].name);
  }

  function addedNoteNames(tonicName, mode) {
    const degrees = scaleDegrees(tonicName, mode);
    const keep = mode === 'minor' ? [1, 5] : [3, 6];
    return keep.map(index => degrees[index].name);
  }

  function nameForPc(pc, tonicName, mode) {
    const names = scaleNoteNames(tonicName, mode);
    const pcs = scalePitchClasses(parseNote(tonicName).pc, mode);
    const index = pcs.indexOf(mod(pc));
    if (index >= 0) return names[index];
    return CHROM[mod(pc)];
  }

  function parseChord(symbol) {
    const m = /^([A-G](?:#|b)?)(maj7|m7|m|7)?(?:\/([A-G](?:#|b)?))?$/.exec(symbol);
    if (!m) throw Error('Unsupported chord ' + symbol);
    const root = parseNote(m[1]);
    const quality = m[2] || 'maj';
    const bass = m[3] ? parseNote(m[3]) : root;
    let intervals;
    if (quality === 'maj') intervals = [0, 4, 7];
    else if (quality === 'm') intervals = [0, 3, 7];
    else if (quality === 'maj7') intervals = [0, 4, 7, 11];
    else if (quality === 'm7') intervals = [0, 3, 7, 10];
    else if (quality === '7') intervals = [0, 4, 7, 10];
    else throw Error('Unsupported chord ' + symbol);
    const tones = intervals.map((interval, index) => spellFrom(root, interval, index === 0 ? 0 : index === 1 ? 2 : index === 2 ? 4 : 6));
    const triadOnly = quality === 'maj' || quality === 'm';
    const slash = !!m[3];
    return {
      symbol,
      rootPc: root.pc,
      rootName: root.name,
      bassPc: bass.pc,
      bassName: bass.name,
      quality,
      minor: quality === 'm' || quality === 'm7',
      seventh: quality === 'maj7' || quality === 'm7' || quality === '7',
      slash,
      inversion: slash ? (bass.pc === tones[1].pc ? 1 : bass.pc === tones[2].pc ? 2 : bass.pc === (tones[3] && tones[3].pc) ? 3 : 0) : 0,
      tonePcs: tones.map(tone => tone.pc),
      toneNames: tones.map(tone => tone.name),
      triadOnly,
      internalAudio: triadOnly && !slash
    };
  }

  function tryParseChord(symbol) {
    try {
      return parseChord(symbol);
    } catch (error) {
      return null;
    }
  }

  function membershipRole(pc, tonicPc, mode) {
    const note = mod(pc);
    if (note === mod(tonicPc)) return 'tonic';
    if (pentatonicPitchClasses(tonicPc, mode).includes(note)) return 'pent';
    if (scalePitchClasses(tonicPc, mode).includes(note)) return 'added';
    return null;
  }

  function membershipColor(role) {
    return MEMBERSHIP_COLOR[role] || null;
  }

  function chordTargets(symbol) {
    const chord = parseChord(symbol);
    return {
      rootPc: chord.rootPc,
      bassPc: chord.bassPc,
      tonePcs: chord.tonePcs.slice(),
      rootName: chord.rootName,
      bassName: chord.bassName,
      toneNames: chord.toneNames.slice()
    };
  }

  function degreeChord(tonicName, mode, degree, quality, inversion) {
    const degrees = scaleDegrees(tonicName, mode === 'minor' ? 'minor' : 'major');
    const root = degrees[(degree - 1) % 7];
    let symbol = root.name;
    if (quality === 'min') symbol += 'm';
    else if (quality === 'min7') symbol += 'm7';
    else if (quality === 'maj7') symbol += 'maj7';
    else if (quality === 'dom7') symbol += '7';
    if (inversion === 1) {
      const third = parseChord(symbol).toneNames[1];
      symbol += '/' + third;
    }
    return symbol;
  }

  function realizeTemplate(templateId, tonicName, mode) {
    const template = DEGREE_TEMPLATES[templateId];
    if (!template) throw Error('Unknown template ' + templateId);
    return template.map(step => degreeChord(tonicName, mode || 'major', step.degree, step.quality, step.inversion || 0));
  }

  function pitchAt(stringIndex, fret) {
    return {
      pc: mod(TUNING[stringIndex] + fret),
      midi: OPEN_MIDI[stringIndex] + fret,
      nameSharp: CHROM[mod(TUNING[stringIndex] + fret)]
    };
  }

  function resolutionHint(tonicName, mode, chordSymbol, pc) {
    if (mode !== 'major' || tonicName !== 'C') return '';
    const added = addedNoteNames('C', 'major');
    const name = nameForPc(pc, 'C', 'major');
    if (!added.includes(name)) return '';
    const chord = parseChord(chordSymbol);
    if (name === 'F') {
      if (chord.tonePcs.includes(5) && chord.rootPc === 5) return 'F is the root of ' + chord.symbol + '.';
      if (chord.symbol === 'G7') return 'F is the 7th of G7.';
      if (chord.rootPc === 2 && chord.minor) return 'F is the minor 3rd of Dm.';
      return 'F is diatonic tension over ' + chord.symbol + '; resolve F→E.';
    }
    if (name === 'B') {
      if (chord.tonePcs.includes(11) && chord.rootPc === 0 && chord.seventh) return 'B is a chord tone in Cmaj7.';
      if (chord.rootPc === 7) return 'B is the major 3rd of G.';
      if (chord.rootPc === 4 && chord.minor) return 'B is the perfect 5th of Em.';
      return 'B is diatonic tension over ' + chord.symbol + '; resolve B→C.';
    }
    return '';
  }

  return {
    CHROM,
    LETTERS,
    TUNING,
    OPEN_MIDI,
    STRING_NAMES,
    MAJOR_INTERVALS,
    MAJOR_PENT_INTERVALS,
    NATURAL_MINOR_INTERVALS,
    MINOR_PENT_INTERVALS,
    MAJOR_TONICS,
    MINOR_TONICS,
    MEMBERSHIP_COLOR,
    DEGREE_TEMPLATES,
    mod,
    parseNote,
    tonicName,
    spellFrom,
    scaleDegrees,
    scalePitchClasses,
    pentatonicPitchClasses,
    addedPitchClasses,
    scaleNoteNames,
    pentatonicNoteNames,
    addedNoteNames,
    nameForPc,
    parseChord,
    tryParseChord,
    membershipRole,
    membershipColor,
    chordTargets,
    degreeChord,
    realizeTemplate,
    pitchAt,
    resolutionHint
  };
});
