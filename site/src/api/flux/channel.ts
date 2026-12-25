export type FluxMethod = 'max' | 'min';
export type FluxBand = 'long' | 'short';

export interface FluxChannelSelection {
  satellite: number;
  band: FluxBand;
  clean: boolean;
}

export const DEFAULT_FLUX_CHANNEL: FluxChannelSelection = {
  satellite: 0,
  band: 'long',
  clean: true,
};
