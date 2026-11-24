import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ThemeContext, applyTheme, getInitialTheme, getPalette, type ThemeName } from './theme';

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<ThemeName>(getInitialTheme);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const palette = useMemo(() => getPalette(theme), [theme]);
  const value = useMemo(() => ({ theme, palette, toggleTheme }), [theme, palette, toggleTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};
