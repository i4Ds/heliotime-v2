import { faCog } from '@fortawesome/free-solid-svg-icons';
import { Suspense } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Switch } from '@/components/ui/switch';
import { THEME } from '@/app/theme';
import { useWindowSize } from '@/utils/window';
import { DEFAULT_SETTINGS, usePlayerSettings } from '../state/settings';
import IconButton from './IconButton';

interface SettingsButtonProps {
  className?: string;
}

export default function SettingsButton({ className = '' }: SettingsButtonProps) {
  const [settings, changeSettings] = usePlayerSettings();
  const windowSize = useWindowSize();
  const tooSmallForPreview = windowSize.height < THEME.screen.md;

  const button = <IconButton className={className} icon={faCog} title="Settings" />;
  return (
    <Suspense fallback={button}>
      <Popover>
        <PopoverTrigger asChild>{button}</PopoverTrigger>
        <PopoverContent side="top" className="w-auto !p-3 space-y-2">
          <div className="flex items-center space-x-2">
            <Switch
              id="lock-watt-axis"
              checked={settings.lockWattAxis}
              onCheckedChange={(value) => changeSettings({ lockWattAxis: value })}
            />
            <label htmlFor="lock-watt-axis">Lock watt axis</label>
          </div>
          <div className="flex items-center space-x-2">
            <Switch
              id="show-preview"
              title={tooSmallForPreview ? 'Screen is too small' : ''}
              disabled={tooSmallForPreview}
              checked={!tooSmallForPreview && settings.showPreview}
              onCheckedChange={(value) => changeSettings({ showPreview: value })}
            />
            <label htmlFor="show-preview">Show sun preview</label>
          </div>
          <div className="flex items-center space-x-2">
            <Switch
              id="show-overview"
              checked={settings.showOverview}
              onCheckedChange={(value) => changeSettings({ showOverview: value })}
            />
            <label htmlFor="show-overview">Show overview</label>
          </div>
          <div className="flex items-center space-x-2">
            <Switch
              id="linear-overview"
              checked={settings.linearOverview}
              onCheckedChange={(value) => changeSettings({ linearOverview: value })}
            />
            <label htmlFor="linear-overview">Linear overview</label>
          </div>
          <div className="flex items-center space-x-2">
            <Switch
              id="show-max-curve"
              checked={settings.showMaxCurve}
              onCheckedChange={(value) => changeSettings({ showMaxCurve: value })}
            />
            <label
              htmlFor="show-max-curve"
              title="The maximum 1–8 Å flux in each time bin. This is the curve that shows flares."
            >
              Flare maxima in overview
            </label>
          </div>
          <div className="flex items-center space-x-2">
            <Switch
              id="background-curve"
              checked={settings.backgroundCurve}
              onCheckedChange={(value) => changeSettings({ backgroundCurve: value })}
            />
            <label
              htmlFor="background-curve"
              title="The lightly smoothed minimum flux in each time bin. That minimum is the quiet GOES background between flares, and it follows the solar cycle."
            >
              Quiet-Sun background in overview
            </label>
          </div>
          <div className="flex items-center space-x-2">
            <Switch
              id="show-sunspots"
              checked={settings.showSunspots}
              onCheckedChange={(value) => changeSettings({ showSunspots: value })}
            />
            <label
              htmlFor="show-sunspots"
              title="Overlay the SILSO monthly sunspot number and its 13-month smooth on the overview."
            >
              Sunspot curve in overview
            </label>
          </div>
          <div className="flex items-center space-x-2">
            <Switch
              id="flux-clean"
              checked={settings.fluxClean}
              onCheckedChange={(value) => changeSettings({ fluxClean: value })}
            />
            <label
              htmlFor="flux-clean"
              title="Cleaned flux is the default. Turn this off to plot the raw measurements."
            >
              Cleaned flux
            </label>
          </div>
          <button
            type="button"
            className="pt-1 text-left underline"
            onClick={() => changeSettings({ ...DEFAULT_SETTINGS })}
          >
            Restore defaults
          </button>
        </PopoverContent>
      </Popover>
    </Suspense>
  );
}
