import {
  createDarkTheme,
  createLightTheme,
  FluentProvider,
  type BrandVariants,
  type Theme,
} from '@fluentui/react-components';
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

const brandRamp: BrandVariants = {
  10: '#061238',
  20: '#0A205C',
  30: '#0E318F',
  40: '#1745BC',
  50: '#2457D6',
  60: '#3D6DE0',
  70: '#5E85E8',
  80: '#7C9BEE',
  90: '#9AB2F3',
  100: '#B6C8F7',
  110: '#CBD8FA',
  120: '#D9E3FC',
  130: '#E4EBFD',
  140: '#EDF2FE',
  150: '#F5F7FF',
  160: '#FBFCFF',
};

const lightTheme: Theme = {
  ...createLightTheme(brandRamp),
  colorBrandForeground1: '#2457D6',
  colorBrandBackground: '#2457D6',
  colorNeutralBackground1: '#FFFFFF',
  colorNeutralBackground2: '#F4F7FC',
  colorNeutralBackground3: '#EDF2F8',
  colorNeutralForeground1: '#172033',
  colorNeutralForeground2: '#68738A',
  colorNeutralStroke1: '#D8DFEA',
  fontFamilyBase: '"Segoe UI Variable", "Segoe UI", system-ui, sans-serif',
};

const darkTheme: Theme = {
  ...createDarkTheme(brandRamp),
  colorBrandForeground1: '#9AB2F3',
  colorBrandBackground: '#2457D6',
  colorNeutralBackground1: '#172033',
  colorNeutralBackground2: '#111827',
  colorNeutralBackground3: '#202B40',
  colorNeutralForeground1: '#F3F6FC',
  colorNeutralForeground2: '#A8B3C6',
  colorNeutralStroke1: '#39465D',
  fontFamilyBase: '"Segoe UI Variable", "Segoe UI", system-ui, sans-serif',
};

interface ThemeContextValue {
  mode: 'light' | 'dark';
  toggle: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<'light' | 'dark'>(() =>
    window.localStorage.getItem('northstar-theme') === 'dark' ? 'dark' : 'light',
  );
  const value = useMemo(
    () => ({
      mode,
      toggle: () =>
        setMode((current) => {
          const next = current === 'light' ? 'dark' : 'light';
          window.localStorage.setItem('northstar-theme', next);
          return next;
        }),
    }),
    [mode],
  );
  const theme = mode === 'light' ? lightTheme : darkTheme;
  return (
    <ThemeContext.Provider value={value}>
      <FluentProvider theme={theme} className="app-provider" data-theme={mode}>
        {children}
      </FluentProvider>
    </ThemeContext.Provider>
  );
}

export function useThemeMode(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useThemeMode must be used within ThemeProvider.');
  return context;
}
