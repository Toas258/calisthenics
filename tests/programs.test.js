import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PROGRAMS, availablePrograms, programStatus, programWorkout } from '../src/programs.js';
import { defaultState, startProgram, markProgramDay, stopProgram, createStore } from '../src/store.js';
import { buildWorkout } from '../src/workout.js';
import { availablePaths } from '../src/exercises.js';

const at = (m, d, h = 18) => new Date(2026, m - 1, d, h);
const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };

test('programs are well formed and filtered by equipment', () => {
  assert.ok(PROGRAMS.length >= 5);
  for (const p of PROGRAMS) {
    assert.ok(p.weeks >= 2 && p.perWeek >= 2 && p.days.length >= 1, p.id);
    for (const d of p.days) assert.ok(d.name && [5, 10, 20, 30].includes(d.minutes), p.id);
  }
  assert.ok(!availablePrograms({ bar: false }).some((p) => p.needs === 'bar'));
  assert.ok(availablePrograms({ bar: true }).some((p) => p.needs === 'bar'));
});

test('program status walks through days and weeks, one per day', () => {
  let st = startProgram(defaultState(), 'ppl', at(11, 1));
  const p = PROGRAMS.find((x) => x.id === 'ppl');
  let s = programStatus(st.program, at(11, 1));
  assert.deepEqual([s.week, s.dayIdx, s.done], [1, 0, 0]);
  st = markProgramDay(st, at(11, 1));
  st = markProgramDay(st, at(11, 1)); // zweimal am selben Tag zählt einmal
  s = programStatus(st.program, at(11, 1));
  assert.deepEqual([s.done, s.dayIdx, s.doneToday], [1, 1, true]);
  for (let d = 2; d <= p.perWeek; d++) st = markProgramDay(st, at(11, d + 1));
  assert.equal(programStatus(st.program, at(11, 20)).week, 2);
  for (let d = 0; d < p.weeks * p.perWeek; d++) st = markProgramDay(st, at(12, 1 + d));
  assert.equal(st.program, null);
  assert.equal(st.programsDone.length, 1);
  assert.equal(stopProgram(startProgram(st, 'start4', at(12, 1))).program, null);
});

test('program workout uses its exercises and circuit style, deload in the last week', () => {
  const p = PROGRAMS.find((x) => x.id === 'ppl');
  const o = programWorkout(p, { week: 1, dayIdx: 0 });
  assert.ok(o.only.length >= 2);
  const last = programWorkout(p, { week: p.weeks, dayIdx: 0 });
  assert.ok(last.adjust && last.adjust.setDelta < 0);
  const circ = PROGRAMS.find((x) => x.days.some((d) => d.style === 'circuit'));
  assert.ok(circ);
});

test('buildWorkout can use a fixed list of exercises and a circuit style', () => {
  const paths = availablePaths({ bar: false });
  const w = buildWorkout({ minutes: 20, focus: 'ganz', paths, levels: {}, only: ['pull', 'row', 'push', 'core'], style: 'circuit' });
  assert.deepEqual(w.blocks.map((b) => b.pathId), ['row', 'push', 'core']);
  assert.equal(w.style, 'circuit');
  assert.equal(buildWorkout({ minutes: 10, focus: 'ganz', paths, levels: {} }).style, 'sets');
});

test('import keeps a valid program and drops a broken one', () => {
  const s = createStore(mem());
  const ok = s.importJson(JSON.stringify({ version: 1, levels: {}, sessions: [], program: { id: 'ppl', start: '2026-11-01', done: ['2026-11-01', 'x'] }, programsDone: [{ id: 'start4', finishedAt: '2026-10-01T10:00:00Z' }, { id: 'nope', finishedAt: 'x' }] }));
  assert.deepEqual(ok.program.done, ['2026-11-01']);
  assert.equal(ok.programsDone.length, 1);
  assert.equal(s.importJson(JSON.stringify({ version: 1, levels: {}, sessions: [], program: { id: 'nope' } })).program, null);
});

test('circuit round rest follows the rating adjustment', () => {
  const paths = availablePaths({ bar: false });
  const a = buildWorkout({ minutes: 20, focus: 'ganz', paths, levels: {}, style: 'circuit' });
  const b = buildWorkout({ minutes: 20, focus: 'ganz', paths, levels: {}, style: 'circuit', adjust: { setDelta: 0, restDelta: 15 } });
  assert.equal(b.roundRest, a.roundRest + 15);
});
