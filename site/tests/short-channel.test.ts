import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_FLUX_CHANNEL } from '../src/api/flux/channel';
import { fluxFetchPrefersLocal } from '../src/api/flux/preferLocal';

test('the combined cleaned long channel may use the public archive', () => {
  assert.equal(fluxFetchPrefersLocal('max', DEFAULT_FLUX_CHANNEL, false), false);
});

test('the short channel is fetched from an API that stores both bands', () => {
  assert.equal(
    fluxFetchPrefersLocal('max', { satellite: 0, band: 'short', clean: true }, false),
    true
  );
});
