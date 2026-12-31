import { useCallback, useEffect } from 'react';
import { ThemeContext } from './theme-context';

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  useEffect(() => {
    document.documentElement.classList.remove('dark');
    localStorage.removeItem('theme');
  }, []);

  const noop = useCallback(() => {}, []);

  return (
    <ThemeContext.Provider value={{ theme: 'light', toggleTheme: noop, pauseTheme: noop, resumeTheme: noop }}>
      {children}
    </ThemeContext.Provider>
  );
};
