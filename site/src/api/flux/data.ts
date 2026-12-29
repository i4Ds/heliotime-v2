import { splitByDelta } from '../../utils/array';

export type FluxMeasurement = [timestamp: number, watts: number];
export type FluxSeries = FluxMeasurement[];
export type FluxSections = FluxSeries[];

export function selectFlux(series: FluxSeries, start?: number, end?: number): FluxSeries {
  return series.filter(
    ([timestamp]) =>
      (start === undefined || timestamp >= start) && (end === undefined || timestamp < end)
  );
}

export function selectFluxSections(
  sections: FluxSections,
  start?: number,
  end?: number
): FluxSections {
  return sections
    .map((section) => selectFlux(section, start, end))
    .filter((section) => section.length > 0);
}

const MAX_INTERVALS_SKIPPED = 3;
const MIN_ALLOWED_DELTA_MS = 60 * 1000;

export function splitFluxByHoles(series: FluxSeries, intervalMs: number): FluxSections {
  const maxDelta = Math.max(MIN_ALLOWED_DELTA_MS, MAX_INTERVALS_SKIPPED * intervalMs);
  return splitByDelta(series, (d) => d[0], maxDelta);
}

/**
 * Centered geometric mean over a few neighbouring samples.
 * The window is counted in samples, so zooming in shortens it with the bins.
 * The mean stays inside one continuous section, so a gap is not bridged.
 */
export function smoothFluxSections(sections: FluxSections, radius = 3): FluxSections {
  return sections.map((section) => {
    if (section.length === 0) return section;
    return section.map(([time], index) => {
      const start = Math.max(0, index - radius);
      const end = Math.min(section.length, index + radius + 1);
      let logSum = 0;
      for (let sample = start; sample < end; sample += 1) {
        logSum += Math.log(section[sample][1]);
      }
      return [time, Math.exp(logSum / (end - start))];
    });
  });
}
