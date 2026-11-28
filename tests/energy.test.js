import { test } from 'node:test';
import assert from 'node:assert/strict';
import { energyPhases, energyAt, energyCurve, idealBedtime, wakeTarget, todaysWake } from '../src/energy.js';
import { defaultState, addPlan } from '../src/store.js';

const d = (day, h, m = 0) => new Date(2026, 10, day, h, m);
const hm = (x) => `${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}`;

test('energyPhases relative to wake and bedtime', () => {
  const p = energyPhases({ wake: d(28, 7), bedtime: d(28, 23) });
  assert.deepEqual([hm(p.inertia.start), hm(p.inertia.end)], ['07:00', '08:30']);
  assert.deepEqual([hm(p.morningPeak.start), hm(p.morningPeak.end)], ['09:00', '12:00']);
  assert.deepEqual([hm(p.dip.start), hm(p.dip.end)], ['14:00', '16:00']);
  assert.deepEqual([hm(p.eveningPeak.start), hm(p.eveningPeak.end)], ['19:00', '21:00']);
  assert.deepEqual([hm(p.bedWindow.start), hm(p.bedWindow.end)], ['22:00', '23:00']);
});

test('energyPhases with bedtime before wake uses 16 h day', () => {
  const p = energyPhases({ wake: d(28, 14), bedtime: d(28, 6) });
  assert.deepEqual(hm(p.bedWindow.end), '06:00');
  assert.ok(p.bedWindow.end > p.eveningPeak.end && p.eveningPeak.start > p.dip.end);
});

test('energyAt shape and debt', () => {
  const peak = energyAt(3.5, 16, 0);
  const dip = energyAt(8, 16, 0);
  const eve = energyAt(13, 16, 0);
  assert.ok(peak > dip && eve > dip, `${peak} ${dip} ${eve}`);
  assert.ok(energyAt(0.2, 16, 0) < peak);
  assert.ok(energyAt(3.5, 16, 300) < peak);
  for (let h = 0; h <= 20; h += 0.25) {
    const e = energyAt(h, 16, 600);
    assert.ok(e >= 0 && e <= 1 && Number.isFinite(e));
  }
});

test('energyCurve has steps and no NaN for short day', () => {
  const c = energyCurve({ wake: d(28, 7), bedtime: d(28, 8), debtMin: 0 });
  assert.equal(c.length, 97);
  assert.ok(c.every((p) => Number.isFinite(p.e)));
});

test('idealBedtime', () => {
  assert.equal(hm(idealBedtime({ wake: d(29, 6, 30), goalMin: 480, cycleMin: 90, latencyMin: 15 })), '22:45');
});

test('wakeTarget order: weekPlan, remembered, default', () => {
  const s = { ...defaultState(), weekPlan: { 1: '06:00', 2: null }, lastWakeByWeekday: { 2: '06:45', 1: '08:00' } };
  assert.equal(wakeTarget(s, d(30, 12)), '06:00'); // Mo
  assert.equal(wakeTarget(s, new Date(2026, 11, 1, 12)), '06:45'); // Di
  assert.equal(wakeTarget(s, new Date(2026, 11, 2)), '07:00'); // Mi
});

test('todaysWake uses recent plan else target', () => {
  let s = defaultState();
  assert.equal(hm(todaysWake(s, d(28, 12))), '07:00');
  s = addPlan(s, { bedtime: d(27, 23), onset: d(27, 23, 15), wake: d(28, 6, 15), latest: d(28, 7) }, d(27, 23));
  assert.equal(hm(todaysWake(s, d(28, 12))), '06:15');
  assert.equal(hm(todaysWake(s, d(29, 12))), '07:00');
});

test('energyPhases keep order for short wake days (late wake)', () => {
  const p = energyPhases({ wake: d(28, 15, 54), bedtime: d(28, 23, 2) });
  const order = [p.inertia, p.morningPeak, p.dip, p.eveningPeak, p.bedWindow];
  for (let i = 1; i < order.length; i++) assert.ok(order[i].start >= order[i - 1].end, `phase ${i} out of order`);
});
