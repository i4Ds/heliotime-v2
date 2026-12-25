import { faInfoCircle } from '@fortawesome/free-solid-svg-icons';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { THEME } from '@/app/theme';
import { usePlayerSettings } from '../state/settings';
import IconButton from './IconButton';

interface OverviewLegendButtonProps {
  className?: string;
}

interface LegendItem {
  color: string;
  label: string;
}

function Swatch({ color }: { color: string }) {
  return (
    <span
      className="inline-block h-0.5 w-5 shrink-0"
      style={{ backgroundColor: color }}
      aria-hidden
    />
  );
}

export default function OverviewLegendButton({ className = '' }: OverviewLegendButtonProps) {
  const [settings] = usePlayerSettings();
  const showMaxCurve = settings.showMaxCurve;
  const items: LegendItem[] = [
    { color: THEME.colors.bg[1], label: 'Interval shown in the main chart' },
    { color: THEME.colors.primary.DEFAULT, label: 'Current time' },
  ];
  if (showMaxCurve) {
    items.push({
      color: THEME.colors.primary.DEFAULT,
      label: 'Flare maxima: maximum 1–8 Å flux in each bin',
    });
  }
  if (settings.backgroundCurve) {
    items.push({
      color: THEME.colors.good,
      label: 'Quiet-Sun background: lightly smoothed minimum flux',
    });
  }
  if (settings.showSunspots) {
    items.push(
      { color: THEME.colors.text.dim, label: 'Monthly sunspot number' },
      { color: THEME.colors.warn, label: '13-month smoothed sunspot number' }
    );
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <IconButton className={className} icon={faInfoCircle} title="Overview legend" />
      </PopoverTrigger>
      <PopoverContent side="top" className="w-auto !p-3 space-y-2">
        <p className="text-text-focus">Overview colours</p>
        <ul className="space-y-1.5">
          {items.map((item) => (
            <li key={item.label} className="flex items-center gap-2">
              {item.label.startsWith('Interval') ? (
                <span
                  className="inline-block h-3 w-5 shrink-0 border border-bg-2"
                  style={{ backgroundColor: item.color }}
                  aria-hidden
                />
              ) : (
                <Swatch color={item.color} />
              )}
              <span>{item.label}</span>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
