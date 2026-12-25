import unittest
from datetime import datetime, timedelta, timezone

import numpy as np
import pandas as pd

from data.flux.spec.channel import FluxChannel, FrequencyBand
from importer.flux._combine import combine_flux_channels
from utils.range import DateTimeRange


def _series(start, periods, freq, value):
    index = pd.date_range(start, periods=periods, freq=freq, tz=timezone.utc, name='time')
    return pd.Series(np.full(periods, value, dtype=np.float32), index=index, name='flux')


class CombineTests(unittest.TestCase):
    def test_mixed_cadence_does_not_wipe_the_combined_channel(self):
        start = datetime(2018, 12, 15, tzinfo=timezone.utc)
        end = start + timedelta(hours=2)
        time_range = DateTimeRange(start, end)

        minute = _series(start, 120, '1min', 2.0e-6)
        two_second = _series(start, 3600, '2s', 1.5e-6)

        channels = {}
        for satellite, flux in ((13, minute), (15, two_second)):
            for clean in (False, True):
                channels[FluxChannel(satellite, FrequencyBand.LONG, clean)] = flux.copy()

        combined = combine_flux_channels(channels, time_range)
        clean = combined[FluxChannel(0, FrequencyBand.LONG, True)]
        raw = combined[FluxChannel(0, FrequencyBand.LONG, False)]

        self.assertFalse(clean.empty)
        self.assertFalse(raw.empty)
        self.assertTrue(np.isfinite(clean.to_numpy()).all())
        self.assertTrue(np.isfinite(raw.to_numpy()).all())
        self.assertGreater(float(clean.min()), 1.0e-6)
        self.assertLess(float(clean.max()), 3.0e-6)


if __name__ == '__main__':
    unittest.main()
