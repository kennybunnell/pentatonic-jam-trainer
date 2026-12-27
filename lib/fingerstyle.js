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
  const TONIC_PITCH = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
  const OPEN_GRIPS = {
    C: 'x32010',
    F: 'xx3211',
    G: '320003',
    Am: 'x02210',
    Em: '022000',
    Dm: 'xx0231'
  };
  const LOOP_TRAINER_PDF = {
    title: 'Loop Trainer',
    pages: '3–4',
    version: '16-page visual acoustic-guitar practice guide',
    url: 'https://drive.google.com/file/d/1aZjvpBf74ZiTHAYvK55jiUv_TTWZngvK/view'
  };
  const PRACTICE_STORAGE_KEY = 'loopTrainerPracticeV1';
  const CATALOG = validateCatalog([
    song({ id: 'classic-rock', label: 'Classic rock · G – D – Em – C', title: 'Classic rock', kind: 'progression', tonic: 'G', mode: 'major', key: 'G', chords: ['G', 'D', 'Em', 'C'] }),
    song({ id: 'minor-rock', label: 'Minor rock · Em – C – G – D', title: 'Minor rock', kind: 'progression', tonic: 'E', mode: 'minor', key: 'G', chords: ['Em', 'C', 'G', 'D'] }),
    song({ id: 'acoustic-g', label: 'Acoustic · G – Em – C – D', title: 'Acoustic', kind: 'progression', tonic: 'G', mode: 'major', key: 'G', chords: ['G', 'Em', 'C', 'D'] }),
    song({ id: 'dont-stop-believin', label: "Journey · Don't Stop Believin' — E major", title: "Don't Stop Believin'", artist: 'Journey', kind: 'song', tonic: 'E', mode: 'major', key: 'E', chords: ['E', 'B', 'C#m', 'A'] }),
    song({ id: 'with-or-without-you', label: 'U2 · With or Without You — D major', title: 'With or Without You', artist: 'U2', kind: 'song', tonic: 'D', mode: 'major', key: 'D', chords: ['D', 'A', 'Bm', 'G'] }),
    song({ id: 'summer-of-69', label: "Bryan Adams · Summer of '69 — D major (practice loop)", title: "Summer of '69", artist: 'Bryan Adams', kind: 'song', tonic: 'D', mode: 'major', key: 'D', chords: ['D', 'A', 'Bm', 'G'] }),
    song({ id: 'livin-on-a-prayer', label: "Bon Jovi · Livin' on a Prayer — E minor (practice loop)", title: "Livin' on a Prayer", artist: 'Bon Jovi', kind: 'song', tonic: 'E', mode: 'minor', key: 'G', chords: ['Em', 'C', 'D', 'Em'] }),
    song({ id: 'take-it-easy-g', label: 'Eagles · Take It Easy — G major (practice loop)', title: 'Take It Easy', artist: 'Eagles', kind: 'song', tonic: 'G', mode: 'major', key: 'G', chords: ['G', 'D', 'C', 'G'] }),
    song({ id: 'hotel-california', label: 'Eagles · Hotel California — B minor (practice loop)', title: 'Hotel California', artist: 'Eagles', kind: 'song', tonic: 'B', mode: 'minor', key: 'D', chords: ['Bm', 'F#', 'A', 'E', 'G', 'D', 'Em', 'F#'], tempo: 74 }),
    song({ id: 'more-than-a-feeling', label: 'Boston · More Than a Feeling — G major (practice loop)', title: 'More Than a Feeling', artist: 'Boston', kind: 'song', tonic: 'G', mode: 'major', key: 'G', chords: ['D', 'C', 'G', 'D'] }),
    song({ id: 'ccr-have-you-ever-seen-the-rain', label: 'CCR · Have You Ever Seen the Rain — C major (practice loop)', title: 'Have You Ever Seen the Rain', artist: 'CCR', kind: 'song', tonic: 'C', mode: 'major', key: 'C', chords: ['C', 'G', 'Am', 'F'], fingerstyle: true }),
    song({ id: 'faithfully', label: 'Journey · Faithfully — B major (practice loop)', title: 'Faithfully', artist: 'Journey', kind: 'song', tonic: 'B', mode: 'major', key: 'B', chords: ['B', 'G#m', 'E', 'F#'] }),
    song({ id: 'country-folk-g', label: 'Country / folk · I–IV–V–I — G major', title: 'Country / folk · I–IV–V–I', kind: 'progression', tonic: 'G', mode: 'major', key: 'G', chords: ['G', 'C', 'D', 'G'] }),
    song({ id: 'arena-rock', label: 'Arena rock · descending minor — E minor', title: 'Arena rock · descending minor', kind: 'progression', tonic: 'E', mode: 'minor', key: 'G', chords: ['Em', 'D', 'C', 'D'] }),
    song({ id: 'ballad-g', label: 'Ballad · I–vi–ii–V — G major', title: 'Ballad · I–vi–ii–V', kind: 'progression', tonic: 'G', mode: 'major', key: 'G', chords: ['G', 'Em', 'Am', 'D'] }),
    song({ id: 'leaving-on-a-jet-plane-c', label: 'John Denver · Leaving on a Jet Plane — C practice', title: 'Leaving on a Jet Plane', artist: 'John Denver', kind: 'fingerstyle', tonic: 'C', mode: 'major', key: 'C', chords: ['C', 'F', 'C', 'G'], tempo: 72, fingerstyle: true, practice: 'c-major-fingerstyle' }),
    song({ id: 'peaceful-easy-feeling-c', label: 'Eagles · Peaceful Easy Feeling — C practice', title: 'Peaceful Easy Feeling', artist: 'Eagles', kind: 'fingerstyle', tonic: 'C', mode: 'major', key: 'C', chords: ['C', 'Dm', 'F', 'G'], tempo: 76, fingerstyle: true, practice: 'c-major-fingerstyle' }),
    song({ id: 'take-it-easy-c', label: 'Eagles · Take It Easy — C practice', title: 'Take It Easy', artist: 'Eagles', kind: 'fingerstyle', tonic: 'C', mode: 'major', key: 'C', chords: ['C', 'G', 'F', 'C'], tempo: 84, fingerstyle: true, practice: 'c-major-fingerstyle' }),
    song({ id: 'folk-ballad-c', label: 'Fingerstyle · Folk ballad — C', title: 'Folk ballad', kind: 'fingerstyle', tonic: 'C', mode: 'major', key: 'C', chords: ['C', 'Am', 'F', 'G'], tempo: 68, fingerstyle: true, practice: 'c-major-fingerstyle' }),
    song({ id: 'melodic-ballad-c', label: 'Fingerstyle · Melodic ballad — C', title: 'Melodic ballad', kind: 'fingerstyle', tonic: 'C', mode: 'major', key: 'C', chords: ['C', 'Em', 'F', 'G'], tempo: 64, fingerstyle: true, practice: 'c-major-fingerstyle' }),
    song({ id: 'turnaround-c', label: 'Fingerstyle · Turnaround — C', title: 'Turnaround', kind: 'fingerstyle', tonic: 'C', mode: 'major', key: 'C', chords: ['C', 'Am', 'Dm', 'G'], tempo: 64, fingerstyle: true, practice: 'c-major-fingerstyle' }),
    song({ id: 'dust-in-the-wind-c', label: 'Kansas · Dust in the Wind — C practice', title: 'Dust in the Wind', artist: 'Kansas', kind: 'fingerstyle', tonic: 'C', mode: 'major', key: 'C', chords: ['C', 'G', 'Am', 'Dm'], tempo: 68, fingerstyle: true, practice: 'c-major-fingerstyle', focus: 'steady alternating thumb, C/Am transitions' }),
    song({ id: 'landslide-c', label: 'Fleetwood Mac · Landslide — C practice', title: 'Landslide', artist: 'Fleetwood Mac', kind: 'fingerstyle', tonic: 'C', mode: 'major', key: 'C', chords: ['C', 'G', 'Am', 'G'], tempo: 70, fingerstyle: true, practice: 'c-major-fingerstyle', focus: 'even Travis picking and descending bass preparation' }),
    song({ id: 'the-boxer-c', label: 'Simon & Garfunkel · The Boxer — C practice', title: 'The Boxer', artist: 'Simon & Garfunkel', kind: 'fingerstyle', tonic: 'C', mode: 'major', key: 'C', chords: ['C', 'Am', 'G', 'F'], tempo: 76, fingerstyle: true, practice: 'c-major-fingerstyle', focus: 'independent thumb and changing open grips' }),
    song({ id: 'sunshine-on-my-shoulders-c', label: 'John Denver · Sunshine on My Shoulders — C practice', title: 'Sunshine on My Shoulders', artist: 'John Denver', kind: 'fingerstyle', tonic: 'C', mode: 'major', key: 'C', chords: ['C', 'Dm', 'Em', 'F'], tempo: 68, fingerstyle: true, practice: 'c-major-fingerstyle', focus: 'gentle ascending harmony' }),
    song({ id: 'fire-and-rain-c', label: 'James Taylor · Fire and Rain — C practice', title: 'Fire and Rain', artist: 'James Taylor', kind: 'fingerstyle', tonic: 'C', mode: 'major', key: 'C', chords: ['F', 'Dm', 'G', 'C'], tempo: 68, fingerstyle: true, practice: 'c-major-fingerstyle', focus: 'gentle fingerpicked cadence' }),
    song({ id: 'ill-have-to-say-c', label: "Jim Croce · I'll Have to Say I Love You in a Song — C practice", title: "I'll Have to Say I Love You in a Song", artist: 'Jim Croce', kind: 'fingerstyle', tonic: 'C', mode: 'major', key: 'C', chords: ['C', 'Em', 'Dm', 'G'], tempo: 74, fingerstyle: true, practice: 'c-major-fingerstyle', focus: 'melodic chord-tone targeting' }),
    song({ id: 'a-major-acoustic', label: 'A major acoustic', title: 'A major acoustic', kind: 'progression', tonic: 'A', mode: 'major', key: 'A', chords: ['A', 'D', 'E', 'A'], tempo: 76 }),
    song({ id: 'a-minor-mellow', label: 'A minor mellow', title: 'A minor mellow', kind: 'progression', tonic: 'A', mode: 'minor', key: 'C', chords: ['Am', 'F', 'C', 'G'], tempo: 72 }),
    loopTrainer({ id: 'loop-c-01', memory: 1, template: 'I-V-vi-IV', chords: ['C', 'G', 'Am', 'F'], tempo: 80, roman: 'I–V–vi–IV' }),
    loopTrainer({ id: 'loop-c-02', memory: 2, template: 'I-vi-IV-V', chords: ['C', 'Am', 'F', 'G'], tempo: 75, roman: 'I–vi–IV–V' }),
    loopTrainer({ id: 'loop-c-03', memory: 3, template: 'I-IV-V-I', chords: ['C', 'F', 'G', 'C'], tempo: 85, roman: 'I–IV–V–I' }),
    loopTrainer({ id: 'loop-c-04', memory: 4, template: 'vi-IV-I-V', chords: ['Am', 'F', 'C', 'G'], tempo: 80, roman: 'vi–IV–I–V' }),
    loopTrainer({ id: 'loop-c-05', memory: 5, template: 'I-iii-IV-V', chords: ['C', 'Em', 'F', 'G'], tempo: 70, roman: 'I–iii–IV–V' }),
    loopTrainer({ id: 'loop-c-06', memory: 6, template: 'I-V6-vi-V', chords: ['C', 'G/B', 'Am', 'G'], tempo: 75, roman: 'I–V6–vi–V', internalAudio: false }),
    loopTrainer({ id: 'loop-c-07', memory: 7, template: 'I-IVmaj7-vi7-V', chords: ['C', 'Fmaj7', 'Am7', 'G'], tempo: 70, roman: 'I–IVmaj7–vi7–V', internalAudio: false }),
    loopTrainer({ id: 'loop-c-08', memory: 8, template: 'I-vi7-ii7-V7', chords: ['C', 'Am7', 'Dm7', 'G7'], tempo: 80, roman: 'I–vi7–ii7–V7', internalAudio: false }),
    loopTrainer({ id: 'loop-c-09', memory: 9, template: 'I-Imaj7-IV-IVmaj7', chords: ['C', 'Cmaj7', 'F', 'Fmaj7'], tempo: 65, roman: 'I–Imaj7–IV–IVmaj7', internalAudio: false }),
    loopTrainer({ id: 'loop-c-10', memory: 10, template: 'I-V-IV-I', chords: ['C', 'G', 'F', 'C'], tempo: 95, roman: 'I–V–IV–I' })
  ]);
  const ORIGINAL_LOOP_IDS = [
    'leaving-on-a-jet-plane-c',
    'peaceful-easy-feeling-c',
    'take-it-easy-c',
    'folk-ballad-c',
    'melodic-ballad-c',
    'turnaround-c'
  ];
  const PRACTICE_LOOPS = ORIGINAL_LOOP_IDS.map(id => {
    const entry = CATALOG.find(item => item.id === id);
    return { song: entry.id, label: entry.label, chords: entry.chords.slice(), tempo: entry.tempo };
  });
  const OPEN_POSITION_SONGS = CATALOG.filter(entry => entry.fingerstyle).map(entry => entry.id);
  const PRACTICE_DISCLAIMER = 'Short C major practice loop — one chord per bar in 4/4, no capo. A simplified harmonic exercise, not the recording, melody, or a complete chart.';
  const FINGERSTYLE_CONTEXT_TIP = 'Keep a steady alternating bass on beats 1 and 3, or play even eighths. Choose the upper notes yourself. The default arpeggio is a generic backing pattern, not the recording.';
  const OPEN_POSITION_GUIDE = 'Open-position fingerstyle: frets 0–5 on every string. Finger 0 is an open string. Frets 1–4 use fingers 1–4. Fret 5 is a relaxed shift with finger 4, not a fifth finger. The five pentatonic boxes stay as you left them and return when you turn this preset off.';
  function song(spec) {
    return {
      artist: '',
      tempo: null,
      fingerstyle: false,
      practice: '',
      focus: '',
      collection: '',
      memory: null,
      meter: '',
      template: '',
      roman: '',
      position: '',
      internalAudio: true,
      pdf: '',
      ...spec,
      chords: spec.chords.slice()
    };
  }

  function loopTrainer(spec) {
    const memory = spec.memory;
    const padded = String(memory).padStart(2, '0');
    return song({
      id: spec.id,
      label: 'Loop Trainer · C-' + padded + ' · ' + spec.chords.join(' – '),
      title: 'C-' + padded,
      artist: 'Loop Trainer',
      kind: 'loop-trainer',
      tonic: 'C',
      mode: 'major',
      key: 'C',
      chords: spec.chords,
      tempo: spec.tempo,
      fingerstyle: false,
      practice: 'loop-trainer-c',
      focus: spec.roman,
      collection: 'loop-trainer',
      memory,
      meter: '4/4',
      template: spec.template,
      roman: spec.roman,
      position: 'p1',
      internalAudio: spec.internalAudio !== false,
      pdf: LOOP_TRAINER_PDF.version
    });
  }

  function validateCatalog(entries) {
    const ids = new Set();
    for (const entry of entries) {
      if (!entry.id || ids.has(entry.id)) throw Error('Duplicate or missing song id ' + entry.id);
      ids.add(entry.id);
      if (entry.mode !== 'major' && entry.mode !== 'minor') throw Error('Bad mode ' + entry.id);
      if (!entry.tonic || !entry.key || !entry.label || !entry.kind) throw Error('Incomplete ' + entry.id);
      if (!Array.isArray(entry.chords) || !entry.chords.length) throw Error('Missing chords ' + entry.id);
      if (entry.fingerstyle !== true && entry.fingerstyle !== false) throw Error('Bad fingerstyle flag ' + entry.id);
      if (!Object.prototype.hasOwnProperty.call(TONIC_PITCH, entry.tonic)) throw Error('Unknown tonic ' + entry.tonic);
      if (entry.collection === 'loop-trainer') {
        if (!entry.memory || entry.meter !== '4/4' || !entry.template) throw Error('Incomplete Loop Trainer ' + entry.id);
        if (entry.tonic !== 'C' || entry.mode !== 'major') throw Error('Loop Trainer C tonic must stay explicit ' + entry.id);
      }
    }
    return entries;
  }

  function groupCatalog(entries) {
    const map = new Map();
    for (const entry of entries) {
      const id = entry.tonic + ' ' + entry.mode;
      if (!map.has(id)) {
        map.set(id, { tonic: entry.tonic, mode: entry.mode, label: entry.tonic + ' ' + entry.mode, entries: [] });
      }
      map.get(id).entries.push(entry);
    }
    return [...map.values()].sort((a, b) => {
      if (a.mode !== b.mode) return a.mode === 'major' ? -1 : 1;
      return TONIC_PITCH[a.tonic] - TONIC_PITCH[b.tonic];
    });
  }

  function libraryVisible(entry, filter, query) {
    if (filter === 'fingerstyle' && !entry.fingerstyle) return false;
    if (filter === 'song' && entry.kind !== 'song') return false;
    if (filter === 'progression' && entry.kind !== 'progression') return false;
    if (filter === 'loop-trainer' && entry.collection !== 'loop-trainer') return false;
    const text = (query || '').trim().toLowerCase();
    if (!text) return true;
    return [entry.label, entry.title, entry.artist, entry.id, entry.roman, entry.collection].join('\n').toLowerCase().includes(text);
  }

  function fingerstylePresetBlurb() {
    return 'One click sets frets 0–5, the full major scale, acoustic guitar, and the arpeggiated ballad. ' + OPEN_POSITION_SONGS.length + ' fingerstyle loops in the library turn this on when you select them.';
  }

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
    CATALOG,
    PRACTICE_LOOPS,
    OPEN_POSITION_SONGS,
    PRACTICE_DISCLAIMER,
    FINGERSTYLE_CONTEXT_TIP,
    LOOP_TRAINER_PDF,
    PRACTICE_STORAGE_KEY,
    groupCatalog,
    libraryVisible,
    fingerstylePresetBlurb,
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
