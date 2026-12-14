const express = require('express');
const request = require('supertest');

const logger = { info: jest.fn(), error: jest.fn(), warn: jest.fn() };

const SAMPLE_ARTICLE = {
  id: 'doc-123',
  data: () => ({
    title: 'FieldForge: GPU-First EM Simulation Brings High-End EDA to KiCad',
    slug: 'openai-overview',
    category: 'chips',
    excerpt: 'Open-source GPU electromagnetic simulation for KiCad.',
    content: '<p>Paragraph one.</p><p>Paragraph two.</p><p>Paragraph three.</p>',
    author: 'TrendingTech Semiconductor Desk',
    published: true,
    readingTimeMinutes: 3,
    sources: [{ title: 'FieldForge GitHub', url: 'https://github.com/0xSufi/fieldforge', publisher: 'GitHub' }],
    socialMentions: [{ platform: 'X', author: 'Greg Davill', handle: '@GregDavill', quote: 'Automated meshing for KiCad is huge.' }],
    faqs: [{ question: 'What is FieldForge?', answer: 'An open-source GPU-first electromagnetic simulator for KiCad.' }],
  }),
};

function createArticleDbMock(found = true) {
  const docs = found ? [SAMPLE_ARTICLE] : [];
  const snap = { empty: !found, docs, forEach: (cb) => docs.forEach(cb) };
  const chain = {
    where: jest.fn(function () { return this; }),
    orderBy: jest.fn(function () { return this; }),
    limit: jest.fn(function () { return this; }),
    get: jest.fn(async () => snap),
    doc: jest.fn(() => ({ get: jest.fn(async () => ({ exists: false })) })),
  };
  return { collection: jest.fn(() => chain) };
}

describe('http/routing.handleArticleRouting & enHomeRouting', () => {
  beforeEach(() => {
    jest.resetModules();
  });

  test('serves SSR HTML with NewsArticle JSON-LD and socialMentions without crashing', async () => {
    jest.doMock('../config', () => ({ logger, db: createArticleDbMock(true) }));
    const { handleArticleRouting } = require('../http/routing');
    const app = express();
    app.get('*', (req, res) => handleArticleRouting(req, res));

    const res = await request(app).get('/chips/openai-overview').set('Accept', 'text/html');
    expect(res.status).toBe(200);
    expect(res.text).toContain('FieldForge: GPU-First EM Simulation');
    expect(res.text).toContain('Automated meshing for KiCad is huge.');
    expect(res.text).toContain('"@type": "NewsArticle"');
    expect(res.text).toContain('"@type":"BreadcrumbList"');
    expect(res.text).toContain('"@type":"FAQPage"');
    expect(res.text).toContain('Related Interactive Tools & Benchmarks');
    expect(res.text).toContain('/tools/vram-calculator');
  });

  test('301-redirects legacy Firestore section ID or wrong category path to canonical article path', async () => {
    jest.doMock('../config', () => ({ logger, db: createArticleDbMock(true) }));
    const { handleArticleRouting } = require('../http/routing');
    const app = express();
    app.get('*', (req, res) => handleArticleRouting(req, res));

    const legacyRes = await request(app).get('/87XGkoj2MILKxDUIevHj/openai-overview');
    expect(legacyRes.status).toBe(301);
    expect(legacyRes.headers.location).toBe('/chips/openai-overview');

    const queryRes = await request(app).get('/article?slug=openai-overview');
    expect(queryRes.status).toBe(301);
    expect(queryRes.headers.location).toBe('/chips/openai-overview');
  });

  test('serves Markdown twin for article .md suffix', async () => {
    jest.doMock('../config', () => ({ logger, db: createArticleDbMock(true) }));
    const { handleArticleRouting } = require('../http/routing');
    const app = express();
    app.get('*', (req, res) => handleArticleRouting(req, res));

    const res = await request(app).get('/chips/openai-overview.md');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/markdown');
    expect(res.text).toContain('# FieldForge: GPU-First EM Simulation');
  });

  test('returns 404 for invalid slugs without querying Firestore', async () => {
    const dbMock = createArticleDbMock(false);
    jest.doMock('../config', () => ({ logger, db: dbMock }));
    const { handleArticleRouting } = require('../http/routing');
    const app = express();
    app.get('*', (req, res) => handleArticleRouting(req, res));

    const res = await request(app).get('/AI/Invalid@@slug');
    expect(res.status).toBe(404);
    expect(dbMock.collection).not.toHaveBeenCalled();
  });

  test('returns 404 for multi-segment unknown paths', async () => {
    jest.doMock('../config', () => ({ logger, db: createArticleDbMock(false) }));
    const { handleArticleRouting } = require('../http/routing');
    const app = express();
    app.get('*', (req, res) => handleArticleRouting(req, res));

    const res = await request(app).get('/a/b/c');
    expect(res.status).toBe(404);
  });

  test('handleEnHomepage negotiates text/markdown with Vary: Accept and serves HTML for browsers', async () => {
    jest.doMock('../config', () => ({ logger, db: createArticleDbMock(true) }));
    const { handleEnHomepage } = require('../http/enHomeRouting');
    const app = express();
    app.get('/', (req, res) => handleEnHomepage(req, res));

    const mdRes = await request(app).get('/').set('Accept', 'text/markdown');
    expect(mdRes.status).toBe(200);
    expect(mdRes.headers['content-type']).toContain('text/markdown');
    expect(mdRes.headers['vary']).toContain('Accept');
    expect(mdRes.text).toContain('# TrendingTech Daily');

    const htmlRes = await request(app).get('/').set('Accept', 'text/html');
    expect(htmlRes.status).toBe(200);
    expect(htmlRes.headers['content-type']).toContain('text/html');
    expect(htmlRes.headers['vary']).toContain('Accept');
    expect(htmlRes.text).toContain('<h1');
  });

  test('serveSitemap generates valid Google News XML sitemap on /news-sitemap.xml', async () => {
    const freshDoc = {
      id: 'news-1',
      data: () => ({
        title: 'Fresh Silicon Breakthrough Today',
        slug: 'fresh-silicon-breakthrough',
        category: 'chips',
        published: true,
        publishedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      }),
    };
    const snap = { empty: false, docs: [freshDoc], forEach: (cb) => [freshDoc].forEach(cb) };
    const chain = {
      where: jest.fn(function () { return this; }),
      orderBy: jest.fn(function () { return this; }),
      select: jest.fn(function () { return this; }),
      limit: jest.fn(function () { return this; }),
      get: jest.fn(async () => snap),
    };
    jest.doMock('../config', () => ({ logger, db: { collection: jest.fn(() => chain) } }));
    const { serveSitemap } = require('../http/sitemap');
    const app = express();
    app.get('/news-sitemap.xml', (req, res) => serveSitemap(req, res));

    const res = await request(app).get('/news-sitemap.xml');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('application/xml');
    expect(res.text).toContain('xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"');
    expect(res.text).toContain('<news:name>TrendingTech Daily</news:name>');
    expect(res.text).toContain('https://www.trendingtechdaily.com/chips/fresh-silicon-breakthrough');
  });
});
