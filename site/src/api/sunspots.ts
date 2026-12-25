import { queryOptions, useQuery } from '@tanstack/react-query';
import { selectSunspots, type SunspotPoint } from './sunspotsSelect';

export type { SunspotPoint };
export { selectSunspots };

export interface SunspotSeries {
  monthly: SunspotPoint[];
  smoothed: SunspotPoint[];
}

async function fetchSunspots(signal?: AbortSignal): Promise<SunspotSeries> {
  const response = await fetch('/api/sunspots', { signal });
  if (!response.ok) throw new Error(`Fetch failed: ${response}`);
  return response.json();
}

export function sunspotQueryOptions() {
  return queryOptions({
    queryKey: ['sunspots'],
    queryFn: ({ signal }) => fetchSunspots(signal),
    staleTime: 24 * 60 * 60 * 1000,
  });
}

export function useSunspots(enabled: boolean): SunspotSeries | undefined {
  const { data } = useQuery({
    ...sunspotQueryOptions(),
    enabled,
  });
  return data;
}
