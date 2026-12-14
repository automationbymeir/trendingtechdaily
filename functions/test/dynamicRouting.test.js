const express = require('express');
const request = require('supertest');

const logger = { info: jest.fn(), error: jest.fn(), warn: jest.fn() };

function createDbMock({ docs = [] } = {}) {
  const snap = {
    empty: docs.length === 0,
    docs,
    forEach: (cb) => docs.forEach(cb),
  };
  const chain = {
    where: jest.fn(function () { return this; }),
    orderBy: jest.fn(function () { return this; }),
    limit: jest.fn(function () { return this; }),
    get: jest.fn(async () => snap),
    doc: jest.fn(() => ({ get: jest.fn(async () => ({ exists: false })) })),
  };
  return {
    collection: jest.fn(() => chain),
  };
}

function buildApp(handler) {
  const app = express();
  app.get('*', (req, res) => handler(req, res));
  return app;
}

describe('http/routing.handleDynamicRouting & category negotiation', () => {
  beforeEach(() => {
    jest.resetModules();
  });

  test('returns 200 SSR HTML with H1 and markdown alternate for valid category slug', async () => {
    jest.doMock('../config', () => ({ logger, db: createDbMock() }));
    const { handleDynamicRouting } = require('../http/routing');
    const app = buildApp(handleDynamicRouting);

    const res = await request(app).get('/ai').set('Accept', 'text/html');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/html');
    expect(res.headers['vary']).toContain('Accept');
    expect(res.text).toContain('Artificial Intelligence');
    expect(res.text).toContain('href="/ai.md"');
    expect(res.text).toContain('"@type":"BreadcrumbList"');
  });

  test('301-redirects non-canonical category URLs (/category.html?slug=... or legacy section ID) to canonical category path', async () => {
    jest.doMock('../config', () => ({ logger, db: createDbMock() }));
    const { handleDynamicRouting } = require('../http/routing');
    const app = buildApp(handleDynamicRouting);

    const qRes = await request(app).get('/category.html?slug=startups');
    expect(qRes.status).toBe(301);
    expect(qRes.headers.location).toBe('/startups');

    const idRes = await request(app).get('/87XGkoj2MILKxDUIevHj');
    expect(idRes.status).toBe(301);
    expect(idRes.headers.location).toBe('/markets');
  });

  test('returns 200 Markdown with frontmatter for category when Accept: text/markdown', async () => {
    jest.doMock('../config', () => ({ logger, db: createDbMock() }));
    const { handleDynamicRouting } = require('../http/routing');
    const app = buildApp(handleDynamicRouting);

    const res = await request(app).get('/cyber-warfare').set('Accept', 'text/markdown');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/markdown');
    expect(res.headers['vary']).toContain('Accept');
    expect(res.text).toContain('# Cyber Warfare & Sovereign Defense');
  });

  test('returns 404 for invalid slug characters', async () => {
    jest.doMock('../config', () => ({ logger, db: createDbMock() }));
    const { handleDynamicRouting } = require('../http/routing');
    const app = buildApp(handleDynamicRouting);

    const res = await request(app).get('/A!');
    expect(res.status).toBe(404);
  });

  test('returns 404 Markdown body with llms.txt reference when unknown path requested with Accept: text/markdown', async () => {
    jest.doMock('../config', () => ({ logger, db: createDbMock() }));
    const { handleDynamicRouting } = require('../http/routing');
    const app = buildApp(handleDynamicRouting);

    const res = await request(app)
      .get('/some-path-that-does-not-exist')
      .set('Accept', 'text/markdown');
    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toContain('text/markdown');
    expect(res.text).toContain('https://www.trendingtechdaily.com/llms.txt');
  });
});
