from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Optional

import asyncpg
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from config import (
    CORS_ORIGINS,
    FLUX_QUERY_TIMEOUT,
    FLUX_MAX_RESOLUTION,
    IS_PROD,
    ONLY_API,
)
from data.db import create_db_pool, apply_db_migrations
from data.flux.fetcher import FluxFetcher
from data.flux.spec.channel import FluxChannel, SATELLITE_COMBINED_ID, FrequencyBand
from data.flux.spec.data import empty_flux
from data.flux.spec.source import FluxSource
from importer.flux.archive import ArchiveImporterProcess
from importer.flux.live import LiveImporterProcess
from utils.logging import configure_logging

# Used while the API doesn't support channel selection
_DEFAULT_CHANNEL = FluxChannel(SATELLITE_COMBINED_ID, FrequencyBand.LONG, True)

db_pool: asyncpg.Pool
flux_fetcher: FluxFetcher


@asynccontextmanager
async def lifespan(_app: FastAPI):
    global db_pool, flux_fetcher
    configure_logging()

    archive_importer = None
    live_importer = None
    if not ONLY_API:
        apply_db_migrations()
        archive_importer = ArchiveImporterProcess()
        archive_importer.start()
        live_importer = LiveImporterProcess()
        live_importer.start()

    db_pool = await create_db_pool()
    flux_fetcher = FluxFetcher(db_pool, _DEFAULT_CHANNEL)

    yield

    flux_fetcher.cancel()
    await db_pool.close()

    if not ONLY_API:
        archive_importer.kill()
        live_importer.kill()


_docs_url = None if IS_PROD else '/docs'
_redoc_url = None if IS_PROD else '/redoc'
_openapi_url = None if IS_PROD else '/openapi.json'

app = FastAPI(
    lifespan=lifespan,
    docs_url=_docs_url,
    redoc_url=_redoc_url,
    openapi_url=_openapi_url,
)

# Never combine wildcard origins with credentials (browser-rejected / unsafe).
_cors_origins = CORS_ORIGINS if CORS_ORIGINS else (['*'] if not IS_PROD else [])
_cors_credentials = bool(CORS_ORIGINS)

app.add_middleware(
    CORSMiddleware,  # noqa
    allow_origins=_cors_origins,
    allow_credentials=_cors_credentials,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _parse_channel(satellite: int, band: str, clean: bool) -> FluxChannel:
    if satellite < 0 or satellite > 19:
        raise HTTPException(400, '"satellite" must be between 0 and 19.')
    try:
        frequency_band = FrequencyBand(band)
    except ValueError as exc:
        raise HTTPException(400, '"band" must be "long" or "short".') from exc
    return FluxChannel(satellite, frequency_band, clean)


@app.get('/flux')
async def get_flux(
        resolution: int,
        start: Optional[datetime] = None,
        end: Optional[datetime] = None,
        method: str = 'max',
        satellite: int = SATELLITE_COMBINED_ID,
        band: str = FrequencyBand.LONG.value,
        clean: bool = True,
):
    if method not in ('max', 'min'):
        raise HTTPException(400, '"method" must be "max" or "min".')
    channel = _parse_channel(satellite, band, clean)
    if flux_fetcher.start is None or flux_fetcher.end is None:
        # If there is no extreme there isn't any data at all.
        return empty_flux()
    if start is None:
        start = flux_fetcher.start
    if end is None:
        end = datetime.now(timezone.utc)
    if start > end:
        raise HTTPException(400, '"start" timestamp must be before "end" timestamp.')

    resolution = min(max(resolution, 1), FLUX_MAX_RESOLUTION)
    interval = (end - start) / resolution
    try:
        series = await flux_fetcher.fetch_raw(
            start, end, interval, FLUX_QUERY_TIMEOUT, method, channel
        )
    except TimeoutError:
        raise HTTPException(503, 'Query took too long to execute.')
    return list(series)


@app.get('/channels')
async def get_channels():
    channels = set()
    async with db_pool.acquire() as connection:
        for source in (FluxSource.ARCHIVE, FluxSource.LIVE):
            # The 5-day aggregate is small enough for a distinct scan.
            rows = await connection.fetch(
                f'SELECT DISTINCT satellite, band, is_clean FROM {source.table_name}_5d'
            )
            channels.update(FluxChannel(*row) for row in rows)
    return [
        {
            'satellite': channel.satellite,
            'band': channel.band.value,
            'clean': channel.is_clean,
        }
        for channel in sorted(
            channels,
            key=lambda channel: (channel.satellite, channel.band.value, channel.is_clean)
        )
    ]


class Status(BaseModel):
    start: datetime | None
    end: datetime | None


@app.get('/status')
async def get_flux() -> Status:
    return Status(
        start=flux_fetcher.start,
        end=flux_fetcher.end
    )
