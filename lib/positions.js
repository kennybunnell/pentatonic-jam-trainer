(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Positions = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const TUNING = [4, 11, 7, 2, 9, 4];
  const OPEN_MIDI = [64, 59, 55, 50, 45, 40];
  const PDF_POSITIONS = {
    p1: { id: 'p1', label: 'P1 · open + frets 1–3', minFret: 1, maxFret: 3, includeOpen: true, stretchFrets: [] },
    p2: { id: 'p2', label: 'P2 · frets 2–5', minFret: 2, maxFret: 5, includeOpen: false, stretchFrets: [] },
    p3: { id: 'p3', label: 'P3 · frets 5–8', minFret: 5, maxFret: 8, includeOpen: false, stretchFrets: [] },
    p4: { id: 'p4', label: 'P4 · frets 7–10', minFret: 7, maxFret: 10, includeOpen: false, stretchFrets: [] },
    p5: { id: 'p5', label: 'P5 · frets 9–13', minFret: 9, maxFret: 13, includeOpen: false, stretchFrets: [13] },
    full: { id: 'full', label: 'Full neck · open + frets 1–15', minFret: 1, maxFret: 15, includeOpen: true, stretchFrets: [] }
  };
  const LEGACY_RANGES = {
    '5': { id: '5', label: '0–5 (open position)', minFret: 0, maxFret: 5, includeOpen: true, legacy: true },
    '12': { id: '12', label: '0–12 (default)', minFret: 0, maxFret: 12, includeOpen: true, legacy: true },
    '24': { id: '24', label: '0–24', minFret: 0, maxFret: 24, includeOpen: true, legacy: true }
  };
  const BOX_TO_PDF = {
    0: 'Legacy box 1 is not PDF P1. PDF P1 is open strings plus frets 1–3.',
    1: 'Legacy box 2 is not PDF P2. PDF P2 is frets 2–5.',
    2: 'Legacy box 3 is not PDF P3. PDF P3 is frets 5–8.',
    3: 'Legacy box 4 is not PDF P4. PDF P4 is frets 7–10.',
    4: 'Legacy box 5 is not PDF P5. PDF P5 is frets 9–13.'
  };

  function mod(n) {
    return (n % 12 + 12) % 12;
  }

  function windowFor(rangeValue) {
    if (PDF_POSITIONS[rangeValue]) return { ...PDF_POSITIONS[rangeValue] };
    if (LEGACY_RANGES[rangeValue]) return { ...LEGACY_RANGES[rangeValue] };
    const max = Number(rangeValue);
    if (Number.isFinite(max) && max >= 0) {
      return { id: String(rangeValue), label: '0–' + max, minFret: 0, maxFret: max, includeOpen: true, legacy: true };
    }
    return { ...LEGACY_RANGES['12'] };
  }

  function fretsInWindow(rangeValue) {
    const win = windowFor(rangeValue);
    const frets = [];
    if (win.includeOpen) frets.push(0);
    const start = win.legacy ? 1 : win.minFret;
    for (let fret = start; fret <= win.maxFret; fret++) frets.push(fret);
    return frets;
  }

  function containsFret(rangeValue, fret) {
    return fretsInWindow(rangeValue).includes(fret);
  }

  function enumerateWindow(rangeValue, allowed) {
    const notes = [];
    const frets = fretsInWindow(rangeValue);
    for (let s = 0; s < 6; s++) {
      for (const f of frets) {
        const n = mod(TUNING[s] + f);
        if (allowed && !allowed.includes(n)) continue;
        notes.push({
          s,
          f,
          n,
          midi: OPEN_MIDI[s] + f,
          stretch: (windowFor(rangeValue).stretchFrets || []).includes(f)
        });
      }
    }
    notes.sort((x, y) => x.midi - y.midi || y.s - x.s);
    return notes;
  }

  function derivedWindow(tonicPc, positionId) {
    const base = PDF_POSITIONS[positionId] || PDF_POSITIONS.p1;
    if (tonicPc === 0) return { ...base, tonicPc: 0, derived: false };
    const shift = mod(tonicPc);
    return {
      ...base,
      tonicPc,
      derived: true,
      minFret: base.includeOpen ? base.minFret : Math.max(1, base.minFret + shift),
      maxFret: base.maxFret + shift,
      includeOpen: base.includeOpen && shift === 0,
      note: 'Derived from the C PDF window by tonic offset; octave alternatives stay available.'
    };
  }

  return {
    PDF_POSITIONS,
    LEGACY_RANGES,
    BOX_TO_PDF,
    windowFor,
    fretsInWindow,
    containsFret,
    enumerateWindow,
    derivedWindow
  };
});
