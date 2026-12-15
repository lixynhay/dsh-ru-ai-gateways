/**
 * Host half of @local/dsh-plusvibeapi — deep PlusVibeAPI (plusvibeapi.ru) integration for DeepSeek Harness.
 *
 * - Model-facing tools under `plusvibe_*` (balance, usage, models, pricing, web search, web extract, images).
 * - Web providers registered into `ctx.web` under id `plusvibe` (search + fetch/extract).
 * - A small JSON API under `/plusvibe-api` for the settings dashboard (client half).
 *
 * No npm dependencies: only globals (fetch, URL) and the DSH host services.
 */

export const name = 'plusvibe';
export const inject = ['tools'];

const DEFAULT_BASE_URL = 'https://plusvibeapi.ru';
const DEFAULT_KEY_REF = 'PLUSVIBEAPI_API_KEY';
const ROUTE_PREFIX = '/plusvibe-api';
const SEARCH_MODES = ['turbo', 'base', 'pro', 'summary'];
const MAX_BODY_BYTES = 64 * 1024;
const MODELS_CACHE_MS = 10 * 60 * 1000;

/** Read a config value that may be a plain value or a live schema reference. */
function readConfig(config, key, fallback) {
  const raw = config?.[key];
  const value = typeof raw?.get === 'function' ? raw.get() : raw;
  return value === undefined || value === null || value === '' ? fallback : value;
}

function normalizeConfig(config) {
  const mode = readConfig(config, 'searchMode', 'turbo');
  return {
    baseURL: String(readConfig(config, 'baseURL', DEFAULT_BASE_URL)).replace(/\/+$/, ''),
    keyRef: String(readConfig(config, 'keyRef', DEFAULT_KEY_REF)),
    searchMode: SEARCH_MODES.includes(mode) ? mode : 'turbo',
  };
}

function credentialService(ctx) {
  return typeof ctx.get === 'function' ? ctx.get('credentials') : undefined;
}

/** A mounted credential store is authoritative (it may hold nothing); env is only a fallback without one. */
async function resolveKey(ctx, cfg) {
  const credentials = credentialService(ctx);
  if (credentials && typeof credentials.resolve === 'function') {
    const hit = await credentials.resolve(cfg.keyRef);
    return typeof hit?.value === 'string' && hit.value !== '' ? hit.value : undefined;
  }
  const env = process.env[cfg.keyRef];
  return typeof env === 'string' && env !== '' ? env : undefined;
}

/** Cheap synchronous availability check (no network, no async store reads). */
function keyMaybeConfigured(ctx, cfg) {
  if (credentialService(ctx)) return true;
  const env = process.env[cfg.keyRef];
  return typeof env === 'string' && env !== '';
}

async function describeKey(ctx, cfg) {
  const credentials = credentialService(ctx);
  const info = { ref: cfg.keyRef, configured: false, canEdit: false };
  if (credentials && typeof credentials.describe === 'function') {
    const described = await credentials.describe(cfg.keyRef);
    info.configured = !!described?.configured;
    info.writable = !!described?.writable;
    info.canEdit = typeof credentials.set === 'function';
    if (described?.source !== undefined) info.source = described.source;
    if (described?.masked !== undefined) info.masked = described.masked;
  } else {
    const env = process.env[cfg.keyRef];
    info.configured = typeof env === 'string' && env !== '';
    if (info.configured) info.source = 'environment';
  }
  return info;
}

function messageOf(error) {
  if (error instanceof Error) return error.message;
  return typeof error === 'string' ? error : String(error);
}

class PlusVibeError extends Error {
  constructor(message, status, code) {
    super(message);
    this.name = 'PlusVibeError';
    if (status !== undefined) this.status = status;
    if (code !== undefined) this.code = code;
  }
}

function toApiError(status, data, text) {
  const err = data && typeof data === 'object' ? data.error : undefined;
  let message;
  let code;
  if (typeof err === 'string') message = err;
  else if (err && typeof err === 'object') {
    code = typeof err.code === 'string' ? err.code : undefined;
    message = typeof err.message === 'string' ? err.message : code;
  }
  if (!message && data && typeof data === 'object' && typeof data.message === 'string') message = data.message;
  if (!message) message = typeof text === 'string' && text.trim() !== '' ? text.trim().slice(0, 200) : `HTTP ${status}`;
  let hint = '';
  if (status === 401 || status === 403) hint = ' Check the PlusVibeAPI key in Settings → PlusVibe.';
  else if (status === 402) hint = ' Top up the PlusVibeAPI balance in your dashboard.';
  else if (status === 429) hint = ' Rate limited by PlusVibeAPI; retry shortly.';
  return new PlusVibeError(`PlusVibeAPI ${status}: ${message}.${hint}`, status, code);
}

/**
 * One authenticated JSON request against the PlusVibeAPI REST surface.
 * @param {object} ctx host context
 * @param {{baseURL: string, keyRef: string}} cfg
 * @param {string} path
 * @param {{method?: string, query?: Record<string, unknown>, body?: unknown, signal?: AbortSignal}} [options]
 */
async function request(ctx, cfg, path, options = {}) {
  const { method = 'GET', query, body, signal } = options;
  const key = await resolveKey(ctx, cfg);
  if (!key) {
    throw new PlusVibeError(`PlusVibeAPI: no API key. Add it in Settings → PlusVibe or set ${cfg.keyRef}.`);
  }
  const url = new URL(`${cfg.baseURL}${path}`);
  for (const [name, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(name, String(value));
  }
  let response;
  try {
    response = await fetch(url, {
      method,
      headers: {
        authorization: `Bearer ${key}`,
        accept: 'application/json',
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new PlusVibeError(`PlusVibeAPI request failed (${method} ${path}): ${messageOf(error?.cause ?? error)}`);
  }
  const text = await response.text();
  let data;
  try {
    data = text === '' ? undefined : JSON.parse(text);
  } catch {
    data = undefined;
  }
  if (!response.ok) throw toApiError(response.status, data, text);
  if (data === undefined) throw new PlusVibeError(`PlusVibeAPI returned a non-JSON response (HTTP ${response.status}).`);
  return data;
}

/** /v1/models and /v1/pricing change rarely; the panel re-reads them on every load. */
async function cachedRequest(ctx, cfg, path, cache, force = false) {
  const id = `${cfg.baseURL}\n${cfg.keyRef}\n${path}`;
  const hit = cache.get(id);
  if (!force && hit && Date.now() - hit.at < MODELS_CACHE_MS) return hit.data;
  const data = await request(ctx, cfg, path);
  cache.set(id, { at: Date.now(), data });
  return data;
}

function finite(value) {
  const n = typeof value === 'number' ? value : parseFloat(value);
  return Number.isFinite(n) ? n : undefined;
}

function perMillion(value) {
  const n = finite(value);
  return n === undefined ? undefined : Math.round(n * 1e6 * 1e6) / 1e6;
}

function compactUsage(r) {
  return {
    id: r.id,
    model: r.model ?? r.requested_model ?? '',
    type: r.type,
    status: r.status,
    prompt_tokens: r.prompt_tokens ?? r.promptTokens ?? 0,
    completion_tokens: r.completion_tokens ?? r.completionTokens ?? 0,
    total_tokens: r.total_tokens ?? r.totalTokens ?? 0,
    cost_rub: r.cost_rub ?? r.priceRub ?? 0,
    created_at: r.created_at ?? r.createdAt ?? null,
  };
}

function compactModel(m) {
  const pricing = m.pricing && typeof m.pricing === 'object' ? m.pricing : undefined;
  return {
    id: m.id,
    name: m.display_name ?? m.name ?? m.id,
    type: m.type ?? 'chat',
    context: m.context_length ?? m.context_window ?? null,
    max_output: m.max_output_tokens ?? null,
    input_modalities: m.architecture?.input_modalities ?? [],
    output_modalities: m.architecture?.output_modalities ?? [],
    input_per_1m: pricing ? perMillion(pricing.prompt) : undefined,
    output_per_1m: pricing ? perMillion(pricing.completion) : undefined,
    currency: pricing?.currency,
  };
}

function compactPricing(entry) {
  return {
    model: entry.model,
    variants: (Array.isArray(entry.variants) ? entry.variants : []).map(v => ({
      model: v.addressAs ?? v.model,
      provider_alias: typeof v.providerAlias === 'string' && v.providerAlias !== '' ? v.providerAlias : null,
      input_rub: finite(v.inputRub),
      output_rub: finite(v.outputRub),
      cache_read_rub: finite(v.cacheReadRub),
      is_default: !!v.isDefault,
    })),
  };
}

/** The DSH config editor owns the profile patch; it may be absent in headless hosts. */
function configEditorService(ctx) {
  return typeof ctx.get === 'function' ? ctx.get('configEditor') : undefined;
}

function llmPiAiRow(editor) {
  if (!editor || typeof editor.entries !== 'function') return undefined;
  return editor.entries().find(entry => entry?.options?.id === 'llm-pi-ai');
}

function plusVibeRouteModels(config) {
  const models = config?.providers?.plusvibeapi?.models;
  if (!Array.isArray(models)) return [];
  return models
    .filter(model => model && typeof model === 'object' && typeof model.id === 'string' && model.id !== '')
    .map(model => ({ id: model.id, name: typeof model.name === 'string' && model.name !== '' ? model.name : model.id }));
}

/** Read-only snapshot of the `plusvibeapi` model route for the settings panel. */
function dshModelInfo(ctx) {
  const info = { canEdit: false, models: [] };
  const editor = configEditorService(ctx);
  if (!editor || typeof editor.edit !== 'function') {
    info.reason = 'The DSH config editor is unavailable.';
    return info;
  }
  try {
    const row = llmPiAiRow(editor);
    if (!row) {
      info.reason = 'The llm-pi-ai row is not loaded.';
      return info;
    }
    info.canEdit = true;
    info.models = plusVibeRouteModels(row.options?.config);
  } catch (error) {
    info.reason = messageOf(error);
  }
  return info;
}

function channelAlias(modelId, variant) {
  if (typeof variant.provider_alias === 'string' && variant.provider_alias !== '') return variant.provider_alias;
  return variant.model.startsWith(`${modelId}:`) ? variant.model.slice(modelId.length + 1) : '';
}

/** Build the `llm-pi-ai` models entry for one PlusVibeAPI channel (addressAs). */
function dshModelEntry(model, variant) {
  const alias = channelAlias(model.id, variant);
  const name = variant.is_default ? model.name : (alias ? `${model.name} · ${alias}` : model.name);
  const entry = { id: variant.model, name };
  const context = finite(model.context);
  const maxTokens = finite(model.max_output);
  if (context > 0) entry.contextWindow = Math.floor(context);
  if (maxTokens > 0) entry.maxTokens = Math.floor(maxTokens);
  return entry;
}

/**
 * Add one channel of a PlusVibeAPI model to the `plusvibeapi` route via the DSH config editor.
 * The editor validates the new config, writes the profile patch and reconciles the live route.
 */
async function addDshModel(ctx, cfg, modelId, channel, cache = new Map()) {
  const editor = configEditorService(ctx);
  const row = editor && typeof editor.edit === 'function' ? llmPiAiRow(editor) : undefined;
  if (!row) {
    const error = new Error(dshModelInfo(ctx).reason ?? 'The DSH config editor is unavailable.');
    error.status = 503;
    throw error;
  }

  const [modelsData, pricingData] = await Promise.all([
    cachedRequest(ctx, cfg, '/v1/models', cache),
    cachedRequest(ctx, cfg, '/v1/pricing', cache),
  ]);
  const rawModel = (Array.isArray(modelsData?.data) ? modelsData.data : []).find(m => m?.id === modelId);
  if (!rawModel) {
    const error = new Error(`Unknown model: ${modelId}.`);
    error.status = 400;
    throw error;
  }
  if (rawModel.type !== undefined && rawModel.type !== 'chat') {
    const error = new Error('Only chat models can be added to the DSH model list.');
    error.status = 400;
    throw error;
  }
  const rawPricing = (Array.isArray(pricingData?.data) ? pricingData.data : []).find(p => p?.model === modelId);
  const variant = rawPricing ? compactPricing(rawPricing).variants.find(v => v.model === channel) : undefined;
  if (!variant) {
    const error = new Error(`Unknown channel "${channel}" for model ${modelId}.`);
    error.status = 400;
    throw error;
  }
  const entry = dshModelEntry(compactModel(rawModel), variant);

  let saved;
  try {
    await editor.edit(row, (current) => {
      const providers = current?.providers;
      const provider = providers?.plusvibeapi;
      if (!provider || typeof provider !== 'object' || Array.isArray(provider)) {
        const error = new Error('The plusvibeapi route is missing from the llm-pi-ai config.');
        error.status = 409;
        throw error;
      }
      const models = Array.isArray(provider.models) ? provider.models : [];
      const duplicate = models.find(m => m?.id === channel);
      if (duplicate) {
        saved = { already: true, entry: duplicate };
        return current;
      }
      saved = { already: false, entry };
      return { ...current, providers: { ...providers, plusvibeapi: { ...provider, models: [...models, entry] } } };
    });
  } catch (error) {
    const wrapped = new Error(`Could not update the DSH model list: ${messageOf(error)}`);
    wrapped.status = Number.isInteger(error?.status) ? error.status : 409;
    throw wrapped;
  }

  const fresh = dshModelInfo(ctx);
  const added = fresh.models.find(m => m.id === channel);
  if (!saved?.already && !added) {
    const error = new Error('The model was not saved to the DSH config.');
    error.status = 500;
    throw error;
  }
  return { ok: true, already: !!saved?.already, model: saved?.entry ?? entry, dsh: fresh };
}

/** Normalize the two documented /v1/search success shapes (results list vs. summary answer). */
function searchSummary(data) {
  const out = { cost_rub: data.cost_rub ?? data.cost_usd ?? null };
  if (typeof data.answer === 'string') out.answer = data.answer;
  const items = Array.isArray(data.results) ? data.results : Array.isArray(data.sources) ? data.sources : [];
  out.results = items.map(item => ({
    title: item.title ?? '',
    url: item.url ?? '',
    snippet: item.snippet ?? '',
  }));
  if (data.searched !== undefined) out.searched = data.searched;
  return out;
}

function buildSearchBody(args, mode) {
  const body = { query: args.query, mode };
  if (args.max_results !== undefined) body.max_results = args.max_results;
  if (typeof args.country === 'string' && args.country !== '') body.country = args.country;
  if (typeof args.language === 'string' && args.language !== '') body.language = args.language;
  return body;
}

/** Register one raw ToolDefinition (mirrors what defineTool() builds, without importing a package). */
function rawTool(definition) {
  return {
    name: definition.name,
    description: definition.description,
    parameters: {
      type: 'object',
      properties: definition.parameters ?? {},
      ...(definition.required?.length ? { required: definition.required } : {}),
    },
    output: {
      schema: {},
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
    },
    ...(definition.timeoutMs ? { timeoutMs: definition.timeoutMs } : {}),
    execute: definition.execute,
  };
}

function buildTools(ctx, cfg) {
  return [
    rawTool({
      name: 'plusvibe_balance',
      description: 'Get the current PlusVibeAPI prepaid balance in RUB (also allowance and team membership).',
      execute: async (_args, exec) => request(ctx, cfg, '/v1/balance', { signal: exec?.signal }),
    }),

    rawTool({
      name: 'plusvibe_usage',
      description: 'List PlusVibeAPI usage records (model requests) with token counts and cost in RUB, newest first. '
        + 'Use it to answer "how much did I spend", "which models did I use", or to audit recent requests.',
      parameters: {
        page: { type: 'integer', description: '1-based page number (default 1).' },
        limit: { type: 'integer', description: 'Records per page, 1-100 (default 20).' },
        dateFrom: { type: 'string', description: 'Inclusive start date, YYYY-MM-DD.' },
        dateTo: { type: 'string', description: 'Inclusive end date, YYYY-MM-DD.' },
        currentKeyOnly: { type: 'boolean', description: 'Only records made with the current API key.' },
      },
      execute: async (args, exec) => {
        const limit = Math.min(100, Math.max(1, Number.isInteger(args.limit) ? args.limit : 20));
        const page = Math.max(1, Number.isInteger(args.page) ? args.page : 1);
        const data = await request(ctx, cfg, '/v1/generations', {
          query: {
            page,
            limit,
            dateFrom: args.dateFrom,
            dateTo: args.dateTo,
            key: args.currentKeyOnly ? 'current' : undefined,
          },
          signal: exec?.signal,
        });
        return {
          page: data.page ?? page,
          limit: data.limit ?? limit,
          total: data.total ?? 0,
          data: (Array.isArray(data.data) ? data.data : []).map(compactUsage),
        };
      },
    }),

    rawTool({
      name: 'plusvibe_models',
      description: 'List models available on PlusVibeAPI with type, context window, modalities and price per 1M tokens in RUB. '
        + 'Use `query` to filter by model id or name.',
      parameters: {
        query: { type: 'string', description: 'Case-insensitive substring filter on model id or display name.' },
        limit: { type: 'integer', description: 'Maximum number of models to return, 1-200 (default 40).' },
      },
      execute: async (args, exec) => {
        const data = await request(ctx, cfg, '/v1/models', { signal: exec?.signal });
        const all = (Array.isArray(data.data) ? data.data : []).map(compactModel);
        const needle = typeof args.query === 'string' ? args.query.trim().toLowerCase() : '';
        const matched = needle === '' ? all : all.filter(m => m.id.toLowerCase().includes(needle) || String(m.name).toLowerCase().includes(needle));
        const limit = Math.min(200, Math.max(1, Number.isInteger(args.limit) ? args.limit : 40));
        return { total: all.length, matched: matched.length, models: matched.slice(0, limit) };
      },
    }),

    rawTool({
      name: 'plusvibe_pricing',
      description: 'Get PlusVibeAPI prices in RUB: per-model variants (input/output/cache read per 1M tokens) and the built-in web tools '
        + '(web_search modes turbo/base/pro/summary and web_extract per page). Use `model` to filter model prices.',
      parameters: {
        model: { type: 'string', description: 'Case-insensitive substring filter on model name (e.g. "deepseek", "claude").' },
        limit: { type: 'integer', description: 'Maximum number of model entries to return, 1-200 (default 20).' },
      },
      execute: async (args, exec) => {
        const data = await request(ctx, cfg, '/v1/pricing', { signal: exec?.signal });
        const all = Array.isArray(data.data) ? data.data : [];
        const needle = typeof args.model === 'string' ? args.model.trim().toLowerCase() : '';
        const matched = needle === '' ? all : all.filter(entry => String(entry.model).toLowerCase().includes(needle));
        const limit = Math.min(200, Math.max(1, Number.isInteger(args.limit) ? args.limit : 20));
        return {
          currency: data.currency ?? 'RUB',
          total: all.length,
          matched: matched.length,
          models: matched.slice(0, limit).map(compactPricing),
          tools: data.tools ?? undefined,
        };
      },
    }),

    rawTool({
      name: 'plusvibe_search',
      description: 'Search the web through PlusVibeAPI (paid per request in RUB; turbo is the cheapest). '
        + 'Modes: turbo/base/pro return ranked results {title,url,snippet}; summary returns an AI answer with sources. '
        + 'Prefer this tool over generic web search when the user explicitly wants PlusVibeAPI search, or when DSH web search is unavailable.',
      parameters: {
        query: { type: 'string', description: 'Search query, 1-1000 characters.' },
        mode: { type: 'string', enum: SEARCH_MODES, description: 'Search mode (default turbo).' },
        max_results: { type: 'integer', description: 'Number of results to return, 1-20 (default 8).' },
        country: { type: 'string', description: 'Optional two-letter country code.' },
        language: { type: 'string', description: 'Optional two-letter language code.' },
      },
      required: ['query'],
      timeoutMs: 120_000,
      execute: async (args, exec) => {
        const mode = SEARCH_MODES.includes(args.mode) ? args.mode : 'turbo';
        const body = buildSearchBody({ ...args, max_results: args.max_results ?? 8 }, mode);
        const data = await request(ctx, cfg, '/v1/search', { method: 'POST', body, signal: exec?.signal });
        return { mode, ...searchSummary(data) };
      },
    }),

    rawTool({
      name: 'plusvibe_extract',
      description: 'Extract clean Markdown content from 1-10 web pages through PlusVibeAPI /v1/extract (paid per page in RUB). '
        + 'Use for reading full articles, documentation pages or comparing several URLs.',
      parameters: {
        urls: { type: 'array', items: { type: 'string' }, description: '1-10 http(s) URLs to extract.' },
        objective: { type: 'string', description: 'Optional plain-language goal used to focus the extraction.' },
      },
      required: ['urls'],
      timeoutMs: 180_000,
      execute: async (args, exec) => {
        const urls = Array.isArray(args.urls) ? args.urls.filter(u => typeof u === 'string' && u !== '') : [];
        if (urls.length < 1 || urls.length > 10) throw new PlusVibeError('plusvibe_extract expects 1-10 http(s) URLs.');
        const body = { urls, ...(typeof args.objective === 'string' && args.objective !== '' ? { objective: args.objective } : {}) };
        const data = await request(ctx, cfg, '/v1/extract', { method: 'POST', body, signal: exec?.signal });
        return {
          results: Array.isArray(data.results) ? data.results : [],
          failed: Array.isArray(data.failed) ? data.failed : [],
          cost_rub: data.cost_rub ?? data.cost_usd ?? null,
        };
      },
    }),

    rawTool({
      name: 'plusvibe_image',
      description: 'Generate an image through PlusVibeAPI /v1/images/generations (synchronous, paid in RUB). '
        + 'Returns generated image data (URL or base64 depending on response_format).',
      parameters: {
        model: { type: 'string', description: 'Image model id (e.g. "gpt-image-1", "gemini-2.5-flash-image", "flux-..."; check the PlusVibeAPI dashboard/catalog for current ids).' },
        prompt: { type: 'string', description: 'Text description of the image.' },
        size: { type: 'string', description: 'Optional size such as "1024x1024".' },
        quality: { type: 'string', description: 'Optional quality such as "low", "medium", "high".' },
        response_format: { type: 'string', enum: ['url', 'b64_json'], description: 'How to return the image (default url).' },
      },
      required: ['model', 'prompt'],
      timeoutMs: 300_000,
      execute: async (args, exec) => {
        const body = { model: args.model, prompt: args.prompt, n: 1 };
        for (const key of ['size', 'quality', 'response_format']) {
          if (typeof args[key] === 'string' && args[key] !== '') body[key] = args[key];
        }
        return request(ctx, cfg, '/v1/images/generations', { method: 'POST', body, signal: exec?.signal });
      },
    }),
  ];
}

function buildSearchProvider(ctx, cfg) {
  return {
    id: 'plusvibe',
    title: 'PlusVibeAPI',
    description: {
      en: 'Web search through plusvibeapi.ru. Paid per request in RUB (turbo mode). Results come from the PlusVibeAPI search API.',
      ru: 'Веб-поиск через plusvibeapi.ru. Платная оплата за запрос в рублях (режим turbo). Результаты — из поискового API PlusVibeAPI.',
    },
    available: () => keyMaybeConfigured(ctx, cfg),
    ready: async () => (await resolveKey(ctx, cfg)) !== undefined,
    search: async (req, signal) => {
      const maxResults = Math.min(20, Math.max(1, Number.isInteger(req.maxResults) ? req.maxResults : 10));
      const data = await request(ctx, cfg, '/v1/search', {
        method: 'POST',
        body: { query: req.query, max_results: maxResults, mode: cfg.searchMode },
        signal,
      });
      const summary = searchSummary(data);
      const sources = summary.results.map(item => ({
        url: item.url,
        ...(item.title !== '' ? { title: item.title } : {}),
        ...(item.snippet !== '' ? { snippet: item.snippet } : {}),
      }));
      return {
        ...(typeof summary.answer === 'string' && summary.answer !== '' ? { content: summary.answer } : {}),
        sources,
        truncated: false,
      };
    },
  };
}

function buildFetchProvider(ctx, cfg) {
  return {
    id: 'plusvibe',
    title: 'PlusVibeAPI Extract',
    description: {
      en: 'Fetch a page as clean Markdown through plusvibeapi.ru /v1/extract. Paid per page in RUB.',
      ru: 'Загрузка страницы как чистого Markdown через plusvibeapi.ru /v1/extract. Платно за страницу в рублях.',
    },
    available: () => keyMaybeConfigured(ctx, cfg),
    ready: async () => (await resolveKey(ctx, cfg)) !== undefined,
    fetch: async (req, signal) => {
      const data = await request(ctx, cfg, '/v1/extract', { method: 'POST', body: { urls: [req.url] }, signal });
      const result = Array.isArray(data.results) ? data.results[0] : undefined;
      if (result && typeof result === 'object') {
        return {
          url: result.url || req.url,
          statusCode: 200,
          body: { kind: 'text', content: String(result.content ?? '') },
          truncated: false,
        };
      }
      const failure = Array.isArray(data.failed) ? data.failed[0] : undefined;
      const status = finite(failure?.status);
      if (status !== undefined && status >= 400 && status < 500) {
        return {
          url: req.url,
          statusCode: status,
          body: { kind: 'text', content: String(failure?.error ?? `HTTP ${status}`) },
          truncated: false,
        };
      }
      throw new PlusVibeError(`PlusVibeAPI extract failed for ${req.url}: ${failure?.error ?? 'no result'}`);
    },
  };
}

async function getOverview(ctx, cfg, { cache = new Map(), refresh = false } = {}) {
  const key = await describeKey(ctx, cfg);
  const dsh = dshModelInfo(ctx);
  if (!key.configured) return { key, dsh };
  const [balance, usage, models, pricing] = await Promise.allSettled([
    request(ctx, cfg, '/v1/balance'),
    request(ctx, cfg, '/v1/generations', { query: { page: 1, limit: 8 } }),
    cachedRequest(ctx, cfg, '/v1/models', cache, refresh),
    cachedRequest(ctx, cfg, '/v1/pricing', cache, refresh),
  ]);
  const out = { key, dsh };
  if (balance.status === 'fulfilled') {
    const b = balance.value ?? {};
    out.balance = {
      balance_rub: finite(b.balance_rub ?? b.balance) ?? 0,
      currency: b.currency ?? 'RUB',
      allowance: finite(b.allowance),
      is_team_member: !!b.is_team_member,
    };
  } else {
    out.balanceError = messageOf(balance.reason);
  }
  if (usage.status === 'fulfilled') {
    const u = usage.value ?? {};
    out.usage = { total: finite(u.total) ?? 0, data: (Array.isArray(u.data) ? u.data : []).map(compactUsage) };
  } else {
    out.usageError = messageOf(usage.reason);
  }
  if (models.status === 'fulfilled') {
    const m = models.value ?? {};
    out.models = (Array.isArray(m.data) ? m.data : []).map(compactModel);
  } else {
    out.modelsError = messageOf(models.reason);
  }
  if (pricing.status === 'fulfilled') {
    const p = pricing.value ?? {};
    out.pricing = (Array.isArray(p.data) ? p.data : []).map(compactPricing);
    const known = new Set(out.pricing.flatMap(entry => entry.variants.map(variant => variant.model)));
    if (Array.isArray(out.models)) for (const model of out.models) known.add(model.id);
    out.dsh.models = out.dsh.models.map(model => known.has(model.id) ? model : { ...model, stale: true });
  } else {
    out.pricingError = messageOf(pricing.reason);
  }
  return out;
}

function sendJson(res, status, value) {
  if (res.headersSent) { res.end(); return; }
  const payload = JSON.stringify(value);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(payload),
  });
  res.end(payload);
}

async function readJsonBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      const error = new Error('Request body is too large.');
      error.status = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  if (chunks.length === 0) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    const error = new Error('Request body is not valid JSON.');
    error.status = 400;
    throw error;
  }
}

function createRouteHandler(ctx, cfg, cache) {
  return async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://localhost');
      const sub = url.pathname.slice(ROUTE_PREFIX.length) || '/';
      const method = (req.method ?? 'GET').toUpperCase();

      if (sub === '/overview' && method === 'GET') {
        return sendJson(res, 200, await getOverview(ctx, cfg, { cache, refresh: url.searchParams.get('refresh') === '1' }));
      }

      if (sub === '/models' && method === 'POST') {
        const body = await readJsonBody(req);
        const modelId = typeof body?.model === 'string' ? body.model.trim() : '';
        const channel = typeof body?.channel === 'string' ? body.channel.trim() : '';
        if (modelId === '' || channel === '') return sendJson(res, 400, { error: 'Both model and channel are required.' });
        if (modelId.length > 200 || channel.length > 300) return sendJson(res, 400, { error: 'model or channel is too long.' });
        return sendJson(res, 200, await addDshModel(ctx, cfg, modelId, channel, cache));
      }

      if (sub === '/key' && method === 'POST') {
        const body = await readJsonBody(req);
        const value = typeof body?.value === 'string' ? body.value.trim() : '';
        if (value === '') return sendJson(res, 400, { error: 'API key is required.' });
        if (/\s/.test(value) || value.length > 512) return sendJson(res, 400, { error: 'API key is malformed.' });
        const credentials = credentialService(ctx);
        if (!credentials || typeof credentials.set !== 'function') {
          return sendJson(res, 503, { error: 'The DSH credential store is unavailable.' });
        }
        await credentials.set(cfg.keyRef, value);
        cache.clear();
        return sendJson(res, 200, { ok: true, key: await describeKey(ctx, cfg) });
      }

      if (sub === '/key' && method === 'DELETE') {
        const credentials = credentialService(ctx);
        if (!credentials || typeof credentials.unset !== 'function') {
          return sendJson(res, 503, { error: 'The DSH credential store is unavailable.' });
        }
        await credentials.unset(cfg.keyRef);
        cache.clear();
        return sendJson(res, 200, { ok: true, key: await describeKey(ctx, cfg) });
      }

      if (sub === '/search' && method === 'POST') {
        const body = await readJsonBody(req);
        const query = typeof body?.query === 'string' ? body.query.trim() : '';
        if (query === '') return sendJson(res, 400, { error: 'Query is required.' });
        const mode = SEARCH_MODES.includes(body?.mode) ? body.mode : cfg.searchMode;
        try {
          const data = await request(ctx, cfg, '/v1/search', { method: 'POST', body: { query, mode, max_results: 5 } });
          return sendJson(res, 200, { ok: true, mode, data: searchSummary(data) });
        } catch (error) {
          return sendJson(res, 200, { ok: false, error: messageOf(error), code: error?.code, status: error?.status });
        }
      }

      return sendJson(res, 404, { error: 'Not found.' });
    } catch (error) {
      const status = Number.isInteger(error?.status) && error.status >= 400 && error.status < 600 ? error.status : 500;
      sendJson(res, status, { error: messageOf(error) });
    }
  };
}

export function apply(ctx, config) {
  const cfg = normalizeConfig(config);
  const cache = new Map();

  ctx.effect(() => {
    const disposers = [];
    try {
      for (const tool of buildTools(ctx, cfg)) disposers.push(ctx.tools.register(tool));
    } catch (error) {
      for (const dispose of disposers) { try { dispose(); } catch { /* ignore */ } }
      throw error;
    }
    return () => { for (const dispose of disposers) { try { dispose(); } catch { /* ignore */ } } };
  }, 'plusvibe: tools');

  ctx.inject(['web'], (webCtx) => {
    webCtx.effect(() => {
      const disposeSearch = webCtx.web.registerSearchProvider(buildSearchProvider(ctx, cfg));
      let disposeFetch;
      try {
        disposeFetch = webCtx.web.registerFetchProvider(buildFetchProvider(ctx, cfg));
      } catch (error) {
        disposeSearch?.();
        throw error;
      }
      return () => {
        try { disposeFetch?.(); } catch { /* ignore */ }
        try { disposeSearch?.(); } catch { /* ignore */ }
      };
    }, 'plusvibe: web providers');
  });

  ctx.inject(['webServer'], (serverCtx) => {
    serverCtx.effect(
      () => serverCtx.webServer.register({ kind: 'prefix', path: ROUTE_PREFIX, handler: createRouteHandler(ctx, cfg, cache) }),
      'plusvibe: settings api',
    );
  });
}
