import assert from 'node:assert/strict';
import test from 'node:test';
import { selectSunspots } from '../src/api/sunspotsSelect';

test('selectSunspots keeps the points inside the view', () => {
  const series: [number, number][] = [
    [0, 10],
    [10, 20],
    [20, 30],
    [40, 40],
  ];
  // The selection keeps one neighbouring point on each side so the line
  // can be drawn up to the edges of the view.
  assert.deepEqual(selectSunspots(series, 10, 20), [
    [0, 10],
    [10, 20],
    [20, 30],
    [40, 40],
  ]);
});
