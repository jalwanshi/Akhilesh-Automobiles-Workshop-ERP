import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { LanguageCode, ThemeMode } from '@/types/common';
import enDict from '@/locales/en.json';
import hiDict from '@/locales/hi.json';

type Dictionary = typeof enDict;

interface PreferencesContextValue {
  theme: ThemeMode;
  language: LanguageCode;
  toggleTheme: () => void;
  setTheme: (mode: ThemeMode) => void;
  toggleLanguage: () => void;
  setLanguage: (lang: LanguageCode) => void;
  t: (path: string) => string;
}

const THEME_STORAGE_KEY = 'aa_erp_theme';
const LANG_STORAGE_KEY = 'aa_erp_lang';

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

function resolvePath(dict: Dictionary, path: string): string {
  const parts = path.split('.');
  let current: unknown = dict;
  for (const part of parts) {
    if (current && typeof current === 'object' && part in current) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return path;
    }
  }
  return typeof current === 'string' ? current : path;
}

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const theme: ThemeMode = 'dark';

  const [language, setLanguageState] = useState<LanguageCode>(() => {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    return saved === 'hi' ? 'hi' : 'en';
  });

  useEffect(() => {
    document.documentElement.classList.add('dark');
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
  }, []);

  useEffect(() => {
    localStorage.setItem(LANG_STORAGE_KEY, language);
  }, [language]);

  const setTheme = useCallback((_mode: ThemeMode) => {
    void _mode;
    document.documentElement.classList.add('dark');
  }, []);
  const toggleTheme = useCallback(() => {
    document.documentElement.classList.add('dark');
  }, []);

  const setLanguage = useCallback((lang: LanguageCode) => setLanguageState(lang), []);
  const toggleLanguage = useCallback(
    () => setLanguageState((prev) => (prev === 'en' ? 'hi' : 'en')),
    [],
  );

  const t = useCallback(
    (path: string) => {
      const dict = language === 'hi' ? hiDict : enDict;
      return resolvePath(dict as Dictionary, path);
    },
    [language],
  );

  return (
    <PreferencesContext.Provider
      value={{
        theme,
        language,
        toggleTheme,
        setTheme,
        toggleLanguage,
        setLanguage,
        t,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePreferences must be used within PreferencesProvider');
  return ctx;
}

