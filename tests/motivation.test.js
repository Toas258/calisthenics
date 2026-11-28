import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  levelProgress, findRecords, ACHIEVEMENTS, unlockedAchievements, weekStreak,
  CHALLENGES, challengeTarget, challengeStatus, planAdjust, availableChallenges, challengeDoneToday,
} from '../src/motivation.js';
import { getPath } from '../src/exercises.js';
import { defaultState } from '../src/store.js';

const at = (m, d, h = 18) => new Date(2026, m - 1, d, h);
const sess = (date, items, extra = {}) => ({ id: String(+date) + Math.random(), date: date.toISOString(), minutes: 10, items, ...extra });
const push = (levelIdx, sets) => ({ pathId: 'push', levelIdx, sets, hold: false });

test('levelProgress uses the weakest set of the last session at the current level', () => {
  const st = { ...defaultState(), levels: { push: 3 }, sessions: [sess(at(11, 1), [push(3, [12, 9, 10])]), sess(at(11, 3), [push(2, [20])])] };
  const p = levelProgress(st, 'push');
  const goal = getPath('push').levels[3].goal;
  assert.deepEqual([p.value, p.goal, p.missing], [9, goal, goal - 9]);
  assert.ok(p.pct > 0 && p.pct < 1);
  assert.equal(levelProgress(defaultState(), 'push').value, 0);
});

test('findRecords reports a new best set per exercise level, first tries are not records', () => {
  const before = [sess(at(11, 1), [push(3, [10, 8])])];
  const recs = findRecords(before, [push(3, [11, 9]), { pathId: 'legs', levelIdx: 0, sets: [20], hold: false }]);
  assert.deepEqual(recs, [{ pathId: 'push', levelIdx: 3, value: 11, prev: 10 }]);
  assert.deepEqual(findRecords(before, [push(3, [10])]), []);
});

test('achievements unlock from real milestones', () => {
  const ids = (st) => unlockedAchievements(st);
  assert.deepEqual(ids(defaultState()), []);
  const one = { ...defaultState(), sessions: [sess(at(11, 1), [push(3, [10])])] };
  assert.ok(ids(one).includes('first'));
  assert.ok(ids(one).includes('realpush'));
  assert.ok(!ids(one).includes('push100'));
  const many = { ...defaultState(), sessions: Array.from({ length: 11 }, (_, i) => sess(at(11, i + 1), [push(0, [10])])) };
  assert.ok(ids(many).includes('push100'));
  assert.ok(ids(many).includes('five'));
  assert.ok(ids(many).includes('streak7'));
  assert.ok(ACHIEVEMENTS.length >= 15);
  for (const a of ACHIEVEMENTS) assert.ok(a.id && a.name && a.desc && a.icon, a.id);
});

test('weekStreak counts weeks with the goal and a shield saves one missed week', () => {
  const now = at(11, 28); // Samstag
  const weekSessions = (monday, n) => Array.from({ length: n }, (_, i) => sess(new Date(2026, 9, monday + i), [push(0, [5])]));
  // 4 erfüllte Wochen ab Mo 12.10., verpasst ab 9.11., erfüllt ab 16.11., aktuelle Woche zählt noch nicht
  const s = [...weekSessions(12, 3), ...weekSessions(19, 3), ...weekSessions(26, 3), ...weekSessions(33, 3), ...weekSessions(47, 3)];
  const r = weekStreak(s, 3, now);
  assert.equal(r.weeks, 5);
  assert.equal(r.shieldUsed, true);
  // ohne Schild bricht die Serie
  const r2 = weekStreak([...weekSessions(5, 3), ...weekSessions(26, 3)], 3, now);
  assert.equal(r2.weeks, 0);
  assert.equal(weekStreak([], 3, now).weeks, 0);
});

test('challenge targets grow, status follows done days', () => {
  const c = CHALLENGES.find((x) => x.id === 'push30');
  assert.ok(challengeTarget(c, 1) < challengeTarget(c, 30));
  const active = { id: 'push30', start: '2026-11-20', done: ['2026-11-20', '2026-11-21'] };
  const st = challengeStatus(active, at(11, 28));
  assert.equal(st.day, 3);
  assert.equal(st.doneToday, false);
  assert.equal(st.finished, false);
  assert.equal(challengeStatus({ ...active, done: [...active.done, '2026-11-28'] }, at(11, 28)).doneToday, true);
  const full = { id: 'push30', start: '2026-10-01', done: Array.from({ length: 30 }, (_, i) => `d${i}`) };
  assert.equal(challengeStatus(full, at(11, 28)).finished, true);
});

test('planAdjust reacts to how the last workouts felt', () => {
  const r = (rating) => sess(at(11, 1), [push(0, [5])], { rating });
  assert.deepEqual(planAdjust([]), { setDelta: 0, restDelta: 0 });
  assert.deepEqual(planAdjust([r(-1), r(-1)]), { setDelta: 1, restDelta: -15 });
  assert.deepEqual(planAdjust([r(-1)]), { setDelta: 0, restDelta: -15 });
  assert.deepEqual(planAdjust([r(-1), r(1)]), { setDelta: -1, restDelta: 15 });
  assert.deepEqual(planAdjust([r(0), r(undefined)]), { setDelta: 0, restDelta: 0 });
});

test('planAdjust only looks at the latest workout, an old rating expires', () => {
  const r = (rating) => sess(at(11, 1), [push(0, [10])], rating === undefined ? {} : { rating });
  assert.deepEqual(planAdjust([r(1), r(undefined)]), { setDelta: 0, restDelta: 0 });
  assert.deepEqual(planAdjust([r(-1), r(0), r(-1)]), { setDelta: 0, restDelta: -15 });
});

test('hold achievements need a hold level, levels10 needs trained levels', () => {
  const st = (items, levels = {}) => ({ ...defaultState(), levels, sessions: [sess(at(11, 1), items)] });
  const has = (s, id) => unlockedAchievements(s, at(11, 2)).includes(id);
  assert.equal(has(st([{ pathId: 'core', levelIdx: 3, sets: [60], hold: false }]), 'plank60'), false);
  assert.equal(has(st([{ pathId: 'core', levelIdx: 0, sets: [60], hold: true }]), 'plank60'), true);
  assert.equal(has(st([{ pathId: 'hand', levelIdx: 3, sets: [30], hold: false }]), 'handstand'), false);
  assert.equal(has(st([{ pathId: 'hand', levelIdx: 2, sets: [30], hold: true }]), 'handstand'), true);
  assert.equal(has(st([push(0, [5])], { push: 7, legs: 6 }), 'levels10'), false);
});

test('more challenges: short starter week counts any workout, equipment is marked', () => {
  assert.ok(CHALLENGES.length >= 8);
  const starter = CHALLENGES.find((c) => c.kind === 'workout');
  assert.ok(starter && starter.days <= 14);
  assert.equal(challengeTarget(starter, 5), 1);
  assert.equal(CHALLENGES.find((c) => c.pathId === 'pull').needs, 'bar');
  const p100 = CHALLENGES.find((c) => c.id === 'push100');
  assert.equal(challengeTarget(p100, p100.days), 100);
});

test('rowing challenge is hidden when a bar is there, pull-ups need the bar', () => {
  const ids = (s) => availableChallenges(s).map((c) => c.id);
  assert.ok(ids({ bar: false }).includes('row30'));
  assert.ok(!ids({ bar: false }).includes('pull30'));
  assert.ok(!ids({ bar: true }).includes('row30'));
  assert.ok(ids({ bar: true }).includes('pull30'));
});

test('challengeDoneToday adds up all of today, not other days or paths', () => {
  const c = CHALLENGES.find((x) => x.id === 'push30');
  const list = [
    sess(at(11, 27), [push(1, [10])]),
    sess(at(11, 28, 8), [push(1, [6])]),
    sess(at(11, 28, 19), [push(2, [5, 4]), { pathId: 'legs', levelIdx: 0, sets: [30], hold: false }]),
  ];
  assert.equal(challengeDoneToday(list, c, at(11, 28, 21)), 15);
  assert.equal(challengeDoneToday(list, CHALLENGES.find((x) => x.kind === 'workout'), at(11, 28, 21)), 2);
});
