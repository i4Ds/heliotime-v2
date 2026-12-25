import { NumberRange } from '@/utils/range';
import { FluxSeries } from './data';

export type FluxMethod = 'max' | 'min';
export type FluxBand = 'long' | 'short';

export interface FluxChannelSelection {
  satellite: number;
  band: FluxBand;
  clean: boolean;
}

export const DEFAULT_FLUX_CHANNEL: FluxChannelSelection = {
  satellite: 0,
  band: 'long',
  clean: true,
};

const LOCAL_API = process.env.NEXT_PUBLIC_API_URL ?? '';
const ONLINE_API = '/api/online';
// The online archive starts in January 1980. A later local start cannot draw
// the flare-maximum overview.
const FULL_ARCHIVE_START_MS = Date.UTC(1981, 0, 1);

let originalApiBase: Promise<string> | undefined;

async function localArchiveIsComplete(signal?: AbortSignal): Promise<boolean> {
  if (LOCAL_API === '') return false;
  try {
    const response = await fetch(`${LOCAL_API}/status`, { signal });
    if (!response.ok) return false;
    const json = (await response.json()) as { start?: string };
    if (json.start === undefined) return false;
    return new Date(json.start).getTime() <= FULL_ARCHIVE_START_MS;
  } catch {
    return false;
  }
}

async function apiBaseForOriginal(): Promise<string> {
  if (originalApiBase === undefined) {
    originalApiBase = localArchiveIsComplete().then((complete) =>
      complete ? LOCAL_API : ONLINE_API
    );
  }
  return originalApiBase;
}

export async function fetchFluxRange(signal?: AbortSignal): Promise<NumberRange> {
  const response = await fetch(`${await apiBaseForOriginal()}/status`, { signal });
  if (!response.ok) throw new Error(`Fetch failed: ${response}`);
  const json = await response.json();
  return [new Date(json.start).getTime(), new Date(json.end).getTime()];
}

export async function fetchFluxSeries(
  resolution: number,
  from?: number,
  to?: number,
  signal?: AbortSignal,
  method: FluxMethod = 'max',
  channel: FluxChannelSelection = DEFAULT_FLUX_CHANNEL,
  preferLocal = false
): Promise<FluxSeries> {
  const params = new URLSearchParams({
    resolution: resolution.toString(),
    method,
    satellite: channel.satellite.toString(),
    band: channel.band,
    clean: channel.clean ? 'true' : 'false',
  });
  if (from) params.set('start', new Date(Math.floor(from)).toISOString());
  if (to) params.set('end', new Date(Math.ceil(to)).toISOString());
  // Production currently ignores band and returns the long channel. The short
  // channel must therefore come from an API that stores both bands.
  const useLocal =
    preferLocal ||
    method === 'min' ||
    channel.satellite !== 0 ||
    !channel.clean ||
    channel.band === 'short';
  const base = useLocal ? LOCAL_API : await apiBaseForOriginal();
  const response = await fetch(`${base}/flux?${params}`, { signal });
  if (!response.ok) throw new Error(`Fetch failed: ${response}`);
  const json: FluxSeries = await response.json();
  // Clamp min value because below 1e-9 we run into floating point issues
  return json.map(([timestamp, watt]) => [timestamp, Math.max(watt, 1e-9)]);
}
