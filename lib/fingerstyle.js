(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Fingerstyle = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const CHROM = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const TUNING = [4, 11, 7, 2, 9, 4];
  const OPEN_MIDI = [64, 59, 55, 50, 45, 40];
  const MAJOR_INTERVALS = [0, 2, 4, 5, 7, 9, 11];
  const PENT_FROM_G = [4, 7, 9, 11, 2];
  const ROLE_COLOR = { root: '#15a56e', chord: '#d99a31', scale: '#347cdb' };
  const OPEN_GRIPS = {
    C: 'x32010',
    F: 'xx3211',
    G: '320003',
    Am: 'x02210',
    Em: '022000',
    Dm: 'xx0231'
  };
  const PRACTICE_LOOPS = [
    {
      song: 'leaving-on-a-jet-plane-c',
      label: 'John Denver · Leaving on a Jet Plane — C practice',
      chords: ['C', 'F', 'C', 'G'],
      tempo: 72
    },
    {
      song: 'peaceful-easy-feeling-c',
      label: 'Eagles · Peaceful Easy Feeling — C practice',
      chords: ['C', 'Dm', 'F', 'G'],
      tempo: 76
    },
    {
      song: 'take-it-easy-c',
      label: 'Eagles · Take It Easy — C practice',
      chords: ['C', 'G', 'F', 'C'],
      tempo: 84
    },
    {
      song: 'folk-ballad-c',
      label: 'Fingerstyle · Folk ballad — C',
      chords: ['C', 'Am', 'F', 'G'],
      tempo: 68
    },
    {
      song: 'melodic-ballad-c',
      label: 'Fingerstyle · Melodic ballad — C',
      chords: ['C', 'Em', 'F', 'G'],
      tempo: 64
    },
    {
      song: 'turnaround-c',
      label: 'Fingerstyle · Turnaround — C',
      chords: ['C', 'Am', 'Dm', 'G'],
      tempo: 64
    }
  ];
  const OPEN_POSITION_SONGS = PRACTICE_LOOPS.map(loop => loop.song).concat(['ccr-have-you-ever-seen-the-rain']);
  const PRACTICE_DISCLAIMER = 'Short C major practice loop — one chord per bar in 4/4, no capo. A simplified harmonic exercise, not the recording, melody, or a complete chart.';
  const OPEN_POSITION_GUIDE = 'Open-position fingerstyle: frets 0–5 on every string. Finger 0 is an open string. Frets 1–4 use fingers 1–4. Fret 5 is a relaxed shift with finger 4, not a fifth finger. The five pentatonic boxes stay as you left them and return when you turn this preset off.';

  function mod(n) {
    return (n % 12 + 12) % 12;
  }

  function chordParts(c) {
    const m = /^([A-G](?:#|b)?)(m?)$/.exec(c);
    if (!m) throw Error('Unsupported chord ' + c);
    const aliases = { Db: 'C#', Eb: 'D#', Gb: 'F#', Ab: 'G#', Bb: 'A#' };
    return { pc: CHROM.indexOf(aliases[m[1]] || m[1]), minor: m[2] === 'm' };
  }

  function chordTonePcs(c) {
    const p = chordParts(c);
    return [p.pc, mod(p.pc + (p.minor ? 3 : 4)), mod(p.pc + 7)];
  }

  function chordToneNames(c) {
    return chordTonePcs(c).map(pc => CHROM[pc]);
  }

  function majorScale(tonicPc) {
    return MAJOR_INTERVALS.map(interval => mod(tonicPc + interval));
  }

  function pentatonicFromMajor(tonicPc) {
    const keyShift = mod(tonicPc - 7);
    return PENT_FROM_G.map(n => mod(n + keyShift));
  }

  function spellFromTonic(tonicPc, intervals) {
    return intervals.map(interval => CHROM[mod(tonicPc + interval)]);
  }

  function toneRole(note, filter, ctx) {
    const root = ctx.root;
    const chordTones = ctx.chordTones || [];
    const pent = ctx.pent || [];
    const major = ctx.major || [];
    if (root === undefined || root === null) return null;
    const isRoot = note === root;
    const isChord = chordTones.includes(note);
    const isScale = (filter === 'major' ? major : pent).includes(note);
    if (filter === 'pent') return isRoot ? 'root' : isScale ? 'scale' : null;
    if (filter === 'roots') return isRoot ? 'root' : null;
    if (filter === 'extras') return isChord && !isRoot ? 'chord' : null;
    if (filter === 'arp') return isRoot ? 'root' : isChord ? 'chord' : null;
    if (filter === 'all' || filter === 'major') {
      if (isRoot) return 'root';
      if (isChord) return 'chord';
      if (isScale) return 'scale';
      return null;
    }
    return null;
  }

  function colorForRole(role) {
    return ROLE_COLOR[role] || null;
  }

  function majorFilterHelp(tonicPc, relativeMinorName) {
    const names = spellFromTonic(tonicPc, MAJOR_INTERVALS);
    const title = relativeMinorName
      ? 'Full ' + CHROM[tonicPc] + ' major scale (relative major of ' + relativeMinorName + ')'
      : 'Full ' + CHROM[tonicPc] + ' major scale';
    return title + ': ' + names.join(' · ') + '. Green is the chord root, amber marks the other chord tones, and blue marks the other scale tones. This is separate from All notes, which stays pentatonic plus chord tones.';
  }

  function openFinger(fret) {
    if (fret <= 0) return 0;
    if (fret <= 4) return fret;
    return 4;
  }

  function enumerateOpen(allowed, maxFret) {
    const notes = [];
    for (let s = 0; s < 6; s++) {
      for (let f = 0; f <= maxFret; f++) {
        const n = mod(TUNING[s] + f);
        if (!allowed.includes(n)) continue;
        notes.push({ s, f, n, midi: OPEN_MIDI[s] + f, finger: openFinger(f) });
      }
    }
    notes.sort((x, y) => x.midi - y.midi || y.s - x.s);
    return notes;
  }

  function applyLabDirection(notes, direction) {
    if (direction === 'down') return notes.slice().reverse();
    if (direction === 'up') return notes.slice();
    return notes.concat(notes.slice(0, -1).reverse());
  }

  function openLabSteps(options) {
    const allowed = options.allowed || [];
    const maxFret = options.maxFret;
    return applyLabDirection(enumerateOpen(allowed, maxFret), options.direction || 'up');
  }

  function notesOnString(stringIndex, allowed, maxFret) {
    return enumerateOpen(allowed, maxFret).filter(note => note.s === stringIndex);
  }

  function shiftFretIntoRange(fret, maxFret) {
    let f = fret;
    let guard = 0;
    while (f > maxFret && guard < 8) {
      f -= 12;
      guard++;
    }
    guard = 0;
    while (f < 0 && guard < 8) {
      f += 12;
      guard++;
    }
    return { fret: f, fits: f >= 0 && f <= maxFret };
  }

  function transposePattern(pattern, keyShift, maxFret) {
    return pattern.map(pos => [pos[0], shiftFretIntoRange(pos[1] + keyShift, maxFret).fret]);
  }

  function patternFits(pattern, maxFret) {
    return Array.isArray(pattern) && pattern.length > 0 && pattern.every(pos => pos[1] >= 0 && pos[1] <= maxFret);
  }

  function openCoach(step, noteName) {
    if (step.f === 0) return 'Open string: play ' + noteName + ' without pressing a fret. Finger 0.';
    if (step.f >= 5) return 'Relaxed shift: play ' + noteName + ' at fret ' + step.f + ' with finger ' + step.finger + '. Do not use a fifth finger.';
    return 'Stay in open position. Finger ' + step.finger + ' plays ' + noteName + ' at fret ' + step.f + '.';
  }

  function practiceTip(chord) {
    const grip = OPEN_GRIPS[chord];
    const shape = grip
      ? ' Suggested grip: ' + chord + ' ' + grip + (chord === 'F' ? ' (small F, no full barre)' : '') + '.'
      : '';
    return 'Hold a ' + chord + ' chord, pick its bass note with your thumb, then explore highlighted notes on the high strings. Green and amber are stable chord tones; blue notes connect them. Start slowly.' + shape;
  }

  function loopTimeline(chords, bpm, cycles) {
    const repeats = cycles || 2;
    const sec = 60 / bpm;
    const total = chords.length * 4 * repeats;
    const events = [];
    for (let i = 0; i < total; i++) {
      const bar = Math.floor(i / 4) % chords.length;
      events.push({
        index: i,
        time: i * sec,
        beat: i % 4,
        bar,
        chord: chords[bar]
      });
    }
    return events;
  }

  return {
    CHROM,
    TUNING,
    OPEN_MIDI,
    MAJOR_INTERVALS,
    ROLE_COLOR,
    OPEN_GRIPS,
    PRACTICE_LOOPS,
    OPEN_POSITION_SONGS,
    PRACTICE_DISCLAIMER,
    OPEN_POSITION_GUIDE,
    mod,
    chordParts,
    chordTonePcs,
    chordToneNames,
    majorScale,
    pentatonicFromMajor,
    spellFromTonic,
    toneRole,
    colorForRole,
    majorFilterHelp,
    openFinger,
    enumerateOpen,
    applyLabDirection,
    openLabSteps,
    notesOnString,
    shiftFretIntoRange,
    transposePattern,
    patternFits,
    openCoach,
    practiceTip,
    loopTimeline
  };
});
