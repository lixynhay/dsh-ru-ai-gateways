# dsh-plusvibeapi

Unofficial multi-gateway integration for DeepSeek Harness (DSH): [PlusVibeAPI](https://plusvibeapi.ru/docs), [KodikRouter](https://kodikrouter.ru/docs), [AITunnel](https://aitunnel.ru/docs), [ProxyAPI](https://proxyapi.ru/docs), [Polza.ai](https://polza.ai/docs) and [RouterAI](https://routerai.ru/docs) in one settings dashboard.

The plugin shows each provider's models and prices, stores a separate API key per provider, and adds a chosen chat model to DSH in one click. PlusVibeAPI additionally gets an API-key dashboard, usage history, model tools, and paid web search/fetch providers.

> This is a community plugin, not affiliated with any of the gateways or DeepSeek. Paid operations are charged according to the selected provider's pricing. The plugin shows current prices and your balance where the provider's API makes them available.

## Features

- **Settings dashboard** at **Settings → PlusVibeAPI**: one tab per gateway with key status and replacement, balance where supported, model catalog with prices, and links to documentation.
- **Models in DSH from all six gateways**: add a chat model directly from its provider tab. The dashboard creates the matching DSH route (`plusvibeapi`, `kodikrouter`, `aitunnel`, `proxyapi`, `polza`, or `routerai`) under `llm-pi-ai` or appends to it. Added models are marked “Already in DSH”; other providers and route settings are preserved.
- **PlusVibeAPI tools**: balance, usage history, model catalog, pricing, web search, page extraction, and image generation.
- **PlusVibeAPI web providers**: use PlusVibeAPI as DSH's web search and page-fetch backend.
- Each API key lives in DSH's credential store and is never written into the profile patch.

## Supported gateways

| Gateway | Documentation | API base | Balance in dashboard | Model prices in dashboard |
| --- | --- | --- | --- | --- |
| PlusVibeAPI | [Docs](https://plusvibeapi.ru/docs) | `https://plusvibeapi.ru/v1` | Yes | RUB, per 1M tokens, with channels |
| KodikRouter | [Docs](https://kodikrouter.ru/docs) | `https://api.kodikrouter.ru/v1` | — | USD, per 1M tokens |
| AITunnel | [Docs](https://aitunnel.ru/docs) | `https://api.aitunnel.ru/v1` | Yes | RUB, per 1M tokens |
| ProxyAPI | [Docs](https://proxyapi.ru/docs) | `https://api.proxyapi.ru/v1` | Yes* | Not returned by its models API |
| Polza.ai | [Docs](https://polza.ai/docs) | `https://polza.ai/api/v1` | Yes | RUB, per 1M tokens (default provider) |
| RouterAI | [Docs](https://routerai.ru/docs) | `https://routerai.ru/api/v1` | — | RUB, per 1M tokens (converted from per-token) |

\* ProxyAPI's balance endpoint requires the API key permission **“Запрос баланса”**; without it the dashboard shows the permission error reported by ProxyAPI.

Balance, usage history, prices, and context limits differ between providers. If a field is not exposed by a provider's API, the dashboard leaves it blank rather than estimating it. Search, page extraction, image generation, and the seven `plusvibe_*` tools are available **only for PlusVibeAPI**; the other five gateways are model catalog and DSH model-route integrations.

## API keys

| Gateway | DSH credential name | DSH model route |
| --- | --- | --- |
| PlusVibeAPI | `PLUSVIBEAPI_API_KEY` | `plusvibeapi` |
| KodikRouter | `KODIKROUTER_API_KEY` | `kodikrouter` |
| AITunnel | `AITUNNEL_API_KEY` | `aitunnel` |
| ProxyAPI | `PROXYAPI_API_KEY` | `proxyapi` |
| Polza.ai | `POLZA_API_KEY` | `polza` |
| RouterAI | `ROUTERAI_API_KEY` | `routerai` |

## PlusVibeAPI tools

| Tool | What it does |
| --- | --- |
| `plusvibe_balance` | Current prepaid balance in RUB |
| `plusvibe_usage` | Recent operations with tokens, cost, and date filters |
| `plusvibe_models` | Model catalog with context window and prices per 1M tokens |
| `plusvibe_pricing` | Model prices and web-tool prices (search, extraction) |
| `plusvibe_search` | Web search: `turbo`, `base`, `pro`, or `summary` with sources |
| `plusvibe_extract` | Clean Markdown from 1–10 pages |
| `plusvibe_image` | Synchronous image generation |

The tools are called by the DSH agent when you ask, for example, “Show my PlusVibeAPI balance” or “Search the web through PlusVibeAPI for …”.

## Requirements

- DeepSeek Harness with the Web UI and its Plugins manager.
- An API key for each gateway you want to use — see that gateway's documentation linked above.
- For adding models to DSH, the Host's `configEditor` service must be available (it ships with DSH's config editor). Without it, the dashboard explains why the Add buttons are disabled; key, balance, and catalog features still work.

## Installation

### DSH CLI

Quit DeepSeek Harness, then install the bundle into your DSH profile:

```sh
dsh plugin --profile desktop add github:lixynhay/dsh-plusvibeapi
```

Use `web`, `tui`, or your own profile name instead of `desktop` if you use another DSH profile. The command installs the package and adds its bundle to the profile. Start DSH again after it finishes. The plugin has no build step.

### Plugins UI

In the Web UI, open **Plugins → Add plugin** and enter the Git spec:

```text
github:lixynhay/dsh-plusvibeapi
```

You can also ask a DSH agent to install that spec with the `plugin_manager` tool. Follow any restart prompt DSH shows.

To keep an installation on an exact revision, pin a full commit:

```text
github:lixynhay/dsh-plusvibeapi#<40-character-commit-sha>
```

## Configuration

1. Open **Settings → PlusVibeAPI**.
2. Pick a gateway tab, paste its API key, and save it. Each key is stored in DSH's credential store under the name in the table above, or read from that environment variable when no DSH credential store is mounted. Keys are not written to the plugin's profile patch.
3. Open the **Models** section of the tab. Model catalogs are cached for 10 minutes per process; **Refresh** forces an update.
4. Press **Add** on a chat model. The plugin creates that gateway's route with `api: openai-completions`, its `baseURL`, the credential name in `apiKeyEnv`, and the model's id, context window, output limit, and name. Existing entries are marked “Already in DSH”; repeated adds do not overwrite configuration. PlusVibeAPI models additionally let you pick a channel and prices.

The routes are independent: adding a model to `polza` or `routerai` leaves the existing `plusvibeapi` route and any other provider settings untouched. If you later remove a model from a gateway, the dashboard warns about saved route entries that no longer exist in the current catalog.

### Web search and page fetch (PlusVibeAPI)

The plugin registers two DSH web providers under the id `plusvibe`:

- **Search** calls `POST /v1/search` in the cheapest `turbo` mode.
- **Fetch** calls `POST /v1/extract` for a single URL and returns Markdown.

Select them in DSH's web-tool settings, or set `searchProvider: plusvibe` and/or `fetchProvider: plusvibe` in the `web` row of your DSH profile patch.

## Privacy and costs

- Each gateway request goes to that gateway's API base listed above. API keys stay in the DSH credential store (or the environment fallback) and are not included in the repository or plugin configuration.
- Paid operations are charged by the gateway you use according to its own pricing. Balances and prices shown in the dashboard come from the provider's public or key-authenticated API and may change or be unavailable.
- This plugin does not proxy or store your prompts, responses, or gateway credentials outside DSH's credential store.

## Development

The repository contains no build step. Run the tests with Node.js:

```sh
node --test test/plugin.test.mjs test/client-smoke.test.mjs
```

The offline tests use stubbed gateways and require no keys. Optional live read-only PlusVibeAPI checks run only when `PLUSVIBEAPI_LIVE_KEY` is set:

```sh
PLUSVIBEAPI_LIVE_KEY=sk-pv-… node --test test/plugin.test.mjs
```

In PowerShell: `$env:PLUSVIBEAPI_LIVE_KEY = 'sk-pv-…'; node --test test/plugin.test.mjs`.

| Path | Contents |
| --- | --- |
| `index.js` | Host half: gateway registry, tools, web providers, API routes, credential and config-editor integration |
| `client.js` | Web settings panel |
| `cordis.patch.yml` | Bundle row for DSH |
| `locale/` | English and Russian UI metadata |
| `docs/DETAIL.md` | Detailed description of the API and panel behavior (Russian) |
| `test/` | Offline tests and optional live API checks |
| `openapi.json` | PlusVibeAPI OpenAPI description |

## License

[MIT](LICENSE)
