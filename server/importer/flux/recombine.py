import asyncio
import logging
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

import pandas as pd

from data.db import create_db_pool
from data.flux.access import fetch_available_channels, fetch_flux, import_flux
from data.flux.spec.channel import SATELLITE_COMBINED_ID
from data.flux.spec.data import clip_flux, finite_flux
from data.flux.spec.source import FluxSource
from utils.range import DateTimeRange
from ._combine import COMBINE_BORDER_SIZE, combine_flux_channels
from ._base import log_import

_logger = logging.getLogger('importer.recombine')
_BATCH_SIZE = timedelta(days=7)


async def recombine_archive(start: datetime, end: datetime) -> None:
    """
    Rebuild the combined archive channels from the stored satellite channels.
    """
    if start.tzinfo is None:
        start = start.replace(tzinfo=timezone.utc)
    if end.tzinfo is None:
        end = end.replace(tzinfo=timezone.utc)
    if start >= end:
        raise ValueError('recombine start must be before end')

    source = FluxSource.ARCHIVE
    async with create_db_pool() as pool:
        with ThreadPoolExecutor() as executor:
            for batch_start in pd.date_range(start, end, freq=_BATCH_SIZE, inclusive='left'):
                batch_start = batch_start.to_pydatetime()
                if batch_start.tzinfo is None:
                    batch_start = batch_start.replace(tzinfo=timezone.utc)
                batch_end = min(batch_start + _BATCH_SIZE, end)
                write_range = DateTimeRange(batch_start, batch_end)
                fetch_range = write_range.extend(COMBINE_BORDER_SIZE).extend(COMBINE_BORDER_SIZE)
                async with pool.acquire() as connection:
                    combined_days = await connection.fetchval(
                        '''
                        SELECT count(DISTINCT time::date) FROM flux_archive
                        WHERE satellite = 0 AND band = 'long' AND is_clean
                          AND $1 <= time AND time < $2
                        ''',
                        write_range.start, write_range.end
                    )
                expected_days = max(1, (write_range.end.date() - write_range.start.date()).days)
                if combined_days is not None and combined_days >= expected_days:
                    _logger.info(
                        f'Skipping {write_range}: combined channel already covers {combined_days} days'
                    )
                    continue
                stored = await fetch_available_channels(pool, source, fetch_range)
                channels = {}
                for channel in stored:
                    if channel.satellite == SATELLITE_COMBINED_ID:
                        continue
                    channels[channel] = await fetch_flux(
                        pool, source, channel, timedelta(),
                        fetch_range.start, fetch_range.end
                    )
                if len(channels) == 0:
                    _logger.info(f'No satellite channels for {write_range}')
                    continue
                combined = combine_flux_channels(channels, fetch_range, executor)
                prepared = {
                    channel: (
                        finite_flux(clip_flux(flux, write_range.start, write_range.end)),
                        write_range
                    )
                    for channel, flux in combined.items()
                }
                satellite_clean_has_data = any(
                    len(finite_flux(clip_flux(flux, write_range.start, write_range.end))) > 0
                    for channel, flux in channels.items()
                    if channel.is_clean
                )
                combined_clean_has_data = any(
                    len(flux) > 0
                    for channel, (flux, _) in prepared.items()
                    if channel.is_clean
                )
                if satellite_clean_has_data and not combined_clean_has_data:
                    raise RuntimeError(
                        'Recombine produced an empty combined channel while '
                        f'satellite channels still have cleaned data for {write_range}'
                    )
                log_import(_logger, prepared)
                async with pool.acquire() as connection:
                    await import_flux(connection, source, prepared)


def start_recombine(start: datetime, end: datetime) -> None:
    asyncio.run(recombine_archive(start, end))
