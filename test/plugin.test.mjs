// Offline + live smoke tests for the host half. Run: node --test test/plugin.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { apply } from '../index.js';

/** Optional key for live read-only calls; never printed. Live tests are skipped when unset. */
const LIVE_KEY = process.env.PLUSVIBEAPI_LIVE_KEY || '';

function makeHarness(initialKey, options = {}) {
  const keyStore = new Map(initialKey ? [['PLUSVIBEAPI_API_KEY', initialKey]] : []);
  const tools = new Map();
  const searchProviders = [];
  const fetchProviders = [];
  const routes = [];
  const calls = { set: [], unset: [] };
  const credentials = {
    async resolve(ref) {
      const value = keyStore.get(ref);
      return value ? { value, source: 'stored' } : undefined;
    },
    async describe(ref) {
      const value = keyStore.get(ref);
      return { configured: !!value, source: 'stored', writable: true, masked: value ? 'sk-…' + value.slice(-4) : undefined };
    },
    async set(ref, value) { calls.set.push([ref, value]); keyStore.set(ref, value); },
    async unset(ref) { calls.unset.push(ref); keyStore.delete(ref); },
  };
  const ctx = {
    tools: { register(tool) { tools.set(tool.name, tool); return () => tools.delete(tool.name); } },
    web: {
      registerSearchProvider(p) { searchProviders.push(p); return () => searchProviders.splice(searchProviders.indexOf(p), 1); },
      registerFetchProvider(p) { fetchProviders.push(p); return () => fetchProviders.splice(fetchProviders.indexOf(p), 1); },
    },
    webServer: { register(route) { routes.push(route); return () => routes.splice(routes.indexOf(route), 1); } },
    get(name) {
      if (name === 'credentials') return credentials;
      if (name === 'configEditor') return options.editor;
      return undefined;
    },
    fiber: options.editor?.ownRow ? { entry: options.editor.ownRow } : undefined,
    effect(fn) { return fn(); },
    inject(deps, callback) { callback(ctx); },
  };
  apply(ctx, options.config || {});
  return { tools, searchProviders, fetchProviders, routes, calls, credentials, ownRow: options.editor?.ownRow };
}

function invoke(route, method, url, body) {
  const parsed = new URL(url, 'http://localhost');
  const prefixes = ['/plusvibe-api', '/ru-ai-gateways-api'];
  const matched = prefixes.find((prefix) => parsed.pathname === prefix || parsed.pathname.startsWith(prefix + '/'));
  const tail = matched ? parsed.pathname.slice(matched.length) : parsed.pathname;
  const normalized = route.path + tail + parsed.search;
  const req = Readable.from(body === undefined ? [] : [Buffer.from(JSON.stringify(body))]);
  req.method = method;
  req.url = normalized;
  req.headers = {};
  return new Promise((resolve, reject) => {
    const chunks = [];
    const res = {
      headersSent: false,
      writeHead(status, headers) { this.status = status; this.headers = headers; this.headersSent = true; },
      end(chunk) {
        if (chunk) chunks.push(Buffer.from(chunk));
        try { resolve({ status: this.status, body: JSON.parse(Buffer.concat(chunks).toString('utf8') || 'null') }); }
        catch (error) { reject(error); }
      },
    };
    Promise.resolve(route.handler(req, res)).catch(reject);
  });
}

test('apply registers seven tools, two web providers and the settings route', () => {
  const { tools, searchProviders, fetchProviders, routes } = makeHarness('sk-test');
  assert.deepEqual([...tools.keys()].sort(), [
    'plusvibe_balance', 'plusvibe_extract', 'plusvibe_image', 'plusvibe_models',
    'plusvibe_pricing', 'plusvibe_search', 'plusvibe_usage',
  ]);
  for (const tool of tools.values()) {
    assert.equal(typeof tool.description, 'string');
    assert.equal(tool.parameters.type, 'object');
    assert.equal(typeof tool.execute, 'function');
    assert.equal(typeof tool.output.render, 'function');
    assert.deepEqual(tool.output.render({}, { ok: 1 }), [{ type: 'text', text: '{"ok":1}' }]);
  }
  assert.equal(searchProviders[0].id, 'plusvibe');
  assert.equal(fetchProviders[0].id, 'plusvibe');
  assert.equal(searchProviders[0].available(), true);
  assert.equal(routes[0].kind, 'prefix');
  assert.equal(routes[0].path, '/ru-ai-gateways-api');
  assert.equal(routes[1].path, '/plusvibe-api');
  assert.equal(routes[0].auth, undefined, 'route keeps the web server default (required) auth');
  assert.deepEqual(tools.get('plusvibe_search').parameters.required, ['query']);
  assert.deepEqual(tools.get('plusvibe_extract').parameters.required, ['urls']);
});

test('missing key: tools throw a clear error, provider reports not ready, route reports unconfigured', async () => {
  const h = makeHarness(undefined);
  await assert.rejects(() => h.tools.get('plusvibe_balance').execute({}, {}), /no API key/);
  assert.equal(await h.searchProviders[0].ready(), false);
  const res = await invoke(h.routes[0], 'GET', '/plusvibe-api/overview');
  assert.equal(res.status, 200);
  assert.equal(res.body.key.configured, false);
  assert.equal(res.body.balance, undefined);
});

test('live read-only tools return real data', { skip: !LIVE_KEY }, async () => {
  const h = makeHarness(LIVE_KEY);
  const balance = await h.tools.get('plusvibe_balance').execute({}, {});
  assert.equal(typeof balance.balance_rub, 'number');
  assert.equal(balance.currency, 'RUB');

  const usage = await h.tools.get('plusvibe_usage').execute({ page: 1, limit: 2 }, {});
  assert.equal(usage.page, 1);
  assert.ok(Array.isArray(usage.data));
  assert.ok(usage.total >= usage.data.length);
  if (usage.data.length > 0) {
    assert.equal(typeof usage.data[0].model, 'string');
    assert.equal(typeof usage.data[0].total_tokens, 'number');
    assert.equal(typeof usage.data[0].cost_rub, 'number');
    assert.equal(usage.data[0].cost_detail, undefined, 'verbose cost detail is dropped');
  }

  const models = await h.tools.get('plusvibe_models').execute({ query: 'deepseek-v4.1-flash-1017', limit: 5 }, {});
  assert.ok(models.total > 0);
  assert.ok(models.models.some((m) => m.id === 'deepseek-v4.1-flash-1017'));
  assert.equal(typeof models.models[0].input_per_1m, 'number');

  const pricing = await h.tools.get('plusvibe_pricing').execute({ model: 'deepseek-v4.1-flash-1017', limit: 2 }, {});
  assert.equal(pricing.currency, 'RUB');
  assert.ok(pricing.tools.web_search.modes.turbo.price > 0);
  assert.ok(pricing.models.length <= 2);
  assert.ok(Array.isArray(pricing.models[0].variants));
});

test('invalid key maps to a helpful 401 error', { skip: !LIVE_KEY }, async () => {
  const h = makeHarness('sk-pv-invalid-key-for-test');
  await assert.rejects(() => h.tools.get('plusvibe_balance').execute({}, {}), (error) => {
    assert.equal(error.status, 401);
    assert.match(error.message, /RU AI Gateways → PlusVibeAPI/);
    return true;
  });
});

test('route: overview, key set/unset (in-memory store), search validation', async () => {
  const h = makeHarness(undefined);
  const route = h.routes[0];

  const before = await invoke(route, 'GET', '/plusvibe-api/overview');
  assert.equal(before.body.key.configured, false);

  const saved = await invoke(route, 'POST', '/plusvibe-api/key', { value: '  sk-test-123  ' });
  assert.equal(saved.status, 200);
  assert.equal(saved.body.ok, true);
  assert.equal(saved.body.key.configured, true);
  assert.deepEqual(h.calls.set[0], ['PLUSVIBEAPI_API_KEY', 'sk-test-123']);

  const bad = await invoke(route, 'POST', '/plusvibe-api/key', { value: '   ' });
  assert.equal(bad.status, 400);

  const search = await invoke(route, 'POST', '/plusvibe-api/search', { query: '  ' });
  assert.equal(search.status, 400);

  const unknown = await invoke(route, 'GET', '/plusvibe-api/nope');
  assert.equal(unknown.status, 404);

  const removed = await invoke(route, 'DELETE', '/plusvibe-api/key');
  assert.equal(removed.status, 200);
  assert.equal(removed.body.key.configured, false);
  assert.equal(h.calls.unset[0], 'PLUSVIBEAPI_API_KEY');
});

test('route: overview aggregates balance, usage and models for a live key', { skip: !LIVE_KEY }, async () => {
  const h = makeHarness(LIVE_KEY);
  const res = await invoke(h.routes[0], 'GET', '/plusvibe-api/overview');
  assert.equal(res.status, 200);
  assert.equal(res.body.key.configured, true);
  assert.equal(typeof res.body.balance.balance_rub, 'number');
  assert.equal(typeof res.body.usage.total, 'number');
  assert.ok(res.body.usage.data.length <= 8);
  assert.ok(res.body.models.length > 50);
  assert.equal(typeof res.body.models[0].input_per_1m, 'number');
  assert.ok(Array.isArray(res.body.pricing) && res.body.pricing.length > 50);
  assert.equal(res.body.pricingError, undefined);
  const flash = res.body.pricing.find((p) => p.model === 'deepseek-v4.1-flash-1017');
  assert.ok(flash && flash.variants.length > 1);
  assert.ok(flash.variants.some((v) => typeof v.provider_alias === 'string' && v.provider_alias !== ''));
  assert.equal(typeof res.body.dsh?.canEdit, 'boolean');
  assert.equal(res.body.balanceError, undefined);
  assert.equal(res.body.usageError, undefined);
  assert.equal(res.body.modelsError, undefined);
});

test('web providers build DSH-shaped requests from PlusVibeAPI payloads', async () => {
  const h = makeHarness('sk-test');
  // Stub fetch so no paid call is made; assert the provider mapping only.
  const realFetch = globalThis.fetch;
  const seen = [];
  globalThis.fetch = async (url, init) => {
    seen.push({ url: String(url), init });
    const isExtract = String(url).endsWith('/v1/extract');
    const payload = isExtract
      ? { object: 'extract.results', results: [{ url: 'https://example.com/', title: 'Example', content: '# Hello' }], failed: [], cost_rub: 0.15 }
      : { results: [{ title: 'T1', url: 'https://a.test/', snippet: 'S1' }, { title: 'T2', url: 'https://b.test/', snippet: 'S2' }], cost_rub: 0.13 };
    return new Response(JSON.stringify(payload), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  try {
    const search = await h.searchProviders[0].search({ query: 'hello', maxResults: 2 }, undefined);
    assert.equal(seen[0].url, 'https://plusvibeapi.ru/v1/search');
    assert.deepEqual(JSON.parse(seen[0].init.body), { query: 'hello', max_results: 2, mode: 'turbo' });
    assert.equal(seen[0].init.headers.authorization, 'Bearer sk-test');
    assert.equal(search.sources.length, 2);
    assert.equal(search.sources[0].url, 'https://a.test/');
    assert.equal(search.sources[0].snippet, 'S1');
    assert.equal(search.truncated, false);

    const fetched = await h.fetchProviders[0].fetch({ url: 'https://example.com/' }, undefined);
    assert.equal(seen[1].url, 'https://plusvibeapi.ru/v1/extract');
    assert.deepEqual(JSON.parse(seen[1].init.body), { urls: ['https://example.com/'] });
    assert.equal(fetched.statusCode, 200);
    assert.equal(fetched.body.kind, 'text');
    assert.equal(fetched.body.content, '# Hello');
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('web search provider maps summary answers and failed extractions', async () => {
  const h = makeHarness('sk-test');
  const realFetch = globalThis.fetch;
  let mode = 'summary';
  globalThis.fetch = async () => {
    if (mode === 'summary') {
      return new Response(JSON.stringify({ object: 'search.summary', answer: 'The answer.', sources: [{ index: 1, url: 'https://x.test/', title: 'X' }], cost_rub: 1.4 }), { status: 200 });
    }
    return new Response(JSON.stringify({ object: 'extract.results', results: [], failed: [{ url: 'https://x.test/', error: 'not found', status: 404 }], cost_rub: 0 }), { status: 200 });
  };
  try {
    const search = await h.searchProviders[0].search({ query: 'q' }, undefined);
    assert.equal(search.content, 'The answer.');
    assert.equal(search.sources[0].url, 'https://x.test/');
    assert.equal(search.sources[0].title, 'X');

    mode = 'failed';
    const fetched = await h.fetchProviders[0].fetch({ url: 'https://x.test/' }, undefined);
    assert.equal(fetched.statusCode, 404);
    assert.equal(fetched.body.content, 'not found');
  } finally {
    globalThis.fetch = realFetch;
  }
});

function makeEditor(initialModels) {
  const row = {
    options: {
      id: 'llm-pi-ai',
      config: {
        providers: {
          openai: {
            apiKeyEnv: 'OPENAI_API_KEY',
            models: [{ id: 'gpt-4o', name: 'GPT-4o' }],
          },
          plusvibeapi: {
            apiKeyEnv: 'PLUSVIBEAPI_API_KEY',
            api: 'openai-completions',
            baseURL: 'https://plusvibeapi.ru/v1',
            models: initialModels.map((m) => ({ ...m })),
          },
        },
      },
    },
  };
  const ownRow = { options: { id: 'ru-ai-gateways', config: {} } };
  const editor = {
    row,
    ownRow,
    edits: 0,
    writes: 0,
    entries: () => [row, ownRow],
    async edit(entry, change) {
      assert.ok(entry === row || entry === ownRow, 'unexpected config entry');
      editor.edits += 1;
      const current = structuredClone(entry.options.config);
      const next = change(current);
      if (JSON.stringify(next) !== JSON.stringify(entry.options.config)) {
        entry.options.config = next;
        editor.writes += 1;
      }
    },
  };
  return editor;
}

function stubPlusVibeFetch() {
  const payloads = {
    '/v1/models': {
      object: 'list',
      data: [
        { id: 'model-one', display_name: 'Model One', type: 'chat', context_length: 900000, max_output_tokens: 393216 },
        { id: 'model-embed', display_name: 'Model Embed', type: 'embedding', context_length: 8192 },
      ],
    },
    '/v1/pricing': {
      data: [
        {
          model: 'model-one',
          variants: [
            { addressAs: 'model-one', providerAlias: 'main', isDefault: true, inputRub: 2, outputRub: 8, cacheReadRub: 0.5 },
            { addressAs: 'model-one:cheap', providerAlias: 'cheap', isDefault: false, inputRub: 0.88, outputRub: 4.4, cacheReadRub: 0.09 },
          ],
        },
      ],
    },
    '/v1/balance': { balance_rub: 100, currency: 'RUB' },
    '/v1/generations': { total: 0, data: [], page: 1, limit: 8 },
  };
  return async (url) => {
    const pathname = new URL(String(url)).pathname;
    const payload = payloads[pathname];
    if (!payload) return new Response(JSON.stringify({ error: 'unexpected path ' + pathname }), { status: 404 });
    return new Response(JSON.stringify(payload), { status: 200, headers: { 'content-type': 'application/json' } });
  };
}

test('route: POST /models adds the chosen channel to the DSH llm-pi-ai config via configEditor', async () => {
  const editor = makeEditor([{ id: 'model-one', name: 'Model One', contextWindow: 900000, maxTokens: 393216 }]);
  const h = makeHarness('sk-test', { editor });
  const realFetch = globalThis.fetch;
  globalThis.fetch = stubPlusVibeFetch();
  try {
    const added = await invoke(h.routes[0], 'POST', '/plusvibe-api/models', { model: 'model-one', channel: 'model-one:cheap' });
    assert.equal(added.status, 200);
    assert.equal(added.body.ok, true);
    assert.equal(added.body.already, false);
    assert.deepEqual(added.body.model, { id: 'model-one:cheap', name: 'Model One · cheap', contextWindow: 900000, maxTokens: 393216 });
    const models = editor.row.options.config.providers.plusvibeapi.models;
    assert.deepEqual(models.map((m) => m.id), ['model-one', 'model-one:cheap']);
    assert.equal(editor.writes, 1);
    assert.deepEqual(added.body.dsh.models.map((m) => m.id), ['model-one', 'model-one:cheap']);
    assert.equal(added.body.dsh.canEdit, true);

    // Other route settings survive the edit.
    assert.equal(editor.row.options.config.providers.plusvibeapi.baseURL, 'https://plusvibeapi.ru/v1');
    assert.equal(editor.row.options.config.providers.plusvibeapi.apiKeyEnv, 'PLUSVIBEAPI_API_KEY');
    assert.deepEqual(editor.row.options.config.providers.openai.models, [{ id: 'gpt-4o', name: 'GPT-4o' }]);
    assert.equal(JSON.stringify(editor.row.options.config).includes('sk-test'), false, 'the API key must not reach the profile config');

    const again = await invoke(h.routes[0], 'POST', '/plusvibe-api/models', { model: 'model-one', channel: 'model-one:cheap' });
    assert.equal(again.status, 200);
    assert.equal(again.body.already, true);
    assert.equal(editor.writes, 1, 'duplicate add must not rewrite the config');
    assert.equal(editor.row.options.config.providers.plusvibeapi.models.length, 2);

    const overview = await invoke(h.routes[0], 'GET', '/plusvibe-api/overview');
    assert.equal(overview.status, 200);
    assert.equal(overview.body.pricingError, undefined);
    const entry = overview.body.pricing.find((p) => p.model === 'model-one');
    const cheap = entry.variants.find((v) => v.model === 'model-one:cheap');
    assert.equal(cheap.provider_alias, 'cheap');
    assert.equal(cheap.input_rub, 0.88);
    assert.equal(cheap.is_default, false);
    assert.equal(overview.body.dsh.canEdit, true);
    assert.deepEqual(overview.body.dsh.models.map((m) => m.id), ['model-one', 'model-one:cheap']);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('route: creating a missing plusvibeapi route uses the OpenAI /v1 base URL', async () => {
  const editor = makeEditor([]);
  delete editor.row.options.config.providers.plusvibeapi;
  const h = makeHarness('sk-test', { editor });
  const realFetch = globalThis.fetch;
  globalThis.fetch = stubPlusVibeFetch();
  try {
    const added = await invoke(h.routes[0], 'POST', '/plusvibe-api/models', { model: 'model-one', channel: 'model-one' });
    assert.equal(added.status, 200, JSON.stringify(added.body));
    assert.deepEqual(editor.row.options.config.providers.plusvibeapi, {
      displayName: 'PlusVibeAPI',
      apiKeyEnv: 'PLUSVIBEAPI_API_KEY',
      api: 'openai-completions',
      baseURL: 'https://plusvibeapi.ru/v1',
      models: [{ id: 'model-one', name: 'Model One', contextWindow: 900000, maxTokens: 393216 }],
    });
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('route: overview caches models and pricing and refresh=1 bypasses the cache', async () => {
  const base = stubPlusVibeFetch();
  const hits = { models: 0, pricing: 0 };
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const pathname = new URL(String(url)).pathname;
    if (pathname === '/v1/models') hits.models += 1;
    if (pathname === '/v1/pricing') hits.pricing += 1;
    return base(url, init);
  };
  try {
    const h = makeHarness('sk-test');
    await invoke(h.routes[0], 'GET', '/plusvibe-api/overview');
    assert.deepEqual(hits, { models: 1, pricing: 1 });

    await invoke(h.routes[0], 'GET', '/plusvibe-api/overview');
    assert.deepEqual(hits, { models: 1, pricing: 1 }, 'cached reads must not hit the API');

    await invoke(h.routes[0], 'POST', '/plusvibe-api/key', { value: 'sk-new' });
    await invoke(h.routes[0], 'GET', '/plusvibe-api/overview');
    assert.deepEqual(hits, { models: 2, pricing: 2 }, 'a new API key invalidates the cache');

    await invoke(h.routes[0], 'GET', '/plusvibe-api/overview?refresh=1');
    assert.deepEqual(hits, { models: 3, pricing: 3 }, 'manual refresh bypasses the cache');
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('route: overview marks DSH entries that PlusVibe no longer offers', async () => {
  const editor = makeEditor([{ id: 'model-one' }, { id: 'model-one:gone' }]);
  const h = makeHarness('sk-test', { editor });
  const realFetch = globalThis.fetch;
  globalThis.fetch = stubPlusVibeFetch();
  try {
    const res = await invoke(h.routes[0], 'GET', '/plusvibe-api/overview');
    assert.equal(res.status, 200);
    const models = res.body.dsh.models;
    assert.equal(models.find((m) => m.id === 'model-one').stale, undefined);
    assert.equal(models.find((m) => m.id === 'model-one:gone').stale, true);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('route: POST /models rejects unknown models, unknown channels, non-chat models and a missing editor', async () => {
  const editor = makeEditor([]);
  const realFetch = globalThis.fetch;
  globalThis.fetch = stubPlusVibeFetch();
  try {
    const h = makeHarness('sk-test', { editor });
    const cases = [
      [{ model: 'nope', channel: 'nope' }, 400, /Unknown model/],
      [{ model: 'model-one', channel: 'model-one:nope' }, 400, /Unknown channel/],
      [{ model: 'model-one' }, 400, /Both model and channel/],
      [{ model: 'model-embed', channel: 'model-embed' }, 400, /Only chat models/],
    ];
    for (const [body, status, pattern] of cases) {
      const res = await invoke(h.routes[0], 'POST', '/plusvibe-api/models', body);
      assert.equal(res.status, status, JSON.stringify(body));
      assert.match(res.body.error, pattern);
    }
    assert.equal(editor.edits, 0, 'invalid requests must not touch the config');

    const noEditor = makeHarness('sk-test');
    const res = await invoke(noEditor.routes[0], 'POST', '/plusvibe-api/models', { model: 'model-one', channel: 'model-one:cheap' });
    assert.equal(res.status, 503);
    assert.match(res.body.error, /config editor/);
  } finally {
    globalThis.fetch = realFetch;
  }
});

const GATEWAY_FETCH_FIXTURES = {
  'api.kodikrouter.ru/v1/models': {
    data: [
      {
        id: 'k-chat', name: 'K Chat', api_surfaces: ['chat'], api_surface: 'chat',
        context_length: 64000, max_completion_tokens: 4096,
        input_price_per_1m: 0.25, output_price_per_1m: 1.5, price_currency: 'USD',
        input_modalities: ['text'], output_modalities: ['text'],
      },
      { id: 'k-image', name: 'K Image', api_surfaces: ['images'], api_surface: 'images' },
    ],
  },
  'api.aitunnel.ru/public/aitunnel/models/chat': {
    'a-chat': {
      modalities: { input: ['text', 'image'], output: ['text'] },
      context_size: 128000, max_output: 8192, prompt_cost: 100, completion_cost: 300,
    },
    'a-image': { modalities: { input: ['text'], output: ['image'] }, context_size: 1000 },
  },
  'api.aitunnel.ru/v1/aitunnel/balance': { balance: 555, budget: 700 },
  'api.proxyapi.ru/v1/models': {
    data: [
      { id: 'claude-x', display_name: 'Claude X' },
      { id: 'gpt-image-1', name: 'Image generation' },
      { id: 'text-embedding-3-small', name: 'Embeddings' },
    ],
  },
  'api.proxyapi.ru/proxyapi/balance': { balance: 42 },
  'polza.ai/api/v1/models': {
    data: [
      {
        id: 'p-chat', name: 'P Chat', type: 'chat',
        context_length: 32000, max_completion_tokens: 4096,
        architecture: { input_modalities: ['text'], output_modalities: ['text'] },
        top_provider: {
          context_length: 32000, max_completion_tokens: 4096,
          pricing: { prompt_per_million: 9.5, completion_per_million: 12, currency: 'RUB' },
        },
      },
      { id: 'p-image', name: 'P Image', type: 'image' },
    ],
  },
  'polza.ai/api/v2/balance': { amount: '100.00', available: '90.00', reservedAmount: '5.00', spentAmount: '10.00' },
  'routerai.ru/api/v1/models': {
    data: [
      {
        id: 'r-chat', name: 'R Chat', context_length: 128000,
        architecture: { input_modalities: ['text'], output_modalities: ['text'] },
        pricing: { prompt: 0.000003, completion: 0.000006 },
      },
      {
        id: 'r-image', name: 'R Image', architecture: { output_modalities: ['image'] },
        pricing: { prompt: 0.001, completion: 0.002 },
      },
      {
        id: 'r-mixed', name: 'R Mixed',
        architecture: { output_modalities: ['text', 'image'] },
        pricing: { prompt: 0.000001, completion: 0.000002 },
      },
      {
        id: 'r-audio', name: 'R Audio',
        architecture: { output_modalities: ['text', 'audio'] },
        pricing: { prompt: 0.000001, completion: 0.000002 },
      },
    ],
  },
};

function stubGatewayFetch(overrides = {}, observed = []) {
  const payloads = { ...GATEWAY_FETCH_FIXTURES, ...overrides };
  return async (url) => {
    const parsed = new URL(String(url));
    const key = `${parsed.hostname}${parsed.pathname}`;
    observed.push(key);
    if (!(key in payloads)) return Response.json({ error: 'unexpected path ' + key }, { status: 404 });
    return Response.json(payloads[key]);
  };
}

test('route: every gateway has its own key, catalog normalization and documented docs link', async () => {
  const editor = makeEditor([{ id: 'pv-model', name: 'PV Model' }]);
  const h = makeHarness(undefined, { editor });
  const observed = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = stubGatewayFetch({}, observed);
  const cases = [
    {
      id: 'kodikrouter', keyRef: 'KODIKROUTER_API_KEY', label: 'KodikRouter', docs: 'https://kodikrouter.ru/docs',
      model: {
        id: 'k-chat', name: 'K Chat', type: 'chat', context: 64000, max_output: 4096,
        input_modalities: ['text'], output_modalities: ['text'], input_per_1m: 0.25, output_per_1m: 1.5, currency: 'USD',
      },
      balance: undefined,
    },
    {
      id: 'aitunnel', keyRef: 'AITUNNEL_API_KEY', label: 'AITunnel', docs: 'https://aitunnel.ru/docs',
      model: {
        id: 'a-chat', name: 'a-chat', type: 'chat', context: 128000, max_output: 8192,
        input_modalities: ['text', 'image'], output_modalities: ['text'], input_per_1m: 100, output_per_1m: 300, currency: 'RUB',
      },
      balance: { amount: 555, currency: 'RUB', budget: 700 },
    },
    {
      id: 'proxyapi', keyRef: 'PROXYAPI_API_KEY', label: 'ProxyAPI', docs: 'https://proxyapi.ru/docs',
      model: {
        id: 'claude-x', name: 'Claude X', type: 'chat', context: null, max_output: null,
        input_modalities: [], output_modalities: [], currency: 'RUB',
      },
      balance: { amount: 42, currency: 'RUB' },
    },
    {
      id: 'polza', keyRef: 'POLZA_API_KEY', label: 'Polza.ai', docs: 'https://polza.ai/docs',
      model: {
        id: 'p-chat', name: 'P Chat', type: 'chat', context: 32000, max_output: 4096,
        input_modalities: ['text'], output_modalities: ['text'], input_per_1m: 9.5, output_per_1m: 12, currency: 'RUB',
      },
      balance: { amount: 90, currency: 'RUB', total: 100, reserved: 5, spent: 10 },
    },
    {
      id: 'routerai', keyRef: 'ROUTERAI_API_KEY', label: 'RouterAI', docs: 'https://routerai.ru/docs',
      model: {
        id: 'r-chat', name: 'R Chat', type: 'chat', context: 128000, max_output: null,
        input_modalities: ['text'], output_modalities: ['text'], input_per_1m: 3, output_per_1m: 6, currency: 'RUB',
      },
      balance: undefined,
    },
  ];
  try {
    const before = await invoke(h.routes[0], 'GET', '/plusvibe-api/overview?provider=kodikrouter');
    assert.equal(before.status, 200);
    assert.equal(before.body.provider.id, 'kodikrouter');
    assert.equal(before.body.key.ref, 'KODIKROUTER_API_KEY');
    assert.equal(before.body.key.configured, false);
    assert.equal(before.body.models, undefined);
    assert.equal(observed.length, 0, 'an unconfigured gateway makes no request');

    for (const item of cases) {
      const key = await invoke(h.routes[0], 'POST', '/plusvibe-api/key', { provider: item.id, value: `sk-${item.id}-test` });
      assert.equal(key.status, 200, item.id);
      assert.deepEqual(h.calls.set.at(-1), [item.keyRef, `sk-${item.id}-test`]);

      const res = await invoke(h.routes[0], 'GET', `/plusvibe-api/overview?provider=${item.id}`);
      assert.equal(res.status, 200, item.id);
      assert.equal(res.body.provider.id, item.id);
      assert.equal(res.body.provider.label, item.label);
      assert.equal(res.body.provider.docs, item.docs);
      assert.equal(res.body.provider.keyRef, item.keyRef);
      assert.deepEqual(res.body.models, [item.model], item.id);
      assert.equal(res.body.modelsError, undefined, item.id);
      assert.deepEqual(res.body.balance, item.balance, item.id);
      assert.equal(res.body.balanceError, undefined, item.id);
      assert.equal(res.body.usage, undefined, item.id);
      assert.equal(res.body.pricing, undefined, item.id);
      assert.equal(res.body.usageError, undefined, item.id);
      assert.equal(res.body.pricingError, undefined, item.id);
      assert.equal(res.body.dsh.canEdit, true, item.id);
      assert.equal(res.body.providers.length, 6);
    }
    assert.deepEqual(
      (await invoke(h.routes[0], 'GET', '/plusvibe-api/overview')).body.providers.map((p) => p.id),
      ['plusvibeapi', 'kodikrouter', 'aitunnel', 'proxyapi', 'polza', 'routerai'],
    );
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('route: adding a model to another gateway creates that route and keeps PlusVibe intact', async () => {
  const editor = makeEditor([{ id: 'pv-model', name: 'PV Model' }]);
  const h = makeHarness(undefined, { editor });
  const realFetch = globalThis.fetch;
  globalThis.fetch = stubGatewayFetch();
  try {
    await invoke(h.routes[0], 'POST', '/plusvibe-api/key', { provider: 'kodikrouter', value: 'sk-kodik-test' });
    const added = await invoke(h.routes[0], 'POST', '/plusvibe-api/models', {
      provider: 'kodikrouter', model: 'k-chat', channel: 'k-chat',
    });
    assert.equal(added.status, 200);
    assert.equal(added.body.ok, true);
    assert.equal(added.body.already, false);
    assert.deepEqual(added.body.model, { id: 'k-chat', name: 'K Chat', contextWindow: 64000, maxTokens: 4096 });
    assert.deepEqual(added.body.dsh.models.map((m) => m.id), ['k-chat']);
    const providers = editor.row.options.config.providers;
    assert.deepEqual(providers.kodikrouter, {
      displayName: 'KodikRouter',
      apiKeyEnv: 'KODIKROUTER_API_KEY',
      api: 'openai-completions',
      baseURL: 'https://api.kodikrouter.ru/v1',
      models: [{ id: 'k-chat', name: 'K Chat', contextWindow: 64000, maxTokens: 4096 }],
    });
    assert.deepEqual(providers.plusvibeapi.models, [{ id: 'pv-model', name: 'PV Model' }]);
    assert.equal(JSON.stringify(editor.row.options.config).includes('sk-kodik-test'), false);
    assert.equal(editor.writes, 1);

    const again = await invoke(h.routes[0], 'POST', '/plusvibe-api/models', {
      provider: 'kodikrouter', model: 'k-chat', channel: 'k-chat',
    });
    assert.equal(again.status, 200);
    assert.equal(again.body.already, true);
    assert.equal(editor.writes, 1);

    const overview = await invoke(h.routes[0], 'GET', '/plusvibe-api/overview?provider=kodikrouter');
    assert.deepEqual(overview.body.dsh.models, [{ id: 'k-chat', name: 'K Chat' }]);
    assert.equal(overview.body.dsh.models[0].stale, undefined);

    const wrongChannel = await invoke(h.routes[0], 'POST', '/plusvibe-api/models', {
      provider: 'kodikrouter', model: 'k-chat', channel: 'k-chat:other',
    });
    assert.equal(wrongChannel.status, 400);
    assert.match(wrongChannel.body.error, /Unknown channel/);
    assert.equal(editor.writes, 1);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('route: unknown provider is a 400 and provider HTTP errors keep that provider label and hint', async () => {
  const h = makeHarness(undefined, { editor: makeEditor([]) });
  const realFetch = globalThis.fetch;
  try {
    const unknown = await invoke(h.routes[0], 'GET', '/plusvibe-api/overview?provider=nope');
    assert.equal(unknown.status, 400);
    assert.match(unknown.body.error, /Unknown provider: nope/);

    await invoke(h.routes[0], 'POST', '/plusvibe-api/key', { provider: 'polza', value: 'sk-bad' });
    globalThis.fetch = async () => Response.json({ error: 'invalid token' }, { status: 401 });
    const res = await invoke(h.routes[0], 'GET', '/plusvibe-api/overview?provider=polza');
    assert.equal(res.status, 200);
    assert.equal(res.body.key.configured, true);
    assert.equal(res.body.models, undefined);
    assert.match(res.body.modelsError, /Polza\.ai 401: invalid token/);
    assert.match(res.body.modelsError, /RU AI Gateways → Polza\.ai/);
    assert.match(res.body.balanceError, /Polza\.ai 401/);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('onboarding: first run is exposed and verification uses the candidate key without storing it', async () => {
  const editor = makeEditor([]);
  const h = makeHarness(undefined, { editor });
  const realFetch = globalThis.fetch;
  globalThis.fetch = stubPlusVibeFetch();
  try {
    const before = await invoke(h.routes[0], 'GET', '/ru-ai-gateways-api/overview');
    assert.equal(before.status, 200);
    assert.deepEqual(before.body.onboarding, { completed: false, hasAnyKey: false, needed: true });

    const verified = await invoke(h.routes[0], 'POST', '/ru-ai-gateways-api/onboarding/verify', {
      provider: 'plusvibeapi', value: '  sk-candidate  ',
    });
    assert.equal(verified.status, 200);
    assert.equal(verified.body.ok, true);
    assert.equal(verified.body.modelCount, 2);
    assert.equal(verified.body.chatModelCount, 1);
    assert.equal(verified.body.suggestions[0].model, 'model-one');
    assert.equal(verified.body.suggestions[0].channel, 'model-one');
    assert.equal(h.calls.set.length, 0, 'verification must not write the key');

    const malformed = await invoke(h.routes[0], 'POST', '/ru-ai-gateways-api/onboarding/verify', {
      provider: 'plusvibeapi', value: 'bad key',
    });
    assert.equal(malformed.status, 400);

    const unknown = await invoke(h.routes[0], 'POST', '/ru-ai-gateways-api/onboarding/verify', {
      provider: 'nope', value: '',
    });
    assert.equal(unknown.status, 400);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('onboarding: an auth failure from the balance call rejects a key even when the catalog is public', async () => {
  const h = makeHarness(undefined, { editor: makeEditor([]) });
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const pathname = new URL(String(input)).pathname;
    if (pathname.includes('/public/aitunnel/models/chat')) {
      return new Response(JSON.stringify({ 'test-model': { modalities: { output: ['text'] } } }), {
        status: 200, headers: { 'content-type': 'application/json' },
      });
    }
    if (pathname.includes('/aitunnel/balance')) {
      return new Response(JSON.stringify({ error: { message: 'bad key' } }), {
        status: 401, headers: { 'content-type': 'application/json' },
      });
    }
    throw new Error('unexpected request ' + pathname);
  };
  try {
    const rejected = await invoke(h.routes[0], 'POST', '/ru-ai-gateways-api/onboarding/verify', {
      provider: 'aitunnel', value: 'sk-bad',
    });
    assert.equal(rejected.status, 401);
    assert.match(rejected.body.error, /AITunnel/);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('onboarding: complete saves multiple keys, adds a model and records the flag', async () => {
  const editor = makeEditor([]);
  const h = makeHarness(undefined, { editor });
  const realFetch = globalThis.fetch;
  globalThis.fetch = stubPlusVibeFetch();
  try {
    const done = await invoke(h.routes[0], 'POST', '/ru-ai-gateways-api/onboarding/complete', {
      keys: [
        { provider: 'plusvibeapi', value: 'sk-pv' },
        { provider: 'kodikrouter', value: 'sk-kd' },
      ],
      models: [{ provider: 'plusvibeapi', model: 'model-one', channel: 'model-one:cheap' }],
    });
    assert.equal(done.status, 200);
    assert.equal(done.body.ok, true);
    assert.deepEqual(done.body.savedKeys.sort(), ['kodikrouter', 'plusvibeapi']);
    assert.equal(done.body.addedModels.length, 1);
    assert.equal(done.body.addedModels[0].already, false);
    assert.equal(editor.ownRow.options.config.onboarding_completed, true);
    assert.equal(JSON.stringify(editor.row.options.config).includes('sk-pv'), false, 'keys must not reach the profile config');
    assert.equal(JSON.stringify(editor.ownRow.options.config).includes('sk-pv'), false, 'keys must not reach the plugin config');
    assert.ok(editor.row.options.config.providers.plusvibeapi.models.some((model) => model.id === 'model-one:cheap'));
  } finally {
    globalThis.fetch = realFetch;
  }

  const fresh = makeHarness('sk-pv', { config: { onboarding_completed: true } });
  const realFetch2 = globalThis.fetch;
  globalThis.fetch = stubPlusVibeFetch();
  try {
    const after = await invoke(fresh.routes[0], 'GET', '/ru-ai-gateways-api/overview');
    assert.equal(after.body.onboarding.completed, true);
    assert.equal(after.body.onboarding.hasAnyKey, true);
    assert.equal(after.body.onboarding.needed, false);
  } finally {
    globalThis.fetch = realFetch2;
  }
});

test('onboarding: skip closes the wizard and records the flag without keys', async () => {
  const editor = makeEditor([]);
  const h = makeHarness(undefined, { editor });

  const skipped = await invoke(h.routes[0], 'POST', '/ru-ai-gateways-api/onboarding/complete', { skip: true });
  assert.equal(skipped.status, 200);
  assert.equal(skipped.body.ok, true);
  assert.equal(skipped.body.skipped, true);
  assert.deepEqual(skipped.body.savedKeys, []);
  assert.equal(skipped.body.onboarding.completed, true);
  assert.equal(skipped.body.onboarding.needed, false);
  assert.equal(h.calls.set.length, 0);
  assert.equal(editor.ownRow.options.config.onboarding_completed, true);
});

test('rename keeps the six provider routes, added models and the legacy API prefix', async () => {
  const editor = makeEditor([{ id: 'model-one', name: 'Model One', contextWindow: 900000, maxTokens: 393216 }]);
  const h = makeHarness('sk-test', { editor });
  const realFetch = globalThis.fetch;
  globalThis.fetch = stubPlusVibeFetch();
  try {
    const overview = await invoke(h.routes[0], 'GET', '/ru-ai-gateways-api/overview');
    assert.equal(overview.status, 200);
    assert.deepEqual(overview.body.providers.map((provider) => provider.id), [
      'plusvibeapi', 'kodikrouter', 'aitunnel', 'proxyapi', 'polza', 'routerai',
    ]);
    assert.equal(overview.body.provider.id, 'plusvibeapi');
    assert.ok(overview.body.dsh.models.some((model) => model.id === 'model-one'));

    const legacy = await invoke(h.routes[1], 'GET', '/plusvibe-api/overview');
    assert.equal(legacy.status, 200);
    assert.equal(legacy.body.key.configured, true);
  } finally {
    globalThis.fetch = realFetch;
  }
});
