import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { ArticleItem, Lang } from '../services/firestoreApi';

interface AppContextValue {
  lang: Lang;
  isHe: boolean;
  setLang: (next: Lang) => void;
  toggleLang: () => void;
  bookmarks: ArticleItem[];
  isBookmarked: (id: string) => boolean;
  toggleBookmark: (article: ArticleItem) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const LANG_KEY = 'ttd_lang_v1';
const BOOKMARKS_KEY = 'ttd_bookmarks_v1';

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Lang>('en');
  const [bookmarks, setBookmarks] = useState<ArticleItem[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const [savedLang, savedBm] = await Promise.all([
          AsyncStorage.getItem(LANG_KEY),
          AsyncStorage.getItem(BOOKMARKS_KEY),
        ]);
        if (savedLang === 'he' || savedLang === 'en') setLangState(savedLang);
        if (savedBm) setBookmarks(JSON.parse(savedBm));
      } catch (_) {}
    })();
  }, []);

  const setLang = (next: Lang) => {
    setLangState(next);
    Haptics.selectionAsync().catch(() => {});
    AsyncStorage.setItem(LANG_KEY, next).catch(() => {});
  };

  const toggleLang = () => setLang(lang === 'he' ? 'en' : 'he');

  const isBookmarked = (id: string) => bookmarks.some((b) => b.id === id);

  const toggleBookmark = (article: ArticleItem) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setBookmarks((prev) => {
      const exists = prev.some((b) => b.id === article.id);
      const next = exists ? prev.filter((b) => b.id !== article.id) : [article, ...prev];
      AsyncStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  };

  return (
    <AppContext.Provider
      value={{
        lang,
        isHe: lang === 'he',
        setLang,
        toggleLang,
        bookmarks,
        isBookmarked,
        toggleBookmark,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
