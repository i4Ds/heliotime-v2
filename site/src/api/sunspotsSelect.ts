export type SunspotPoint = [timestamp: number, value: number];

export function selectSunspots(
  series: SunspotPoint[] | undefined,
  from: number,
  to: number
): SunspotPoint[] {
  if (series === undefined || series.length === 0) return [];
  let start = series.findIndex(([timestamp]) => timestamp >= from);
  let end = series.findIndex(([timestamp]) => timestamp > to);
  if (start === -1) return [];
  if (start > 0) start -= 1;
  if (end === -1) end = series.length;
  else if (end < series.length) end += 1;
  return series.slice(start, end);
}
