import assert from 'node:assert/strict';
import test from 'node:test';
import {
  selectFlux,
  selectFluxSections,
  smoothFluxSections,
  splitFluxByHoles,
} from '../src/api/flux/data';

test('selectFlux uses a half-open interval', () => {
  const series: [number, number][] = [
    [0, 1],
    [10, 2],
    [20, 3],
  ];
  assert.deepEqual(selectFlux(series, 10, 20), [[10, 2]]);
});

test('selectFluxSections drops empty sections', () => {
  const sections: [number, number][][] = [
    [
      [0, 1],
      [5, 2],
    ],
    [[30, 3]],
  ];
  assert.deepEqual(selectFluxSections(sections, 0, 10), [
    [
      [0, 1],
      [5, 2],
    ],
  ]);
});

test('splitFluxByHoles starts a new section after a long gap', () => {
  const series: [number, number][] = [
    [0, 1e-6],
    [60_000, 1.1e-6],
    [10 * 60_000, 1.2e-6],
  ];
  const sections = splitFluxByHoles(series, 60_000);
  assert.equal(sections.length, 2);
});

test('smoothFluxSections stays inside one section', () => {
  const sections: [number, number][][] = [
    [
      [0, 1e-6],
      [60_000, 1e-5],
      [120_000, 1e-6],
    ],
  ];
  const smoothed = smoothFluxSections(sections, 1);
  assert.equal(smoothed.length, 1);
  assert.equal(smoothed[0].length, 3);
  assert.ok(smoothed[0][1][1] > 1e-6);
  assert.ok(smoothed[0][1][1] < 1e-5);
});
