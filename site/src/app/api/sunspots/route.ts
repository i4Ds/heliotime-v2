const SILSO_MONTHLY = 'https://www.sidc.be/SILSO/DATA/SN_m_tot_V2.0.csv';
const SILSO_SMOOTHED = 'https://www.sidc.be/SILSO/DATA/SN_ms_tot_V2.0.csv';

export const revalidate = 86400;

type SunspotPoint = [timestamp: number, value: number];

function parseSilso(csv: string): SunspotPoint[] {
  const series: SunspotPoint[] = [];
  for (const line of csv.split('\n')) {
    if (line.trim() === '') continue;
    const parts = line.split(';');
    if (parts.length < 4) continue;
    const year = Number(parts[0]);
    const month = Number(parts[1]);
    const value = Number(parts[3]);
    if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(value) || value < 0) {
      continue;
    }
    series.push([Date.UTC(year, month - 1, 15), value]);
  }
  return series;
}

async function fetchSilso(url: string): Promise<SunspotPoint[]> {
  const response = await fetch(url, { next: { revalidate } });
  if (!response.ok) {
    throw new Error(`SILSO fetch failed: ${response.status}`);
  }
  return parseSilso(await response.text());
}

export async function GET() {
  try {
    const [monthly, smoothed] = await Promise.all([
      fetchSilso(SILSO_MONTHLY),
      fetchSilso(SILSO_SMOOTHED),
    ]);
    return Response.json({ monthly, smoothed });
  } catch {
    return Response.json({ error: 'Sunspot data unavailable' }, { status: 502 });
  }
}
