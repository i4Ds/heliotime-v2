import { queryOptions, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useDebounce } from 'use-debounce';
import { expCeil, resCeil, resFloor } from '@/utils/math';
import { FluxSections, selectFluxSections, splitFluxByHoles } from './data';
import {
  DEFAULT_FLUX_CHANNEL,
  fetchFluxSeries,
  FluxChannelSelection,
  FluxMethod,
} from './api';

/**
 * If the fetched data has data up until the end,
 * meaning at least the live data has fully caught up.
 */
function isLiveComplete(sections: FluxSections | undefined, to: number): boolean {
  const series = sections?.at(-1);
  if (series === undefined || series.length < 2) return false;
  const last = series.at(-1)![0];
  const lastInterval = last - series.at(-2)![0];
  return to < last + lastInterval;
}

export function fluxQueryOptions(
  from: number,
  to: number,
  resolution: number,
  method: FluxMethod = 'max',
  channel: FluxChannelSelection = DEFAULT_FLUX_CHANNEL,
  preferLocal = false
) {
  return queryOptions({
    queryKey: ['flux', from, to, resolution, method, channel, preferLocal],
    queryFn: async () =>
      splitFluxByHoles(
        await fetchFluxSeries(resolution, from, to, undefined, method, channel, preferLocal),
        (to - from) / resolution
      ),
    // When data is live complete only the archive data could slowly catch up so update slower.
    staleTime: ({ state }) => 1000 * (isLiveComplete(state.data, to) ? 60 : 10),
    refetchInterval: ({ state }) => 60 * 1000 * (isLiveComplete(state.data, to) ? 10 : 1),
    gcTime: 10 * 1000,
  });
}

export function useFlux(
  from: number,
  to: number,
  resolution: number,
  method: FluxMethod = 'max',
  enabled = true,
  channel: FluxChannelSelection = DEFAULT_FLUX_CHANNEL,
  preferLocal = false
): FluxSections {
  return useFluxState(from, to, resolution, method, enabled, channel, preferLocal).data;
}

export function useFluxState(
  from: number,
  to: number,
  resolution: number,
  method: FluxMethod = 'max',
  enabled = true,
  channel: FluxChannelSelection = DEFAULT_FLUX_CHANNEL,
  preferLocal = false
): { data: FluxSections; ready: boolean } {
  const { data, isFetched, isPlaceholderData } = useQuery({
    ...fluxQueryOptions(from, to, resolution, method, channel, preferLocal),
    // Keep the previous series on screen, clipped to the new window, while the next fetch runs.
    placeholderData: (previousData) =>
      previousData === undefined ? undefined : selectFluxSections(previousData, from, to),
    enabled: enabled && !Number.isNaN(from) && !Number.isNaN(to) && resolution > 0,
  });
  return { data: data ?? [], ready: Boolean(isFetched || isPlaceholderData) };
}

/**
 * {@link useFlux} but debounces its input parameters.
 */
export function useDebouncedFlux(
  from: number,
  to: number,
  resolution: number,
  method: FluxMethod = 'max',
  enabled = true,
  delayMs = 500,
  maxWaitMs = 200,
  channel: FluxChannelSelection = DEFAULT_FLUX_CHANNEL,
  preferLocal = false
): FluxSections {
  const [[
    debouncedFrom,
    debouncedTo,
    debouncedResolution,
    debouncedMethod,
    debouncedChannel,
    debouncedPreferLocal,
  ]] = useDebounce(
    useMemo(
      () => [from, to, resolution, method, channel, preferLocal] as const,
      [from, to, resolution, method, channel, preferLocal]
    ),
    delayMs,
    { leading: true, maxWait: maxWaitMs }
  );
  const data = useFlux(
    debouncedFrom,
    debouncedTo,
    debouncedResolution,
    debouncedMethod,
    enabled,
    debouncedChannel,
    debouncedPreferLocal
  );
  return useMemo(() => selectFluxSections(data, from, to), [data, from, to]);
}

function stabilizeFluxWindow(
  from: number,
  to: number,
  resolution: number,
  resolutionStepSize: number,
  intervalStepSize: number,
  relativeChunkSize: number
) {
  let stableResolution = resCeil(resolution, resolutionStepSize);
  const interval = (to - from) / stableResolution;
  const stableInterval = expCeil(interval, intervalStepSize);
  const chunkSize = stableInterval * stableResolution * relativeChunkSize;
  const stableFrom = resFloor(from, chunkSize);
  // Do not fetch past the visible end. A later sample can be placed in a bin
  // whose timestamp still falls inside an empty view.
  const stableTo = to;
  stableResolution = Math.ceil((stableTo - stableFrom) / stableInterval);
  return { stableFrom, stableTo, stableResolution };
}

/**
 * {@link useDebouncedFlux} but aligns its parameters to certain grids,
 * making it use the cache more often.
 */
export function useStableDebouncedFlux(
  from: number,
  to: number,
  resolution: number,
  method: FluxMethod = 'max',
  enabled = true,
  resolutionStepSize = 200,
  intervalStepSize = 1.4,
  relativeChunkSize = 0.5,
  channel: FluxChannelSelection = DEFAULT_FLUX_CHANNEL,
  preferLocal = false
): FluxSections {
  return useStableDebouncedFluxState(
    from,
    to,
    resolution,
    method,
    enabled,
    resolutionStepSize,
    intervalStepSize,
    relativeChunkSize,
    channel,
    preferLocal
  ).data;
}

export function useStableDebouncedFluxState(
  from: number,
  to: number,
  resolution: number,
  method: FluxMethod = 'max',
  enabled = true,
  resolutionStepSize = 200,
  intervalStepSize = 1.4,
  relativeChunkSize = 0.5,
  channel: FluxChannelSelection = DEFAULT_FLUX_CHANNEL,
  preferLocal = false
): { data: FluxSections; ready: boolean } {
  const { stableFrom, stableTo, stableResolution } = stabilizeFluxWindow(
    from,
    to,
    resolution,
    resolutionStepSize,
    intervalStepSize,
    relativeChunkSize
  );

  const [[
    debouncedFrom,
    debouncedTo,
    debouncedResolution,
    debouncedMethod,
    debouncedChannel,
    debouncedPreferLocal,
  ]] = useDebounce(
    useMemo(
      () =>
        [stableFrom, stableTo, stableResolution, method, channel, preferLocal] as const,
      [stableFrom, stableTo, stableResolution, method, channel, preferLocal]
    ),
    500,
    { leading: true, maxWait: 200 }
  );
  const { data, ready } = useFluxState(
    debouncedFrom,
    debouncedTo,
    debouncedResolution,
    debouncedMethod,
    enabled,
    debouncedChannel,
    debouncedPreferLocal
  );
  return {
    data: useMemo(() => selectFluxSections(data, from, to), [data, from, to]),
    ready,
  };
}
