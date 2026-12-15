/**
 * Host half of @local/dsh-ru-ai-gateways — multi-gateway integration for DeepSeek Harness.
 * Gateways: PlusVibeAPI, KodikRouter, AITunnel, ProxyAPI, Polza.ai and RouterAI.
 *
 * - Model-facing tools under `plusvibe_*` (balance, usage, models, pricing, web search, web extract, images).
 * - Web providers registered into `ctx.web` under id `plusvibe` (search + fetch/extract).
 * - A small JSON API under `/ru-ai-gateways-api` for the main-menu panel (client half).
 *
 * No npm dependencies: only globals (fetch, URL) and the DSH host services.
 */

import { createRequire } from 'node:module';
import { join } from 'node:path';

export const name = 'ru-ai-gateways';
export const inject = ['tools'];

/**
 * Load schemastery from the plugin install, then from the active profile when
 * the plugin is linked. An unavailable schema leaves the Config export
 * undefined and DSH still passes the raw row config to `apply`.
 * @returns The schemastery module, or undefined.
 */
function loadSchema() {
  const resolvers = [];
  try {
    resolvers.push(createRequire(import.meta.url));
  } catch {
    // Best-effort resolution from the plugin path.
  }
  const profileDir = process.env.DSH_PROFILE_DIR;
  if (typeof profileDir === 'string' && profileDir !== '') {
    try {
      resolvers.push(createRequire(join(profileDir, 'package.json')));
    } catch {
      // A profile without package.json still runs.
    }
  }
  for (const resolver of resolvers) {
    try {
      return resolver('@deepseek-ai/schemastery');
    } catch {
      continue;
    }
  }
  return undefined;
}

/**
 * Loader-facing config. Only the onboarding completion flag is persisted; it
 * is written by the wizard through `configEditor`, never by hand.
 * @returns A schema, or undefined when schemastery is unreachable.
 */
function buildConfigSchema() {
  const Schema = loadSchema();
  if (Schema === undefined) return undefined;
  try {
    return Schema.object({
      baseURL: Schema.string()
        .default(DEFAULT_BASE_URL)
        .description('PlusVibeAPI base URL used by the built-in tools and web providers.'),
      keyRef: Schema.string()
        .default(DEFAULT_KEY_REF)
        .description('DSH credential name that stores the PlusVibeAPI key.'),
      searchMode: Schema.string()
        .default('turbo')
        .description('PlusVibeAPI web-search mode: turbo, base, pro or summary.'),
      onboarding_completed: Schema.boolean()
        .default(false)
        .description('Set by the RU AI Gateways onboarding wizard; do not edit by hand.'),
    });
  } catch {
    return undefined;
  }
}

const DEFAULT_BASE_URL = 'https://plusvibeapi.ru';
const DEFAULT_KEY_REF = 'PLUSVIBEAPI_API_KEY';
const ROUTE_PREFIX = '/ru-ai-gateways-api';
const LEGACY_ROUTE_PREFIX = '/plusvibe-api';
const UI_NAME = 'RU AI Gateways';
const SEARCH_MODES = ['turbo', 'base', 'pro', 'summary'];
const MAX_BODY_BYTES = 64 * 1024;
const MODELS_CACHE_MS = 10 * 60 * 1000;
const DEFAULT_PROVIDER = 'plusvibeapi';

export const Config = buildConfigSchema();

/**
 * Every integration is an OpenAI-compatible chat gateway plus a public (or
 * key-authenticated) model catalog. Only PlusVibeAPI exposes web search and
 * per-request usage in this plugin; the other gateways still get their own
 * DSH provider route and credential.
 */
const PROVIDERS = {
  plusvibeapi: {
    id: 'plusvibeapi', label: 'PlusVibeAPI', docs: 'https://plusvibeapi.ru/docs',
    keyRef: 'PLUSVIBEAPI_API_KEY', route: 'plusvibeapi', currency: 'RUB',
    capabilities: { balance: true, usage: true, search: true },
  },
  kodikrouter: {
    id: 'kodikrouter', label: 'KodikRouter', docs: 'https://kodikrouter.ru/docs',
    keyRef: 'KODIKROUTER_API_KEY', route: 'kodikrouter',
    apiBase: 'https://api.kodikrouter.ru/v1', currency: 'USD',
    capabilities: { balance: false, usage: false, search: false },
  },
  aitunnel: {
    id: 'aitunnel', label: 'AITunnel', docs: 'https://aitunnel.ru/docs',
    keyRef: 'AITUNNEL_API_KEY', route: 'aitunnel',
    apiBase: 'https://api.aitunnel.ru/v1', currency: 'RUB',
    capabilities: { balance: true, usage: false, search: false },
  },
  proxyapi: {
    id: 'proxyapi', label: 'ProxyAPI', docs: 'https://proxyapi.ru/docs',
    keyRef: 'PROXYAPI_API_KEY', route: 'proxyapi',
    apiBase: 'https://api.proxyapi.ru/v1', currency: 'RUB',
    capabilities: { balance: true, usage: false, search: false },
  },
  polza: {
    id: 'polza', label: 'Polza.ai', docs: 'https://polza.ai/docs',
    keyRef: 'POLZA_API_KEY', route: 'polza',
    apiBase: 'https://polza.ai/api/v1', currency: 'RUB',
    capabilities: { balance: true, usage: false, search: false },
  },
  routerai: {
    id: 'routerai', label: 'RouterAI', docs: 'https://routerai.ru/docs',
    keyRef: 'ROUTERAI_API_KEY', route: 'routerai',
    apiBase: 'https://routerai.ru/api/v1', currency: 'RUB',
    capabilities: { balance: false, usage: false, search: false },
  },
};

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
    onboardingCompleted: readConfig(config, 'onboarding_completed', false) === true,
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

function toApiError(status, data, text, label = 'PlusVibeAPI') {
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
  if (status === 401 || status === 403) hint = ` Check the ${label} key in ${UI_NAME} → ${label}.`;
  else if (status === 402) hint = label === 'PlusVibeAPI'
    ? ' Top up the PlusVibeAPI balance in your dashboard.'
    : ` Top up the ${label} balance in your dashboard.`;
  else if (status === 429) hint = ` Rate limited by ${label}; retry shortly.`;
  return new PlusVibeError(`${label} ${status}: ${message}.${hint}`, status, code);
}

/**
 * One authenticated JSON request against the PlusVibeAPI REST surface.
 * @param {object} ctx host context
 * @param {{baseURL: string, keyRef: string}} cfg
 * @param {string} path
 * @param {{method?: string, query?: Record<string, unknown>, body?: unknown, signal?: AbortSignal, apiKey?: string}} [options]
 */
function providerRuntime(cfg, provider) {
  return provider.id === 'plusvibeapi' ? { ...provider, apiBase: cfg.baseURL, keyRef: cfg.keyRef } : provider;
}

/** OpenAI clients need the /v1 root; PlusVibe's REST base is the site root. */
function providerRouteBase(provider) {
  const base = provider.apiBase.replace(/\/+$/, '');
  return provider.id === 'plusvibeapi' && !/\/v1$/.test(base) ? `${base}/v1` : base;
}

function publicProvider(cfg, provider) {
  const runtime = providerRuntime(cfg, provider);
  return {
    id: runtime.id, label: runtime.label, docs: runtime.docs, keyRef: runtime.keyRef,
    route: runtime.route, currency: runtime.currency, capabilities: runtime.capabilities,
  };
}

function providerList(cfg) {
  return Object.values(PROVIDERS).map(provider => publicProvider(cfg, provider));
}

function providerById(cfg, id) {
  const provider = id ? PROVIDERS[id] : PROVIDERS[DEFAULT_PROVIDER];
  return provider ? providerRuntime(cfg, provider) : undefined;
}

/** Authenticated JSON request to any configured gateway (absolute paths win over apiBase). */
async function providerRequest(ctx, provider, path, options = {}) {
  const { method = 'GET', query, body, signal, apiKey } = options;
  const key = apiKey || await resolveKey(ctx, provider);
  if (!key) {
    throw new PlusVibeError(`${provider.label}: no API key. Add it in ${UI_NAME} → ${provider.label} or set ${provider.keyRef}.`);
  }
  const url = /^https?:\/\//.test(path) ? new URL(path) : new URL(`${provider.apiBase}${path}`);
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
    throw new PlusVibeError(`${provider.label} request failed (${method} ${path}): ${messageOf(error?.cause ?? error)}`);
  }
  const text = await response.text();
  let data;
  try {
    data = text === '' ? undefined : JSON.parse(text);
  } catch {
    data = undefined;
  }
  if (!response.ok) throw toApiError(response.status, data, text, provider.label);
  if (data === undefined) throw new PlusVibeError(`${provider.label} returned a non-JSON response (HTTP ${response.status}).`);
  return data;
}

/** PlusVibeAPI wrapper kept for the tools, web providers and existing tests. */
async function request(ctx, cfg, path, options = {}) {
  return providerRequest(ctx, providerRuntime(cfg, PROVIDERS.plusvibeapi), path, options);
}

/** /v1/models and /v1/pricing change rarely; the panel re-reads them on every load. */
async function cachedRequest(ctx, cfg, path, cache, force = false) {
  return cachedProviderRequest(ctx, providerRuntime(cfg, PROVIDERS.plusvibeapi), path, cache, force);
}

async function cachedProviderRequest(ctx, provider, path, cache, force = false) {
  const id = `${provider.id}\n${provider.apiBase}\n${provider.keyRef}\n${path}`;
  const hit = cache.get(id);
  if (!force && hit && Date.now() - hit.at < MODELS_CACHE_MS) return hit.data;
  const data = await providerRequest(ctx, provider, path);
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

async function onboardingStatus(ctx, cfg) {
  const completed = cfg.onboardingCompleted === true;
  let hasAnyKey = false;
  for (const provider of Object.values(PROVIDERS)) {
    if (await resolveKey(ctx, providerRuntime(cfg, provider))) {
      hasAnyKey = true;
      break;
    }
  }
  return { completed, hasAnyKey, needed: !completed && !hasAnyKey };
}

/** Persist the wizard flag in this plugin row through the DSH config editor. */
async function setOnboardingCompleted(ctx, value) {
  const editor = configEditorService(ctx);
  const entry = ctx.fiber?.entry
    ?? (typeof editor?.entries === 'function'
      ? editor.entries().find(row => row?.options?.id === 'ru-ai-gateways')
      : undefined);
  if (!editor || typeof editor.edit !== 'function' || !entry) {
    const error = new Error('The DSH config editor is unavailable; onboarding state was not saved.');
    error.status = 503;
    throw error;
  }
  await editor.edit(entry, current => ({ ...(current && typeof current === 'object' ? current : {}), onboarding_completed: value === true }));
}

function llmPiAiRow(editor) {
  if (!editor || typeof editor.entries !== 'function') return undefined;
  return editor.entries().find(entry => entry?.options?.id === 'llm-pi-ai');
}

function routeModels(config, routeId) {
  const models = config?.providers?.[routeId]?.models;
  if (!Array.isArray(models)) return [];
  return models
    .filter(model => model && typeof model === 'object' && typeof model.id === 'string' && model.id !== '')
    .map(model => ({ id: model.id, name: typeof model.name === 'string' && model.name !== '' ? model.name : model.id }));
}

/** Read-only snapshot of one provider's model route for the settings panel. */
function dshModelInfo(ctx, provider = PROVIDERS[DEFAULT_PROVIDER]) {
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
    info.models = routeModels(row.options?.config, provider.route);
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

function modelRecord(id, name, values = {}) {
  return {
    id,
    name: name || id,
    type: 'chat',
    context: values.context ?? null,
    max_output: values.max_output ?? null,
    input_modalities: Array.isArray(values.input_modalities) ? values.input_modalities : [],
    output_modalities: Array.isArray(values.output_modalities) ? values.output_modalities : [],
    input_per_1m: finite(values.input_per_1m),
    output_per_1m: finite(values.output_per_1m),
    currency: values.currency,
  };
}

const PROXY_NON_CHAT = /embedding|embed-|tts|whisper|speech|audio|transcri|image|dall-e|imagen|sora|video|moderation|rerank|realtime/i;

/**
 * Normalize each gateway's catalog to one small shape. Only chat models make
 * sense in the DSH model picker, so everything else is dropped here.
 */
function catalogModels(provider, payload) {
  if (provider.id === 'plusvibeapi') {
    return (Array.isArray(payload?.data) ? payload.data : []).map(compactModel);
  }
  if (provider.id === 'kodikrouter') {
    return (Array.isArray(payload?.data) ? payload.data : [])
      .filter((m) => {
        if (!m || typeof m.id !== 'string') return false;
        const surfaces = Array.isArray(m.api_surfaces) ? m.api_surfaces : (m.api_surface ? [m.api_surface] : null);
        return !surfaces || surfaces.includes('chat');
      })
      .map((m) => modelRecord(m.id, m.name, {
        context: m.context_window ?? m.context_length,
        max_output: m.max_completion_tokens ?? m.max_output_tokens,
        input_modalities: m.input_modalities,
        output_modalities: m.output_modalities,
        input_per_1m: m.input_price_per_1m ?? m.pricing?.prompt ?? m.input_price,
        output_per_1m: m.output_price_per_1m ?? m.pricing?.completion ?? m.output_price,
        currency: m.price_currency || provider.currency,
      }));
  }
  if (provider.id === 'aitunnel') {
    return Object.entries(payload && typeof payload === 'object' ? payload : {})
      .filter(([, m]) => m && typeof m === 'object' && !Array.isArray(m)
        && (!Array.isArray(m.modalities?.output) || m.modalities.output.includes('text')))
      .map(([id, m]) => modelRecord(id, id, {
        context: m.context_size,
        max_output: m.max_output,
        input_modalities: m.modalities?.input,
        output_modalities: m.modalities?.output,
        input_per_1m: m.prompt_cost,
        output_per_1m: m.completion_cost,
        currency: provider.currency,
      }));
  }
  if (provider.id === 'polza') {
    return (Array.isArray(payload?.data) ? payload.data : [])
      .filter((m) => m && m.type === 'chat' && typeof m.id === 'string')
      .map((m) => {
        const top = m.top_provider && typeof m.top_provider === 'object' ? m.top_provider : {};
        const pricing = top.pricing && typeof top.pricing === 'object' ? top.pricing : {};
        return modelRecord(m.id, m.name, {
          context: m.context_length ?? top.context_length,
          max_output: m.max_completion_tokens ?? top.max_completion_tokens,
          input_modalities: m.architecture?.input_modalities,
          output_modalities: m.architecture?.output_modalities,
          input_per_1m: pricing.prompt_per_million,
          output_per_1m: pricing.completion_per_million,
          currency: pricing.currency || provider.currency,
        });
      });
  }
  if (provider.id === 'routerai') {
    return (Array.isArray(payload?.data) ? payload.data : [])
      .filter((m) => {
        if (!m || typeof m.id !== 'string') return false;
        const out = Array.isArray(m.architecture?.output_modalities) ? m.architecture.output_modalities : [];
        return out.includes('text') && !out.some((v) => ['image', 'audio', 'video', 'speech', 'embeddings'].includes(v));
      })
      .map((m) => modelRecord(m.id, m.name, {
        context: m.context_length,
        max_output: m.max_completion_tokens,
        input_modalities: m.architecture?.input_modalities,
        output_modalities: m.architecture?.output_modalities,
        input_per_1m: perMillion(m.pricing?.prompt),
        output_per_1m: perMillion(m.pricing?.completion),
        currency: provider.currency,
      }));
  }
  // ProxyAPI's /v1/models only returns ids; its public catalog has the richer
  // cards. Keep this list useful by dropping the obvious non-chat families.
  return (Array.isArray(payload?.data) ? payload.data : [])
    .filter((m) => m && typeof m.id === 'string' && (m.type === undefined || m.type === 'chat') && !PROXY_NON_CHAT.test(m.id))
    .map((m) => modelRecord(m.id, m.display_name ?? m.name, {
      context: m.context_length ?? m.context_window,
      max_output: m.max_output_tokens ?? m.max_completion_tokens,
      input_modalities: m.architecture?.input_modalities,
      output_modalities: m.architecture?.output_modalities,
      input_per_1m: m.input_price_per_1m ?? m.pricing?.prompt,
      output_per_1m: m.output_price_per_1m ?? m.pricing?.completion,
      currency: provider.currency,
    }));
}

async function loadProviderModels(ctx, provider, cache, force = false) {
  let path = '/models';
  if (provider.id === 'plusvibeapi') path = '/v1/models';
  else if (provider.id === 'aitunnel') path = 'https://api.aitunnel.ru/public/aitunnel/models/chat';
  const payload = await cachedProviderRequest(ctx, provider, path, cache, force);
  return catalogModels(provider, payload);
}

async function loadCandidateModels(ctx, provider, candidate) {
  let path = '/models';
  if (provider.id === 'plusvibeapi') path = '/v1/models';
  else if (provider.id === 'aitunnel') path = 'https://api.aitunnel.ru/public/aitunnel/models/chat';
  const payload = await providerRequest(ctx, provider, path, { apiKey: candidate });
  return catalogModels(provider, payload);
}

/**
 * Verify a key before it is stored. The candidate key is used directly, never
 * read from or written to the credential store. Balance errors are reported
 * separately: a reachable catalog is enough to accept the key.
 */
async function verifyProviderCandidate(ctx, provider, candidate) {
  const models = await loadCandidateModels(ctx, provider, candidate);
  const chats = models.filter(model => model.type === undefined || model.type === 'chat');
  const suggestions = [];
  if (provider.id === 'plusvibeapi') {
    let pricing;
    try {
      pricing = await providerRequest(ctx, provider, '/v1/pricing', { apiKey: candidate });
    } catch {
      pricing = undefined;
    }
    for (const model of chats.slice(0, 2)) {
      const raw = (Array.isArray(pricing?.data) ? pricing.data : []).find(item => item?.model === model.id);
      const variants = raw ? compactPricing(raw).variants : [];
      const variant = variants.find(v => v.is_default) ?? variants[0];
      if (!variant) continue;
      const alias = channelAlias(model.id, variant);
      suggestions.push({
        provider: provider.id, model: model.id, channel: variant.model,
        name: variant.is_default ? model.name : (alias ? `${model.name} · ${alias}` : model.name),
        context: model.context, max_output: model.max_output,
      });
    }
  } else {
    for (const model of chats.slice(0, 2)) {
      suggestions.push({
        provider: provider.id, model: model.id, channel: model.id, name: model.name,
        context: model.context, max_output: model.max_output,
      });
    }
  }

  let balance;
  let balanceError;
  if (provider.capabilities.balance) {
    try {
      balance = await providerBalance(ctx, provider, candidate);
    } catch (error) {
      // A catalog may be public while the key is not. An auth rejection from
      // the authenticated balance call still means the key is invalid.
      if (error?.status === 401 || error?.status === 403) throw error;
      balanceError = messageOf(error);
    }
  }
  return {
    modelCount: models.length,
    chatModelCount: chats.length,
    models: chats.slice(0, 5),
    suggestions,
    balance,
    balanceError,
    balanceSupported: !!provider.capabilities.balance,
  };
}

async function providerBalance(ctx, provider, apiKey) {
  if (!provider.capabilities.balance) return undefined;
  if (provider.id === 'plusvibeapi') {
    const b = await providerRequest(ctx, provider, '/v1/balance', { apiKey }) ?? {};
    const amount = finite(b.balance_rub ?? b.balance) ?? 0;
    return {
      amount, balance_rub: amount, currency: b.currency ?? 'RUB',
      allowance: finite(b.allowance), is_team_member: !!b.is_team_member,
    };
  }
  if (provider.id === 'aitunnel') {
    const b = await providerRequest(ctx, provider, '/aitunnel/balance', { apiKey }) ?? {};
    return { amount: finite(b.balance), currency: 'RUB', ...(finite(b.budget) !== undefined ? { budget: finite(b.budget) } : {}) };
  }
  if (provider.id === 'proxyapi') {
    const b = await providerRequest(ctx, provider, 'https://api.proxyapi.ru/proxyapi/balance', { apiKey }) ?? {};
    return { amount: finite(b.balance), currency: 'RUB' };
  }
  if (provider.id === 'polza') {
    let b;
    try {
      b = await providerRequest(ctx, provider, 'https://polza.ai/api/v2/balance', { apiKey }) ?? {};
    } catch (error) {
      if (error?.status !== 404) throw error;
      b = await providerRequest(ctx, provider, 'https://polza.ai/api/v1/balance', { apiKey }) ?? {};
    }
    return {
      amount: finite(b.available ?? b.amount), currency: 'RUB',
      total: finite(b.amount), reserved: finite(b.reservedAmount), spent: finite(b.spentAmount),
    };
  }
  return undefined;
}

/**
 * Add one model (or the chosen PlusVibeAPI channel) to that gateway's DSH
 * route. A missing route is created as a self-contained, OpenAI-compatible
 * provider; an existing route only receives the new model entry.
 */
async function addDshModel(ctx, cfg, provider, modelId, channel, cache = new Map()) {
  const editor = configEditorService(ctx);
  const row = editor && typeof editor.edit === 'function' ? llmPiAiRow(editor) : undefined;
  if (!row) {
    const error = new Error(dshModelInfo(ctx, provider).reason ?? 'The DSH config editor is unavailable.');
    error.status = 503;
    throw error;
  }

  const model = (await loadProviderModels(ctx, provider, cache)).find(m => m.id === modelId);
  if (!model) {
    const error = new Error(`Unknown model: ${modelId}.`);
    error.status = 400;
    throw error;
  }
  if (model.type !== undefined && model.type !== 'chat') {
    const error = new Error('Only chat models can be added to the DSH model list.');
    error.status = 400;
    throw error;
  }
  let variant;
  if (provider.id === 'plusvibeapi') {
    const pricingData = await cachedProviderRequest(ctx, provider, '/v1/pricing', cache);
    const rawPricing = (Array.isArray(pricingData?.data) ? pricingData.data : []).find(p => p?.model === modelId);
    variant = rawPricing ? compactPricing(rawPricing).variants.find(v => v.model === channel) : undefined;
    if (!variant) {
      const error = new Error(`Unknown channel "${channel}" for model ${modelId}.`);
      error.status = 400;
      throw error;
    }
  } else {
    if (channel !== model.id) {
      const error = new Error(`Unknown channel "${channel}" for model ${modelId}.`);
      error.status = 400;
      throw error;
    }
    variant = { model: model.id, provider_alias: null, is_default: true, direct: true, currency: model.currency };
  }
  const entry = dshModelEntry(model, variant);

  let saved;
  try {
    await editor.edit(row, (current) => {
      const providers = current?.providers && typeof current.providers === 'object' ? current.providers : {};
      const routeId = provider.route;
      const existing = providers[routeId];
      if (existing !== undefined && (existing === null || typeof existing !== 'object' || Array.isArray(existing))) {
        const error = new Error(`The ${routeId} route is invalid in the llm-pi-ai config.`);
        error.status = 409;
        throw error;
      }
      const route = existing ?? {
        displayName: provider.label,
        apiKeyEnv: provider.keyRef,
        api: 'openai-completions',
        baseURL: providerRouteBase(provider),
        models: [],
      };
      const models = Array.isArray(route.models) ? route.models : [];
      const duplicate = models.find(m => m?.id === channel);
      if (duplicate) {
        saved = { already: true, entry: duplicate };
        return current;
      }
      saved = { already: false, entry };
      return { ...current, providers: { ...providers, [routeId]: { ...route, models: [...models, entry] } } };
    });
  } catch (error) {
    const wrapped = new Error(`Could not update the DSH model list: ${messageOf(error)}`);
    wrapped.status = Number.isInteger(error?.status) ? error.status : 409;
    throw wrapped;
  }

  const fresh = dshModelInfo(ctx, provider);
  const added = fresh.models.find(m => m.id === entry.id);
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

async function getOverview(ctx, cfg, { cache = new Map(), refresh = false, providerId = DEFAULT_PROVIDER } = {}) {
  const provider = providerById(cfg, providerId);
  if (!provider) {
    const error = new Error(`Unknown provider: ${providerId}.`);
    error.status = 400;
    throw error;
  }
  const key = await describeKey(ctx, provider);
  const dsh = dshModelInfo(ctx, provider);
  const out = {
    provider: publicProvider(cfg, provider), providers: providerList(cfg), key, dsh,
    onboarding: await onboardingStatus(ctx, cfg),
  };
  if (!key.configured) return out;

  if (provider.id !== 'plusvibeapi') {
    const [models, balance] = await Promise.allSettled([
      loadProviderModels(ctx, provider, cache, refresh),
      provider.capabilities.balance ? providerBalance(ctx, provider) : Promise.resolve(undefined),
    ]);
    if (models.status === 'fulfilled') {
      out.models = models.value;
      const known = new Set(out.models.map(model => model.id));
      out.dsh.models = out.dsh.models.map(model => known.has(model.id) ? model : { ...model, stale: true });
    } else {
      out.modelsError = messageOf(models.reason);
    }
    if (balance.status === 'fulfilled') {
      if (balance.value !== undefined) out.balance = balance.value;
    } else {
      out.balanceError = messageOf(balance.reason);
    }
    return out;
  }

  const [balance, usage, models, pricing] = await Promise.allSettled([
    request(ctx, cfg, '/v1/balance'),
    request(ctx, cfg, '/v1/generations', { query: { page: 1, limit: 8 } }),
    cachedRequest(ctx, cfg, '/v1/models', cache, refresh),
    cachedRequest(ctx, cfg, '/v1/pricing', cache, refresh),
  ]);
  if (balance.status === 'fulfilled') {
    const b = balance.value ?? {};
    out.balance = {
      amount: finite(b.balance_rub ?? b.balance) ?? 0,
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

function cleanKey(value) {
  const key = typeof value === 'string' ? value.trim() : '';
  if (key === '') {
    const error = new Error('API key is required.');
    error.status = 400;
    throw error;
  }
  if (/\s/.test(key) || key.length > 512) {
    const error = new Error('API key is malformed.');
    error.status = 400;
    throw error;
  }
  return key;
}

function createRouteHandler(ctx, cfg, cache, prefix = ROUTE_PREFIX) {
  return async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://localhost');
      const sub = url.pathname.slice(prefix.length) || '/';
      const method = (req.method ?? 'GET').toUpperCase();
      const pickProvider = (body) => {
        const raw = [url.searchParams.get('provider'), body?.provider]
          .find(value => typeof value === 'string' && value.trim() !== '');
        const provider = providerById(cfg, raw ? raw.trim() : undefined);
        if (!provider) {
          const error = new Error(`Unknown provider: ${raw}.`);
          error.status = 400;
          throw error;
        }
        return provider;
      };

      if (sub === '/overview' && method === 'GET') {
        const provider = pickProvider(undefined);
        const refresh = url.searchParams.get('refresh') === '1';
        return sendJson(res, 200, await getOverview(ctx, cfg, { cache, refresh, providerId: provider.id }));
      }

      if (sub === '/onboarding' && method === 'GET') {
        return sendJson(res, 200, { ok: true, onboarding: await onboardingStatus(ctx, cfg) });
      }

      if (sub === '/onboarding/verify' && method === 'POST') {
        const body = await readJsonBody(req);
        const provider = pickProvider(body);
        const value = cleanKey(body?.value);
        const verified = await verifyProviderCandidate(ctx, provider, value);
        return sendJson(res, 200, { ok: true, provider: publicProvider(cfg, provider), ...verified });
      }

      if (sub === '/onboarding/complete' && method === 'POST') {
        const body = await readJsonBody(req);
        if (body?.skip === true) {
          const status = await onboardingStatus(ctx, cfg);
          await setOnboardingCompleted(ctx, true);
          return sendJson(res, 200, {
            ok: true,
            skipped: true,
            onboarding: { ...status, completed: true, needed: false },
            savedKeys: [],
            addedModels: [],
          });
        }
        const keys = Array.isArray(body?.keys) ? body.keys : [];
        const models = Array.isArray(body?.models) ? body.models : [];
        if (keys.length > Object.keys(PROVIDERS).length) return sendJson(res, 400, { error: 'Too many keys.' });
        if (models.length > Object.keys(PROVIDERS).length * 2) return sendJson(res, 400, { error: 'Too many models.' });

        // Validate every entry before writing anything.
        const keyEntries = keys.map(item => ({ provider: pickProvider(item), value: cleanKey(item?.value) }));
        const modelEntries = models.map(item => {
          const provider = pickProvider(item);
          const modelId = typeof item?.model === 'string' ? item.model.trim() : '';
          const channel = typeof item?.channel === 'string' ? item.channel.trim() : '';
          if (modelId === '' || channel === '') {
            const error = new Error('Both model and channel are required.');
            error.status = 400;
            throw error;
          }
          if (modelId.length > 200 || channel.length > 300) {
            const error = new Error('model or channel is too long.');
            error.status = 400;
            throw error;
          }
          return { provider, modelId, channel };
        });

        const credentials = credentialService(ctx);
        if (keyEntries.length && (!credentials || typeof credentials.set !== 'function')) {
          return sendJson(res, 503, { error: 'The DSH credential store is unavailable.' });
        }
        for (const item of keyEntries) await credentials.set(item.provider.keyRef, item.value);
        if (keyEntries.length) cache.clear();

        const addedModels = [];
        const modelErrors = [];
        for (const item of modelEntries) {
          try {
            const result = await addDshModel(ctx, cfg, item.provider, item.modelId, item.channel, cache);
            addedModels.push({ provider: item.provider.id, model: item.modelId, channel: item.channel, already: result.already });
          } catch (error) {
            modelErrors.push({ provider: item.provider.id, model: item.modelId, error: messageOf(error) });
          }
        }

        const status = await onboardingStatus(ctx, cfg);
        await setOnboardingCompleted(ctx, true);
        return sendJson(res, 200, {
          ok: true,
          onboarding: { ...status, completed: true, needed: false },
          savedKeys: keyEntries.map(item => item.provider.id),
          addedModels,
          ...(modelErrors.length ? { modelErrors } : {}),
        });
      }

      if (sub === '/models' && method === 'POST') {
        const body = await readJsonBody(req);
        const provider = pickProvider(body);
        const modelId = typeof body?.model === 'string' ? body.model.trim() : '';
        const channel = typeof body?.channel === 'string' ? body.channel.trim() : '';
        if (modelId === '' || channel === '') return sendJson(res, 400, { error: 'Both model and channel are required.' });
        if (modelId.length > 200 || channel.length > 300) return sendJson(res, 400, { error: 'model or channel is too long.' });
        return sendJson(res, 200, await addDshModel(ctx, cfg, provider, modelId, channel, cache));
      }

      if (sub === '/key' && method === 'POST') {
        const body = await readJsonBody(req);
        const provider = pickProvider(body);
        const value = cleanKey(body?.value);
        const credentials = credentialService(ctx);
        if (!credentials || typeof credentials.set !== 'function') {
          return sendJson(res, 503, { error: 'The DSH credential store is unavailable.' });
        }
        await credentials.set(provider.keyRef, value);
        cache.clear();
        return sendJson(res, 200, { ok: true, key: await describeKey(ctx, provider) });
      }

      if (sub === '/key' && method === 'DELETE') {
        const provider = pickProvider();
        const credentials = credentialService(ctx);
        if (!credentials || typeof credentials.unset !== 'function') {
          return sendJson(res, 503, { error: 'The DSH credential store is unavailable.' });
        }
        await credentials.unset(provider.keyRef);
        cache.clear();
        return sendJson(res, 200, { ok: true, key: await describeKey(ctx, provider) });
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
  }, 'ru-ai-gateways: tools');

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
    }, 'ru-ai-gateways: web providers');
  });

  ctx.inject(['webServer'], (serverCtx) => {
    serverCtx.effect(() => {
      const primary = serverCtx.webServer.register({
        kind: 'prefix', path: ROUTE_PREFIX, handler: createRouteHandler(ctx, cfg, cache),
      });
      let legacy;
      try {
        legacy = serverCtx.webServer.register({
          kind: 'prefix', path: LEGACY_ROUTE_PREFIX, handler: createRouteHandler(ctx, cfg, cache, LEGACY_ROUTE_PREFIX),
        });
      } catch (error) {
        primary?.();
        throw error;
      }
      return () => {
        try { legacy?.(); } catch { /* ignore */ }
        try { primary?.(); } catch { /* ignore */ }
      };
    }, 'ru-ai-gateways: panel api');
  });
}
