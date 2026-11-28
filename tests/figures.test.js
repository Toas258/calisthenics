import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PATHS } from '../src/exercises.js';
import { figureFor, figureSvg, VIEW } from '../src/figures.js';

const POINTS = ['head', 'sh', 'el', 'ha', 'hip', 'kn', 'ft'];

test('every level has a figure with finite points inside the picture', () => {
  for (const p of PATHS) {
    p.levels.forEach((l, i) => {
      const f = figureFor(p.id, i);
      assert.ok(f, `${p.id}:${i}`);
      for (const pose of [f.a, f.b]) {
        for (const k of POINTS) {
          const [x, y] = pose[k];
          assert.ok(Number.isFinite(x) && Number.isFinite(y), `${l.name} ${k}`);
          assert.ok(x >= -2 && x <= VIEW.w + 2 && y >= -2 && y <= VIEW.h + 2, `${l.name} ${k} ${x},${y}`);
        }
      }
    });
  }
});

test('moving exercises really move, the figure keeps its limb lengths', () => {
  const f = figureFor('push', 3);
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  assert.ok(dist(f.a.sh, f.b.sh) > 5);
  for (const pose of [f.a, f.b]) {
    assert.ok(Math.abs(dist(pose.sh, pose.el) - 17) < 0.5);
    assert.ok(Math.abs(dist(pose.hip, pose.kn) - 22) < 0.5);
  }
});

test('figureSvg returns an animated svg, holds stay still', () => {
  const svg = figureSvg('push', 3);
  assert.match(svg, /^<svg[^>]*viewBox="0 0 200 120"/);
  assert.match(svg, /<animate /);
  assert.doesNotMatch(figureSvg('core', 0), /<animate /);
  assert.equal(figureSvg('nope', 0), '');
});
