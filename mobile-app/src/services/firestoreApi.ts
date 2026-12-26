import AsyncStorage from '@react-native-async-storage/async-storage';

const PROJECT_ID = 'trendingtech-daily';
const RUN_QUERY_URL = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents:runQuery`;
const SITE_ORIGIN = 'https://www.trendingtechdaily.com';

export type Lang = 'en' | 'he';

export interface ArticleItem {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  contentHtml: string;
  paragraphs: string[];
  category: string;
  author: string;
  featuredImage: string;
  createdAt: string;
  readingTimeMinutes: number;
  language: Lang;
  canonicalUrl: string;
  tags: string[];
}

export interface AiToolItem {
  id: string;
  slug: string;
  name: string;
  type: string;
  category: string;
  pricing: string;
  homepage: string;
  repoUrl: string;
  installCommand: string;
  iconUrl: string;
  shortDescEn: string;
  shortDescHe: string;
  descriptionEn: string;
  descriptionHe: string;
  editorialVerdict: string;
  quickStartEn: string[];
  quickStartHe: string[];
  trendingScore: number;
}

const LEGACY_SECTION_MAP: Record<string, string> = {
  o2EUdZWBkGHIt4wPqHQj: 'ai',
  xVFGnQ5Dl69ax7zpumKb: 'computing',
  '87XGkoj2MILKxDUIevHj': 'markets',
  eO8mkIWvuVKYlovLnWh7: 'startups',
  SxITT4djiI0ok6WHE2io: 'chips',
  yC9gB7sJVxTMUIMoovwB: 'cybersecurity',
  xQkWIa01VBVxjw6aG3aE: 'gadgets',
  technology: 'ai',
  security: 'cybersecurity',
  'stock-market': 'markets',
  websites: 'chips',
  world: 'top-stories',
};

function decodeFirestoreVal(v: any): any {
  if (!v || typeof v !== 'object') return undefined;
  if ('stringValue' in v) return v.stringValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('timestampValue' in v) return v.timestampValue;
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) {
    return (v.arrayValue.values || []).map(decodeFirestoreVal);
  }
  if ('mapValue' in v) {
    const out: Record<string, any> = {};
    for (const [k, val] of Object.entries(v.mapValue.fields || {})) {
      out[k] = decodeFirestoreVal(val);
    }
    return out;
  }
  return undefined;
}

function decodeDoc(doc: any): { id: string; data: Record<string, any> } | null {
  if (!doc || !doc.name || !doc.fields) return null;
  const parts = String(doc.name).split('/');
  const id = parts[parts.length - 1];
  const data: Record<string, any> = {};
  for (const [k, v] of Object.entries(doc.fields)) {
    data[k] = decodeFirestoreVal(v);
  }
  return { id, data };
}

function normalizeCategory(raw: any): string {
  if (!raw) return 'ai';
  const s = String(raw).trim();
  if (LEGACY_SECTION_MAP[s]) return LEGACY_SECTION_MAP[s];
  if (/^[A-Za-z0-9_-]{16,}$/.test(s)) return 'ai';
  const norm = s.toLowerCase().replace(/[^a-z0-9-]/g, '-');
  return LEGACY_SECTION_MAP[norm] || norm || 'ai';
}

export function htmlToParagraphs(html: string): string[] {
  if (!html) return [];
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<figure[\s\S]*?<\/figure>/gi, '')
    .replace(/<\/(p|h1|h2|h3|h4|li|blockquote|pre|div)>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–');

  return cleaned
    .split(/\n{2,}/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter((p) => p.length > 12);
}

export async function fetchArticles(lang: Lang, limit = 30): Promise<ArticleItem[]> {
  const collectionId = lang === 'he' ? 'he_articles' : 'articles';
  const cacheKey = `ttd_cache_${collectionId}`;

  try {
    const res = await fetch(RUN_QUERY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'published' },
              op: 'EQUAL',
              value: { booleanValue: true },
            },
          },
          orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }],
          limit,
        },
      }),
    });

    if (!res.ok) throw new Error(`Firestore query HTTP ${res.status}`);
    const rows = await res.json();
    const items: ArticleItem[] = [];

    for (const row of rows) {
      const parsed = decodeDoc(row.document);
      if (!parsed) continue;
      const d = parsed.data;
      const title = String(d.title || '').trim();
      if (!title) continue;
      const category = normalizeCategory(d.category || d.section);
      const slug = String(d.slug || parsed.id).trim();
      const canonicalUrl = lang === 'he'
        ? `${SITE_ORIGIN}/he/${category}/${slug}`
        : `${SITE_ORIGIN}/${category}/${slug}`;

      const contentHtml = String(d.content || d.body || d.excerpt || '');
      const paragraphs = htmlToParagraphs(contentHtml);
      const excerpt = String(d.excerpt || d.summary || paragraphs[0] || '').trim();

      items.push({
        id: parsed.id,
        title,
        slug,
        excerpt,
        contentHtml,
        paragraphs: paragraphs.length ? paragraphs : [excerpt],
        category,
        author: String(d.author || (lang === 'he' ? 'מערכת TrendingTech Daily' : 'TrendingTech Editorial Desk')),
        featuredImage: String(d.featuredImage || d.imageUrl || `${SITE_ORIGIN}/icon-512.png`),
        createdAt: String(d.createdAt || d.publishedAt || new Date().toISOString()),
        readingTimeMinutes: Number(d.readingTimeMinutes) || Math.max(2, Math.round(paragraphs.join(' ').split(' ').length / 180)),
        language: lang,
        canonicalUrl,
        tags: Array.isArray(d.tags) ? d.tags.map(String) : [],
      });
    }

    await AsyncStorage.setItem(cacheKey, JSON.stringify(items)).catch(() => {});
    return items;
  } catch (err) {
    const cached = await AsyncStorage.getItem(cacheKey).catch(() => null);
    if (cached) return JSON.parse(cached);
    throw err;
  }
}

export async function fetchAiTools(limit = 50): Promise<AiToolItem[]> {
  const cacheKey = 'ttd_cache_ai_tools';
  try {
    const res = await fetch(RUN_QUERY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'ai_tools' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'published' },
              op: 'EQUAL',
              value: { booleanValue: true },
            },
          },
          orderBy: [{ field: { fieldPath: 'trendingScore' }, direction: 'DESCENDING' }],
          limit,
        },
      }),
    });

    if (!res.ok) throw new Error(`AI tools HTTP ${res.status}`);
    const rows = await res.json();
    const items: AiToolItem[] = [];

    for (const row of rows) {
      const parsed = decodeDoc(row.document);
      if (!parsed) continue;
      const d = parsed.data;
      if (!d.name) continue;
      items.push({
        id: parsed.id,
        slug: String(d.slug || parsed.id),
        name: String(d.name),
        type: String(d.type || 'ai-tool'),
        category: String(d.category || 'coding'),
        pricing: String(d.pricing || 'freemium'),
        homepage: String(d.homepage || `${SITE_ORIGIN}/ai-tools/${d.slug || parsed.id}`),
        repoUrl: String(d.repoUrl || ''),
        installCommand: String(d.installCommand || ''),
        iconUrl: String(d.iconUrl || `${SITE_ORIGIN}/favicon-96x96.png`),
        shortDescEn: String(d.shortDesc_en || d.description_en || ''),
        shortDescHe: String(d.shortDesc_he || d.shortDesc_en || ''),
        descriptionEn: String(d.description_en || d.shortDesc_en || ''),
        descriptionHe: String(d.description_he || d.description_en || ''),
        editorialVerdict: String(d.editorialVerdict || d.claudeTake || ''),
        quickStartEn: Array.isArray(d.quickStart_en) ? d.quickStart_en.map(String) : [],
        quickStartHe: Array.isArray(d.quickStart_he) ? d.quickStart_he.map(String) : [],
        trendingScore: Number(d.trendingScore) || 75,
      });
    }

    await AsyncStorage.setItem(cacheKey, JSON.stringify(items)).catch(() => {});
    return items;
  } catch (err) {
    const cached = await AsyncStorage.getItem(cacheKey).catch(() => null);
    if (cached) return JSON.parse(cached);
    throw err;
  }
}
