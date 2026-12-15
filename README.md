# dsh-plusvibeapi

Unofficial [PlusVibeAPI](https://plusvibeapi.ru/docs) integration for DeepSeek Harness (DSH): an API-key dashboard, model catalog and prices, model tools, paid web search/fetch providers, and one-click channel setup for DSH models.

> This is a community plugin, not affiliated with PlusVibeAPI or DeepSeek. PlusVibeAPI operations are paid according to [its pricing](https://plusvibeapi.ru/docs); the plugin shows current prices and your balance when it has an API key.

## Features

- **Settings dashboard** at **Settings → PlusVibeAPI**: key status and replacement, balance, recent operations, model catalog with prices, and a web-search check.
- **Seven model tools**: balance, usage history, model catalog, pricing, web search, page extraction, and image generation.
- **Web providers** to use PlusVibeAPI as DSH's web search and page-fetch backend.
- **Models in DSH**: expand a chat model in the dashboard to see its channels and prices, then add a channel to the `plusvibeapi` route in DSH's `llm-pi-ai` section. Added channels are marked “Already in DSH”, and other providers and route settings are preserved.

## Tools

| Tool | What it does |
| --- | --- |
| `plusvibe_balance` | Current prepaid balance in RUB |
| `plusvibe_usage` | Recent operations with tokens, cost, and date filters |
| `plusvibe_models` | Model catalog with context window and prices per 1M tokens |
| `plusvibe_pricing` | Model prices and web-tool prices (search, extraction) |
| `plusvibe_search` | Web search: `turbo`, `base`, `pro`, or `summary` with sources |
| `plusvibe_extract` | Clean Markdown from 1–10 pages |
| `plusvibe_image` | Synchronous image generation |

The same capabilities are available in the settings dashboard; the tools are called by the DSH agent when you ask, for example, “Show my PlusVibeAPI balance” or “Search the web through PlusVibeAPI for …”.

## Requirements

- DeepSeek Harness with the Web UI and its Plugins manager.
- A PlusVibeAPI account and API key — see the [API documentation](https://plusvibeapi.ru/docs).
- For adding models to DSH, the Host's `configEditor` service must be available (it ships with DSH's config editor). Without it, the dashboard explains why the Add buttons are disabled; the other features still work.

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
2. Paste your PlusVibeAPI key and save it. The key is stored in DSH's credential store under `PLUSVIBEAPI_API_KEY`; it is not written to the plugin's profile patch. When no DSH credential store is mounted, the plugin falls back to the `PLUSVIBEAPI_API_KEY` environment variable.
3. Refresh the dashboard if needed. The model and price catalogs are cached for 10 minutes per process; **Refresh** forces an update.

The same credential is used by the existing `plusvibeapi` model route. To use a PlusVibe model in DSH, expand its row in the dashboard, choose a channel, and press **Add**. The plugin creates an entry in the `plusvibeapi` route using the channel address as the model id, the model's context window and output limit, and the name “model · channel” (or the model name for the default channel). Existing entries are marked “Already in DSH”; repeated adds do not overwrite the configuration.

If you later remove a model or channel from PlusVibe, the dashboard warns about saved route entries that no longer exist in the current catalog.

### Web search and page fetch

The plugin registers two DSH web providers under the id `plusvibe`:

- **Search** calls `POST /v1/search` in the cheapest `turbo` mode.
- **Fetch** calls `POST /v1/extract` for a single URL and returns Markdown.

Select them in DSH's web-tool settings, or set `searchProvider: plusvibe` and/or `fetchProvider: plusvibe` in the `web` row of your DSH profile patch.

## Privacy and costs

- PlusVibeAPI operations go to `https://plusvibeapi.ru` and are charged to your PlusVibeAPI balance. Search, extraction, and image generation are paid tools.
- Your API key stays in the DSH credential store (or the environment fallback) and is not included in the repository, README, or plugin configuration.

## Development

The repository contains no build step. Run the tests with Node.js:

```sh
node --test test/plugin.test.mjs test/client-smoke.test.mjs
```

The offline tests use a stubbed API. Live read-only API checks run only when `PLUSVIBEAPI_LIVE_KEY` is set:

```sh
PLUSVIBEAPI_LIVE_KEY=sk-pv-… node --test test/plugin.test.mjs
```

In PowerShell: `$env:PLUSVIBEAPI_LIVE_KEY = 'sk-pv-…'; node --test test/plugin.test.mjs`.

| Path | Contents |
| --- | --- |
| `index.js` | Host half: tools, web providers, API routes, credential and config-editor integration |
| `client.js` | Web settings panel |
| `cordis.patch.yml` | Bundle row for DSH |
| `locale/` | English and Russian UI metadata |
| `docs/DETAIL.md` | Detailed description of the API and panel behavior (Russian) |
| `test/` | Offline tests and optional live API checks |
| `openapi.json` | PlusVibeAPI OpenAPI description |

## License

[MIT](LICENSE)
