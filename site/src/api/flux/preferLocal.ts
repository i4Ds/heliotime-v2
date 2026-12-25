import type { FluxChannelSelection, FluxMethod } from './channel';

// Production currently ignores band and returns the long channel. The short
// channel must therefore come from an API that stores both bands.
export function fluxFetchPrefersLocal(
  method: FluxMethod,
  channel: FluxChannelSelection,
  preferLocal: boolean
): boolean {
  return (
    preferLocal ||
    method === 'min' ||
    channel.satellite !== 0 ||
    !channel.clean ||
    channel.band === 'short'
  );
}
