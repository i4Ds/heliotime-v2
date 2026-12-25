import { parseAsBoolean, useQueryStates } from 'nuqs';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

export interface HelioPlayerSettings {
  readonly isFollowing: boolean;
  readonly lockWattAxis: boolean;
  readonly showPreview: boolean;
  readonly showOverview: boolean;
  readonly linearOverview: boolean;
  readonly showMaxCurve: boolean;
  readonly backgroundCurve: boolean;
  readonly showSunspots: boolean;
  readonly fluxClean: boolean;
}

// Hardcoded settings
export const FOLLOW_FRONTRUN_PERCENT = 0.1;
export const MIN_FRAME_INTERVAL_MS = 1000 / 30;
export const MIN_VIEW_SIZE_MS = 5 * 60 * 1000;
// Changeable settings
export const DEFAULT_SETTINGS: HelioPlayerSettings = {
  isFollowing: true,
  lockWattAxis: true,
  showPreview: true,
  showOverview: true,
  linearOverview: false,
  showMaxCurve: false,
  backgroundCurve: true,
  showSunspots: true,
  fluxClean: true,
};

const STORAGE_KEY = 'heliotime.settings';
const PERSISTED_KEYS = [
  'isFollowing',
  'lockWattAxis',
  'showPreview',
  'showOverview',
  'linearOverview',
  'showMaxCurve',
  'backgroundCurve',
  'showSunspots',
  'fluxClean',
] as const satisfies readonly (keyof HelioPlayerSettings)[];

export type HelioPlayerSettingsChanger = (change: Partial<HelioPlayerSettings>) => void;
export type HelioPlayerSettingsUse = readonly [
  settings: HelioPlayerSettings,
  changer: HelioPlayerSettingsChanger,
];

export const HelioPlayerSettingsContext = createContext<HelioPlayerSettingsUse>([
  DEFAULT_SETTINGS,
  () => {},
]);

export const usePlayerSettings = () => useContext(HelioPlayerSettingsContext);

const SEARCH_PARAMS = {
  lockWattAxis: parseAsBoolean.withDefault(DEFAULT_SETTINGS.lockWattAxis),
  showPreview: parseAsBoolean.withDefault(DEFAULT_SETTINGS.showPreview),
  showOverview: parseAsBoolean.withDefault(DEFAULT_SETTINGS.showOverview),
  linearOverview: parseAsBoolean.withDefault(DEFAULT_SETTINGS.linearOverview),
  showMaxCurve: parseAsBoolean.withDefault(DEFAULT_SETTINGS.showMaxCurve),
  backgroundCurve: parseAsBoolean.withDefault(DEFAULT_SETTINGS.backgroundCurve),
  showSunspots: parseAsBoolean.withDefault(DEFAULT_SETTINGS.showSunspots),
  fluxClean: parseAsBoolean.withDefault(DEFAULT_SETTINGS.fluxClean),
} as const;

function readStoredSettings(): Partial<HelioPlayerSettings> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return {};
    const parsed = JSON.parse(raw) as Partial<HelioPlayerSettings>;
    const stored: { -readonly [K in keyof HelioPlayerSettings]?: HelioPlayerSettings[K] } = {};
    for (const key of PERSISTED_KEYS) {
      const value = parsed[key];
      if (typeof value === 'boolean') {
        stored[key] = value;
      }
    }
    return stored;
  } catch {
    return {};
  }
}

function writeStoredSettings(settings: HelioPlayerSettings) {
  if (typeof window === 'undefined') return;
  try {
    const stored = Object.fromEntries(PERSISTED_KEYS.map((key) => [key, settings[key]]));
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  } catch {
    // Private mode and quota errors should not break the player.
  }
}

function urlSpecifiesSettings(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return Object.keys(SEARCH_PARAMS).some((key) => params.has(key));
}

function isChangeRedundant(settings: HelioPlayerSettings, change: Partial<HelioPlayerSettings>) {
  return Object.keys(change).every(
    (key) => settings[key as keyof typeof settings] === change[key as keyof typeof change]
  );
}

export function HelioPlayerSettingsProvider({ children }: React.PropsWithChildren) {
  const [querySettings, setQuerySettings] = useQueryStates(SEARCH_PARAMS, { clearOnDefault: true });
  const [settings, setSettings] = useState<HelioPlayerSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...querySettings,
  }));
  const restoredFromStorage = useRef(false);

  // A shared URL wins. A bare visit restores the last local choice.
  useEffect(() => {
    if (restoredFromStorage.current) return;
    restoredFromStorage.current = true;
    if (urlSpecifiesSettings()) {
      writeStoredSettings({ ...DEFAULT_SETTINGS, ...querySettings });
      return;
    }
    const stored = readStoredSettings();
    if (Object.keys(stored).length === 0) return;
    setSettings((previous) => ({ ...previous, ...stored }));
  }, [querySettings]);

  useEffect(() => {
    if (!restoredFromStorage.current) return;
    writeStoredSettings(settings);
  }, [settings]);

  // Always sync query with settings as history navigation should not change them.
  useEffect(() => {
    // Skip update if already in sync to avoid infinite loop
    if (isChangeRedundant(settings, querySettings)) return;
    setQuerySettings(settings);
  }, [settings, setQuerySettings, querySettings]);

  const changeSettings: HelioPlayerSettingsChanger = useCallback(
    (change) =>
      setSettings((previous) => {
        if (isChangeRedundant(previous, change)) return previous;
        return { ...previous, ...change };
      }),
    []
  );
  const settingsUse = useMemo(
    () => [settings, changeSettings] as const,
    [settings, changeSettings]
  );
  return (
    <HelioPlayerSettingsContext.Provider value={settingsUse}>
      {children}
    </HelioPlayerSettingsContext.Provider>
  );
}
