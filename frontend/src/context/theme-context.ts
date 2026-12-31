import { createContext, useContext } from 'react';

export type Theme = 'light' | 'dark';

interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
  pauseTheme: () => void;
  resumeTheme: () => void;
}

export const ThemeContext = createContext<ThemeContextType>({
  theme: 'light',
  toggleTheme: () => {},
  pauseTheme: () => {},
  resumeTheme: () => {},
});

export const useTheme = () => useContext(ThemeContext);
