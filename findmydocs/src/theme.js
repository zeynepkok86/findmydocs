import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance, StyleSheet, useColorScheme } from 'react-native';
import Storage from 'expo-sqlite/kv-store';

const PALETTES = {
  light: {
    background: '#f1f3f4',
    surface: '#ffffff',
    text: '#202124',
    textSecondary: '#5f6368',
    muted: '#9aa0a6',
    border: '#dadce0',
    primary: '#1a73e8',
    primaryFill: '#1a73e8',
    onPrimary: '#ffffff',
    danger: '#d93025',
    success: '#137333',
    warning: '#7a5a00',
    warningSurface: '#fef7e0',
    successSurface: '#e6f4ea',
    primarySurface: '#e8f0fe',
    targetSurface: '#f1f6fe',
    mark: '#fde293',
    markText: '#202124',
  },
  dark: {
    background: '#121316',
    surface: '#1e1f22',
    text: '#e8eaed',
    textSecondary: '#a6abb1',
    muted: '#80868b',
    border: '#3c4043',
    primary: '#8ab4f8',
    primaryFill: '#1a73e8',
    onPrimary: '#ffffff',
    danger: '#f28b82',
    success: '#81c995',
    warning: '#fdd663',
    warningSurface: '#3a3118',
    successSurface: '#1e3a27',
    primarySurface: '#1f2f4d',
    targetSurface: '#1f2a3d',
    mark: '#7a5f00',
    markText: '#ffffff',
  },
};

export const THEME_MODES = [
  { key: 'system', label: 'Sistem' },
  { key: 'light', label: 'Açık' },
  { key: 'dark', label: 'Koyu' },
];

const STORAGE_KEY = 'themeMode';

const ThemeContext = createContext(null);

const readSavedMode = () => {
  const saved = Storage.getItemSync(STORAGE_KEY);
  return THEME_MODES.some((m) => m.key === saved) ? saved : 'system';
};

export const ThemeProvider = ({ children }) => {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState(readSavedMode);

  // Keeps native parts such as alerts and the keyboard in the same theme.
  useEffect(() => {
    Appearance.setColorScheme(mode === 'system' ? 'auto' : mode);
  }, [mode]);

  const scheme = (mode === 'system' ? systemScheme : mode) === 'dark' ? 'dark' : 'light';

  const value = useMemo(() => {
    const setMode = (next) => {
      setModeState(next);
      Storage.setItem(STORAGE_KEY, next);
    };
    return { mode, setMode, scheme, colors: PALETTES[scheme] };
  }, [mode, scheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => useContext(ThemeContext);

// Builds both variants once and returns a hook that picks the active one.
export const createStyles = (factory) => {
  const variants = {
    light: StyleSheet.create(factory(PALETTES.light)),
    dark: StyleSheet.create(factory(PALETTES.dark)),
  };
  return () => variants[useTheme().scheme];
};
