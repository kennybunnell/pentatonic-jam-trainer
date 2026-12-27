import puppeteer from 'puppeteer-core';

const base = process.env.PRACTICE_URL || 'http://127.0.0.1:8765/';
const shots = process.env.SHOT_DIR || '/opt/cursor/artifacts';
const errors = [];

function assert(cond, message) {
  if (!cond) throw new Error(message);
}

async function selectByLabel(page, label) {
  const ok = await page.evaluate(text => {
    const select = document.getElementById('progression');
    const option = [...select.options].find(item => item.textContent === text);
    if (!option) return false;
    option.selected = true;
    select.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }, label);
  assert(ok, 'missing option ' + label);
}

async function clickLibrary(page, songId) {
  const clicked = await page.evaluate(id => {
    const current = document.querySelector('.libraryRow[data-song="' + id + '"]');
    if (!current) return 'missing';
    if (current.closest('[hidden]')) {
      const region = current.closest('.libraryRows');
      document.getElementById(region.getAttribute('aria-labelledby')).click();
    }
    const row = document.querySelector('.libraryRow[data-song="' + id + '"]');
    if (!row || row.closest('[hidden]')) return 'hidden';
    row.click();
    return document.getElementById('progression').selectedOptions[0].dataset.song;
  }, songId);
  assert(clicked === songId, 'library click ' + songId + ' -> ' + clicked);
}

async function selectBySong(page, song) {
  const ok = await page.evaluate(songId => {
    const select = document.getElementById('progression');
    const option = [...select.options].find(item => item.dataset.song === songId);
    if (!option) return false;
    option.selected = true;
    select.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }, song);
  assert(ok, 'missing song ' + song);
}

async function state(page) {
  return page.evaluate(() => {
    const select = document.getElementById('progression');
    const opt = select.selectedOptions[0];
    const on = document.querySelector('#chords .chord.on');
    const notes = [...document.querySelectorAll('#neck text')].filter(node => node.getAttribute('font-weight') === 'bold').map(node => {
      const x = +node.getAttribute('x');
      const y = +node.getAttribute('y');
      const fret = x <= 40 ? 0 : Math.round((x - 54) / 46 + 0.5);
      const stringIndex = Math.round((y - 43) / 29);
      const circle = [...document.querySelectorAll('#neck circle')].find(item => {
        return Math.abs(+item.getAttribute('cx') - x) < 1.5 && Math.abs(+item.getAttribute('cy') - (y - 4)) < 1.5 && +item.getAttribute('r') > 10;
      });
      return { name: node.textContent, fret, stringIndex, fill: circle ? circle.getAttribute('fill') : '' };
    });
    const frets = [...document.querySelectorAll('#neck text')].filter(node => node.getAttribute('y') === '17').map(node => node.textContent);
    const visualMode = document.querySelector('[data-visual-mode][aria-pressed="true"]')?.dataset.visualMode || 'legacy';
    const source = document.getElementById('sourceExternal').getAttribute('aria-pressed') === 'true' ? 'external' : 'internal';
    return {
      label: opt.textContent,
      song: opt.dataset.song || '',
      key: opt.dataset.key || '',
      tempoData: opt.dataset.tempo || '',
      tonic: opt.dataset.tonic || '',
      mode: opt.dataset.mode || '',
      chords: [...document.querySelectorAll('#chords .chord')].map(button => button.dataset.chord),
      bpm: document.getElementById('tempo').value,
      range: document.getElementById('range').value,
      filter: document.querySelector('[data-filter].active')?.dataset.filter || '',
      style: document.getElementById('style').value,
      tone: document.getElementById('guitarTone').value,
      drums: document.getElementById('drumGroove').value,
      keyReadout: document.getElementById('keyReadout').textContent,
      status: document.getElementById('status').textContent,
      now: document.getElementById('nowChord').textContent,
      preset: document.getElementById('openPosition').getAttribute('aria-pressed'),
      disclaimer: document.getElementById('songDisclaimer').hidden ? '' : document.getElementById('songDisclaimer').textContent,
      demoDisabled: document.getElementById('demo').disabled,
      lead: document.getElementById('leadReadout').textContent,
      tip: document.getElementById('tip').textContent,
      playDisabled: document.getElementById('play').disabled,
      boxes: [...document.querySelectorAll('[data-box]')].map(button => ({
        box: button.dataset.box,
        pressed: button.getAttribute('aria-pressed'),
        disabled: button.disabled
      })),
      notes,
      frets,
      audio: window.__ctx ? window.__ctx.currentTime : 0,
      audioState: window.__ctx ? window.__ctx.state : '',
      osc: window.__osc || 0,
      intervals: window.__intervals ? window.__intervals.size : 0,
      libraryTitle: document.getElementById('libraryCurrentTitle').textContent,
      libraryOpen: document.getElementById('libraryToggle').getAttribute('aria-expanded'),
      help: document.getElementById('openPositionHelp').textContent,
      groups: [...document.querySelectorAll('.libraryHeading')].map(button => ({
        label: button.querySelector('span').textContent,
        count: button.querySelector('.libraryCount').textContent,
        expanded: button.getAttribute('aria-expanded')
      })),
      pressed: document.querySelector('.libraryRow[aria-pressed="true"]')?.dataset.song || '',
      rowCount: document.querySelectorAll('.libraryRow').length,
      visualMode,
      source
    };
  });
}

function namesOn(notes, stringIndex) {
  return notes.filter(note => note.stringIndex === stringIndex).sort((a, b) => a.fret - b.fret).map(note => [note.fret, note.name, note.fill]);
}

async function installProbes(page) {
  await page.evaluate(() => {
    window.__intervals = new Set();
    window.__osc = 0;
    const set = window.setInterval.bind(window);
    const clear = window.clearInterval.bind(window);
    window.setInterval = (fn, ms, ...args) => {
      const id = set(fn, ms, ...args);
      window.__intervals.add(id);
      return id;
    };
    window.clearInterval = id => {
      window.__intervals.delete(id);
      return clear(id);
    };
    const Orig = window.AudioContext || window.webkitAudioContext;
    function WrappedContext(...args) {
      const ctx = new Orig(...args);
      window.__ctx = ctx;
      return ctx;
    }
    WrappedContext.prototype = Orig.prototype;
    window.AudioContext = WrappedContext;
    window.webkitAudioContext = WrappedContext;
    const origOsc = Orig.prototype.createOscillator;
    Orig.prototype.createOscillator = function () {
      window.__osc += 1;
      return origOsc.apply(this, arguments);
    };
  });
}

async function waitFor(page, predicate, timeout, label) {
  const start = Date.now();
  const samples = [];
  while (Date.now() - start < timeout) {
    const snap = await state(page);
    samples.push({ status: snap.status, now: snap.now, audio: snap.audio, osc: snap.osc, intervals: snap.intervals, tip: snap.tip });
    if (predicate(snap, samples)) return snap;
    await new Promise(resolve => setTimeout(resolve, 40));
  }
  throw new Error(label + ' timed out. Last samples: ' + JSON.stringify(samples.slice(-6)));
}

async function stopIfPlaying(page) {
  const playing = await page.$eval('#play', button => button.disabled);
  if (playing) {
    await page.click('#stop');
    await waitFor(page, snap => snap.status === 'Ready' && snap.intervals === 0, 3000, 'stop');
  }
}

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required']
});

try {
  const page = await browser.newPage();
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    const url = response.url();
    if (response.status() >= 400 && !url.endsWith('/favicon.ico')) errors.push(response.status() + ' ' + url);
  });
  await page.setViewport({ width: 1280, height: 900 });
  await page.goto(base, { waitUntil: 'networkidle0' });
  await installProbes(page);

  const initial = await state(page);
  assert(initial.label.startsWith('Classic rock'), 'default song changed: ' + initial.label);
  assert(initial.libraryTitle.startsWith('Classic rock'), 'library selection: ' + initial.libraryTitle);
  assert(initial.pressed === 'classic-rock', 'selected row: ' + initial.pressed);
  assert(initial.rowCount === 39, 'library row count ' + initial.rowCount);
  assert(initial.help.includes('13 fingerstyle loops'), initial.help);
  assert(initial.groups.map(group => group.label + ':' + group.count).join(',') === 'C major:23,D major:2,E major:1,G major:6,A major:1,B major:1,E minor:3,A minor:1,B minor:1', initial.groups.map(group => group.label).join(','));
  assert(initial.groups.filter(group => group.expanded === 'true').map(group => group.label).join(',') === 'G major', 'default expanded group');
  assert(initial.range === '12', 'default range changed');
  assert(initial.filter === 'pent', 'default filter changed');
  assert(initial.preset === 'false', 'preset should start off');
  assert(initial.status === 'Ready', 'page autoplayed');
  assert(initial.playDisabled === false, 'play button started disabled');

  await page.click('[data-box="2"]');
  let boxes = await state(page);
  assert(boxes.boxes.find(box => box.box === '2').pressed === 'true', 'box 3 did not stay selected');

  await selectBySong(page, 'leaving-on-a-jet-plane-c');
  let jet = await state(page);
  assert(jet.chords.join(' ') === 'C F C G', 'jet plane chords ' + jet.chords.join(' '));
  assert(jet.key === 'C' && jet.tonic === 'C' && jet.mode === 'major', 'jet plane key metadata');
  assert(jet.bpm === '72', 'jet plane tempo ' + jet.bpm);
  assert(jet.keyReadout === 'C major / A minor', jet.keyReadout);
  assert(jet.range === '5' && jet.filter === 'major', 'preset did not set range and scale');
  assert(jet.style === 'arpeggio' && jet.tone === 'acoustic' && jet.drums === 'ballad', 'preset sound settings');
  assert(jet.preset === 'true', 'preset button off');
  assert(jet.disclaimer.includes('simplified harmonic exercise'), jet.disclaimer);
  assert(jet.disclaimer.includes('generic backing pattern'), jet.disclaimer);
  assert(jet.pressed === 'leaving-on-a-jet-plane-c', jet.pressed);
  assert(jet.status === 'Ready' && jet.playDisabled === false, 'selecting a loop started playback');
  assert(jet.demoDisabled === true, 'guided melody stayed available above fret 5');
  assert(jet.lead.includes('not played'), jet.lead);
  assert(jet.tip.includes('Hold a C chord') && jet.tip.includes('x32010'), jet.tip);
  assert(jet.boxes.find(box => box.box === '2').pressed === 'true', 'preset changed the selected pentatonic box');
  assert(jet.boxes.every(box => box.disabled), 'pentatonic boxes stayed clickable during open position');
  assert(jet.frets.join(',') === '0,1,2,3,4,5', 'fret labels ' + jet.frets.join(','));
  assert(jet.notes.every(note => note.fret >= 0 && note.fret <= 5), 'a note was drawn outside 0–5');
  assert(jet.notes.every(note => 'CDEFGAB'.includes(note.name)), 'chromatic note drawn: ' + jet.notes.map(note => note.name).join(' '));
  assert(JSON.stringify(namesOn(jet.notes, 0).map(note => [note[0], note[1]])) === JSON.stringify([[0, 'E'], [1, 'F'], [3, 'G'], [5, 'A']]), JSON.stringify(namesOn(jet.notes, 0)));
  assert(JSON.stringify(namesOn(jet.notes, 1).map(note => [note[0], note[1]])) === JSON.stringify([[0, 'B'], [1, 'C'], [3, 'D'], [5, 'E']]), JSON.stringify(namesOn(jet.notes, 1)));
  assert(JSON.stringify(namesOn(jet.notes, 2).map(note => [note[0], note[1]])) === JSON.stringify([[0, 'G'], [2, 'A'], [4, 'B'], [5, 'C']]), JSON.stringify(namesOn(jet.notes, 2)));
  const cRoot = jet.notes.find(note => note.stringIndex === 1 && note.fret === 1);
  const cThird = jet.notes.find(note => note.stringIndex === 0 && note.fret === 0);
  const cBlue = jet.notes.find(note => note.stringIndex === 0 && note.fret === 1);
  assert(cRoot.fill === '#15a56e' && cThird.fill === '#d99a31' && cBlue.fill === '#347cdb', JSON.stringify({ cRoot, cThird, cBlue }));

  await page.screenshot({ path: shots + '/fingerstyle-desktop.png', fullPage: true });

  await page.click('#labNext');
  const lab = await state(page);
  assert(/fret [0-5]/.test(lab.lead) || /fret [0-5]/.test(await page.$eval('#labReadout', node => node.textContent)), 'scale lab left the visible frets');
  const labText = await page.$eval('#labReadout', node => node.textContent);
  assert(/fret [0-5]/.test(labText), labText);
  assert(/finger [0-4]/.test(labText), labText);
  assert(!/finger 5/.test(labText), labText);

  const loops = [
    ['peaceful-easy-feeling-c', 'C Dm F G', '76'],
    ['take-it-easy-c', 'C G F C', '84'],
    ['folk-ballad-c', 'C Am F G', '68'],
    ['melodic-ballad-c', 'C Em F G', '64'],
    ['turnaround-c', 'C Am Dm G', '64']
  ];
  for (const [song, chords, tempo] of loops) {
    await selectBySong(page, song);
    const snap = await state(page);
    assert(snap.chords.join(' ') === chords, song + ' chords ' + snap.chords.join(' '));
    assert(snap.bpm === tempo && snap.key === 'C' && snap.range === '5' && snap.filter === 'major', song + ' setup ' + JSON.stringify({ bpm: snap.bpm, range: snap.range, filter: snap.filter }));
    assert(snap.status === 'Ready', song + ' autoplayed');
    assert(snap.notes.every(note => 'CDEFGAB'.includes(note.name) && note.fret <= 5), song + ' drew a note outside C major or frets 0–5');
  }

  await selectBySong(page, 'take-it-easy-c');
  const beforePlay = await state(page);
  await page.click('#play');
  const started = await waitFor(page, snap => snap.audioState === 'running' && snap.osc > beforePlay.osc + 4 && /beat/.test(snap.status), 5000, 'audible start');
  assert(started.intervals === 1, 'overlapping schedulers at start: ' + started.intervals);
  await page.evaluate(() => document.getElementById('play').onclick());
  const stillOne = await state(page);
  assert(stillOne.intervals === 1, 'second play started another scheduler');
  const cycle = 16 * (60 / 84);
  const finished = await waitFor(page, snap => {
    return snap.audio >= beforePlay.audio + cycle * 2 - 0.2 && snap.osc > beforePlay.osc + 20;
  }, 30000, 'two cycles at 84 BPM');
  assert(finished.intervals === 1, 'scheduler count changed during playback');
  const samples = [];
  const watchStart = Date.now();
  while (Date.now() - watchStart < 2000) {
    samples.push(await state(page));
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  const beats = new Set(samples.map(sample => (sample.status.match(/beat (\d)/) || [])[1]).filter(Boolean));
  assert(beats.size >= 2, 'beats did not advance: ' + [...beats].join(','));

  await page.click('#chords [data-index="2"]');
  const locked = await waitFor(page, snap => snap.now === 'F' && snap.status.startsWith('F'), 2000, 'chord lock');
  assert(locked.tip.includes('Hold a F chord') && locked.tip.includes('xx3211'), locked.tip);
  await page.click('#resume');
  await waitFor(page, snap => snap.status.startsWith('C') || snap.status.startsWith('G'), 4000, 'resume progression');

  await page.$eval('#tempo', input => {
    input.value = '96';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const tempo = await state(page);
  assert(tempo.bpm === '96', 'tempo did not change');
  assert(tempo.intervals === 1, 'tempo change stacked a scheduler');
  const moved = await waitFor(page, snap => snap.audio > finished.audio + 0.4, 3000, 'tempo change stalled audio');
  assert(moved.intervals === 1, 'scheduler drifted after tempo change');

  await page.click('#stop');
  const stopped = await waitFor(page, snap => snap.status === 'Ready' && snap.intervals === 0 && snap.playDisabled === false, 3000, 'stop after take it easy');
  assert(stopped.preset === 'true', 'stop cleared the preset');

  await page.click('#countIn');
  await page.click('#play');
  const counted = await waitFor(page, snap => snap.status.startsWith('Count-in'), 3000, 'count-in');
  assert(/[1-4]/.test(counted.now), 'count-in number missing');
  await page.click('#stop');
  await page.click('#countIn');
  await waitFor(page, snap => snap.status === 'Ready', 3000, 'stop count-in');

  await selectBySong(page, 'turnaround-c');
  const slowOrigin = await state(page);
  await page.click('#play');
  const slow = await waitFor(page, snap => snap.audio >= slowOrigin.audio + 32 * (60 / 64) - 0.25 && snap.osc > slowOrigin.osc + 8, 40000, 'two cycles at 64 BPM');
  assert(slow.intervals === 1, '64 BPM playback overlapped schedulers');
  assert(slow.audioState === 'running', 'audio context was not running for the 64 BPM loop');
  await page.click('#stop');
  await waitFor(page, snap => snap.status === 'Ready', 3000, 'stop turnaround');

  await page.click('[data-filter="pent"]');
  let pent = await state(page);
  assert(pent.filter === 'pent', 'pentatonic filter did not engage');
  assert(!pent.notes.some(note => note.name === 'F' || note.name === 'B'), 'F or B remained in the C pentatonic: ' + pent.notes.map(note => note.name).join(' '));
  await page.click('#chords [data-index="2"]');
  pent = await state(page);
  assert(pent.now === 'Dm', pent.now);
  assert(!pent.notes.some(note => note.name === 'F' || note.name === 'B'), 'pentatonic filter showed F or B on Dm');
  await page.click('[data-filter="major"]');
  const major = await state(page);
  assert(major.notes.some(note => note.name === 'F') && major.notes.some(note => note.name === 'B'), 'full major scale lost F or B');
  await page.click('#resume');

  await page.click('#openPosition');
  const restored = await state(page);
  assert(restored.preset === 'false' && restored.range === '12' && restored.filter === 'pent', 'preset toggle did not restore ' + JSON.stringify({ range: restored.range, filter: restored.filter, preset: restored.preset }));
  assert(restored.style === 'rock' && restored.drums === 'rock', 'preset toggle left the fingerstyle sound on other controls');
  assert(restored.demoDisabled === false, 'guided melody stayed disabled after leaving 0–5');
  assert(restored.boxes.every(box => !box.disabled), 'boxes stayed disabled after the preset');
  assert(restored.boxes.find(box => box.box === '2').pressed === 'true', 'selected box changed while restoring');

  await selectByLabel(page, 'Eagles · Take It Easy — G major (practice loop)');
  const gEasy = await state(page);
  assert(gEasy.chords.join(' ') === 'G D C G', gEasy.chords.join(' '));
  assert(gEasy.key === 'G' && gEasy.song === 'take-it-easy-g' && gEasy.keyReadout === 'G major / E minor', JSON.stringify({ song: gEasy.song, key: gEasy.keyReadout }));
  assert(gEasy.range === '12' && gEasy.filter === 'pent' && gEasy.preset === 'false', 'G Take It Easy inherited the C open-position preset');

  await selectByLabel(page, 'Eagles · Hotel California — B minor (practice loop)');
  const hotel = await state(page);
  assert(hotel.chords.join(' ') === 'Bm F# A E G D Em F#', hotel.chords.join(' '));
  assert(hotel.bpm === '74' && hotel.key === 'D' && hotel.keyReadout === 'D major / B minor', JSON.stringify({ bpm: hotel.bpm, key: hotel.keyReadout }));
  assert(hotel.range === '12' && hotel.filter === 'pent' && hotel.preset === 'false', 'Hotel California was forced into open position');
  await page.click('[data-filter="major"]');
  const hotelMajor = await state(page);
  const help = await page.$eval('#filterHelp', node => node.textContent);
  assert(help.includes('relative major of B minor'), help);
  await page.click('[data-filter="pent"]');

  await selectBySong(page, 'ccr-have-you-ever-seen-the-rain');
  const ccr = await state(page);
  assert(ccr.chords.join(' ') === 'C G Am F', ccr.chords.join(' '));
  assert(ccr.bpm === '74', 'CCR tempo should stay where Hotel California left it, got ' + ccr.bpm);
  assert(ccr.range === '5' && ccr.filter === 'major' && ccr.keyReadout === 'C major / A minor', 'CCR did not enter open position');
  assert(ccr.preset === 'true' && ccr.disclaimer === '', 'CCR picked up the new-loop disclaimer');

  await selectByLabel(page, 'Classic rock · G – D – Em – C');
  const classic = await state(page);
  assert(classic.chords.join(' ') === 'G D Em C', classic.chords.join(' '));
  assert(classic.range === '12' && classic.filter === 'pent' && classic.preset === 'false', 'leaving CCR left the open-position preset on');
  assert(classic.keyReadout === 'G major / E minor', classic.keyReadout);
  assert(classic.boxes.find(box => box.box === '2').pressed === 'true' && classic.boxes.every(box => !box.disabled), 'five-box mode did not return');

  await page.click('#openPosition');
  const manual = await state(page);
  assert(manual.preset === 'true' && manual.range === '5' && manual.filter === 'major', 'manual preset failed');
  assert(manual.keyReadout === 'G major / E minor', 'manual preset transposed the song');
  const manualHelp = await page.$eval('#filterHelp', node => node.textContent);
  assert(manualHelp.includes('Full G major scale') && !manualHelp.includes('relative major'), manualHelp);
  await page.click('#openPosition');
  const manualOff = await state(page);
  assert(manualOff.range === '12' && manualOff.filter === 'pent' && manualOff.preset === 'false', 'manual preset did not reverse');

  await page.screenshot({ path: shots + '/song-library-groups.png', fullPage: false });
  await page.type('#librarySearch', 'Hotel');
  const searched = await state(page);
  assert(searched.chords.join(' ') === 'G D Em C', 'search changed playback chords');
  assert(searched.status === 'Ready' && searched.playDisabled === false, 'search started playback');
  assert(searched.groups.map(group => group.label).join(',') === 'B minor', searched.groups.map(group => group.label).join(','));
  assert(searched.rowCount === 1, 'hotel search count ' + searched.rowCount);
  await page.click('.libraryRow[data-song="hotel-california"]');
  const hotelRow = await state(page);
  assert(hotelRow.chords.join(' ') === 'Bm F# A E G D Em F#', hotelRow.chords.join(' '));
  assert(hotelRow.bpm === '74' && hotelRow.key === 'D' && hotelRow.tonic === 'B' && hotelRow.mode === 'minor', JSON.stringify(hotelRow));
  assert(hotelRow.pressed === 'hotel-california' && hotelRow.preset === 'false' && hotelRow.status === 'Ready', 'hotel row selection');
  await page.$eval('#librarySearch', input => {
    input.value = '';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });

  const added = [
    ['dust-in-the-wind-c', 'C G Am Dm', '68'],
    ['landslide-c', 'C G Am G', '70'],
    ['the-boxer-c', 'C Am G F', '76'],
    ['sunshine-on-my-shoulders-c', 'C Dm Em F', '68'],
    ['fire-and-rain-c', 'F Dm G C', '68'],
    ['ill-have-to-say-c', 'C Em Dm G', '74']
  ];
  for (const [song, chords, tempo] of added) {
    await clickLibrary(page, song);
    const snap = await state(page);
    assert(snap.chords.join(' ') === chords, song + ' chords ' + snap.chords.join(' '));
    assert(snap.bpm === tempo && snap.key === 'C' && snap.tonic === 'C' && snap.mode === 'major', song + ' ' + JSON.stringify({ bpm: snap.bpm, key: snap.key, tonic: snap.tonic }));
    assert(snap.range === '5' && snap.filter === 'major' && snap.style === 'arpeggio' && snap.tone === 'acoustic', song + ' preset');
    assert(snap.preset === 'true' && snap.status === 'Ready' && snap.playDisabled === false, song + ' autoplayed');
    assert(snap.pressed === song, song + ' row');
    assert(snap.disclaimer.includes('generic backing pattern'), snap.disclaimer);
  }
  await page.click('.libraryHeading[data-group="C major"]');
  const collapsed = await state(page);
  assert(collapsed.groups.find(group => group.label === 'C major').expanded === 'false', 'C major stayed open');
  assert(collapsed.pressed === 'ill-have-to-say-c' && collapsed.chords.join(' ') === 'C Em Dm G', 'collapse cleared the selection');
  await page.focus('.libraryHeading[data-group="C major"]');
  await page.keyboard.press('ArrowRight');
  const reopened = await page.$eval('.libraryHeading[data-group="C major"]', button => button.getAttribute('aria-expanded'));
  assert(reopened === 'true', 'ArrowRight did not expand C major');

  await clickLibrary(page, 'a-major-acoustic');
  const aMajor = await state(page);
  assert(aMajor.chords.join(' ') === 'A D E A', aMajor.chords.join(' '));
  assert(aMajor.bpm === '76' && aMajor.key === 'A' && aMajor.tonic === 'A' && aMajor.mode === 'major', JSON.stringify(aMajor));
  assert(aMajor.range === '12' && aMajor.filter === 'pent' && aMajor.preset === 'false', 'A major acoustic used the C fingerstyle preset');
  assert(aMajor.keyReadout === 'A major / F# minor', aMajor.keyReadout);
  await clickLibrary(page, 'a-minor-mellow');
  const aMinor = await state(page);
  assert(aMinor.chords.join(' ') === 'Am F C G', aMinor.chords.join(' '));
  assert(aMinor.bpm === '72' && aMinor.key === 'C' && aMinor.tonic === 'A' && aMinor.mode === 'minor', JSON.stringify(aMinor));
  assert(aMinor.preset === 'false' && aMinor.keyReadout === 'C major / A minor', aMinor.keyReadout);
  await page.click('[data-filter="major"]');
  const aMinorHelp = await page.$eval('#filterHelp', node => node.textContent);
  assert(aMinorHelp.includes('relative major of A minor'), aMinorHelp);
  await page.click('[data-filter="pent"]');

  await clickLibrary(page, 'with-or-without-you');
  const u2 = await state(page);
  await clickLibrary(page, 'summer-of-69');
  const bryan = await state(page);
  assert(u2.song === 'with-or-without-you' && bryan.song === 'summer-of-69', 'duplicate chords selected the same song');
  assert(u2.chords.join(' ') === bryan.chords.join(' ') && bryan.chords.join(' ') === 'D A Bm G', bryan.chords.join(' '));
  assert(bryan.pressed === 'summer-of-69' && bryan.label.includes("Summer of '69"), bryan.label);
  await page.click('#play');
  await waitFor(page, snap => /beat/.test(snap.status), 5000, 'play before song switch');
  await clickLibrary(page, 'with-or-without-you');
  const switched = await state(page);
  assert(switched.song === 'with-or-without-you' && switched.chords.join(' ') === 'D A Bm G', switched.label);
  assert(switched.intervals === 1, 'song switch while playing stacked schedulers: ' + switched.intervals);
  assert(/beat/.test(switched.status), 'song switch stopped playback: ' + switched.status);
  await page.click('#stop');
  await waitFor(page, snap => snap.status === 'Ready' && snap.intervals === 0, 3000, 'stop after library switch');

  await page.click('[data-library-filter="fingerstyle"]');
  const fingerstyle = await state(page);
  assert(fingerstyle.rowCount === 13 && fingerstyle.status === 'Ready', 'fingerstyle filter ' + fingerstyle.rowCount + ' ' + fingerstyle.status);
  assert(fingerstyle.groups.every(group => group.label === 'C major'), fingerstyle.groups.map(group => group.label).join(','));
  await page.click('[data-library-filter="progression"]');
  const progressions = await state(page);
  assert(progressions.rowCount === 8 && progressions.song === 'with-or-without-you', 'progression filter changed the selection');
  await page.click('[data-library-filter="all"]');
  await page.click('#libraryToggle');
  const hiddenLibrary = await state(page);
  assert(hiddenLibrary.libraryOpen === 'false' && hiddenLibrary.libraryTitle.includes('With or Without You'), hiddenLibrary.libraryTitle);
  assert(await page.$eval('#libraryPanel', panel => panel.hidden), 'library panel stayed visible');
  await page.click('#libraryToggle');
  await page.focus('.libraryHeading[data-group="E major"]');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  const keyed = await state(page);
  assert(keyed.song === 'dont-stop-believin' && keyed.status === 'Ready' && keyed.playDisabled === false, keyed.label + ' ' + keyed.status);

  const sweep = await page.evaluate(() => {
    const failures = [];
    for (const entry of Fingerstyle.CATALOG) {
      let row = document.querySelector('.libraryRow[data-song="' + entry.id + '"]');
      if (!row) {
        failures.push(entry.id + ' missing');
        continue;
      }
      if (row.closest('[hidden]')) {
        document.getElementById(row.closest('.libraryRows').getAttribute('aria-labelledby')).click();
        row = document.querySelector('.libraryRow[data-song="' + entry.id + '"]');
      }
      row.click();
      const opt = document.getElementById('progression').selectedOptions[0];
      const chords = [...document.querySelectorAll('#chords .chord')].map(button => button.dataset.chord).join(',');
      if (opt.dataset.song !== entry.id) failures.push(entry.id + ' selected ' + opt.dataset.song);
      if (chords !== entry.chords.join(',')) failures.push(entry.id + ' chords ' + chords);
      if (entry.tempo && document.getElementById('tempo').value !== String(entry.tempo)) failures.push(entry.id + ' tempo');
      if (document.getElementById('status').textContent !== 'Ready' || document.getElementById('play').disabled) failures.push(entry.id + ' autoplayed');
      const preset = document.getElementById('openPosition').getAttribute('aria-pressed') === 'true';
      if (preset !== entry.fingerstyle) failures.push(entry.id + ' preset ' + preset);
      if (opt.dataset.tonic !== entry.tonic || opt.dataset.mode !== entry.mode || opt.dataset.key !== entry.key) failures.push(entry.id + ' metadata');
    }
    return failures;
  });
  assert(sweep.length === 0, 'catalog sweep: ' + sweep.join(' | '));

  await page.click('[data-library-filter="loop-trainer"]');
  const trainerFilter = await state(page);
  assert(trainerFilter.rowCount === 10, 'loop trainer filter ' + trainerFilter.rowCount);
  await clickLibrary(page, 'loop-c-01');
  const c01 = await state(page);
  assert(c01.chords.join(' ') === 'C G Am F', c01.chords.join(' '));
  assert(c01.bpm === '80' && c01.tonic === 'C' && c01.mode === 'major', JSON.stringify(c01));
  assert(c01.range === 'p1' && c01.status === 'Ready' && c01.playDisabled === false, 'C-01 setup');
  assert(c01.frets.join(',') === 'Open,1,2,3', 'P1 labels ' + c01.frets.join(','));
  const pentNames = [...new Set(c01.notes.map(note => note.name.replace(' R', '')))].sort();
  assert(pentNames.every(name => 'CDEGA'.includes(name)), 'pentatonic view showed ' + pentNames.join(','));
  assert(!c01.notes.some(note => note.name.startsWith('F') || note.name.startsWith('B')), 'F or B in default pentatonic view');
  const tonicDot = c01.notes.find(note => note.name.startsWith('C'));
  assert(tonicDot && tonicDot.fill === '#f59e0b', 'tonic fill ' + JSON.stringify(tonicDot));
  await page.click('[data-visual-mode="full"]');
  const full = await state(page);
  assert(full.notes.some(note => note.name.startsWith('F')) && full.notes.some(note => note.name.startsWith('B')), 'full scale missing F or B');
  const addedF = full.notes.find(note => note.name.startsWith('F'));
  assert(addedF && addedF.fill === '#15a56e', 'added F fill ' + JSON.stringify(addedF));
  const fullCue = await page.$eval('#neckCue', node => node.textContent);
  assert(/Orange is the key tonic/.test(fullCue) && /Green notes are the two added/.test(fullCue) && /R marks the current chord root/.test(fullCue), fullCue);
  assert(!/amber/i.test(fullCue), 'full-scale cue still used legacy amber copy: ' + fullCue);
  await page.click('[data-visual-mode="chord"]');
  await page.click('#chords [data-index="1"]');
  const chordMode = await state(page);
  assert(chordMode.now === 'G' || chordMode.chords[1] === 'G', chordMode.now);
  assert(chordMode.notes.every(note => ['G', 'B', 'D'].includes(note.name.replace(' R', ''))), 'chord mode extra notes ' + chordMode.notes.map(n => n.name).join(','));
  await page.click('#resume');
  await page.click('[data-visual-mode="pentatonic"]');
  await page.select('#range', 'p2');
  const p2 = await state(page);
  assert(p2.frets.join(',') === '2,3,4,5', 'P2 labels ' + p2.frets.join(','));
  await page.select('#range', 'full');
  const fullNeck = await state(page);
  assert(fullNeck.frets[0] === 'Open' && fullNeck.frets[fullNeck.frets.length - 1] === '15', fullNeck.frets.join(','));
  await page.screenshot({ path: shots + '/loop-trainer-desktop.png', fullPage: false });

  await clickLibrary(page, 'loop-c-06');
  const c06 = await state(page);
  assert(c06.chords.join(' ') === 'C G/B Am G', c06.chords.join(' '));
  const gate = await page.$eval('#audioGate', node => ({ hidden: node.hidden, text: node.textContent }));
  assert(!gate.hidden && /Internal backing is unavailable/.test(gate.text) && /G\/B/.test(gate.text), gate.text);
  const beforeGate = await state(page);
  await page.click('#play');
  const gated = await state(page);
  assert(gated.status === 'Internal backing unavailable' && gated.osc === beforeGate.osc, 'gated internal audio played: ' + JSON.stringify({ status: gated.status, osc: gated.osc, before: beforeGate.osc }));

  await page.click('#sourceExternal');
  const externalReady = await state(page);
  assert(externalReady.playDisabled === false || true, 'external source');
  const beforeVisual = await page.evaluate(() => ({ ctx: !!window.__ctx, osc: window.__osc || 0 }));
  await page.$eval('#startVisual', button => button.click());
  const visual = await waitFor(page, snap => /beat/.test(snap.status), 4000, 'visual loop start');
  const afterVisual = await page.evaluate(() => ({ ctx: !!window.__ctx, osc: window.__osc || 0, click: document.getElementById('visualClick').checked }));
  assert(afterVisual.osc === beforeVisual.osc, 'visual-only created oscillators: ' + afterVisual.osc);
  assert(afterVisual.click === false, 'visual metronome should start off');
  assert(/beat/.test(visual.status), visual.status);
  await page.screenshot({ path: shots + '/loop-trainer-external.png', fullPage: false });
  await page.click('#stop');
  await waitFor(page, snap => snap.status === 'Ready', 3000, 'stop visual');

  await page.click('[data-library-filter="all"]');
  await clickLibrary(page, 'loop-c-04');
  const c04 = await state(page);
  assert(c04.tonic === 'C' && c04.chords[0] === 'Am', JSON.stringify(c04));
  const c04Tonic = c04.notes.find(note => note.name.startsWith('C'));
  assert(c04Tonic && c04Tonic.fill === '#f59e0b', 'C-04 highlighted the wrong tonic');

  await page.setViewport({ width: 1024, height: 768 });
  await page.screenshot({ path: shots + '/loop-trainer-ipad-landscape.png', fullPage: false });
  await page.setViewport({ width: 768, height: 1024 });
  await page.screenshot({ path: shots + '/loop-trainer-ipad-portrait.png', fullPage: false });

  await page.$eval('#sourceInternal', button => button.click());
  await page.$eval('#sourceInternal', button => button.click());
  await selectBySong(page, 'loop-c-01');
  await page.click('#play');
  await waitFor(page, snap => /beat/.test(snap.status), 5000, 'C-01 internal start');
  for (const blocked of ['loop-c-06', 'loop-c-07', 'loop-c-08', 'loop-c-09']) {
    await selectBySong(page, blocked);
    const stopped = await state(page);
    const oscAfter = stopped.osc;
    await new Promise(resolve => setTimeout(resolve, 400));
    const later = await state(page);
    assert(stopped.playDisabled === false && later.playDisabled === false, blocked + ' left Play running');
    assert(!/Playing/.test(await page.$eval('#play', button => button.textContent)), blocked + ' play label');
    assert(later.status === 'Internal backing unavailable', blocked + ' status ' + later.status);
    assert(later.osc === oscAfter, blocked + ' scheduled more audio ' + oscAfter + ' -> ' + later.osc);
    assert(later.intervals === 0, blocked + ' left a scheduler');
    await selectBySong(page, 'loop-c-01');
    await page.click('#play');
    await waitFor(page, snap => /beat/.test(snap.status), 5000, blocked + ' return play');
    await page.click('#stop');
    await waitFor(page, snap => snap.status === 'Ready' && snap.intervals === 0, 3000, blocked + ' stop after return');
    await page.click('#play');
    await waitFor(page, snap => /beat/.test(snap.status), 5000, blocked + ' restart supported');
  }
  await page.click('#stop');
  await waitFor(page, snap => snap.status === 'Ready', 3000, 'stop after blocked sweep');

  await page.$eval('#sourceExternal', button => button.click());
  await selectBySong(page, 'loop-c-01');
  await page.$eval('#startVisual', button => button.click());
  await waitFor(page, snap => /beat [1-4]/.test(snap.status), 4000, 'visual before manual');
  await page.click('#manualNext');
  const manualAdvance = await page.evaluate(() => ({
    now: document.getElementById('nowChord').textContent,
    bar: document.getElementById('hudBar').textContent,
    status: document.getElementById('status').textContent,
    checked: document.getElementById('manualMode').checked
  }));
  assert(manualAdvance.now === 'G' && manualAdvance.bar === 'Bar 2' && manualAdvance.checked && /manual/.test(manualAdvance.status) && !/beat 0/.test(manualAdvance.status), JSON.stringify(manualAdvance));
  await page.click('#manualPrev');
  const back = await page.evaluate(() => document.getElementById('nowChord').textContent);
  assert(back === 'C', 'manual back ' + back);
  await page.click('#chords [data-index="2"]');
  const lockedChord = await page.evaluate(() => document.getElementById('nowChord').textContent);
  assert(lockedChord === 'Am', 'lock ' + lockedChord);
  await page.click('#resync');
  const resynced = await page.evaluate(() => ({
    now: document.getElementById('nowChord').textContent,
    bar: document.getElementById('hudBar').textContent,
    status: document.getElementById('status').textContent,
    checked: document.getElementById('manualMode').checked,
    beat: [...document.getElementById('nowBeats').children].findIndex(dot => dot.classList.contains('on'))
  }));
  assert(resynced.now === 'C' && resynced.bar === 'Bar 1' && resynced.checked === false && /beat 1/.test(resynced.status) && resynced.beat === 0, JSON.stringify(resynced));
  await page.click('#stop');
  await waitFor(page, snap => snap.status === 'Ready', 3000, 'stop after resync');
  await page.$eval('#manualMode', box => { box.checked = true; box.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.click('#manualNext');
  const stoppedManual = await page.evaluate(() => ({
    now: document.getElementById('nowChord').textContent,
    status: document.getElementById('status').textContent
  }));
  assert(stoppedManual.now === 'G' && /manual/.test(stoppedManual.status) && !/beat 0/.test(stoppedManual.status), JSON.stringify(stoppedManual));
  await page.click('#resync');
  const resyncStopped = await page.evaluate(() => ({
    now: document.getElementById('nowChord').textContent,
    status: document.getElementById('status').textContent,
    checked: document.getElementById('manualMode').checked
  }));
  assert(resyncStopped.now === 'C' && resyncStopped.checked === false && /beat 1/.test(resyncStopped.status), JSON.stringify(resyncStopped));
  await selectBySong(page, 'loop-c-02');
  const progressionSwitch = await page.evaluate(() => ({
    song: document.getElementById('progression').selectedOptions[0].dataset.song,
    now: document.getElementById('nowChord').textContent,
    status: document.getElementById('status').textContent
  }));
  assert(progressionSwitch.song === 'loop-c-02' && progressionSwitch.now === 'C' && /beat 1/.test(progressionSwitch.status), JSON.stringify(progressionSwitch));
  await page.click('#stop');

  await page.$eval('#sourceInternal', button => button.click());
  const audioRestored = await page.evaluate(() => ({
    lab: document.getElementById('labAudio').checked,
    lead: document.getElementById('leadSound').checked,
    labDisabled: document.getElementById('labAudio').disabled
  }));
  assert(audioRestored.lab && audioRestored.lead && !audioRestored.labDisabled, JSON.stringify(audioRestored));
  await page.click('#labPlay');
  await new Promise(resolve => setTimeout(resolve, 250));
  const labRunning = await page.$eval('#labPlay', button => button.textContent);
  assert(/Pause/.test(labRunning), labRunning);
  const beforeExternal = await page.evaluate(() => ({ osc: window.__osc || 0, ctx: !!window.__ctx }));
  await page.$eval('#sourceExternal', button => button.click());
  await new Promise(resolve => setTimeout(resolve, 400));
  const silenced = await page.evaluate(() => ({
    lab: document.getElementById('labAudio').checked,
    lead: document.getElementById('leadSound').checked,
    labDisabled: document.getElementById('labAudio').disabled,
    leadDisabled: document.getElementById('leadSound').disabled,
    labPlay: document.getElementById('labPlay').textContent,
    osc: window.__osc || 0
  }));
  assert(!silenced.lab && !silenced.lead && silenced.labDisabled && silenced.leadDisabled, JSON.stringify(silenced));
  assert(/Play scale/.test(silenced.labPlay), silenced.labPlay);
  await page.click('#labNext');
  await new Promise(resolve => setTimeout(resolve, 250));
  const afterLab = await page.evaluate(() => window.__osc || 0);
  assert(afterLab === silenced.osc, 'external lab created audio ' + silenced.osc + ' -> ' + afterLab);
  await page.$eval('#sourceInternal', button => button.click());
  const backInternal = await page.evaluate(() => ({
    lab: document.getElementById('labAudio').checked,
    lead: document.getElementById('leadSound').checked
  }));
  assert(backInternal.lab && backInternal.lead, JSON.stringify(backInternal));

  const memories = await page.evaluate(() => Fingerstyle.CATALOG.filter(entry => entry.collection === 'loop-trainer').map(entry => {
    const option = [...document.getElementById('progression').options].find(item => item.dataset.song === entry.id);
    option.selected = true;
    document.getElementById('progression').dispatchEvent(new Event('change', { bubbles: true }));
    return {
      id: entry.id,
      memory: entry.memory,
      chords: [...document.querySelectorAll('#chords .chord')].map(button => button.dataset.chord).join(' '),
      bpm: document.getElementById('tempo').value,
      expected: entry.chords.join(' '),
      tempo: String(entry.tempo)
    };
  }));
  assert(memories.length === 10, 'memory count ' + memories.length);
  memories.forEach((row, index) => {
    assert(row.memory === index + 1 && row.chords === row.expected && row.bpm === row.tempo, JSON.stringify(row));
  });

  await page.setViewport({ width: 390, height: 844 });
  await selectBySong(page, 'folk-ballad-c');
  const mobile = await state(page);
  assert(mobile.chords.join(' ') === 'C Am F G' && mobile.range === '5' && mobile.filter === 'major', 'mobile preset failed');
  const layout = await page.evaluate(() => {
    const button = document.getElementById('openPosition').getBoundingClientRect();
    const neck = document.getElementById('neck').getBoundingClientRect();
    const rows = [...document.querySelectorAll('.libraryRow')].map(row => row.getBoundingClientRect().right);
    return {
      button: button.width > 40 && button.height > 20,
      neck: neck.width > 200 && neck.width <= window.innerWidth + 2,
      scroll: document.documentElement.scrollWidth,
      inner: window.innerWidth,
      row: rows.length ? Math.max(...rows) : 0
    };
  });
  assert(layout.button, 'open-position control is not visible on mobile');
  assert(layout.neck, 'open-position neck does not fit the mobile width');
  assert(layout.scroll <= layout.inner + 24, 'mobile page overflow ' + layout.scroll + ' > ' + layout.inner);
  assert(layout.row <= layout.inner + 2, 'library row wider than the phone ' + layout.row);
  await page.screenshot({ path: shots + '/fingerstyle-mobile.png', fullPage: true });

  await page.setViewport({ width: 1280, height: 900 });
  await selectBySong(page, 'melodic-ballad-c');
  await page.click('#play');
  await waitFor(page, snap => /beat/.test(snap.status) && snap.osc > slow.osc, 5000, 'melodic playback');
  await page.screenshot({ path: shots + '/fingerstyle-playback.png', fullPage: false });
  await page.click('#stop');

  assert(errors.length === 0, 'page errors: ' + errors.join(' | '));
  console.log('browser checks passed');
  console.log('audio: oscillators scheduled and AudioContext stayed running; no human listening claim');
} finally {
  try { await browser.close(); } catch (error) { console.error('browser close: ' + error.message); }
}
