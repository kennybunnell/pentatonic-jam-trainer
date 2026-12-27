import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Timeline = require('../lib/timeline.js');

test('C-01 at 80 BPM is 16 beats and 12 seconds per loop', () => {
  assert.equal(Timeline.loopSeconds(4, 4, 80), 12);
  const events = Timeline.eventsForLoops(['C', 'G', 'Am', 'F'], 80, 1);
  assert.equal(events.length, 16);
  assert.equal(events[0].chord, 'C');
  assert.equal(events[0].bar, 0);
  assert.equal(events[0].beat, 0);
  assert.equal(events[4].chord, 'G');
  assert.equal(events[15].chord, 'F');
  assert.equal(events[15].beat, 3);
});

test('fake clock positions stay deterministic at 60, 80 and 120 BPM', () => {
  for (const bpm of [60, 80, 120]) {
    let timeline = Timeline.createTimeline({
      progressionId: 'loop-c-01',
      chords: ['C', 'G', 'Am', 'F'],
      bpm,
      bars: 4,
      beatsPerBar: 4,
      source: 'external'
    });
    timeline = Timeline.start(timeline, 1000, { countIn: false });
    const start = Timeline.snapshot(timeline, 1000);
    assert.equal(start.barIndex, 0);
    assert.equal(start.beatInBar, 0);
    assert.equal(start.currentChord, 'C');
    assert.equal(start.nextChord, 'G');
    const beatSec = 60 / bpm;
    const beat2 = Timeline.snapshot(timeline, 1000 + beatSec * 1000);
    assert.equal(beat2.beatInBar, 1);
    assert.equal(beat2.currentChord, 'C');
    const bar2 = Timeline.snapshot(timeline, 1000 + 4 * beatSec * 1000);
    assert.equal(bar2.barIndex, 1);
    assert.equal(bar2.beatInBar, 0);
    assert.equal(bar2.currentChord, 'G');
    assert.equal(bar2.nextChord, 'Am');
    const wrap = Timeline.snapshot(timeline, 1000 + 16 * beatSec * 1000);
    assert.equal(wrap.barIndex, 0);
    assert.equal(wrap.currentChord, 'C');
    assert.equal(wrap.loopCount, 1);
  }
});

test('100 loops at 80 BPM have no accumulating logical beat error', () => {
  let timeline = Timeline.createTimeline({
    chords: ['C', 'G', 'Am', 'F'],
    bpm: 80,
    bars: 4,
    beatsPerBar: 4
  });
  timeline = Timeline.start(timeline, 0, { countIn: false });
  for (let loop = 0; loop < 100; loop++) {
    const at = loop * 12 * 1000;
    const snap = Timeline.snapshot(timeline, at);
    assert.equal(snap.loopCount, loop);
    assert.equal(snap.barIndex, 0);
    assert.equal(snap.beatInBar, 0);
    assert.equal(snap.currentChord, 'C');
    const lastBeat = Timeline.snapshot(timeline, at + 15 * 0.75 * 1000);
    assert.equal(lastBeat.barIndex, 3);
    assert.equal(lastBeat.beatInBar, 3);
    assert.equal(lastBeat.currentChord, 'F');
  }
  const after = Timeline.snapshot(timeline, 100 * 12 * 1000);
  assert.equal(after.loopCount, 100);
  assert.equal(after.absoluteBeat, 1600);
});

test('stop, resync and count-in keep one timeline state', () => {
  let timeline = Timeline.createTimeline({ chords: ['C', 'G', 'Am', 'F'], bpm: 80 });
  timeline = Timeline.start(timeline, 0, { countIn: true });
  const counting = Timeline.snapshot(timeline, 100);
  assert.equal(counting.state, 'count-in');
  assert.equal(counting.counting, 1);
  const running = Timeline.snapshot(timeline, 3000);
  assert.equal(running.state, 'running');
  assert.equal(running.barIndex, 0);
  assert.equal(running.currentChord, 'C');
  timeline = Timeline.resync(timeline, 5000);
  const synced = Timeline.snapshot(timeline, 5000);
  assert.equal(synced.barIndex, 0);
  assert.equal(synced.beatInBar, 0);
  timeline = Timeline.stop(timeline);
  const stopped = Timeline.snapshot(timeline, 9000);
  assert.equal(stopped.state, 'stopped');
  assert.equal(stopped.currentChord, 'C');
});
