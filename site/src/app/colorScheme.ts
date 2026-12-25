export const COLOR_SCHEMES = ['system', 'dark', 'light'] as const;
export type ColorScheme = (typeof COLOR_SCHEMES)[number];

export const COLOR_SCHEME_STORAGE_KEY = 'heliotime.colorScheme';
export const DEFAULT_COLOR_SCHEME: ColorScheme = 'system';

export function parseColorScheme(value: unknown): ColorScheme | undefined {
  if (value === 'system' || value === 'dark' || value === 'light') return value;
  return undefined;
}

export function applyColorScheme(scheme: ColorScheme) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (scheme === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', scheme);
  try {
    window.localStorage.setItem(COLOR_SCHEME_STORAGE_KEY, scheme);
  } catch {
    // Private mode and quota errors should not break the player.
  }
}

export function readStoredColorScheme(): ColorScheme | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    return parseColorScheme(window.localStorage.getItem(COLOR_SCHEME_STORAGE_KEY));
  } catch {
    return undefined;
  }
}

export function resolveColorScheme(
  scheme: ColorScheme,
  systemDark: boolean
): 'dark' | 'light' {
  if (scheme === 'dark' || scheme === 'light') return scheme;
  return systemDark ? 'dark' : 'light';
}

// Runs before paint so a stored dark choice is not replaced by a light first frame.
export const COLOR_SCHEME_BOOTSTRAP = `(function(){try{var a={system:1,dark:1,light:1};var p=new URLSearchParams(location.search).get('colorScheme');var s=localStorage.getItem('${COLOR_SCHEME_STORAGE_KEY}');var c=a[p]?p:a[s]?s:'system';var r=document.documentElement;if(c==='dark'||c==='light')r.setAttribute('data-theme',c);else r.removeAttribute('data-theme');}catch(e){}})();`;
