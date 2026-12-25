'use client';

import { useLayoutEffect } from 'react';
import { applyColorScheme } from '@/app/colorScheme';
import { usePlayerSettings } from './settings';

export default function ColorSchemeSync() {
  const [settings] = usePlayerSettings();
  useLayoutEffect(() => {
    applyColorScheme(settings.colorScheme);
  }, [settings.colorScheme]);
  return null;
}
