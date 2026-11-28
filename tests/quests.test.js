import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dailyQuests, weeklyQuest, questProgress, QUESTS } from '../src/quests.js';
import { defaultState, syncQuests, createStore } from '../src/store.js';
import { xpTotal } from '../src/goals.js';

const at = (m, d, h = 18) => new Date(2026, m - 1, d, h);
const sess = (date, items, minutes = 10, extra = {}) => ({ id: String(+date) + Math.random(), date: date.toISOString(), minutes, items, ...extra });
const it = (pathId, levelIdx, sets, hold = false) => ({ pathId, levelIdx, sets, hold });
const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };

test('three different daily quests, same all day, new tomorrow, equipment respected', () => {
  const a = dailyQuests(at(11, 29, 7), {}), b = dailyQuests(at(11, 29, 22), {});
  assert.equal(a.length, 3);
  assert.equal(new Set(a.map((q) => q.id)).size, 3);
  assert.deepEqual(a.map((q) => q.id), b.map((q) => q.id));
  const days = new Set(Array.from({ length: 10 }, (_, i) => dailyQuests(at(12, i + 1), {}).map((q) => q.id).join()));
  assert.ok(days.size > 3);
  for (let i = 1; i <= 30; i++) assert.ok(dailyQuests(at(12, i), { bar: false }).every((q) => !q.needs));
  assert.ok(QUESTS.length >= 12);
  assert.ok(weeklyQuest(at(11, 29), {}).text);
});

test('quest progress counts only today (or this week)', () => {
  const st = { ...defaultState(), sessions: [
    sess(at(11, 28), [it('push', 1, [20, 20])], 30),
    sess(at(11, 29, 8), [it('push', 1, [12, 10]), it('core', 0, [40], true)], 12, { rating: 0 }),
  ] };
  const now = at(11, 29, 20);
  assert.deepEqual(questProgress(st, { kind: 'reps', pathId: 'push', target: 30 }, now), { value: 22, target: 30, done: false });
  assert.equal(questProgress(st, { kind: 'train', target: 1 }, now).done, true);
  assert.equal(questProgress(st, { kind: 'minutes', target: 10 }, now).value, 12);
  assert.equal(questProgress(st, { kind: 'sets', target: 3 }, now).value, 3);
  assert.equal(questProgress(st, { kind: 'paths', target: 2 }, now).done, true);
  assert.equal(questProgress(st, { kind: 'rate', target: 1 }, now).done, true);
  assert.equal(questProgress(st, { kind: 'sessions', target: 2, weekly: true }, now).value, 2);
});

test('syncQuests rewards each quest once and gives xp', () => {
  const now = at(11, 29, 20);
  const qs = dailyQuests(now, {});
  let st = { ...defaultState(), sessions: [sess(at(11, 29, 8), [it('push', 1, [200]), it('legs', 1, [200]), it('core', 0, [300], true), it('hinge', 0, [200]), it('side', 0, [200], true), it('row', 0, [200]), it('hand', 0, [100])], 40, { rating: 0 })] };
  st.maxTests = [{ pathId: 'push', levelIdx: 1, value: 20, date: now.toISOString() }];
  const before = xpTotal(st);
  const r = syncQuests(st, now);
  assert.ok(r.fresh.length >= 3, qs.map((q) => q.kind).join());
  assert.ok(r.state.quests['2026-11-29'].includes('all'));
  assert.ok(xpTotal(r.state) > before);
  assert.equal(syncQuests(r.state, now).fresh.length, 0);
});

test('import keeps quest history', () => {
  const st = createStore(mem()).importJson(JSON.stringify({ version: 1, levels: {}, sessions: [], quests: { '2026-11-29': ['train', 'all', 5], bad: ['x'] } }));
  assert.deepEqual(st.quests, { '2026-11-29': ['train', 'all'] });
});

test('old quest history is never dropped (points must not shrink)', () => {
  const quests = {};
  for (let i = 0; i < 500; i++) quests[new Date(2024, 0, 1 + i).toISOString().slice(0, 10)] = ['train'];
  const st = createStore(mem()).importJson(JSON.stringify({ version: 1, levels: {}, sessions: [], quests }));
  assert.equal(Object.keys(st.quests).length, 500);
});

test('toggling equipment cannot earn more than 3 daily quests', () => {
  const now = at(11, 29, 20);
  const big = sess(at(11, 29, 8), ['push', 'legs', 'hinge', 'row', 'hand', 'pull', 'dips'].map((p) => it(p, 1, [300])).concat([it('core', 0, [300], true)]), 60, { rating: 0 });
  let st = { ...defaultState(), sessions: [big], maxTests: [{ pathId: 'push', levelIdx: 1, value: 20, date: now.toISOString() }] };
  st = syncQuests(st, now).state;
  st = syncQuests({ ...st, settings: { ...st.settings, bar: true, dips: true } }, now).state;
  const daily = st.quests['2026-11-29'].filter((id) => id !== 'all' && !id.startsWith('w-'));
  assert.ok(daily.length <= 3, daily.join());
});
