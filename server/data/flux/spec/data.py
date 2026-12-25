from datetime import timezone
from typing import Iterable

import numpy as np
import pandas as pd

# Columns: time, flux
Flux = pd.Series
# Used for queries directly returned in an API request
RawFlux = Iterable[tuple[int, float]]

# TODO: actually use AggregatedFlux in the code
# Columns: time, flux_min, flux_max, count
AggregatedFlux = pd.DataFrame

FLUX_INDEX_NAME = 'time'
FLUX_VALUE_NAME = 'flux'
FLUX_MIN_NAME = 'flux_min'
FLUX_MAX_NAME = 'flux_max'
FLUX_COUNT_NAME = 'count'


def empty_flux() -> Flux:
    """
    Creates an empty flux series with the correct column names and types.
    """
    return pd.Series(
        name=FLUX_VALUE_NAME,
        dtype=np.float32,
        index=pd.DatetimeIndex((), name=FLUX_INDEX_NAME, tz=timezone.utc),
    )


def dedupe_flux(flux: Flux) -> Flux:
    """
    Keep the first sample at each timestamp and restore time order.
    """
    if flux.empty or not flux.index.duplicated().any():
        return flux if flux.index.is_monotonic_increasing else flux.sort_index()
    return flux[~flux.index.duplicated(keep='first')].sort_index()


def clip_flux(flux: Flux, start, end) -> Flux:
    """
    Return samples in the half-open interval [start, end).
    """
    if flux.empty:
        return flux
    return flux[(flux.index >= start) & (flux.index < end)]


def finite_flux(flux: Flux) -> Flux:
    """
    Drop missing samples. Combine can emit NaN rows that are not stored.
    """
    if flux.empty:
        return flux
    return flux[np.isfinite(flux.to_numpy())]


def empty_aggregated_flux() -> AggregatedFlux:
    """
    Creates an empty aggregated flux dataframe with the correct column names and types.
    """
    return pd.DataFrame(
        index=pd.DatetimeIndex((), name=FLUX_INDEX_NAME, tz=timezone.utc),
        columns=(
            pd.Series(name=FLUX_MIN_NAME, dtype=np.float32),
            pd.Series(name=FLUX_MAX_NAME, dtype=np.float32),
            pd.Series(name=FLUX_COUNT_NAME, dtype=np.int32),
        )
    )
