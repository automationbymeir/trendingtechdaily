export const COLORS = {
  bg: '#090A0E',
  surface: '#111520',
  surfaceElevated: '#181E2E',
  border: '#232B3E',
  accent: '#E63946',
  accentSoft: 'rgba(230, 57, 70, 0.16)',
  cyan: '#38BDF8',
  emerald: '#10B981',
  amber: '#F59E0B',
  text: '#F8FAFC',
  textSecondary: '#CBD5E1',
  textMuted: '#8B97AD',
};

export const CATEGORIES = [
  { id: 'all', en: 'All', he: 'הכל' },
  { id: 'ai', en: 'AI', he: 'בינה מלאכותית' },
  { id: 'dev', en: 'Dev & OSS', he: 'פיתוח וקוד פתוח' },
  { id: 'chips', en: 'Chips', he: 'שבבים וחומרה' },
  { id: 'cybersecurity', en: 'Security', he: 'סייבר' },
  { id: 'markets', en: 'Markets', he: 'שווקים' },
  { id: 'startups', en: 'Startups', he: 'סטארטאפים' },
] as const;
