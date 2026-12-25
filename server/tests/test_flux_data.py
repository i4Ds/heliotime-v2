import unittest
from datetime import datetime, timezone

import numpy as np
import pandas as pd

from data.flux.spec.data import clip_flux, dedupe_flux, finite_flux


def _series(times, values):
    index = pd.DatetimeIndex(times, name='time', tz=timezone.utc)
    return pd.Series(values, index=index, name='flux', dtype=np.float32)


class FluxDataTests(unittest.TestCase):
    def test_clip_is_half_open(self):
        start = datetime(2010, 6, 15, tzinfo=timezone.utc)
        end = datetime(2010, 6, 16, tzinfo=timezone.utc)
        flux = _series(
            [
                datetime(2010, 6, 14, 23, 59, tzinfo=timezone.utc),
                datetime(2010, 6, 15, 0, 0, tzinfo=timezone.utc),
                datetime(2010, 6, 15, 12, 0, tzinfo=timezone.utc),
                datetime(2010, 6, 16, 0, 0, tzinfo=timezone.utc),
            ],
            [1.0, 2.0, 3.0, 4.0],
        )
        clipped = clip_flux(flux, start, end)
        self.assertEqual(list(clipped.index), [
            pd.Timestamp('2010-06-15 00:00', tz='UTC'),
            pd.Timestamp('2010-06-15 12:00', tz='UTC'),
        ])
        self.assertEqual(list(clipped.to_numpy()), [2.0, 3.0])

    def test_dedupe_keeps_first_sample(self):
        stamp = datetime(2018, 12, 15, 12, 0, tzinfo=timezone.utc)
        flux = _series([stamp, stamp], [1.0e-6, 2.0e-6])
        deduped = dedupe_flux(flux)
        self.assertEqual(len(deduped), 1)
        self.assertAlmostEqual(float(deduped.iloc[0]), 1.0e-6, places=12)

    def test_finite_drops_nan(self):
        flux = _series(
            [
                datetime(2018, 12, 15, 0, 0, tzinfo=timezone.utc),
                datetime(2018, 12, 15, 0, 1, tzinfo=timezone.utc),
            ],
            [1.0e-6, np.nan],
        )
        finite = finite_flux(flux)
        self.assertEqual(len(finite), 1)
        self.assertTrue(np.isfinite(finite.to_numpy()).all())


if __name__ == '__main__':
    unittest.main()
