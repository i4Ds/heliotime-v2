const ONLINE_API = 'https://heliotime.org/api';
const ALLOWED_PATHS = new Set(['status', 'flux']);
const FLUX_PARAMS = ['resolution', 'start', 'end', 'method'] as const;

function fluxSearch(url: URL): string | undefined {
  const params = new URLSearchParams();
  for (const key of FLUX_PARAMS) {
    const value = url.searchParams.get(key);
    if (value !== null && value !== '') params.set(key, value);
  }
  if (!params.has('resolution')) return undefined;
  return params.toString();
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path } = await params;
  if (path.length !== 1 || !ALLOWED_PATHS.has(path[0])) {
    return Response.json({ error: 'Unknown online request' }, { status: 404 });
  }

  const action = path[0];
  const search = action === 'flux' ? fluxSearch(new URL(request.url)) : '';
  if (search === undefined) {
    return Response.json({ error: 'Invalid online request' }, { status: 400 });
  }

  try {
    const upstream = await fetch(
      `${ONLINE_API}/${action}${search === '' ? '' : `?${search}`}`,
      {
        signal: AbortSignal.timeout(20000),
        cache: 'no-store',
      }
    );
    const headers = new Headers();
    const contentType = upstream.headers.get('content-type');
    if (contentType) headers.set('content-type', contentType);
    headers.set('cache-control', 'no-store');
    return new Response(upstream.body, { status: upstream.status, headers });
  } catch {
    return Response.json({ error: 'unavailable' }, { status: 503 });
  }
}
