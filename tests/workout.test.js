import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildWorkout, estimateSec, FOCUS } from '../src/workout.js';
import { availablePaths, getPath } from '../src/exercises.js';

const paths = availablePaths({ bar: false, dips: false });

test('quick 5-minute workout is short and has two exercises', () => {
  const w = buildWorkout({ minutes: 5, focus: 'ganz', paths, levels: {}, day: 0 });
  assert.equal(w.blocks.length, 2);
  assert.equal(w.warmup, false);
  assert.ok(estimateSec(w) <= 5 * 60 + 30, `${estimateSec(w)} s`);
});

test('longer workouts fit their time and use more exercises', () => {
  for (const minutes of [10, 20, 30]) {
    const w = buildWorkout({ minutes, focus: 'ganz', paths, levels: {}, day: 3 });
    assert.ok(estimateSec(w) <= minutes * 60 + 60, `${minutes}: ${estimateSec(w)} s`);
    assert.ok(estimateSec(w) >= minutes * 60 * 0.6, `${minutes}: ${estimateSec(w)} s`);
    assert.equal(w.warmup, true);
  }
  const a = buildWorkout({ minutes: 10, focus: 'ganz', paths, levels: {}, day: 0 });
  const b = buildWorkout({ minutes: 30, focus: 'ganz', paths, levels: {}, day: 0 });
  assert.ok(b.blocks.length > a.blocks.length);
});

test('10 minutes full body has three exercises and a short warm-up', () => {
  for (const day of [0, 1, 2, 3]) {
    const w = buildWorkout({ minutes: 10, focus: 'ganz', paths, levels: {}, day });
    assert.equal(w.blocks.length, 3, `day ${day}`);
    assert.equal(w.warmupSec, 60);
  }
});

test('focus limits the areas', () => {
  const w = buildWorkout({ minutes: 20, focus: 'unten', paths, levels: {}, day: 1 });
  for (const b of w.blocks) assert.notEqual(getPath(b.pathId).area, 'oben');
  const o = buildWorkout({ minutes: 20, focus: 'oben', paths, levels: {}, day: 1 });
  for (const b of o.blocks) assert.equal(getPath(b.pathId).area, 'oben');
  assert.ok(FOCUS.length >= 3);
});

test('uses the stored level and rotates by day', () => {
  const w = buildWorkout({ minutes: 30, focus: 'ganz', paths, levels: { push: 3 }, day: 0 });
  const push = w.blocks.find((b) => b.pathId === 'push');
  assert.equal(push.levelIdx, 3);
  const d0 = buildWorkout({ minutes: 5, focus: 'ganz', paths, levels: {}, day: 0 }).blocks.map((b) => b.pathId);
  const d1 = buildWorkout({ minutes: 5, focus: 'ganz', paths, levels: {}, day: 1 }).blocks.map((b) => b.pathId);
  assert.notDeepEqual(d0, d1);
});

test('a level beyond the path is clamped', () => {
  const w = buildWorkout({ minutes: 30, focus: 'ganz', paths, levels: { push: 99 }, day: 0 });
  const push = w.blocks.find((b) => b.pathId === 'push');
  assert.equal(push.levelIdx, getPath('push').levels.length - 1);
});

test('adjust adds sets and shortens rests after easy workouts', () => {
  const base = buildWorkout({ minutes: 10, focus: 'ganz', paths, levels: {}, day: 0 });
  const easy = buildWorkout({ minutes: 10, focus: 'ganz', paths, levels: {}, day: 0, adjust: { setDelta: 1, restDelta: -15 } });
  assert.equal(easy.blocks[0].sets, base.blocks[0].sets + 1);
  assert.equal(easy.blocks[0].rest, base.blocks[0].rest - 15);
  const hard = buildWorkout({ minutes: 5, focus: 'ganz', paths, levels: {}, day: 0, adjust: { setDelta: -1, restDelta: 15 } });
  assert.ok(hard.blocks.every((b) => b.sets >= 1));
});

test('a hard rating never drops below 2 sets when the plan has 2, so level-ups stay possible', () => {
  const hard = buildWorkout({ minutes: 10, focus: 'ganz', paths, levels: {}, day: 0, adjust: { setDelta: -1, restDelta: 15 } });
  assert.ok(hard.blocks.every((b) => b.sets >= 2));
});

test('an easy rating does not push the workout past its time', () => {
  for (const minutes of [5, 10, 20, 30]) {
    const w = buildWorkout({ minutes, focus: 'ganz', paths, levels: {}, day: 0, adjust: { setDelta: 1, restDelta: -15 } });
    assert.ok(estimateSec(w) <= minutes * 60 + 30, `${minutes} min: ${estimateSec(w)}`);
  }
});
