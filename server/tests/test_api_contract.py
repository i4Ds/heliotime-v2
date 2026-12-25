import unittest

from data.flux.spec.channel import FluxChannel, FrequencyBand, SATELLITE_COMBINED_ID


class ApiContractTests(unittest.TestCase):
    def test_short_and_long_bands_exist(self):
        self.assertEqual(FrequencyBand('long'), FrequencyBand.LONG)
        self.assertEqual(FrequencyBand('short'), FrequencyBand.SHORT)

    def test_combined_short_channel_is_distinct_from_long(self):
        long_channel = FluxChannel(SATELLITE_COMBINED_ID, FrequencyBand.LONG, True)
        short_channel = FluxChannel(SATELLITE_COMBINED_ID, FrequencyBand.SHORT, True)
        raw_long = FluxChannel(SATELLITE_COMBINED_ID, FrequencyBand.LONG, False)
        self.assertNotEqual(long_channel, short_channel)
        self.assertNotEqual(long_channel, raw_long)
        self.assertEqual(short_channel.band.value, 'short')


if __name__ == '__main__':
    unittest.main()
