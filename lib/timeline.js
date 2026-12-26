(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Timeline = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function beatSeconds(bpm) {
    return 60 / bpm;
  }

  function loopSeconds(bars, beatsPerBar, bpm) {
    return bars * beatsPerBar * beatSeconds(bpm);
  }

  function createTimeline(spec) {
    return {
      progressionId: spec.progressionId || '',
      bars: spec.bars || (spec.chords ? spec.chords.length : 4),
      beatsPerBar: spec.beatsPerBar || 4,
      bpm: spec.bpm || 80,
      source: spec.source || 'internal',
      state: spec.state || 'stopped',
      epoch: spec.epoch || 0,
      chords: (spec.chords || []).slice(),
      beatIndex: 0,
      barIndex: 0,
      currentChord: (spec.chords && spec.chords[0]) || '',
      nextChord: (spec.chords && spec.chords[1]) || (spec.chords && spec.chords[0]) || '',
      loopCount: 0,
      countIn: !!spec.countIn,
      countInBeats: spec.countInBeats || 4
    };
  }

  function snapshot(timeline, nowMs) {
    const chords = timeline.chords || [];
    const bars = timeline.bars || chords.length || 1;
    const beatsPerBar = timeline.beatsPerBar || 4;
    const bpm = timeline.bpm || 80;
    const beatSec = beatSeconds(bpm);
    const totalBeats = bars * beatsPerBar;
    if (timeline.state !== 'running' && timeline.state !== 'count-in') {
      return {
        ...timeline,
        beatIndex: 0,
        barIndex: 0,
        beatInBar: 0,
        currentChord: chords[0] || '',
        nextChord: chords[1] || chords[0] || '',
        loopCount: 0,
        counting: 0,
        elapsed: 0
      };
    }
    const elapsed = Math.max(0, (nowMs - timeline.epoch) / 1000);
    if (timeline.state === 'count-in') {
      const countBeats = timeline.countInBeats || 4;
      const counting = Math.min(countBeats, Math.floor(elapsed / beatSec) + 1);
      if (elapsed >= countBeats * beatSec) {
        return snapshot({ ...timeline, state: 'running', epoch: timeline.epoch + countBeats * beatSec * 1000 }, nowMs);
      }
      return {
        ...timeline,
        beatIndex: 0,
        barIndex: 0,
        beatInBar: 0,
        currentChord: chords[0] || '',
        nextChord: chords[1] || chords[0] || '',
        loopCount: 0,
        counting,
        elapsed
      };
    }
    const absoluteBeat = Math.floor(elapsed / beatSec + 1e-9);
    const loopCount = Math.floor(absoluteBeat / totalBeats);
    const within = absoluteBeat % totalBeats;
    const barIndex = Math.floor(within / beatsPerBar);
    const beatInBar = within % beatsPerBar;
    return {
      ...timeline,
      beatIndex: within,
      barIndex,
      beatInBar,
      currentChord: chords[barIndex] || '',
      nextChord: chords[(barIndex + 1) % bars] || '',
      loopCount,
      counting: 0,
      elapsed,
      absoluteBeat
    };
  }

  function start(timeline, nowMs, options) {
    const countIn = !!(options && options.countIn);
    return {
      ...timeline,
      state: countIn ? 'count-in' : 'running',
      epoch: nowMs,
      countIn,
      beatIndex: 0,
      barIndex: 0,
      loopCount: 0
    };
  }

  function stop(timeline) {
    return {
      ...timeline,
      state: 'stopped',
      beatIndex: 0,
      barIndex: 0,
      loopCount: 0,
      counting: 0
    };
  }

  function resync(timeline, nowMs) {
    return start({ ...timeline, state: 'stopped' }, nowMs, { countIn: false });
  }

  function eventsForLoops(chords, bpm, loops) {
    const beatsPerBar = 4;
    const total = chords.length * beatsPerBar * loops;
    const sec = beatSeconds(bpm);
    const events = [];
    for (let i = 0; i < total; i++) {
      const bar = Math.floor(i / beatsPerBar) % chords.length;
      events.push({
        index: i,
        time: i * sec,
        beat: i % beatsPerBar,
        bar,
        chord: chords[bar],
        loopCount: Math.floor(i / (chords.length * beatsPerBar))
      });
    }
    return events;
  }

  return {
    beatSeconds,
    loopSeconds,
    createTimeline,
    snapshot,
    start,
    stop,
    resync,
    eventsForLoops
  };
});
