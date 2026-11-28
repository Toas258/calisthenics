import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GOAL_TEMPLATES, goalProgress, goalText, monthChallenge, xpTotal, levelInfo } from '../src/goals.js';
import { defaultState, addGoal, removeGoal, syncGoals, syncMonth, createStore } from '../src/store.js';

const at = (m, d, h = 18) => new Date(2026, m - 1, d, h);
const sess = (date, items) => ({ id: String(+date) + Math.random(), date: date.toISOString(), minutes: 10, items });
const it = (pathId, levelIdx, sets, hold = false) => ({ pathId, levelIdx, sets, hold });
const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };

test('templates are valid goals', () => {
  assert.ok(GOAL_TEMPLATES.length >= 6);
  for (const t of GOAL_TEMPLATES) assert.ok(goalText(t).length > 3, t.id);
});

test('level goal counts trained levels, not hand-picked ones', () => {
  const g = { id: 'g', kind: 'level', pathId: 'pull', level: 3, createdAt: at(11, 1).toISOString() };
  const picked = { ...defaultState(), levels: { pull: 5 } };
  assert.equal(goalProgress(picked, g).done, false);
  const st = { ...defaultState(), sessions: [sess(at(11, 2), [it('pull', 2, [5, 5])])] };
  const p = goalProgress(st, g);
  assert.deepEqual([p.value, p.target, p.done], [3, 4, false]);
  // Eine einzelne Wiederholung reicht nicht: die Stufe zählt erst ab ihrer Mindestzahl.
  st.sessions.push(sess(at(11, 3), [it('pull', 3, [1])]));
  assert.equal(goalProgress(st, g).done, false);
  st.sessions.push(sess(at(11, 4), [it('pull', 3, [3])]));
  assert.equal(goalProgress(st, g).done, true);
});

test('set goal uses the best single set at that level, max tests too', () => {
  const g = { id: 'g', kind: 'set', pathId: 'push', level: 3, target: 20, createdAt: at(11, 1).toISOString() };
  const st = { ...defaultState(), sessions: [sess(at(11, 2), [it('push', 3, [12, 15]), it('push', 2, [30])])] };
  assert.deepEqual([goalProgress(st, g).value, goalProgress(st, g).done], [15, false]);
  st.maxTests = [{ pathId: 'push', levelIdx: 3, value: 21, date: at(11, 3).toISOString() }];
  assert.equal(goalProgress(st, g).done, true);
});

test('total goal only counts after the goal was set', () => {
  const g = { id: 'g', kind: 'total', pathId: 'legs', target: 100, createdAt: at(11, 5).toISOString() };
  const st = { ...defaultState(), sessions: [sess(at(11, 1), [it('legs', 1, [50, 50])]), sess(at(11, 6), [it('legs', 1, [30, 30])])] };
  assert.deepEqual([goalProgress(st, g).value, goalProgress(st, g).pct], [60, 0.6]);
});

test('addGoal, syncGoals marks fresh done goals once, removeGoal deletes', () => {
  let st = addGoal(defaultState(), { kind: 'set', pathId: 'core', level: 0, target: 60, deadline: '2026-12-31' }, at(11, 1));
  assert.equal(st.goals.length, 1);
  assert.equal(addGoal(st, { kind: 'set', pathId: 'nope', level: 0, target: 5 }, at(11, 1)).goals.length, 1);
  st = { ...st, sessions: [sess(at(11, 2), [it('core', 0, [65], true)])] };
  let r = syncGoals(st, at(11, 2));
  assert.equal(r.fresh.length, 1);
  assert.ok(r.state.goals[0].doneAt);
  assert.equal(syncGoals(r.state, at(11, 3)).fresh.length, 0);
  assert.equal(removeGoal(r.state, r.state.goals[0].id).goals.length, 0);
});

test('month challenge grows from last month and is remembered once', () => {
  const none = monthChallenge([], at(11, 10), 3);
  assert.equal(none.target, 12);
  const prev = Array.from({ length: 10 }, (_, i) => sess(at(10, i + 1), [it('push', 0, [5])]));
  const now = Array.from({ length: 12 }, (_, i) => sess(at(11, i + 1), [it('push', 0, [5])]));
  const m = monthChallenge([...prev, ...now], at(11, 20), 3);
  assert.deepEqual([m.key, m.target, m.done, m.finished], ['2026-11', 12, 12, true]);
  let st = { ...defaultState(), sessions: [...prev, ...now] };
  const r = syncMonth(st, at(11, 20));
  assert.equal(r.fresh, true);
  assert.ok(r.state.months['2026-11']);
  assert.equal(syncMonth(r.state, at(11, 21)).fresh, false);
});

test('xp grows with training and levels get harder', () => {
  const st = { ...defaultState(), sessions: [sess(at(11, 1), [it('push', 0, [10, 10]), it('core', 0, [40], true)])] };
  assert.equal(xpTotal(st), 20 + 20 + 20);
  assert.equal(levelInfo(0).level, 1);
  const a = levelInfo(100), b = levelInfo(1000);
  assert.ok(b.level > a.level && a.level >= 2);
  assert.ok(levelInfo(5000).rank !== levelInfo(0).rank);
  assert.ok(a.pct >= 0 && a.pct < 1);
});

test('import keeps good goals and months, drops broken ones', () => {
  const store = createStore(mem());
  const st = store.importJson(JSON.stringify({ version: 1, levels: {}, sessions: [],
    goals: [{ id: 'a', kind: 'set', pathId: 'push', level: 3, target: 20, createdAt: '2026-11-01T10:00:00Z', deadline: '2026-12-31' },
      { id: 'b', kind: 'set', pathId: 'push', level: 99, target: -1, createdAt: 'x' }, { id: 'c', kind: 'weird', pathId: 'push' }],
    months: { '2026-10': '2026-10-30T10:00:00Z', bad: 'x' } }));
  assert.deepEqual(st.goals.map((g) => g.id), ['a']);
  assert.deepEqual(Object.keys(st.months), ['2026-10']);
});
